import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as dns from 'dns';
import * as tls from 'tls';
import { promisify } from 'util';

const dnsResolve = promisify(dns.resolve);
const dnsResolveMx = promisify(dns.resolveMx);

/**
 * Email Analytics Service
 * Processes emails to extract analytics data including sender analysis, ESP detection, and security checks
 */
@Injectable()
export class EmailAnalyticsService {
  private readonly logger = new Logger(EmailAnalyticsService.name);
  private readonly dnsTimeout: number;
  private readonly enableTlsValidation: boolean;
  private readonly enableOpenRelayCheck: boolean;

  // Common ESP providers and their patterns
  private readonly espProviders = {
    'gmail.com': 'Google Gmail',
    'googlemail.com': 'Google Gmail',
    'outlook.com': 'Microsoft Outlook',
    'hotmail.com': 'Microsoft Outlook',
    'live.com': 'Microsoft Outlook',
    'yahoo.com': 'Yahoo Mail',
    'ymail.com': 'Yahoo Mail',
    'rocketmail.com': 'Yahoo Mail',
    'aol.com': 'AOL Mail',
    'icloud.com': 'Apple iCloud',
    'me.com': 'Apple iCloud',
    'mac.com': 'Apple iCloud',
    'amazon.com': 'Amazon SES',
    'sendgrid.net': 'SendGrid',
    'mailgun.org': 'Mailgun',
    'mailgun.com': 'Mailgun',
    'mandrillapp.com': 'Mailchimp Mandrill',
    'mailchimp.com': 'Mailchimp',
    'constantcontact.com': 'Constant Contact',
    'campaign-archive.com': 'Campaign Monitor',
    'postmarkapp.com': 'Postmark',
    'sparkpostmail.com': 'SparkPost',
    'mailjet.com': 'Mailjet',
    'sendinblue.com': 'Sendinblue',
    'elasticemail.com': 'Elastic Email',
    'pepipost.com': 'Pepipost',
    'socketlabs.com': 'SocketLabs',
  };

  constructor(private configService: ConfigService) {
    this.dnsTimeout = this.configService.get('app.security.dnsTimeout', 5000);
    this.enableTlsValidation = this.configService.get('app.security.enableTlsValidation', true);
    this.enableOpenRelayCheck = this.configService.get('app.security.enableOpenRelayCheck', true);
  }

  /**
   * Process email analytics for a given email
   */
  async processEmailAnalytics(emailData: any): Promise<any> {
    const analytics = {
      senderDomain: '',
      espProvider: null as string | null,
      sendingServer: '',
      isOpenRelay: false,
      tlsSupported: false,
      tlsValid: false,
      tlsVersion: undefined as string | undefined,
      certificateInfo: null as any,
    };

    try {
      // Extract sender domain
      analytics.senderDomain = this.extractSenderDomain(emailData.from?.email);
      
      if (!analytics.senderDomain) {
        return analytics;
      }

      // Detect ESP provider
      analytics.espProvider = this.detectESPProvider(analytics.senderDomain);

      // Get sending server information
      analytics.sendingServer = await this.getSendingServer(analytics.senderDomain);

      // Calculate time delta
      const timeDelta = this.calculateTimeDelta(emailData.date, emailData.receivedDate);
      emailData.timeDelta = timeDelta;

      // Perform security checks if enabled
      if (this.enableTlsValidation) {
        const tlsInfo = await this.checkTLSSupport(analytics.sendingServer);
        analytics.tlsSupported = tlsInfo.supported;
        analytics.tlsValid = tlsInfo.valid;
        analytics.tlsVersion = tlsInfo.version;
        analytics.certificateInfo = tlsInfo.certificate;
      }

      if (this.enableOpenRelayCheck) {
        analytics.isOpenRelay = await this.checkOpenRelay(analytics.sendingServer);
      }

      this.logger.debug(`Analytics processed for ${emailData.from?.email}: ${JSON.stringify(analytics)}`);
      
    } catch (error) {
      this.logger.error(`Error processing analytics for ${emailData.from?.email}: ${error.message}`);
    }

    return analytics;
  }

