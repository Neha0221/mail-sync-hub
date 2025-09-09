import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';

// Schemas
import { EmailAccount, EmailAccountSchema } from './schemas/email-account.schema';
import { Email, EmailSchema } from './schemas/email.schema';
import { SyncSession, SyncSessionSchema } from './schemas/sync-session.schema';

// Services
import { EmailConnectionService } from './services/email-connection.service';
import { EmailAccountService } from './services/email-account.service';
import { EmailSyncService } from './services/email-sync.service';
import { EmailAnalyticsService } from './services/email-analytics.service';
import { EmailSearchService } from './services/email-search.service';

// Controllers
import { EmailAccountController } from './controllers/email-account.controller';
import { EmailSyncController } from './controllers/email-sync.controller';
import { EmailSearchController } from './controllers/email-search.controller';

/**
 * Email Module
 * Provides email management functionality including IMAP connections,
 * synchronization, analytics, and search capabilities
 */
@Module({
  imports: [
    ConfigModule,
    MongooseModule.forFeature([
      { name: EmailAccount.name, schema: EmailAccountSchema },
      { name: Email.name, schema: EmailSchema },
      { name: SyncSession.name, schema: SyncSessionSchema },
    ]),
  ],
  controllers: [
    EmailAccountController,
    EmailSyncController,
    EmailSearchController,
  ],
  providers: [
    EmailConnectionService,
    EmailAccountService,
    EmailSyncService,
    EmailAnalyticsService,
    EmailSearchService,
  ],
  exports: [
    EmailConnectionService,
    EmailAccountService,
    EmailSyncService,
    EmailAnalyticsService,
    EmailSearchService,
  ],
})
export class EmailModule {}
