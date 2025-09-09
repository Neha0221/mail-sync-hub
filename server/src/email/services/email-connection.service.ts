import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Imap = require('imap');
import { EventEmitter } from 'events';
import { EmailAccount } from '../schemas/email-account.schema';

/**
 * Email Connection Service
 * Manages IMAP connections with pooling, authentication, and reconnection logic
 */
@Injectable()
export class EmailConnectionService extends EventEmitter implements OnModuleDestroy {
  private readonly logger = new Logger(EmailConnectionService.name);
  private readonly connections = new Map<string, Imap>();
  private readonly connectionPool = new Map<string, Imap[]>();
  private readonly maxConnectionsPerAccount: number;
  private readonly connectionTimeout: number;
  private readonly reconnectDelay: number;

  constructor(private configService: ConfigService) {
    super();
    this.maxConnectionsPerAccount = this.configService.get('app.email.maxConcurrentConnections', 10);
    this.connectionTimeout = this.configService.get('app.email.connectionTimeout', 30000);
    this.reconnectDelay = this.configService.get('app.email.reconnectDelay', 5000);
  }

  /**
   * Create a new IMAP connection for an email account
   */
  async createConnection(account: EmailAccount): Promise<Imap> {
    const connectionKey = this.getConnectionKey(account);
    
    try {
      // Configure TLS options to handle certificate validation
      const enableTlsValidation = this.configService.get('app.security.enableTlsValidation', false);
      const tlsOptions = {
        rejectUnauthorized: enableTlsValidation, // Use configuration to control certificate validation
        ...account.connectionOptions?.tlsOptions,
      };

      this.logger.debug(`Connecting to ${account.email} with TLS validation: ${enableTlsValidation}`);

      const imap = new Imap({
        user: account.username,
        password: account.password,
        host: account.imapHost,
        port: account.imapPort,
        tls: account.useTls,
        tlsOptions,
        keepalive: account.connectionOptions?.keepalive || true,
        connTimeout: this.connectionTimeout,
        authTimeout: this.connectionTimeout,
      });

      // Set up event handlers
      this.setupConnectionHandlers(imap, account);

      // Connect to the server
      await this.connectImap(imap);
      
      this.connections.set(connectionKey, imap);
      this.logger.log(`Connected to ${account.email} (${account.imapHost})`);
      
      return imap;
    } catch (error) {
      this.logger.error(`Failed to connect to ${account.email}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get or create a connection from the pool
   */
  async getConnection(account: EmailAccount): Promise<Imap> {
    const connectionKey = this.getConnectionKey(account);
    
    // Check if we have an existing active connection
    const existingConnection = this.connections.get(connectionKey);
    if (existingConnection && existingConnection.state === 'authenticated') {
      return existingConnection;
    }

    // Check connection pool
    const pool = this.connectionPool.get(connectionKey) || [];
    const availableConnection = pool.find(conn => conn.state === 'authenticated');
    
    if (availableConnection) {
      return availableConnection;
    }

    // Create new connection if pool is not full
    if (pool.length < this.maxConnectionsPerAccount) {
      const newConnection = await this.createConnection(account);
      pool.push(newConnection);
      this.connectionPool.set(connectionKey, pool);
      return newConnection;
    }

    // Wait for an available connection
    return this.waitForAvailableConnection(account);
  }

  /**
   * Test connection to an email account
   */
  async testConnection(account: EmailAccount): Promise<boolean> {
    try {
      const connection = await this.createConnection(account);
      await this.disconnect(account);
      return true;
    } catch (error) {
      this.logger.error(`Connection test failed for ${account.email}: ${error.message}`);
      return false;
    }
  }

  /**
   * Disconnect from an email account
   */
  async disconnect(account: EmailAccount): Promise<void> {
    const connectionKey = this.getConnectionKey(account);
    const connection = this.connections.get(connectionKey);
    
    if (connection) {
      try {
        connection.end();
        this.connections.delete(connectionKey);
        this.logger.log(`Disconnected from ${account.email}`);
      } catch (error) {
        this.logger.error(`Error disconnecting from ${account.email}: ${error.message}`);
      }
    }

    // Clean up connection pool
    const pool = this.connectionPool.get(connectionKey) || [];
    pool.forEach(conn => {
      try {
        if (conn.state !== 'disconnected') {
          conn.end();
        }
      } catch (error) {
        this.logger.error(`Error closing pooled connection: ${error.message}`);
      }
    });
    this.connectionPool.delete(connectionKey);
  }

  /**
   * Get connection status for an account
   */
  getConnectionStatus(account: EmailAccount): { connected: boolean; state?: string } {
    const connectionKey = this.getConnectionKey(account);
    const connection = this.connections.get(connectionKey);
    
    if (!connection) {
      return { connected: false };
    }

    return {
      connected: connection.state === 'authenticated',
      state: connection.state,
    };
  }

  /**
   * Setup connection event handlers
   */
  private setupConnectionHandlers(imap: Imap, account: EmailAccount): void {
    imap.once('ready', () => {
      this.logger.log(`IMAP connection ready for ${account.email}`);
      this.emit('connected', { account, connection: imap });
    });

    imap.once('error', (err: Error) => {
      this.logger.error(`IMAP error for ${account.email}: ${err.message}`);
      // Prevent unhandled error events by handling them gracefully
      try {
        this.emit('error', { account, error: err });
      } catch (emitError) {
        this.logger.error(`Error emitting error event: ${emitError.message}`);
      }
    });

    imap.once('end', () => {
      this.logger.log(`IMAP connection ended for ${account.email}`);
      this.emit('disconnected', { account });
    });

    imap.on('alert', (message: string) => {
      this.logger.warn(`IMAP alert for ${account.email}: ${message}`);
      this.emit('alert', { account, message });
    });

    // Handle uncaught errors to prevent application crashes
    imap.on('error', (err: Error) => {
      this.logger.error(`Unhandled IMAP error for ${account.email}: ${err.message}`);
    });
  }

  /**
   * Connect to IMAP server with promise wrapper
   */
  private connectImap(imap: Imap): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Connection timeout'));
      }, this.connectionTimeout);

      imap.once('ready', () => {
        clearTimeout(timeout);
        resolve();
      });

      imap.once('error', (err: Error) => {
        clearTimeout(timeout);
        // Provide more specific error messages for common issues
        if (err.message.includes('self-signed certificate')) {
          reject(new Error('TLS certificate validation failed. Please check your connection settings.'));
        } else if (err.message.includes('authentication failed')) {
          reject(new Error('Authentication failed. Please check your email credentials.'));
        } else if (err.message.includes('ECONNREFUSED')) {
          reject(new Error('Connection refused. Please check your IMAP host and port settings.'));
        } else {
          reject(err);
        }
      });

      try {
        imap.connect();
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  /**
   * Wait for an available connection in the pool
   */
  private async waitForAvailableConnection(account: EmailAccount): Promise<Imap> {
    const connectionKey = this.getConnectionKey(account);
    const pool = this.connectionPool.get(connectionKey) || [];
    
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        const availableConnection = pool.find(conn => conn.state === 'authenticated');
        if (availableConnection) {
          clearInterval(checkInterval);
          resolve(availableConnection);
        }
      }, 100);

      // Timeout after 30 seconds
      setTimeout(() => {
        clearInterval(checkInterval);
        reject(new Error('No available connections in pool'));
      }, 30000);
    });
  }

  /**
   * Generate unique connection key for an account
   */
  private getConnectionKey(account: EmailAccount): string {
    return `${account.email}-${account.imapHost}-${account.imapPort}`;
  }

  /**
   * Cleanup all connections on module destroy
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('Cleaning up all email connections...');
    
    for (const [key, connection] of this.connections) {
      try {
        connection.end();
      } catch (error) {
        this.logger.error(`Error closing connection ${key}: ${error.message}`);
      }
    }
    
    this.connections.clear();
    this.connectionPool.clear();
  }
}