  /**
   * Extract sender domain from email address
   */
  private extractSenderDomain(email: string): string {
    if (!email) return '';
    
    const domainMatch = email.match(/@(.+)$/);
    return domainMatch ? domainMatch[1].toLowerCase() : '';
  }

  /**
   * Detect ESP provider based on domain patterns
   */
  private detectESPProvider(domain: string): string | null {
    // Direct domain match
    if (this.espProviders[domain]) {
      return this.espProviders[domain];
    }

    // Check for subdomain patterns
    for (const [espDomain, provider] of Object.entries(this.espProviders)) {
      if (domain.endsWith('.' + espDomain)) {
        return provider;
      }
    }

    // Check for common ESP patterns
    const espPatterns = [
      { pattern: /^.*\.sendgrid\.net$/, provider: 'SendGrid' },
      { pattern: /^.*\.mailgun\.(org|com)$/, provider: 'Mailgun' },
      { pattern: /^.*\.mandrillapp\.com$/, provider: 'Mailchimp Mandrill' },
      { pattern: /^.*\.mailchimp\.com$/, provider: 'Mailchimp' },
      { pattern: /^.*\.postmarkapp\.com$/, provider: 'Postmark' },
      { pattern: /^.*\.sparkpostmail\.com$/, provider: 'SparkPost' },
      { pattern: /^.*\.mailjet\.com$/, provider: 'Mailjet' },
      { pattern: /^.*\.sendinblue\.com$/, provider: 'Sendinblue' },
      { pattern: /^.*\.elasticemail\.com$/, provider: 'Elastic Email' },
      { pattern: /^.*\.pepipost\.com$/, provider: 'Pepipost' },
      { pattern: /^.*\.socketlabs\.com$/, provider: 'SocketLabs' },
    ];

    for (const { pattern, provider } of espPatterns) {
      if (pattern.test(domain)) {
        return provider;
      }
    }

    return null;
  }

  /**
   * Get sending server information via DNS MX lookup
   */
  private async getSendingServer(domain: string): Promise<string> {
    try {
      const mxRecords = await this.dnsResolveWithTimeout(domain, 'MX');
      
      if (mxRecords && mxRecords.length > 0) {
        // Sort by priority and return the highest priority (lowest number) MX record
        const sortedMx = mxRecords.sort((a, b) => a.priority - b.priority);
        return sortedMx[0].exchange;
      }

      // Fallback to A record if no MX records
      const aRecords = await this.dnsResolveWithTimeout(domain, 'A');
      if (aRecords && aRecords.length > 0) {
        return aRecords[0];
      }

      return '';
    } catch (error) {
      this.logger.error(`DNS lookup failed for ${domain}: ${error.message}`);
      return '';
    }
  }

