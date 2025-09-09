import { registerAs } from '@nestjs/config';

/**
 * Application configuration
 * Contains general app settings and email processing parameters
 */
export default registerAs('app', () => ({
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // Email processing configuration
  email: {
    batchSize: parseInt(process.env.EMAIL_BATCH_SIZE || '100', 10),
    processingInterval: parseInt(process.env.EMAIL_PROCESSING_INTERVAL || '5000', 10),
    maxConcurrentConnections: parseInt(process.env.MAX_CONCURRENT_CONNECTIONS || '10', 10),
    connectionTimeout: parseInt(process.env.CONNECTION_TIMEOUT || '30000', 10),
    reconnectDelay: parseInt(process.env.RECONNECT_DELAY || '5000', 10),
  },
  
  // Search configuration
  search: {
    indexName: process.env.SEARCH_INDEX_NAME || 'emails',
    resultsLimit: parseInt(process.env.SEARCH_RESULTS_LIMIT || '50', 10),
  },
  
  // Security configuration
  security: {
    enableTlsValidation: process.env.ENABLE_TLS_VALIDATION === 'true',
    enableOpenRelayCheck: process.env.ENABLE_OPEN_RELAY_CHECK === 'true',
    dnsTimeout: parseInt(process.env.DNS_TIMEOUT || '5000', 10),
  },
}));
