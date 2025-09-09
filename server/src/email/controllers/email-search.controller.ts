import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { EmailSearchService } from '../services/email-search.service';
import { SearchRequestDto } from '../dto/search-request.dto';

/**
 * Email Search Controller
 * Handles HTTP requests for email search operations
 */
@Controller('email-search')
export class EmailSearchController {
  constructor(private readonly emailSearchService: EmailSearchService) {}

  /**
   * Search emails with full-text search
   */
  @Post('search')
  async searchEmails(@Body() searchRequest: SearchRequestDto) {
    return this.emailSearchService.searchEmails(searchRequest);
  }

  /**
   * Advanced search with multiple criteria
   */
  @Post('advanced-search')
  async advancedSearch(@Body() criteria: any) {
    return this.emailSearchService.advancedSearch(criteria);
  }

  /**
   * Get search suggestions
   */
  @Get('suggestions')
  async getSearchSuggestions(
    @Query('q') query: string,
    @Query('limit') limit?: number,
  ) {
    return this.emailSearchService.getSearchSuggestions(query, limit);
  }

  /**
   * Get search statistics
   */
  @Get('stats')
  async getSearchStats() {
    return this.emailSearchService.getSearchStats();
  }

  /**
   * Rebuild search index
   */
  @Post('rebuild-index')
  @HttpCode(HttpStatus.OK)
  async rebuildSearchIndex() {
    return this.emailSearchService.rebuildSearchIndex();
  }

  /**
   * Quick search endpoint for simple queries
   */
  @Get('quick')
  async quickSearch(
    @Query('q') query: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const searchRequest: SearchRequestDto = {
      query,
      limit: limit || 20,
      offset: offset || 0,
    };
    return this.emailSearchService.searchEmails(searchRequest);
  }
}
