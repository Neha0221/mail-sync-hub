import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  Query,
  UseGuards,
} from '@nestjs/common';
import { EmailAccountService } from '../services/email-account.service';
import { CreateEmailAccountDto } from '../dto/create-email-account.dto';
import { UpdateEmailAccountDto } from '../dto/update-email-account.dto';

/**
 * Email Account Controller
 * Handles HTTP requests for email account management
 */
@Controller('email-accounts')
export class EmailAccountController {
  constructor(private readonly emailAccountService: EmailAccountService) {}

  /**
   * Create a new email account
   */
  @Post()
  async create(@Body() createEmailAccountDto: CreateEmailAccountDto) {
    return this.emailAccountService.create(createEmailAccountDto);
  }

  /**
   * Get all email accounts
   */
  @Get()
  async findAll(@Query('status') status?: string) {
    if (status === 'active') {
      return this.emailAccountService.findByStatus(true);
    } else if (status === 'inactive') {
      return this.emailAccountService.findByStatus(false);
    } else if (status === 'connected') {
      return this.emailAccountService.findConnected();
    }
    return this.emailAccountService.findAll();
  }

  /**
   * Get email account by ID
   */
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.emailAccountService.findOne(id);
  }

  /**
   * Get account statistics
   */
  @Get(':id/stats')
  async getStats(@Param('id') id: string) {
    return this.emailAccountService.getAccountStats(id);
  }

  /**
   * Get connection status
   */
  @Get(':id/connection-status')
  async getConnectionStatus(@Param('id') id: string) {
    return this.emailAccountService.getConnectionStatus(id);
  }

  /**
   * Update email account
   */
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateEmailAccountDto: UpdateEmailAccountDto,
  ) {
    return this.emailAccountService.update(id, updateEmailAccountDto);
  }

  /**
   * Delete email account
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string) {
    await this.emailAccountService.remove(id);
  }

  /**
   * Test connection to email account
   */
  @Post(':id/test-connection')
  async testConnection(@Param('id') id: string) {
    return this.emailAccountService.testConnection(id);
  }

  /**
   * Connect to email account
   */
  @Post(':id/connect')
  async connect(@Param('id') id: string) {
    return this.emailAccountService.connect(id);
  }

  /**
   * Disconnect from email account
   */
  @Post(':id/disconnect')
  async disconnect(@Param('id') id: string) {
    return this.emailAccountService.disconnect(id);
  }

  /**
   * Toggle account active status
   */
  @Patch(':id/toggle-active')
  async toggleActive(@Param('id') id: string) {
    return this.emailAccountService.toggleActive(id);
  }

  /**
   * Bulk update account status
   */
  @Patch('bulk/status')
  async bulkUpdateStatus(
    @Body() body: { accountIds: string[]; isActive: boolean },
  ) {
    return this.emailAccountService.bulkUpdateStatus(body.accountIds, body.isActive);
  }
}
