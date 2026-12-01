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
import { JobsService } from './jobs.service';
import {
  BulkJobActionDto,
  CreateAdminVacancyDto,
  CreateMemberJobDto,
  FilterJobsDto,
  PublishJobDto,
  ReviewJobDto,
  UpdateJobDto,
} from './dto/jobs.dto';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';

@ApiTags('12 — Jobs & Vacancies')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @ApiBearerAuth()
  @Get('public')
  @ApiOperation({
    summary:
      'List published active job opportunities visible to the current member (audience-enforced)',
  })
  listPublicJobs(
    @Query() query: FilterJobsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.listPublicJobs(query, actor);
  }

  @ApiBearerAuth()
  @Post('submit')
  @ApiOperation({
    summary: 'Verified member submits a job opportunity for administrative review',
  })
  submitMemberJob(
    @Body() dto: CreateMemberJobDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.submitMemberJob(dto, actor);
  }

  @ApiBearerAuth()
  @Get('admin')
  @ApiOperation({
    summary: 'List all job listings for administrative review and management',
  })
  listAdminJobs(
    @Query() query: FilterJobsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.listAdminJobs(query, actor);
  }

  @ApiBearerAuth()
  @Post('admin')
  @ApiOperation({
    summary: 'Administrator creates a vacancy directly on behalf of an organization',
  })
  createAdminVacancy(
    @Body() dto: CreateAdminVacancyDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.createAdminVacancy(dto, actor);
  }

  @ApiBearerAuth()
  @Post('admin/bulk')
  @ApiOperation({
    summary: 'Perform bulk approve, reject, publish, or archive on selected jobs',
  })
  bulkAction(
    @Body() dto: BulkJobActionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.bulkAction(dto, actor);
  }

  @ApiBearerAuth()
  @Get(':id')
  @ApiOperation({ summary: 'View full job listing details (scope & audience enforced)' })
  getJobById(
    @Param('id', UuidValidationPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.getJobById(id, actor);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({ summary: 'Update a job listing' })
  updateJob(
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: UpdateJobDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.updateJob(id, dto, actor);
  }

  @ApiBearerAuth()
  @Patch(':id/review')
  @ApiOperation({
    summary: 'Approve, reject, or request additional information for a job submission',
  })
  reviewJob(
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: ReviewJobDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.reviewJob(id, dto, actor);
  }

  @ApiBearerAuth()
  @Patch(':id/publish')
  @ApiOperation({ summary: 'Publish an approved job listing with target audience' })
  publishJob(
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: PublishJobDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.publishJob(id, dto, actor);
  }

  @ApiBearerAuth()
  @Patch(':id/archive')
  @ApiOperation({ summary: 'Archive a job listing' })
  archiveJob(
    @Param('id', UuidValidationPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.archiveJob(id, actor);
  }

  @ApiBearerAuth()
  @Patch(':id/withdraw')
  @ApiOperation({ summary: 'Withdraw a job listing' })
  withdrawJob(
    @Param('id', UuidValidationPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.jobsService.withdrawJob(id, actor);
  }
}
