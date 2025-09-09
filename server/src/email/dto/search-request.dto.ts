import { IsOptional, IsString, IsNumber, IsArray, IsBoolean, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for email search requests
 */
export class SearchRequestDto {
  @IsString()
  query: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  folders?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  accounts?: string[];

  @IsString()
  @IsOptional()
  fromDate?: string; // ISO date string

  @IsString()
  @IsOptional()
  toDate?: string; // ISO date string

  @IsString()
  @IsOptional()
  sender?: string;

  @IsString()
  @IsOptional()
  recipient?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  flags?: string[];

  @IsBoolean()
  @IsOptional()
  hasAttachments?: boolean;

  @IsNumber()
  @Type(() => Number)
  @Min(1)
  @Max(1000)
  @IsOptional()
  limit?: number = 50;

  @IsNumber()
  @Type(() => Number)
  @Min(0)
  @IsOptional()
  offset?: number = 0;

  @IsString()
  @IsOptional()
  sortBy?: 'date' | 'subject' | 'sender' | 'relevance' = 'relevance';

  @IsString()
  @IsOptional()
  sortOrder?: 'asc' | 'desc' = 'desc';
}
