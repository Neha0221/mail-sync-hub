import { PartialType } from '@nestjs/mapped-types';
import { CreateEmailAccountDto } from './create-email-account.dto';
import { IsOptional, IsBoolean } from 'class-validator';

/**
 * DTO for updating an existing email account
 */
export class UpdateEmailAccountDto extends PartialType(CreateEmailAccountDto) {
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsBoolean()
  @IsOptional()
  isConnected?: boolean;
}
