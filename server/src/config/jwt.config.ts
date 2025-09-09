import { registerAs } from '@nestjs/config';

/**
 * JWT configuration for authentication
 * Handles token generation and validation settings
 */
export default registerAs('jwt', () => ({
  secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production',
  expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  issuer: 'email-manager',
  audience: 'email-manager-users',
}));
