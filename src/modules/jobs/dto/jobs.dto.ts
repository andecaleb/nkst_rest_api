import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  EmploymentType,
  JobApplicationMethodType,
  JobAudience,
  JobListingStatus,
  JobListingType,
} from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class JobApplicationMethodDto {
  @ApiProperty({ enum: JobApplicationMethodType })
  @IsEnum(JobApplicationMethodType)
  methodType: JobApplicationMethodType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  applicationUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  applicationEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  applicationPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  submissionAddress?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  instructions?: string;
}

export class CreateMemberJobDto {
  @ApiProperty({ example: 'Secondary School Mathematics Teacher' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title: string;

  @ApiProperty({ example: 'NKST Secondary School Mkar' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  organization: string;

  @ApiProperty()
  @IsUUID()
  industryId: string;

  @ApiProperty()
  @IsString()
  @MaxLength(5000)
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  qualifications?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  skillIds?: string[];

  @ApiPropertyOptional({ enum: EmploymentType })
  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  lga?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  streetAddress?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  applicationInstructions?: string;

  @ApiPropertyOptional({ type: [JobApplicationMethodDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => JobApplicationMethodDto)
  applicationMethods?: JobApplicationMethodDto[];

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z', nullable: true })
  @IsOptional()
  @IsDateString()
  deadline?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hasContactPerson?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contactName?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contactPosition?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  contactOrganization?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  contactPhone?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  contactEmail?: string | null;
}

export class CreateAdminVacancyDto extends CreateMemberJobDto {
  @ApiPropertyOptional({ enum: JobAudience, default: JobAudience.CHURCH_ONLY })
  @IsOptional()
  @IsEnum(JobAudience)
  audience?: JobAudience;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  publishImmediately?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  saveAsDraft?: boolean;
}

export class UpdateJobDto extends PartialType(CreateAdminVacancyDto) {}

export class ReviewJobDto {
  @ApiProperty({ enum: ['APPROVE', 'REJECT', 'REQUEST_INFORMATION'] })
  @IsIn(['APPROVE', 'REJECT', 'REQUEST_INFORMATION'])
  action: 'APPROVE' | 'REJECT' | 'REQUEST_INFORMATION';

  @ApiPropertyOptional({ enum: JobAudience })
  @IsOptional()
  @IsEnum(JobAudience)
  audience?: JobAudience;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reviewNotes?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  publishImmediately?: boolean;
}

export class PublishJobDto {
  @ApiPropertyOptional({ enum: JobAudience })
  @IsOptional()
  @IsEnum(JobAudience)
  audience?: JobAudience;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;
}

export class BulkJobActionDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  ids: string[];

  @ApiProperty({ enum: ['APPROVE', 'REJECT', 'PUBLISH', 'ARCHIVE'] })
  @IsIn(['APPROVE', 'REJECT', 'PUBLISH', 'ARCHIVE'])
  action: 'APPROVE' | 'REJECT' | 'PUBLISH' | 'ARCHIVE';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reviewNotes?: string;
}

export class FilterJobsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  industryId?: string;

  @ApiPropertyOptional({ enum: JobListingType })
  @IsOptional()
  @IsEnum(JobListingType)
  listingType?: JobListingType;

  @ApiPropertyOptional({ enum: JobAudience })
  @IsOptional()
  @IsEnum(JobAudience)
  audience?: JobAudience;

  @ApiPropertyOptional({ enum: JobListingStatus })
  @IsOptional()
  @IsEnum(JobListingStatus)
  status?: JobListingStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional({
    enum: ['active', 'closing_today', 'closing_soon', 'open_until_filled', 'expired'],
  })
  @IsOptional()
  @IsIn(['active', 'closing_today', 'closing_soon', 'open_until_filled', 'expired'])
  deadlineFilter?: 'active' | 'closing_today' | 'closing_soon' | 'open_until_filled' | 'expired';

  @ApiPropertyOptional({ enum: ['createdAt', 'deadline'], default: 'createdAt' })
  @IsOptional()
  @IsIn(['createdAt', 'deadline'])
  sortBy?: 'createdAt' | 'deadline';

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

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
