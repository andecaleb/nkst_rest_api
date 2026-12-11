import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles.constant';
import { UuidValidationPipe } from '../../common/pipes/uuid-validation.pipe';
import {
  AddProjectContactDto,
  AddProjectVideoDto,
  ApproveProjectDto,
  CreateBudgetItemDto,
  CreateContributionDto,
  CreateProjectDocumentDto,
  CreateProjectDto,
  CreateProjectUpdateDto,
  FilterProjectsDto,
  PublishLocalProjectDto,
  RejectProjectDto,
  ReorderProjectMediaDto,
  UnpublishProjectDto,
  UpdateProjectDto,
} from './projects.dto';
import {
  PROJECT_DOC_MAX_BYTES,
  PROJECT_IMAGE_MAX_BYTES,
  PROJECT_STORAGE_ROOT,
  ProjectsService,
} from './projects.service';

@ApiTags('14 — Projects (Member)')
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Public()
  @Get('files/:filename')
  @ApiOperation({ summary: 'Serve stored project gallery images or documents' })
  serveFile(
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const safeName = path.basename(filename || '');
    if (!safeName || safeName !== filename) {
      throw new BadRequestException('Invalid file path');
    }
    const fullPath = path.join(PROJECT_STORAGE_ROOT, safeName);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ message: 'File not found' });
      return;
    }
    res.sendFile(fullPath);
  }

  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'List projects visible to the member (scope=church or global)' })
  listProjects(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: FilterProjectsDto,
  ) {
    return this.projectsService.listProjects(user, query);
  }

  @ApiBearerAuth()
  @Get(':id')
  @ApiOperation({ summary: 'Get project detail (server visibility filter enforced)' })
  getProjectDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.projectsService.getProjectDetail(user, id);
  }
}

