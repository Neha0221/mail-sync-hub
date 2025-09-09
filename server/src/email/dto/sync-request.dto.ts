import { IsOptional, IsBoolean, IsArray, IsString, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for email synchronization requests
 */
export class SyncRequestDto {
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  folders?: string[];

  @IsBoolean()
  @IsOptional()
  includeAttachments?: boolean = true;

  @IsBoolean()
  @IsOptional()
  preserveFlags?: boolean = true;

  @IsBoolean()
  @IsOptional()
  skipDuplicates?: boolean = true;

  @IsNumber()
  @Type(() => Number)
  @Min(1)
  @Max(1000)
  @IsOptional()
  batchSize?: number = 100;

  @IsBoolean()
  @IsOptional()
  forceFullSync?: boolean = false;

  @IsString()
  @IsOptional()
  fromDate?: string; // ISO date string

  @IsString()
  @IsOptional()
  toDate?: string; // ISO date string
}
