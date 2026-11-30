import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DirectMessageStatus, KeywordSeverity } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/utils/pagination.util';

export class SendDirectMessageDto {
  @ApiProperty({ description: 'Recipient member UUID' })
  @IsUUID()
  recipientId: string;

  @ApiPropertyOptional({ maxLength: 160, example: 'Choir rehearsal update' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  subject?: string;

  @ApiProperty({ minLength: 1, maxLength: 5000, example: 'Hello, please confirm attendance for Saturday.' })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body: string;
}

export class ApproveDirectMessageDto {
  @ApiPropertyOptional({ maxLength: 500, example: 'Reviewed and approved for member inbox.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNote?: string;
}

export class RejectDirectMessageDto {
  @ApiProperty({ minLength: 3, maxLength: 500, example: 'Contains unverified financial solicitation.' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;
}

export class FilterMessagesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by church UUID (Platform Admin)' })
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional({ enum: DirectMessageStatus })
  @IsOptional()
  @IsEnum(DirectMessageStatus)
  status?: DirectMessageStatus;

  @ApiPropertyOptional({ type: Boolean, description: 'Return only keyword-flagged messages' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  flaggedOnly?: boolean;

  @ApiPropertyOptional({ description: 'Search subject or body' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

export class CreateFlaggedKeywordDto {
  @ApiProperty({ example: 'wire transfer', minLength: 2, maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  keyword: string;

  @ApiPropertyOptional({ enum: KeywordSeverity, default: KeywordSeverity.medium })
  @IsOptional()
  @IsEnum(KeywordSeverity)
  severity?: KeywordSeverity;
}

export class UpdateFlaggedKeywordDto {
  @ApiPropertyOptional({ enum: KeywordSeverity })
  @IsOptional()
  @IsEnum(KeywordSeverity)
  severity?: KeywordSeverity;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
