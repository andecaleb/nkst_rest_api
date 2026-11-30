import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  ALL_POSITION_PERMISSION_KEYS,
  PositionPermissionKey,
} from '../../../common/constants/position-permissions.constant';

export class CreatePositionDto {
  @ApiProperty({ example: 'Senior Pastor', minLength: 2, maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  title: string;

  @ApiProperty({
    example: 'Lead pastor overseeing spiritual leadership and pastoral care.',
    minLength: 5,
    maxLength: 500,
  })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  description: string;

  @ApiPropertyOptional({
    nullable: true,
    example: 1,
    description: 'Maximum holders per branch (>= 1), or null/omitted for unlimited seats',
  })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1)
  maxSeats?: number | null;
}

export class UpdatePositionDto {
  @ApiPropertyOptional({ example: 'Senior Pastor', minLength: 2, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  title?: string;

  @ApiPropertyOptional({ minLength: 5, maxLength: 500 })
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({
    nullable: true,
    example: 2,
    description: 'New seat limit per branch (>= 1) or null for unlimited',
  })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1)
  maxSeats?: number | null;
}

export class AssignPositionDto {
  @ApiProperty({ description: 'UUID of a member belonging to the acting admin branch' })
  @IsUUID()
  memberId: string;
}

export class UpdatePositionPermissionsDto {
  @ApiProperty({
    type: [String],
    enum: ALL_POSITION_PERMISSION_KEYS,
    example: ['members.view', 'members.verify'],
    description: 'Complete list of permission keys granted to this position in this branch',
  })
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_POSITION_PERMISSION_KEYS, { each: true })
  permissions: PositionPermissionKey[];
}
