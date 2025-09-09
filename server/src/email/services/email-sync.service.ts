import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import Imap = require('imap');
import { EmailConnectionService } from './email-connection.service';
import { EmailAccount, EmailAccountDocument } from '../schemas/email-account.schema';
import { Email, EmailDocument } from '../schemas/email.schema';
import { SyncSession, SyncSessionDocument } from '../schemas/sync-session.schema';
import { SyncRequestDto } from '../dto/sync-request.dto';
import { EmailAnalyticsService } from './email-analytics.service';
import { v4 as uuidv4 } from 'uuid';

/**
 * Email Synchronization Service
 * Handles email synchronization with pause/resume capabilities and folder hierarchy management
 */
@Injectable()
export class EmailSyncService {
  private readonly logger = new Logger(EmailSyncService.name);
  private readonly activeSessions = new Map<string, SyncSessionDocument>();

  constructor(
    @InjectModel(EmailAccount.name) private emailAccountModel: Model<EmailAccountDocument>,
    @InjectModel(Email.name) private emailModel: Model<EmailDocument>,
    @InjectModel(SyncSession.name) private syncSessionModel: Model<SyncSessionDocument>,
    private emailConnectionService: EmailConnectionService,
    private emailAnalyticsService: EmailAnalyticsService,
  ) {}

  /**
   * Start email synchronization for an account
   */
  async startSync(accountId: string, syncRequest: SyncRequestDto): Promise<SyncSessionDocument> {
    const account = await this.emailAccountModel.findById(accountId);
    if (!account) {
      throw new Error(`Email account ${accountId} not found`);
    }

    if (!account.isActive) {
      throw new Error(`Email account ${account.email} is not active`);
    }

    // Create sync session
    const sessionId = uuidv4();
    const syncSession = new this.syncSessionModel({
      accountId,
      sessionId,
      status: 'RUNNING',
      startedAt: new Date(),
      progress: {
        totalFolders: 0,
        completedFolders: 0,
        totalEmails: 0,
        processedEmails: 0,
        failedEmails: 0,
      },
      statistics: {
        emailsProcessed: 0,
        emailsSkipped: 0,
        emailsFailed: 0,
        foldersCreated: 0,
        attachmentsProcessed: 0,
        averageProcessingTime: 0,
      },
      configuration: {
        batchSize: syncRequest.batchSize || 100,
        includeAttachments: syncRequest.includeAttachments !== false,
        preserveFlags: syncRequest.preserveFlags !== false,
        skipDuplicates: syncRequest.skipDuplicates !== false,
      },
    });

    await syncSession.save();
    this.activeSessions.set(sessionId, syncSession);

    // Start sync process asynchronously
    this.performSync(sessionId, account, syncRequest).catch(error => {
      this.logger.error(`Sync failed for session ${sessionId}: ${error.message}`);
      this.updateSessionStatus(sessionId, 'FAILED', error.message);
    });

    return syncSession;
  }

