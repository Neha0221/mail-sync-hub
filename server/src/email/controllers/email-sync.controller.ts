import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { EmailSyncService } from '../services/email-sync.service';
import { SyncRequestDto } from '../dto/sync-request.dto';

/**
 * Email Sync Controller
 * Handles HTTP requests for email synchronization operations
 */
@Controller('email-sync')
export class EmailSyncController {
  constructor(private readonly emailSyncService: EmailSyncService) {}

  /**
   * Start email synchronization for an account
   */
  @Post('accounts/:accountId/start')
  async startSync(
    @Param('accountId') accountId: string,
    @Body() syncRequest: SyncRequestDto,
  ) {
    return this.emailSyncService.startSync(accountId, syncRequest);
  }

  /**
   * Pause an active sync session
   */
  @Post('sessions/:sessionId/pause')
  @HttpCode(HttpStatus.OK)
  async pauseSync(@Param('sessionId') sessionId: string) {
    await this.emailSyncService.pauseSync(sessionId);
    return { message: 'Sync session paused successfully' };
  }

  /**
   * Resume a paused sync session
   */
  @Post('sessions/:sessionId/resume')
  @HttpCode(HttpStatus.OK)
  async resumeSync(@Param('sessionId') sessionId: string) {
    await this.emailSyncService.resumeSync(sessionId);
    return { message: 'Sync session resumed successfully' };
  }

  /**
   * Cancel an active sync session
   */
  @Post('sessions/:sessionId/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelSync(@Param('sessionId') sessionId: string) {
    await this.emailSyncService.cancelSync(sessionId);
    return { message: 'Sync session cancelled successfully' };
  }

  /**
   * Get sync session status
   */
  @Get('sessions/:sessionId')
  async getSyncStatus(@Param('sessionId') sessionId: string) {
    return this.emailSyncService.getSyncStatus(sessionId);
  }

  /**
   * Get all sync sessions for an account
   */
  @Get('accounts/:accountId/sessions')
  async getAccountSyncSessions(@Param('accountId') accountId: string) {
    return this.emailSyncService.getAccountSyncSessions(accountId);
  }

  /**
   * Get active sync sessions
   */
  @Get('sessions/active')
  async getActiveSyncSessions() {
    // This would return all active sessions across all accounts
    // Implementation depends on your requirements
    return { message: 'Active sync sessions endpoint' };
  }
}