@ApiTags('14 — Projects (Admin & Review Queue)')
@ApiBearerAuth()
@Controller('admin')
export class AdminProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get('review-queue')
  @Roles(ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Superadmin review queue of PENDING_REVIEW projects' })
  listReviewQueue(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: FilterProjectsDto,
  ) {
    return this.projectsService.listReviewQueue(actor, query);
  }

  @Get('projects')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Admin list of projects (all for Superadmin; own churches for Subadmin)' })
  listAdminProjects(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: FilterProjectsDto,
  ) {
    return this.projectsService.listProjects(actor, {
      ...query,
      scope: actor.isPlatformAdmin ? query.scope : 'church',
    });
  }

  @Post('projects')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Create a new project in DRAFT status' })
  createProject(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projectsService.createProject(actor, dto);
  }

  @Patch('projects/:id')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Update project (material edits on APPROVED_GLOBAL return to PENDING_REVIEW)' })
  updateProject(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.updateProject(actor, id, dto);
  }

  @Post('projects/:id/publish-local')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Publish project to owning church members (LOCAL)' })
  publishLocal(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: PublishLocalProjectDto,
  ) {
    return this.projectsService.publishLocal(actor, id, dto ?? {});
  }

  @Post('projects/:id/submit-global')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Submit church project for Superadmin global approval (PENDING_REVIEW)' })
  submitGlobal(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.projectsService.submitForGlobalReview(actor, id);
  }

  @Post('projects/:id/withdraw-submission')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Withdraw PENDING_REVIEW project back to LOCAL' })
  withdrawSubmission(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
  ) {
    return this.projectsService.withdrawSubmission(actor, id);
  }

  @Post('projects/:id/approve')
  @Roles(ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Approve project for everyone in NKST (Superadmin only)' })
  approveProject(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: ApproveProjectDto,
  ) {
    return this.projectsService.approveProject(actor, id, dto ?? {});
  }

  @Post('projects/:id/reject')
  @Roles(ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Reject project with required reason (Superadmin only)' })
  rejectProject(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: RejectProjectDto,
  ) {
    return this.projectsService.rejectProject(actor, id, dto);
  }

  @Post('projects/:id/unpublish')
  @Roles(ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Withdraw APPROVED_GLOBAL project to UNPUBLISHED (Superadmin only)' })
  unpublishProject(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: UnpublishProjectDto,
  ) {
    return this.projectsService.unpublishProject(actor, id, dto ?? {});
  }

  @Post('projects/:id/contributions')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Record a manual project contribution' })
  recordContribution(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: CreateContributionDto,
  ) {
    return this.projectsService.recordContribution(actor, id, dto);
  }

  @Delete('projects/:id/contributions/:contributionId')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Delete a recorded project contribution' })
  deleteContribution(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Param('contributionId', UuidValidationPipe) contributionId: string,
  ) {
    return this.projectsService.deleteContribution(actor, id, contributionId);
  }

  @Post('projects/:id/budget-items')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Add an optional budget line item to a project' })
  addBudgetItem(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: CreateBudgetItemDto,
  ) {
    return this.projectsService.addBudgetItem(actor, id, dto);
  }

  @Post('projects/:id/media')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: PROJECT_IMAGE_MAX_BYTES },
    }),
  )
  @ApiOperation({ summary: 'Upload project gallery image (max 5 MB, max 30 per project)' })
  uploadProjectImage(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @UploadedFile() file: { originalname: string; mimetype: string; buffer: Buffer },
    @Body() body: { caption?: string; makeCover?: string | boolean },
  ) {
    return this.projectsService.uploadProjectImage(
      actor,
      id,
      file,
      body?.caption,
      body?.makeCover === 'true' || body?.makeCover === true,
    );
  }

  @Post('projects/:id/videos')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Attach video URL to project gallery' })
  addProjectVideo(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: AddProjectVideoDto,
  ) {
    return this.projectsService.addProjectVideo(actor, id, dto);
  }

  @Patch('projects/:id/media/reorder')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Reorder project gallery media items' })
  reorderProjectMedia(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: ReorderProjectMediaDto,
  ) {
    return this.projectsService.reorderProjectMedia(actor, id, dto);
  }

  @Delete('projects/:id/media/:mediaId')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Delete project gallery media item' })
  deleteProjectMedia(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Param('mediaId', UuidValidationPipe) mediaId: string,
  ) {
    return this.projectsService.deleteProjectMedia(actor, id, mediaId);
  }

  @Post('projects/:id/documents')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: PROJECT_DOC_MAX_BYTES },
    }),
  )
  @ApiOperation({ summary: 'Upload project document (PDF, DOCX, XLSX, JPG, PNG; max 10 MB)' })
  uploadProjectDocument(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @UploadedFile()
    file: { originalname: string; mimetype: string; buffer: Buffer; size: number },
    @Body() dto: CreateProjectDocumentDto,
  ) {
    return this.projectsService.uploadProjectDocument(actor, id, file, dto);
  }

  @Delete('projects/:id/documents/:documentId')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Delete project document' })
  deleteProjectDocument(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Param('documentId', UuidValidationPipe) documentId: string,
  ) {
    return this.projectsService.deleteProjectDocument(actor, id, documentId);
  }

  @Post('projects/:id/updates')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Post timeline update (non-material; optional project alert)' })
  createProjectUpdate(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: CreateProjectUpdateDto,
  ) {
    return this.projectsService.createProjectUpdate(actor, id, dto);
  }

  @Post('projects/:id/contacts')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Add an existing member as project contact person' })
  addProjectContact(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Body() dto: AddProjectContactDto,
  ) {
    return this.projectsService.addProjectContact(actor, id, dto);
  }

  @Delete('projects/:id/contacts/:contactId')
  @Roles(ROLES.CHURCH_ADMIN, ROLES.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Remove contact person from project' })
  deleteProjectContact(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', UuidValidationPipe) id: string,
    @Param('contactId', UuidValidationPipe) contactId: string,
  ) {
    return this.projectsService.deleteProjectContact(actor, id, contactId);
  }
}
