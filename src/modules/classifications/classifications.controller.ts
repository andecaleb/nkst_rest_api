import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ClassificationsService } from './classifications.service';
import {
  CreateIndustryDto,
  CreateSkillDto,
  FilterClassificationsDto,
  FilterSkillsDto,
  UpdateIndustryDto,
  UpdateSkillDto,
} from './dto/classifications.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles.constant';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';

@ApiTags('11 — Classifications (Industries & Skills)')
@Controller('classifications')
export class ClassificationsController {
  constructor(
    private readonly classificationsService: ClassificationsService,
  ) {}

  @ApiBearerAuth()
  @Get('industries')
  @ApiOperation({ summary: 'List centrally managed industries' })
  listIndustries(@Query() query: FilterClassificationsDto) {
    return this.classificationsService.listIndustries(query);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Post('industries')
  @ApiOperation({ summary: 'Create a new industry category (HQ Admin only)' })
  createIndustry(
    @Body() dto: CreateIndustryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.classificationsService.createIndustry(dto, actor);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Patch('industries/:id')
  @ApiOperation({ summary: 'Update or deactivate an industry (HQ Admin only)' })
  updateIndustry(
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: UpdateIndustryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.classificationsService.updateIndustry(id, dto, actor);
  }

  @ApiBearerAuth()
  @Get('skills')
  @ApiOperation({ summary: 'List centrally managed professional and vocational skills' })
  listSkills(@Query() query: FilterSkillsDto) {
    return this.classificationsService.listSkills(query);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Post('skills')
  @ApiOperation({ summary: 'Create a new professional or vocational skill (HQ Admin only)' })
  createSkill(
    @Body() dto: CreateSkillDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.classificationsService.createSkill(dto, actor);
  }

  @ApiBearerAuth()
  @Roles(ROLES.PLATFORM_ADMIN)
  @Patch('skills/:id')
  @ApiOperation({ summary: 'Update or deactivate a skill (HQ Admin only)' })
  updateSkill(
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: UpdateSkillDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.classificationsService.updateSkill(id, dto, actor);
  }
}
