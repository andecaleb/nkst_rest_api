import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EmploymentStatus,
  Gender,
  ProfileVisibility,
  SkillExperienceLevel,
  VerificationPathway,
  VerificationState,
} from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationQueryDto } from '../../../common/utils/pagination.util';

export class FilterMembersDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  churchId?: string;

  @ApiPropertyOptional({ enum: VerificationState })
  @IsOptional()
  @IsEnum(VerificationState)
  verificationState?: VerificationState;

  @ApiPropertyOptional({ enum: VerificationPathway })
  @IsOptional()
  @IsEnum(VerificationPathway)
  verificationPathway?: VerificationPathway;

  @ApiPropertyOptional({ enum: EmploymentStatus })
  @IsOptional()
  @IsEnum(EmploymentStatus)
  employmentStatus?: EmploymentStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  industryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  skillId?: string;
}

export class MemberSkillInputDto {
  @ApiProperty()
  @IsUUID()
  skillId: string;

  @ApiPropertyOptional({ enum: SkillExperienceLevel })
  @IsOptional()
  @IsEnum(SkillExperienceLevel)
  experienceLevel?: SkillExperienceLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(80)
  yearsOfExperience?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  certifications?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  middleName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  surname?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  photoUrl?: string;

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lga?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  residentialLocation?: string;

  @ApiPropertyOptional({ enum: EmploymentStatus })
  @IsOptional()
  @IsEnum(EmploymentStatus)
  employmentStatus?: EmploymentStatus;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  industryIds?: string[];

  @ApiPropertyOptional({ type: [MemberSkillInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MemberSkillInputDto)
  skills?: MemberSkillInputDto[];
}

export class TogglePrivacyDto {
  @ApiProperty({ enum: ProfileVisibility, example: ProfileVisibility.private })
  @IsEnum(ProfileVisibility)
  profileVisibility: ProfileVisibility;
}

export class ChangeChurchDto {
  @ApiProperty({ description: 'New active church UUID (PRO-05)' })
  @IsUUID()
  churchId: string;
}

export class SocialLinkDto {
  @ApiProperty({ example: 'LinkedIn' })
  @IsString()
  @IsNotEmpty()
  label: string;

  @ApiProperty({ example: 'https://linkedin.com/in/terfa-tarka' })
  @IsUrl()
  url: string;
}

export class SuspendMemberDto {
  @ApiProperty({ example: 'Repeated violation of community posting guidelines' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
