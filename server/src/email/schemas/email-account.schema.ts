import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type EmailAccountDocument = EmailAccount & Document;

/**
 * Email Account Schema
 * Represents an email account configuration for IMAP connection
 */
@Schema({ timestamps: true })
export class EmailAccount {
  @Prop({ required: true, unique: true })
  name: string;

  @Prop({ required: true })
  email: string;

  @Prop({ required: true })
  imapHost: string;

  @Prop({ required: true })
  imapPort: number;

  @Prop({ default: true })
  useTls: boolean;

  @Prop({ default: false })
  useSsl: boolean;

  @Prop({ required: true })
  username: string;

  @Prop({ required: true })
  password: string;

  @Prop({ 
    type: String, 
    enum: ['PLAIN', 'LOGIN', 'OAUTH2'], 
    default: 'PLAIN' 
  })
  authMethod: 'PLAIN' | 'LOGIN' | 'OAUTH2';

  @Prop()
  oauth2Token?: string;

  @Prop()
  oauth2RefreshToken?: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: false })
  isConnected: boolean;

  @Prop()
  lastSyncAt?: Date;

  @Prop()
  lastError?: string;

  @Prop({ default: 0 })
  totalEmails: number;

  @Prop({ default: 0 })
  syncedEmails: number;

  @Prop({ type: Object })
  folderMapping?: Record<string, string>;

  @Prop({ type: Object })
  connectionOptions?: {
    timeout?: number;
    keepalive?: boolean;
    tlsOptions?: any;
  };
}

export const EmailAccountSchema = SchemaFactory.createForClass(EmailAccount);
