import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EmailAccount, EmailAccountDocument } from '../schemas/email-account.schema';
import { CreateEmailAccountDto } from '../dto/create-email-account.dto';
import { UpdateEmailAccountDto } from '../dto/update-email-account.dto';
import { EmailConnectionService } from './email-connection.service';

/**
 * Email Account Service
 * Manages email account CRUD operations and connection testing
 */
@Injectable()
export class EmailAccountService {
  private readonly logger = new Logger(EmailAccountService.name);

  constructor(
    @InjectModel(EmailAccount.name) private emailAccountModel: Model<EmailAccountDocument>,
    private emailConnectionService: EmailConnectionService,
  ) {}

  /**
   * Create a new email account
   */
  async create(createEmailAccountDto: CreateEmailAccountDto): Promise<EmailAccountDocument> {
    try {
      // Check if account already exists
      const existingAccount = await this.emailAccountModel.findOne({
        email: createEmailAccountDto.email,
      });

      if (existingAccount) {
        throw new BadRequestException(`Email account ${createEmailAccountDto.email} already exists`);
      }

      // Test connection before saving
      const testAccount = {
        ...createEmailAccountDto,
        _id: null,
        isActive: true,
        isConnected: false,
        totalEmails: 0,
        syncedEmails: 0,
        useTls: createEmailAccountDto.useTls ?? true,
        useSsl: createEmailAccountDto.useSsl ?? false,
        authMethod: createEmailAccountDto.authMethod ?? 'PLAIN',
      };

      const connectionTest = await this.emailConnectionService.testConnection(testAccount);
      if (!connectionTest) {
        throw new BadRequestException(`Failed to connect to ${createEmailAccountDto.email}. Please check your credentials.`);
      }

      // Create the account
      const emailAccount = new this.emailAccountModel(createEmailAccountDto);
      const savedAccount = await emailAccount.save();

      this.logger.log(`Created email account: ${savedAccount.email}`);
      return savedAccount;

    } catch (error) {
      this.logger.error(`Error creating email account: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get all email accounts
   */
  async findAll(): Promise<EmailAccountDocument[]> {
    return this.emailAccountModel.find().sort({ createdAt: -1 });
  }

  /**
   * Get email account by ID
   */
  async findOne(id: string): Promise<EmailAccountDocument> {
    const account = await this.emailAccountModel.findById(id);
    if (!account) {
      throw new NotFoundException(`Email account with ID ${id} not found`);
    }
    return account;
  }

  /**
   * Get email account by email address
   */
  async findByEmail(email: string): Promise<EmailAccountDocument> {
    const account = await this.emailAccountModel.findOne({ email });
    if (!account) {
      throw new NotFoundException(`Email account ${email} not found`);
    }
    return account;
  }

  /**
   * Update email account
   */
  async update(id: string, updateEmailAccountDto: UpdateEmailAccountDto): Promise<EmailAccountDocument> {
    try {
      const account = await this.findOne(id);

      // If credentials are being updated, test the connection
      if (updateEmailAccountDto.password || updateEmailAccountDto.username) {
        const testAccount = { ...account.toObject(), ...updateEmailAccountDto };
        const connectionTest = await this.emailConnectionService.testConnection(testAccount);
        if (!connectionTest) {
          throw new BadRequestException(`Failed to connect with new credentials. Please check your settings.`);
        }
      }

      const updatedAccount = await this.emailAccountModel.findByIdAndUpdate(
        id,
        updateEmailAccountDto,
        { new: true, runValidators: true }
      );

      if (!updatedAccount) {
        throw new NotFoundException(`Email account with ID ${id} not found`);
      }

      this.logger.log(`Updated email account: ${updatedAccount.email}`);
      return updatedAccount;

    } catch (error) {
      this.logger.error(`Error updating email account: ${error.message}`);
      throw error;
    }
  }

  /**
   * Delete email account
   */
  async remove(id: string): Promise<void> {
    try {
      const account = await this.findOne(id);

      // Disconnect if connected
      if (account.isConnected) {
        await this.emailConnectionService.disconnect(account);
      }

      await this.emailAccountModel.findByIdAndDelete(id);
      this.logger.log(`Deleted email account: ${account.email}`);

    } catch (error) {
      this.logger.error(`Error deleting email account: ${error.message}`);
      throw error;
    }
  }

  /**
   * Test connection to an email account
   */
  async testConnection(id: string): Promise<{ success: boolean; message: string }> {
    try {
      const account = await this.findOne(id);
      const success = await this.emailConnectionService.testConnection(account);
      
      return {
        success,
        message: success 
          ? `Successfully connected to ${account.email}` 
          : `Failed to connect to ${account.email}. Please check your credentials.`,
      };

    } catch (error) {
      this.logger.error(`Connection test error: ${error.message}`);
      return {
        success: false,
        message: `Connection test failed: ${error.message}`,
      };
    }
  }

  /**
   * Connect to an email account
   */
  async connect(id: string): Promise<{ success: boolean; message: string }> {
    try {
      const account = await this.findOne(id);
      
      if (account.isConnected) {
        return {
          success: true,
          message: `Already connected to ${account.email}`,
        };
      }

      const connection = await this.emailConnectionService.getConnection(account);
      const isConnected = connection && connection.state === 'authenticated';

      if (isConnected) {
        account.isConnected = true;
        account.lastError = undefined;
        await account.save();

        return {
          success: true,
          message: `Successfully connected to ${account.email}`,
        };
      } else {
        return {
          success: false,
          message: `Failed to connect to ${account.email}`,
        };
      }

    } catch (error) {
      this.logger.error(`Connection error: ${error.message}`);
      
      // Update account with error
      const account = await this.findOne(id);
      account.isConnected = false;
      account.lastError = error.message;
      await account.save();

      return {
        success: false,
        message: `Connection failed: ${error.message}`,
      };
    }
  }

  /**
   * Disconnect from an email account
   */
  async disconnect(id: string): Promise<{ success: boolean; message: string }> {
    try {
      const account = await this.findOne(id);
      await this.emailConnectionService.disconnect(account);

      account.isConnected = false;
      await account.save();

      return {
        success: true,
        message: `Disconnected from ${account.email}`,
      };

    } catch (error) {
      this.logger.error(`Disconnection error: ${error.message}`);
      return {
        success: false,
        message: `Disconnection failed: ${error.message}`,
      };
    }
  }

  /**
   * Get connection status for an account
   */
  async getConnectionStatus(id: string): Promise<{ connected: boolean; state?: string; lastError?: string }> {
    const account = await this.findOne(id);
    const status = this.emailConnectionService.getConnectionStatus(account);
    
    return {
      ...status,
      lastError: account.lastError,
    };
  }

  /**
   * Get account statistics
   */
  async getAccountStats(id: string): Promise<{
    totalEmails: number;
    syncedEmails: number;
    lastSyncAt?: Date;
    folders: string[];
    connectionStatus: { connected: boolean; state?: string };
  }> {
    const account = await this.findOne(id);
    const connectionStatus = this.emailConnectionService.getConnectionStatus(account);

    return {
      totalEmails: account.totalEmails,
      syncedEmails: account.syncedEmails,
      lastSyncAt: account.lastSyncAt,
      folders: Object.keys(account.folderMapping || {}),
      connectionStatus,
    };
  }

  /**
   * Toggle account active status
   */
  async toggleActive(id: string): Promise<EmailAccountDocument> {
    const account = await this.findOne(id);
    account.isActive = !account.isActive;
    
    // Disconnect if deactivating
    if (!account.isActive && account.isConnected) {
      await this.emailConnectionService.disconnect(account);
      account.isConnected = false;
    }

    await account.save();
    this.logger.log(`${account.isActive ? 'Activated' : 'Deactivated'} email account: ${account.email}`);
    
    return account;
  }

  /**
   * Get accounts by status
   */
  async findByStatus(isActive: boolean): Promise<EmailAccountDocument[]> {
    return this.emailAccountModel.find({ isActive }).sort({ createdAt: -1 });
  }

  /**
   * Get connected accounts
   */
  async findConnected(): Promise<EmailAccountDocument[]> {
    return this.emailAccountModel.find({ isConnected: true, isActive: true });
  }

  /**
   * Bulk update account status
   */
  async bulkUpdateStatus(accountIds: string[], isActive: boolean): Promise<{ updated: number }> {
    try {
      const result = await this.emailAccountModel.updateMany(
        { _id: { $in: accountIds } },
        { isActive }
      );

      this.logger.log(`Bulk updated ${result.modifiedCount} accounts to ${isActive ? 'active' : 'inactive'}`);
      
      return { updated: result.modifiedCount };

    } catch (error) {
      this.logger.error(`Bulk update error: ${error.message}`);
      throw error;
    }
  }
}