  /**
   * DNS resolve with timeout
   */
  private async dnsResolveWithTimeout(domain: string, type: string): Promise<any> {
    return Promise.race([
      type === 'MX' ? dnsResolveMx(domain) : dnsResolve(domain, type),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('DNS timeout')), this.dnsTimeout)
      ),
    ]);
  }

  /**
   * Calculate time delta between sent and received dates
   */
  private calculateTimeDelta(sentDate: Date, receivedDate: Date): number | null {
    if (!sentDate || !receivedDate) {
      return null;
    }

    const sent = new Date(sentDate);
    const received = new Date(receivedDate);
    
    if (isNaN(sent.getTime()) || isNaN(received.getTime())) {
      return null;
    }

    // Return difference in milliseconds
    return received.getTime() - sent.getTime();
  }

  /**
   * Check TLS support and certificate validity
   */
  private async checkTLSSupport(server: string): Promise<{
    supported: boolean;
    valid: boolean;
    version: string | undefined;
    certificate: any;
  }> {
    const result = {
      supported: false,
      valid: false,
      version: undefined as string | undefined,
      certificate: null as any,
    };

    if (!server) {
      return result;
    }

    try {
      const net = require('net');
      const socket = new tls.TLSSocket(new net.Socket());
      
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          socket.destroy();
          reject(new Error('TLS connection timeout'));
        }, this.dnsTimeout);

        socket.connect(25, server, () => {
          clearTimeout(timeout);
          resolve(true);
        });

        socket.on('error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });

        socket.on('secureConnect', () => {
          clearTimeout(timeout);
          result.supported = true;
          result.valid = socket.authorized;
          result.version = socket.getProtocol() || undefined;
          
          const cert = socket.getPeerCertificate();
          if (cert) {
            result.certificate = {
              issuer: cert.issuer,
              subject: cert.subject,
              validFrom: cert.valid_from,
              validTo: cert.valid_to,
            } as any;
          }
          
          socket.destroy();
          resolve(true);
        });
      });

    } catch (error) {
      this.logger.debug(`TLS check failed for ${server}: ${error.message}`);
    }

    return result;
  }

  /**
   * Check if server is an open relay
   */
  private async checkOpenRelay(server: string): Promise<boolean> {
    if (!server) {
      return false;
    }

    try {
      // This is a simplified check - in production, you'd want more sophisticated testing
      const net = require('net');
      const socket = new tls.TLSSocket(new net.Socket());
      
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          socket.destroy();
          resolve(false);
        }, this.dnsTimeout);

        socket.connect(25, server, () => {
          clearTimeout(timeout);
          
          let response = '';
          socket.on('data', (data) => {
            response += data.toString();
            
            // Check for common open relay indicators
            if (response.includes('220') && response.includes('ESMTP')) {
              // Send EHLO command
              socket.write('EHLO test.com\r\n');
            } else if (response.includes('250') && response.includes('EHLO')) {
              // Try to send mail without authentication
              socket.write('MAIL FROM:<test@example.com>\r\n');
            } else if (response.includes('250') && response.includes('MAIL FROM')) {
              // If we get here without authentication, it might be an open relay
              socket.destroy();
              resolve(true);
            } else if (response.includes('550') || response.includes('553')) {
              // Server rejected the command - not an open relay
              socket.destroy();
              resolve(false);
            }
          });

          socket.on('error', () => {
            clearTimeout(timeout);
            resolve(false);
          });

          socket.on('close', () => {
            clearTimeout(timeout);
            resolve(false);
          });
        });

        socket.on('error', () => {
          clearTimeout(timeout);
          resolve(false);
        });
      });

    } catch (error) {
      this.logger.debug(`Open relay check failed for ${server}: ${error.message}`);
      return false;
    }
  }

  /**
   * Get analytics summary for an account
   */
  async getAccountAnalytics(accountId: string): Promise<any> {
    // This would typically query the database for aggregated analytics
    // For now, return a placeholder structure
    return {
      totalEmails: 0,
      uniqueSenders: 0,
      topSenders: [],
      espDistribution: {},
      securitySummary: {
        tlsSupported: 0,
        tlsValid: 0,
        openRelays: 0,
      },
      timeDeltaStats: {
        average: 0,
        median: 0,
        min: 0,
        max: 0,
      },
    };
  }

  /**
   * Get analytics for a specific domain
   */
  async getDomainAnalytics(domain: string): Promise<any> {
    // This would query the database for domain-specific analytics
    return {
      domain,
      totalEmails: 0,
      espProvider: this.detectESPProvider(domain),
      sendingServer: await this.getSendingServer(domain),
      securityInfo: await this.checkTLSSupport(await this.getSendingServer(domain)),
      isOpenRelay: await this.checkOpenRelay(await this.getSendingServer(domain)),
    };
  }
}
