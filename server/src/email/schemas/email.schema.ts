import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type EmailDocument = Email & Document;

/**
 * Email Schema
 * Represents a single email message with all metadata and content
 */
@Schema({ timestamps: true })
export class Email {
  @Prop({ required: true, type: Types.ObjectId, ref: 'EmailAccount' })
  accountId: Types.ObjectId;

  @Prop({ required: true })
  messageId: string;

  @Prop({ required: true })
  uid: number;

  @Prop({ required: true })
  folder: string;

  @Prop({ required: true })
  subject: string;

  @Prop({ 
    required: true,
    type: {
      name: { type: String, required: false },
      email: { type: String, required: true }
    }
  })
  from: {
    name?: string;
    email: string;
  };

  @Prop({ 
    type: [{
      name: { type: String, required: false },
      email: { type: String, required: true }
    }]
  })
  to: Array<{ name?: string; email: string }>;

  @Prop({ 
    type: [{
      name: { type: String, required: false },
      email: { type: String, required: true }
    }]
  })
  cc?: Array<{ name?: string; email: string }>;

  @Prop({ 
    type: [{
      name: { type: String, required: false },
      email: { type: String, required: true }
    }]
  })
  bcc?: Array<{ name?: string; email: string }>;

  @Prop({ required: true })
  date: Date;

  @Prop({ required: true })
  receivedDate: Date;

  @Prop()
  timeDelta?: number; // Time difference between sent and received

  @Prop({ type: String })
  contentType: string;

  @Prop()
  textContent?: string;

  @Prop()
  htmlContent?: string;

  @Prop({ 
    type: [{
      filename: { type: String, required: true },
      contentType: { type: String, required: true },
      size: { type: Number, required: true },
      data: { type: Buffer, required: true }
    }]
  })
  attachments?: Array<{
    filename: string;
    contentType: string;
    size: number;
    data: Buffer;
  }>;

  @Prop({ type: [String] })
  flags: string[]; // Read, Answered, Flagged, Deleted, Draft

  @Prop({ type: Object })
  headers: Record<string, any>;

  @Prop({ 
    type: {
      senderDomain: { type: String, required: true },
      espProvider: { type: String, required: false },
      sendingServer: { type: String, required: true },
      isOpenRelay: { type: Boolean, required: true },
      tlsSupported: { type: Boolean, required: true },
      tlsValid: { type: Boolean, required: true },
      tlsVersion: { type: String, required: false },
      certificateInfo: {
        type: {
          issuer: { type: String, required: false },
          subject: { type: String, required: false },
          validFrom: { type: Date, required: false },
          validTo: { type: Date, required: false }
        },
        required: false
      }
    }
  })
  analytics: {
    senderDomain: string;
    espProvider?: string;
    sendingServer: string;
    isOpenRelay: boolean;
    tlsSupported: boolean;
    tlsValid: boolean;
    tlsVersion?: string;
    certificateInfo?: {
      issuer?: string;
      subject?: string;
      validFrom?: Date;
      validTo?: Date;
    };
  };

  @Prop({ 
    type: {
      fullText: { type: String, required: true },
      keywords: [{ type: String }],
      senderKeywords: [{ type: String }],
      subjectKeywords: [{ type: String }]
    }
  })
  searchIndex: {
    fullText: string;
    keywords: string[];
    senderKeywords: string[];
    subjectKeywords: string[];
  };

  @Prop({ default: false })
  isProcessed: boolean;

  @Prop()
  processedAt?: Date;

  @Prop({ default: 0 })
  size: number;

  @Prop()
  inReplyTo?: string;

  @Prop({ type: [String] })
  references?: string[];
}

export const EmailSchema = SchemaFactory.createForClass(Email);

// Create indexes for better performance
EmailSchema.index({ accountId: 1, uid: 1 }, { unique: true });
EmailSchema.index({ accountId: 1, folder: 1 });
EmailSchema.index({ 'from.email': 1 });
EmailSchema.index({ date: 1 });
EmailSchema.index({ 'analytics.senderDomain': 1 });
EmailSchema.index({ 'searchIndex.fullText': 'text' });
EmailSchema.index({ 'searchIndex.keywords': 1 });