  /**
   * Pause an active sync session
   */
  async pauseSync(sessionId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`Sync session ${sessionId} not found`);
    }

    if (session.status !== 'RUNNING') {
      throw new Error(`Cannot pause session with status: ${session.status}`);
    }

    session.status = 'PAUSED';
    session.pausedAt = new Date();
    await session.save();

    this.logger.log(`Sync session ${sessionId} paused`);
  }

  /**
   * Resume a paused sync session
   */
  async resumeSync(sessionId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`Sync session ${sessionId} not found`);
    }

    if (session.status !== 'PAUSED') {
      throw new Error(`Cannot resume session with status: ${session.status}`);
    }

    session.status = 'RUNNING';
    session.resumedAt = new Date();
    await session.save();

    const account = await this.emailAccountModel.findById(session.accountId);
    if (!account) {
      throw new Error(`Email account not found for session ${sessionId}`);
    }

    // Resume sync process
    this.performSync(sessionId, account, {}).catch(error => {
      this.logger.error(`Resume sync failed for session ${sessionId}: ${error.message}`);
      this.updateSessionStatus(sessionId, 'FAILED', error.message);
    });

    this.logger.log(`Sync session ${sessionId} resumed`);
  }

  /**
   * Cancel an active sync session
   */
  async cancelSync(sessionId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`Sync session ${sessionId} not found`);
    }

    session.status = 'CANCELLED';
    session.completedAt = new Date();
    await session.save();

    this.activeSessions.delete(sessionId);
    this.logger.log(`Sync session ${sessionId} cancelled`);
  }

  /**
   * Get sync session status
   */
  async getSyncStatus(sessionId: string): Promise<SyncSessionDocument> {
    const session = await this.syncSessionModel.findOne({ sessionId });
    if (!session) {
      throw new Error(`Sync session ${sessionId} not found`);
    }
    return session;
  }

  /**
   * Get all sync sessions for an account
   */
  async getAccountSyncSessions(accountId: string): Promise<SyncSessionDocument[]> {
    return this.syncSessionModel.find({ accountId }).sort({ startedAt: -1 });
  }

  /**
   * Perform the actual email synchronization
   */
  private async performSync(
    sessionId: string,
    account: EmailAccountDocument,
    syncRequest: SyncRequestDto,
  ): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return;
    }

    try {
      const connection = await this.emailConnectionService.getConnection(account);
      
      // Get folder list
      const folders = await this.getFolderList(connection);
      session.progress.totalFolders = folders.length;
      await session.save();

      // Filter folders if specified
      const foldersToSync = syncRequest.folders 
        ? folders.filter(folder => syncRequest.folders?.includes(folder.name))
        : folders;

      // Sync each folder
      for (const folder of foldersToSync) {
        if (session.status === 'CANCELLED') {
          break;
        }

        if (session.status === 'PAUSED') {
          // Wait for resume
          await this.waitForResume(sessionId);
          const updatedSession = this.activeSessions.get(sessionId);
          if (updatedSession && updatedSession.status === 'CANCELLED') {
            break;
          }
        }

        await this.syncFolder(connection, folder, session, account);
        session.progress.completedFolders++;
        await session.save();
      }

      // Update account sync status
      account.lastSyncAt = new Date();
      account.syncedEmails = session.statistics.emailsProcessed;
      await account.save();

      // Complete session
      session.status = 'COMPLETED';
      session.completedAt = new Date();
      await session.save();

      this.activeSessions.delete(sessionId);
      this.logger.log(`Sync completed for account ${account.email}`);

    } catch (error) {
      this.logger.error(`Sync error for session ${sessionId}: ${error.message}`);
      await this.updateSessionStatus(sessionId, 'FAILED', error.message);
    }
  }

  /**
   * Get list of folders from IMAP server
   */
  private async getFolderList(connection: Imap): Promise<any[]> {
    return new Promise((resolve, reject) => {
      connection.getBoxes((err, boxes) => {
        if (err) {
          reject(err);
          return;
        }

        const folders: any[] = [];
        const processBoxes = (boxList: { [key: string]: any }, prefix = '') => {
          for (const [name, box] of Object.entries(boxList)) {
            const fullName = prefix + name;
            folders.push({
              ...box,
              name: fullName,
            });
            
            if (box.children) {
              processBoxes(box.children, fullName + box.delimiter);
            }
          }
        };

        processBoxes(boxes);
        resolve(folders);
      });
    });
  }

  /**
   * Sync a specific folder
   */
  private async syncFolder(
    connection: Imap,
    folder: any,
    session: SyncSessionDocument,
    account: EmailAccountDocument,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      connection.openBox(folder.name, true, (err, box) => {
        if (err) {
          reject(err);
          return;
        }

        session.progress.currentFolder = folder.name;
        session.progress.totalEmails += box.messages.total;
        session.save();

        // Get message UIDs
        const fetch = connection.seq.fetch('1:*', {
          bodies: '',
          struct: true,
        });

        let processedCount = 0;
        const batchSize = session.configuration.batchSize;

        fetch.on('message', async (msg, seqno) => {
          try {
            if (session.status === 'CANCELLED') {
              return;
            }

            if (session.status === 'PAUSED') {
              await this.waitForResume(session.sessionId);
              const updatedSession = this.activeSessions.get(session.sessionId);
              if (updatedSession && updatedSession.status === 'CANCELLED') {
                return;
              }
            }

            const emailData = await this.processMessage(msg, seqno, folder.name, account);
            
            if (emailData) {
              await this.saveEmail(emailData, session);
              session.statistics.emailsProcessed++;
            } else {
              session.statistics.emailsSkipped++;
            }

            processedCount++;
            session.progress.processedEmails = processedCount;
            
            // Save progress periodically
            if (processedCount % batchSize === 0) {
              await session.save();
            }

          } catch (error) {
            this.logger.error(`Error processing message ${seqno}: ${error.message}`);
            session.statistics.emailsFailed++;
            session.progress.failedEmails++;
          }
        });

        fetch.once('error', (err) => {
          reject(err);
        });

        fetch.once('end', () => {
          resolve();
        });
      });
    });
  }

  /**
   * Process a single email message
   */
  private async processMessage(
    msg: Imap.ImapMessage,
    seqno: number,
    folder: string,
    account: EmailAccountDocument,
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      let emailData: any = {
        accountId: account._id,
        uid: seqno,
        folder,
        flags: [],
        headers: {},
        attachments: [],
      };

      msg.on('body', (stream, info) => {
        let buffer = '';
        stream.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
        });
        stream.once('end', () => {
          // Parse email content
          this.parseEmailContent(buffer, emailData);
        });
      });

      msg.once('attributes', (attrs) => {
        emailData.uid = attrs.uid;
        emailData.flags = attrs.flags;
        emailData.date = attrs.date;
        emailData.size = attrs.size;
      });

      msg.once('end', async () => {
        try {
          // Process analytics
          emailData.analytics = await this.emailAnalyticsService.processEmailAnalytics(emailData);
          
          // Create search index
          emailData.searchIndex = this.createSearchIndex(emailData);
          
          resolve(emailData);
        } catch (error) {
          reject(error);
        }
      });

      msg.once('error', (err) => {
        reject(err);
      });
    });
  }

  /**
   * Parse email content from raw data
   */
  private parseEmailContent(buffer: string, emailData: any): void {
    // This is a simplified parser - in production, use a proper email parser like mailparser
    const lines = buffer.split('\n');
    let inHeaders = true;
    let headerBuffer = '';
    let bodyBuffer = '';

    for (const line of lines) {
      if (inHeaders) {
        if (line.trim() === '') {
          inHeaders = false;
          continue;
        }
        headerBuffer += line + '\n';
      } else {
        bodyBuffer += line + '\n';
      }
    }

    // Parse headers
    this.parseHeaders(headerBuffer, emailData);
    
    // Set body content
    emailData.textContent = bodyBuffer;
    emailData.htmlContent = bodyBuffer; // Simplified - should detect HTML vs text
  }

  /**
   * Parse email headers
   */
  private parseHeaders(headerBuffer: string, emailData: any): void {
    const lines = headerBuffer.split('\n');
    
    for (const line of lines) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.substring(0, colonIndex).trim().toLowerCase();
        const value = line.substring(colonIndex + 1).trim();
        
        emailData.headers[key] = value;
        
        // Extract important fields
        switch (key) {
          case 'message-id':
            emailData.messageId = value;
            break;
          case 'subject':
            emailData.subject = value;
            break;
          case 'from':
            emailData.from = this.parseEmailAddress(value);
            break;
          case 'to':
            emailData.to = this.parseEmailAddresses(value);
            break;
          case 'cc':
            emailData.cc = this.parseEmailAddresses(value);
            break;
          case 'bcc':
            emailData.bcc = this.parseEmailAddresses(value);
            break;
          case 'date':
            emailData.date = new Date(value);
            break;
          case 'received':
            // Parse received date for time delta calculation
            const receivedMatch = value.match(/;\s*(.+)$/);
            if (receivedMatch) {
              emailData.receivedDate = new Date(receivedMatch[1]);
            }
            break;
        }
      }
    }
  }

  /**
   * Parse email address from header value
   */
  private parseEmailAddress(value: string): { name?: string; email: string } {
    const match = value.match(/^(.+?)\s*<(.+?)>$|^(.+?)$/);
    if (match) {
      if (match[1] && match[2]) {
        return { name: match[1].trim(), email: match[2].trim() };
      } else {
        return { email: match[3].trim() };
      }
    }
    return { email: value.trim() };
  }

  /**
   * Parse multiple email addresses
   */
  private parseEmailAddresses(value: string): Array<{ name?: string; email: string }> {
    return value.split(',').map(addr => this.parseEmailAddress(addr.trim()));
  }

  /**
   * Create search index for email
   */
  private createSearchIndex(emailData: any): any {
    const fullText = [
      emailData.subject || '',
      emailData.from?.name || '',
      emailData.from?.email || '',
      emailData.textContent || '',
      emailData.htmlContent || '',
    ].join(' ').toLowerCase();

    return {
      fullText,
      keywords: this.extractKeywords(fullText),
      senderKeywords: this.extractKeywords(emailData.from?.name || ''),
      subjectKeywords: this.extractKeywords(emailData.subject || ''),
    };
  }

  /**
   * Extract keywords from text
   */
  private extractKeywords(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 50); // Limit to 50 keywords
  }

  /**
   * Save email to database
   */
  private async saveEmail(emailData: any, session: SyncSessionDocument): Promise<void> {
    try {
      // Check for duplicates if configured
      if (session.configuration.skipDuplicates) {
        const existing = await this.emailModel.findOne({
          accountId: emailData.accountId,
          uid: emailData.uid,
          folder: emailData.folder,
        });
        
        if (existing) {
          return;
        }
      }

      const email = new this.emailModel(emailData);
      await email.save();
      
    } catch (error) {
      this.logger.error(`Error saving email: ${error.message}`);
      throw error;
    }
  }

  /**
   * Wait for session to be resumed
   */
  private async waitForResume(sessionId: string): Promise<void> {
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        const session = this.activeSessions.get(sessionId);
        if (session && session.status === 'RUNNING') {
          clearInterval(checkInterval);
          resolve();
        } else if (session && session.status === 'CANCELLED') {
          clearInterval(checkInterval);
          resolve();
        }
      }, 1000);
    });
  }

  /**
   * Update session status
   */
  private async updateSessionStatus(sessionId: string, status: string, errorMessage?: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      session.status = status as any;
      if (errorMessage) {
        session.errorMessage = errorMessage;
      }
      if (status === 'COMPLETED' || status === 'FAILED' || status === 'CANCELLED') {
        session.completedAt = new Date();
        this.activeSessions.delete(sessionId);
      }
      await session.save();
    }
  }
}
