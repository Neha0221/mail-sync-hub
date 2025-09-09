import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Email, EmailDocument } from '../schemas/email.schema';
import { SearchRequestDto } from '../dto/search-request.dto';

/**
 * Email Search Service
 * Provides full-text search functionality for emails with advanced filtering
 */
@Injectable()
export class EmailSearchService {
  private readonly logger = new Logger(EmailSearchService.name);

  constructor(
    @InjectModel(Email.name) private emailModel: Model<EmailDocument>,
  ) {}

  /**
   * Search emails with full-text search and filters
   */
  async searchEmails(searchRequest: SearchRequestDto): Promise<{
    emails: EmailDocument[];
    total: number;
    page: number;
    limit: number;
  }> {
    try {
      const query = this.buildSearchQuery(searchRequest);
      const sort = this.buildSortQuery(searchRequest);
      
      // Get total count
      const total = await this.emailModel.countDocuments(query);
      
      // Get paginated results
      const emails = await this.emailModel
        .find(query)
        .sort(sort)
        .skip(searchRequest.offset || 0)
        .limit(searchRequest.limit || 50)
        .populate('accountId', 'name email')
        .lean();

      return {
        emails,
        total,
        page: Math.floor((searchRequest.offset || 0) / (searchRequest.limit || 50)) + 1,
        limit: searchRequest.limit || 50,
      };

    } catch (error) {
      this.logger.error(`Search error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Advanced search with multiple criteria
   */
  async advancedSearch(criteria: {
    query?: string;
    sender?: string;
    recipient?: string;
    subject?: string;
    dateRange?: { from: Date; to: Date };
    folders?: string[];
    accounts?: string[];
    flags?: string[];
    hasAttachments?: boolean;
    espProvider?: string;
    senderDomain?: string;
    tlsSupported?: boolean;
    isOpenRelay?: boolean;
    timeDeltaRange?: { min: number; max: number };
  }): Promise<EmailDocument[]> {
    try {
      const query: any = {};

      // Text search
      if (criteria.query) {
        query.$text = { $search: criteria.query };
      }

      // Sender filter
      if (criteria.sender) {
        query['from.email'] = { $regex: criteria.sender, $options: 'i' };
      }

      // Recipient filter
      if (criteria.recipient) {
        query.$or = [
          { 'to.email': { $regex: criteria.recipient, $options: 'i' } },
          { 'cc.email': { $regex: criteria.recipient, $options: 'i' } },
          { 'bcc.email': { $regex: criteria.recipient, $options: 'i' } },
        ];
      }

      // Subject filter
      if (criteria.subject) {
        query.subject = { $regex: criteria.subject, $options: 'i' };
      }

      // Date range filter
      if (criteria.dateRange) {
        query.date = {
          $gte: criteria.dateRange.from,
          $lte: criteria.dateRange.to,
        };
      }

      // Folder filter
      if (criteria.folders && criteria.folders.length > 0) {
        query.folder = { $in: criteria.folders };
      }

      // Account filter
      if (criteria.accounts && criteria.accounts.length > 0) {
        query.accountId = { $in: criteria.accounts };
      }

      // Flags filter
      if (criteria.flags && criteria.flags.length > 0) {
        query.flags = { $in: criteria.flags };
      }

      // Attachments filter
      if (criteria.hasAttachments !== undefined) {
        if (criteria.hasAttachments) {
          query.attachments = { $exists: true, $not: { $size: 0 } };
        } else {
          query.$or = [
            { attachments: { $exists: false } },
            { attachments: { $size: 0 } },
          ];
        }
      }

      // ESP provider filter
      if (criteria.espProvider) {
        query['analytics.espProvider'] = criteria.espProvider;
      }

      // Sender domain filter
      if (criteria.senderDomain) {
        query['analytics.senderDomain'] = { $regex: criteria.senderDomain, $options: 'i' };
      }

      // TLS support filter
      if (criteria.tlsSupported !== undefined) {
        query['analytics.tlsSupported'] = criteria.tlsSupported;
      }

      // Open relay filter
      if (criteria.isOpenRelay !== undefined) {
        query['analytics.isOpenRelay'] = criteria.isOpenRelay;
      }

      // Time delta range filter
      if (criteria.timeDeltaRange) {
        query.timeDelta = {
          $gte: criteria.timeDeltaRange.min,
          $lte: criteria.timeDeltaRange.max,
        };
      }

      return this.emailModel
        .find(query)
        .sort({ date: -1 })
        .populate('accountId', 'name email')
        .lean();

    } catch (error) {
      this.logger.error(`Advanced search error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get search suggestions based on query
   */
  async getSearchSuggestions(query: string, limit: number = 10): Promise<{
    senders: string[];
    subjects: string[];
    domains: string[];
    keywords: string[];
  }> {
    try {
      const suggestions = {
        senders: [] as string[],
        subjects: [] as string[],
        domains: [] as string[],
        keywords: [] as string[],
      };

      if (!query || query.length < 2) {
        return suggestions;
      }

      const regex = new RegExp(query, 'i');

      // Get sender suggestions
      const senderAggregation = await this.emailModel.aggregate([
        { $match: { 'from.email': regex } },
        { $group: { _id: '$from.email', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      suggestions.senders = senderAggregation.map(item => item._id);

      // Get subject suggestions
      const subjectAggregation = await this.emailModel.aggregate([
        { $match: { subject: regex } },
        { $group: { _id: '$subject', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      suggestions.subjects = subjectAggregation.map(item => item._id);

      // Get domain suggestions
      const domainAggregation = await this.emailModel.aggregate([
        { $match: { 'analytics.senderDomain': regex } },
        { $group: { _id: '$analytics.senderDomain', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      suggestions.domains = domainAggregation.map(item => item._id);

      // Get keyword suggestions from search index
      const keywordAggregation = await this.emailModel.aggregate([
        { $match: { 'searchIndex.keywords': { $in: [regex] } } },
        { $unwind: '$searchIndex.keywords' },
        { $match: { 'searchIndex.keywords': regex } },
        { $group: { _id: '$searchIndex.keywords', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      suggestions.keywords = keywordAggregation.map(item => item._id);

      return suggestions;

    } catch (error) {
      this.logger.error(`Search suggestions error: ${error.message}`);
      return { senders: [], subjects: [], domains: [], keywords: [] };
    }
  }

  /**
   * Get search statistics
   */
  async getSearchStats(): Promise<{
    totalEmails: number;
    totalAccounts: number;
    totalFolders: number;
    uniqueSenders: number;
    uniqueDomains: number;
    dateRange: { earliest: Date; latest: Date };
  }> {
    try {
      const stats = await this.emailModel.aggregate([
        {
          $group: {
            _id: null,
            totalEmails: { $sum: 1 },
            uniqueSenders: { $addToSet: '$from.email' },
            uniqueDomains: { $addToSet: '$analytics.senderDomain' },
            uniqueAccounts: { $addToSet: '$accountId' },
            uniqueFolders: { $addToSet: '$folder' },
            earliestDate: { $min: '$date' },
            latestDate: { $max: '$date' },
          },
        },
        {
          $project: {
            totalEmails: 1,
            uniqueSenders: { $size: '$uniqueSenders' },
            uniqueDomains: { $size: '$uniqueDomains' },
            totalAccounts: { $size: '$uniqueAccounts' },
            totalFolders: { $size: '$uniqueFolders' },
            dateRange: {
              earliest: '$earliestDate',
              latest: '$latestDate',
            },
          },
        },
      ]);

      return stats[0] || {
        totalEmails: 0,
        totalAccounts: 0,
        totalFolders: 0,
        uniqueSenders: 0,
        uniqueDomains: 0,
        dateRange: { earliest: null, latest: null },
      };

    } catch (error) {
      this.logger.error(`Search stats error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Build MongoDB query from search request
   */
  private buildSearchQuery(searchRequest: SearchRequestDto): any {
    const query: any = {};

    // Text search
    if (searchRequest.query) {
      query.$text = { $search: searchRequest.query };
    }

    // Folder filter
    if (searchRequest.folders && searchRequest.folders.length > 0) {
      query.folder = { $in: searchRequest.folders };
    }

    // Account filter
    if (searchRequest.accounts && searchRequest.accounts.length > 0) {
      query.accountId = { $in: searchRequest.accounts };
    }

    // Date range filter
    if (searchRequest.fromDate || searchRequest.toDate) {
      query.date = {};
      if (searchRequest.fromDate) {
        query.date.$gte = new Date(searchRequest.fromDate);
      }
      if (searchRequest.toDate) {
        query.date.$lte = new Date(searchRequest.toDate);
      }
    }

    // Sender filter
    if (searchRequest.sender) {
      query['from.email'] = { $regex: searchRequest.sender, $options: 'i' };
    }

    // Recipient filter
    if (searchRequest.recipient) {
      query.$or = [
        { 'to.email': { $regex: searchRequest.recipient, $options: 'i' } },
        { 'cc.email': { $regex: searchRequest.recipient, $options: 'i' } },
        { 'bcc.email': { $regex: searchRequest.recipient, $options: 'i' } },
      ];
    }

    // Flags filter
    if (searchRequest.flags && searchRequest.flags.length > 0) {
      query.flags = { $in: searchRequest.flags };
    }

    // Attachments filter
    if (searchRequest.hasAttachments !== undefined) {
      if (searchRequest.hasAttachments) {
        query.attachments = { $exists: true, $not: { $size: 0 } };
      } else {
        query.$or = [
          { attachments: { $exists: false } },
          { attachments: { $size: 0 } },
        ];
      }
    }

    return query;
  }

  /**
   * Build sort query from search request
   */
  private buildSortQuery(searchRequest: SearchRequestDto): any {
    const sort: any = {};

    switch (searchRequest.sortBy) {
      case 'date':
        sort.date = searchRequest.sortOrder === 'asc' ? 1 : -1;
        break;
      case 'subject':
        sort.subject = searchRequest.sortOrder === 'asc' ? 1 : -1;
        break;
      case 'sender':
        sort['from.email'] = searchRequest.sortOrder === 'asc' ? 1 : -1;
        break;
      case 'relevance':
        if (searchRequest.query) {
          sort.score = { $meta: 'textScore' };
        } else {
          sort.date = -1;
        }
        break;
      default:
        sort.date = -1;
    }

    return sort;
  }

  /**
   * Rebuild search index for all emails
   */
  async rebuildSearchIndex(): Promise<{ processed: number; errors: number }> {
    let processed = 0;
    let errors = 0;

    try {
      const batchSize = 1000;
      let skip = 0;
      let hasMore = true;

      while (hasMore) {
        const emails = await this.emailModel
          .find({})
          .skip(skip)
          .limit(batchSize)
          .lean();

        if (emails.length === 0) {
          hasMore = false;
          break;
        }

        for (const email of emails) {
          try {
            const searchIndex = this.createSearchIndex(email);
            await this.emailModel.updateOne(
              { _id: email._id },
              { $set: { searchIndex } }
            );
            processed++;
          } catch (error) {
            this.logger.error(`Error rebuilding index for email ${email._id}: ${error.message}`);
            errors++;
          }
        }

        skip += batchSize;
        this.logger.log(`Processed ${processed} emails, ${errors} errors`);
      }

      this.logger.log(`Search index rebuild completed: ${processed} processed, ${errors} errors`);

    } catch (error) {
      this.logger.error(`Search index rebuild failed: ${error.message}`);
      throw error;
    }

    return { processed, errors };
  }

  /**
   * Create search index for an email
   */
  private createSearchIndex(email: any): any {
    const fullText = [
      email.subject || '',
      email.from?.name || '',
      email.from?.email || '',
      email.textContent || '',
      email.htmlContent || '',
    ].join(' ').toLowerCase();

    return {
      fullText,
      keywords: this.extractKeywords(fullText),
      senderKeywords: this.extractKeywords(email.from?.name || ''),
      subjectKeywords: this.extractKeywords(email.subject || ''),
    };
  }

  /**
   * Extract keywords from text
   */
  private extractKeywords(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 50); // Limit to 50 keywords
  }
}
