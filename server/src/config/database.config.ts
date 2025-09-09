import { registerAs } from '@nestjs/config';

/**
 * Database configuration for MongoDB connection
 * Handles connection settings and options
 */
export default registerAs('database', () => ({
  uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/email-manager?directConnection=true',
  database: process.env.MONGODB_DATABASE || 'email-manager',
  options: {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  },
}));
