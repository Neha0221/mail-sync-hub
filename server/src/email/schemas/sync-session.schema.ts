import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type SyncSessionDocument = SyncSession & Document;

/**
 * Sync Session Schema
 * Tracks synchronization sessions for pause/resume functionality
 */
@Schema({ timestamps: true })
export class SyncSession {
  @Prop({ required: true, type: Types.ObjectId, ref: 'EmailAccount' })
  accountId: Types.ObjectId;

  @Prop({ required: true })
  sessionId: string;

  @Prop({ 
    type: String, 
    enum: ['RUNNING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED'], 
    default: 'RUNNING' 
  })
  status: 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

  @Prop({ type: [String] })
  folders: string[];

  @Prop({ type: Object })
  progress: {
    totalFolders: number;
    completedFolders: number;
    currentFolder?: string;
    totalEmails: number;
    processedEmails: number;
    failedEmails: number;
  };

  @Prop()
  startedAt: Date;

  @Prop()
  completedAt?: Date;

  @Prop()
  pausedAt?: Date;

  @Prop()
  resumedAt?: Date;

  @Prop()
  lastProcessedUid?: number;

  @Prop()
  lastProcessedFolder?: string;

  @Prop()
  errorMessage?: string;

  @Prop({ type: Object })
  statistics: {
    emailsProcessed: number;
    emailsSkipped: number;
    emailsFailed: number;
    foldersCreated: number;
    attachmentsProcessed: number;
    averageProcessingTime: number;
  };

  @Prop({ type: Object })
  configuration: {
    batchSize: number;
    includeAttachments: boolean;
    preserveFlags: boolean;
    skipDuplicates: boolean;
  };
}

export const SyncSessionSchema = SchemaFactory.createForClass(SyncSession);

// Create indexes
SyncSessionSchema.index({ accountId: 1, status: 1 });
SyncSessionSchema.index({ sessionId: 1 }, { unique: true });
SyncSessionSchema.index({ startedAt: 1 });
