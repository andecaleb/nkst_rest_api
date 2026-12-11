import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ProjectDocumentVisibility,
  ProjectProgressStatus,
  ProjectStatus,
} from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProjectDto {
  @ApiPropertyOptional({ description: 'Owning church ID (defaults to user church or validated against Subadmin assignment)' })
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiProperty({ example: 'Main Sanctuary Roof Reconstruction' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  summary: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ example: 'Building' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category: string;

  @ApiProperty({ example: 'Mkar, Gboko, Benue State' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  locationText: string;

  @ApiPropertyOptional({ enum: ProjectProgressStatus, default: ProjectProgressStatus.PLANNED })
  @IsOptional()
  @IsEnum(ProjectProgressStatus)
  progressStatus?: ProjectProgressStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  targetEndDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coverImageUrl?: string;

  @ApiPropertyOptional({ default: 'NGN' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiProperty({ example: 15000000 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  targetAmount: number;
}

export class UpdateProjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  summary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(180)
  locationText?: string;

  @ApiPropertyOptional({ enum: ProjectProgressStatus })
  @IsOptional()
  @IsEnum(ProjectProgressStatus)
  progressStatus?: ProjectProgressStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  targetEndDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coverImageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  targetAmount?: number;
}

export class PublishLocalProjectDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  announceToChurch?: boolean;
}

export class ApproveProjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  announceToEveryone?: boolean;
}

export class RejectProjectDto {
  @ApiProperty({ description: 'Rejection reason (required)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}

export class UnpublishProjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class FilterProjectsDto {
  @ApiPropertyOptional({ enum: ['church', 'global', 'admin'] })
  @IsOptional()
  @IsString()
  scope?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  regionId?: string;

  @ApiPropertyOptional({ enum: ProjectStatus })
  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateContributionDto {
  @ApiProperty({ example: 50000 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  donorName?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  donorConsent?: boolean;

  @ApiProperty({ example: 'Bank Transfer' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  method: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class CreateBudgetItemDto {
  @ApiProperty({ example: 'Roofing sheets & timber' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  label: string;

  @ApiProperty({ example: 4500000 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  plannedAmount: number;

  @ApiPropertyOptional({ example: 1200000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  spentAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

export class AddProjectVideoDto {
  @ApiProperty({ example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })
  @IsUrl()
  url: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  takenAt?: string;
}

export class ReorderProjectMediaDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  orderedMediaIds: string[];
}

export class CreateProjectDocumentDto {
  @ApiProperty({ example: 'Bill of Quantities (Phase 1)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  title: string;

  @ApiPropertyOptional({ enum: ProjectDocumentVisibility, default: ProjectDocumentVisibility.CHURCH })
  @IsOptional()
  @IsEnum(ProjectDocumentVisibility)
  visibility?: ProjectDocumentVisibility;
}

export class CreateProjectUpdateDto {
  @ApiProperty({ example: 'Foundation concrete poured' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  title: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  body: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  broadcastAlert?: boolean;
}

export class AddProjectContactDto {
  @ApiProperty()
  @IsUUID()
  userId: string;

  @ApiProperty({ example: 'Chairman, Building Committee' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  roleLabel: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  showPhone?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  showEmail?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}
