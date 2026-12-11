import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AlertPriority, AlertScope, AlertStatus } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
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

export class CreateAlertTypeDto {
  @ApiProperty({ example: 'communion' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  key: string;

  @ApiProperty({ example: 'Holy Communion' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  label: string;

  @ApiProperty({ example: '#6B1D2F' })
  @IsString()
  @IsNotEmpty()
  colorPrimary: string;

  @ApiProperty({ example: '#D4AF37' })
  @IsString()
  @IsNotEmpty()
  colorAccent: string;

  @ApiProperty({ example: 'communion_chalice' })
  @IsString()
  @IsNotEmpty()
  illustrationAsset: string;

  @ApiPropertyOptional({ enum: AlertPriority, default: AlertPriority.NORMAL })
  @IsOptional()
  @IsEnum(AlertPriority)
  defaultPriority?: AlertPriority;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  supportsCountdown?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

export class UpdateAlertTypeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  colorPrimary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  colorAccent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  illustrationAsset?: string;

  @ApiPropertyOptional({ enum: AlertPriority })
  @IsOptional()
  @IsEnum(AlertPriority)
  defaultPriority?: AlertPriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  supportsCountdown?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

export class CreateAlertDto {
  @ApiProperty({ example: 'communion' })
  @IsString()
  @IsNotEmpty()
  typeKey: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  body: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiProperty({ enum: AlertScope })
  @IsEnum(AlertScope)
  scope: AlertScope;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  targetRegionIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  targetChurchIds?: string[];

  @ApiPropertyOptional({ example: 'Makurdi' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  locationTag?: string;

  @ApiPropertyOptional({ enum: AlertPriority })
  @IsOptional()
  @IsEnum(AlertPriority)
  priority?: AlertPriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  eventStartsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startsShowingAt?: string;

  @ApiProperty()
  @IsDateString()
  expiresAt: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  ctaLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  ctaAction?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  linkedProjectId?: string;

  @ApiPropertyOptional({ enum: AlertStatus })
  @IsOptional()
  @IsEnum(AlertStatus)
  status?: AlertStatus;
}

export class UpdateAlertDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  typeKey?: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  title?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  body?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({ enum: AlertScope })
  @IsOptional()
  @IsEnum(AlertScope)
  scope?: AlertScope;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  targetRegionIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  targetChurchIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  locationTag?: string;

  @ApiPropertyOptional({ enum: AlertPriority })
  @IsOptional()
  @IsEnum(AlertPriority)
  priority?: AlertPriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  eventStartsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startsShowingAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  ctaLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  ctaAction?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  linkedProjectId?: string;

  @ApiPropertyOptional({ enum: AlertStatus })
  @IsOptional()
  @IsEnum(AlertStatus)
  status?: AlertStatus;
}

export class FilterAlertsQueryDto {
  @ApiPropertyOptional({ description: 'Cursor alert ID for cursor pagination' })
  @IsOptional()
  @IsString()
  cursor?: string;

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

  @ApiPropertyOptional({ description: 'Filter chip or alert typeKey (all, services, events, security, projects, urgent, communion, ...)' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ enum: AlertScope })
  @IsOptional()
  @IsEnum(AlertScope)
  scope?: AlertScope;

  @ApiPropertyOptional({ enum: AlertStatus })
  @IsOptional()
  @IsEnum(AlertStatus)
  status?: AlertStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  regionId?: string;
}

export class UpdateAlertMutePreferencesDto {
  @ApiProperty({ type: [String], example: ['general', 'event'] })
  @IsArray()
  @IsString({ each: true })
  mutedAlertTypeKeys: string[];
}
