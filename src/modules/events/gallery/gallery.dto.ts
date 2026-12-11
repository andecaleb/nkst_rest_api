import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AlbumCreatorType,
  AlbumStatus,
  MediaReportCategory,
  MediaReportStatus,
  MediaVerificationStatus,
  PhotoCategory,
} from '@prisma/client';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAlbumDto {
  @ApiProperty({ example: 'Harvest 2026 Photos' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  eventName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  eventDate?: string;
}

export class UpdateAlbumDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  eventName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  eventDate?: string;
}

export class UpdateAlbumStatusDto {
  @ApiProperty({ enum: AlbumStatus })
  @IsEnum(AlbumStatus)
  status: AlbumStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class UploadPhotoDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  fileUrl: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  caption?: string;

  @ApiProperty({ enum: PhotoCategory, default: PhotoCategory.worship_service })
  @IsEnum(PhotoCategory)
  category: PhotoCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  albumId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  eventName?: string;

  @ApiProperty({
    description: 'Confirm right to share and consent of pictured people',
    example: true,
  })
  @IsBoolean()
  consentConfirmed: boolean;

  @ApiProperty({ default: false })
  @IsBoolean()
  hasMinors: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  parentalConsentConfirmed?: boolean;
}

export class AddVideoLinkDto {
  @ApiProperty({ example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  externalUrl: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  caption?: string;

  @ApiPropertyOptional({ enum: PhotoCategory, default: PhotoCategory.events })
  @IsOptional()
  @IsEnum(PhotoCategory)
  category?: PhotoCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  eventName?: string;
}

export class ReviewPhotoDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  moveToAlbumId?: string;
}

export class VerifyMediaDto {
  @ApiProperty({ enum: MediaVerificationStatus })
  @IsEnum(MediaVerificationStatus)
  verificationStatus: MediaVerificationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class BulkMediaModerationDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  photoIds: string[];

  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class BulkApproveAlbumPendingDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  verifyEligible?: boolean;
}

export class FilterAdminAlbumsDto {
  @ApiPropertyOptional({
    enum: ['all', 'pending_review', 'reviewed', 'blocked', 'reported'],
    default: 'all',
  })
  @IsOptional()
  @IsIn(['all', 'pending_review', 'reviewed', 'blocked', 'reported'])
  view?: 'all' | 'pending_review' | 'reviewed' | 'blocked' | 'reported';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: AlbumStatus })
  @IsOptional()
  @IsEnum(AlbumStatus)
  status?: AlbumStatus;

  @ApiPropertyOptional({ enum: AlbumCreatorType })
  @IsOptional()
  @IsEnum(AlbumCreatorType)
  creatorType?: AlbumCreatorType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ enum: ['title', 'createdAt', 'mediaCount'], default: 'createdAt' })
  @IsOptional()
  @IsIn(['title', 'createdAt', 'mediaCount'])
  sortBy?: 'title' | 'createdAt' | 'mediaCount';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateMediaReportDto {
  @ApiProperty({ enum: MediaReportCategory })
  @IsEnum(MediaReportCategory)
  category: MediaReportCategory;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1500)
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  details?: string;
}

export class ResolveMediaReportDto {
  @ApiProperty({ enum: ['dismiss', 'resolve'] })
  @IsIn(['dismiss', 'resolve'])
  decision: 'dismiss' | 'resolve';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  resolution?: string;

  @ApiPropertyOptional({ enum: AlbumStatus })
  @IsOptional()
  @IsEnum(AlbumStatus)
  albumStatus?: AlbumStatus;
}

export class FilterMediaReportsDto {
  @ApiPropertyOptional({ enum: MediaReportStatus })
  @IsOptional()
  @IsEnum(MediaReportStatus)
  status?: MediaReportStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ReportPhotoDto {
  @ApiProperty({
    enum: ['nudity', 'lewd_content', 'violation', 'safeguarding', 'other'],
  })
  @IsIn(['nudity', 'lewd_content', 'violation', 'safeguarding', 'other'])
  category: 'nudity' | 'lewd_content' | 'violation' | 'safeguarding' | 'other';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detail?: string;
}

export class FlagPhotoDto {
  @ApiProperty({ example: 'Contains inappropriate or lewd content' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}

export class BlockMemberFromGalleryDto {
  @ApiProperty({ example: 'Repeated upload of nudity or abusive photos' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}

export class FilterAdminMemberPhotosDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  memberId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: ['all', 'reported', 'flagged', 'approved', 'pending'] })
  @IsOptional()
  @IsIn(['all', 'reported', 'flagged', 'approved', 'pending'])
  view?: 'all' | 'reported' | 'flagged' | 'approved' | 'pending';
}
