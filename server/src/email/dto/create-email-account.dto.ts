import { IsString, IsNumber, IsBoolean, IsOptional, IsEnum, IsEmail, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for creating a new email account
 */
export class CreateEmailAccountDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  imapHost: string;

  @IsNumber()
  @Type(() => Number)
  @Min(1)
  @Max(65535)
  imapPort: number;

  @IsBoolean()
  @IsOptional()
  useTls?: boolean = true;

  @IsBoolean()
  @IsOptional()
  useSsl?: boolean = false;

  @IsString()
  username: string;

  @IsString()
  password: string;

  @IsEnum(['PLAIN', 'LOGIN', 'OAUTH2'])
  @IsOptional()
  authMethod?: 'PLAIN' | 'LOGIN' | 'OAUTH2' = 'PLAIN';

  @IsString()
  @IsOptional()
  oauth2Token?: string;

  @IsString()
  @IsOptional()
  oauth2RefreshToken?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;

  @IsOptional()
  connectionOptions?: {
    timeout?: number;
    keepalive?: boolean;
    tlsOptions?: any;
  };
}
