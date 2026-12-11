import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AlertScope,
  ProjectDocumentVisibility,
  ProjectMediaType,
  ProjectProgressStatus,
  ProjectStatus,
} from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { serializeMemberCard } from '../../common/utils/privacy.util';
import { validateJpegOrPngImage } from '../events/gallery/media-processor.util';
import { AlertsService } from '../alerts/alerts.service';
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

export const PROJECT_MEDIA_MAX_COUNT = 30;
export const PROJECT_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const PROJECT_DOC_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export const PROJECT_STORAGE_ROOT = path.resolve(
  process.env.MEDIA_STORAGE_DIR || path.join(process.cwd(), 'storage'),
  'projects',
);

const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.xlsx',
  '.jpg',
  '.jpeg',
  '.png',
]);

const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/octet-stream',
]);

const MEMBER_OWN_CHURCH_VISIBLE_STATUSES: ProjectStatus[] = [
  ProjectStatus.LOCAL,
  ProjectStatus.PENDING_REVIEW,
  ProjectStatus.APPROVED_GLOBAL,
];

const ADMIN_OWN_CHURCH_VISIBLE_STATUSES: ProjectStatus[] = [
  ProjectStatus.DRAFT,
  ProjectStatus.LOCAL,
  ProjectStatus.PENDING_REVIEW,
  ProjectStatus.APPROVED_GLOBAL,
  ProjectStatus.REJECTED,
  ProjectStatus.UNPUBLISHED,
];

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alertsService: AlertsService,
  ) {}

  // ==================== SINGLE REUSABLE VISIBILITY FILTER ====================

  /**
   * Single canonical visibility filter reused across every project query.
   *
   * - Global scope returns ONLY APPROVED_GLOBAL projects.
   * - Own-church scope returns LOCAL, PENDING_REVIEW, APPROVED_GLOBAL for members,
   *   and all statuses (including DRAFT, REJECTED, UNPUBLISHED) for church/super admins.
   */
  visibleProjectsFor(
    user: AuthenticatedUser,
    options?: { scope?: string; churchId?: string },
  ): Record<string, any> {
    const scope = options?.scope?.toLowerCase();

    if (scope === 'global') {
      return {
        deletedAt: null,
        status: ProjectStatus.APPROVED_GLOBAL,
      };
    }

    if (scope === 'church') {
      if (user.isPlatformAdmin && options?.churchId) {
        return {
          deletedAt: null,
          churchId: options.churchId,
        };
      }
      const targetChurchId =
        options?.churchId && user.administeredChurchIds.includes(options.churchId)
          ? options.churchId
          : user.churchId;
      const isOwningAdmin =
        user.isPlatformAdmin || user.administeredChurchIds.includes(targetChurchId);
      return {
        deletedAt: null,
        churchId: targetChurchId,
        status: {
          in: isOwningAdmin
            ? ADMIN_OWN_CHURCH_VISIBLE_STATUSES
            : MEMBER_OWN_CHURCH_VISIBLE_STATUSES,
        },
      };
    }

    if (user.isPlatformAdmin) {
      return { deletedAt: null };
    }

    const orClauses: any[] = [
      { status: ProjectStatus.APPROVED_GLOBAL },
      {
        churchId: user.churchId,
        status: { in: MEMBER_OWN_CHURCH_VISIBLE_STATUSES },
      },
    ];

    if (user.administeredChurchIds.length > 0) {
      orClauses.push({
        churchId: { in: user.administeredChurchIds },
        status: { in: ADMIN_OWN_CHURCH_VISIBLE_STATUSES },
      });
    }

    return {
      deletedAt: null,
      OR: orClauses,
    };
  }

  private assertCanManageChurchProject(
    actor: AuthenticatedUser,
    churchId: string,
  ) {
    if (actor.isPlatformAdmin) return;
    if (actor.administeredChurchIds.includes(churchId)) return;
    throw new ForbiddenException(
      'You are not an admin for this church project',
    );
  }

  private resolveTargetChurchIdForCreate(
    actor: AuthenticatedUser,
    requestedChurchId?: string,
  ): string {
    if (actor.isPlatformAdmin) {
      return requestedChurchId || actor.churchId;
    }
    if (actor.administeredChurchIds.length === 0) {
      throw new ForbiddenException('Only Subadmins or Superadmins can create projects');
    }
    if (requestedChurchId) {
      if (!actor.administeredChurchIds.includes(requestedChurchId)) {
        throw new ForbiddenException(
          'Subadmins can only create projects for their assigned church(es)',
        );
      }
      return requestedChurchId;
    }
    return actor.administeredChurchIds.includes(actor.churchId)
      ? actor.churchId
      : actor.administeredChurchIds[0];
  }

  private async logStatusTransition(
    tx: any,
    params: {
      projectId: string;
      fromStatus: ProjectStatus | null;
      toStatus: ProjectStatus;
      actorId: string;
      reason?: string | null;
      auditAction: string;
    },
  ) {
    await tx.projectStatusLog.create({
      data: {
        projectId: params.projectId,
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        actorId: params.actorId,
        reason: params.reason ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: params.actorId,
        action: params.auditAction,
        entityType: 'project',
        entityId: params.projectId,
        metadata: {
          fromStatus: params.fromStatus,
          toStatus: params.toStatus,
          reason: params.reason ?? null,
        },
      },
    });
  }

  private async maybeDemoteApprovedForMaterialEdit(
    tx: any,
    project: { id: string; status: ProjectStatus },
    actor: AuthenticatedUser,
    reason: string,
  ): Promise<boolean> {
    if (
      project.status === ProjectStatus.APPROVED_GLOBAL &&
      !actor.isPlatformAdmin
    ) {
      await tx.project.update({
        where: { id: project.id },
        data: {
          status: ProjectStatus.PENDING_REVIEW,
          submittedAt: new Date(),
          reviewNote: reason,
        },
      });
      await this.logStatusTransition(tx, {
        projectId: project.id,
        fromStatus: ProjectStatus.APPROVED_GLOBAL,
        toStatus: ProjectStatus.PENDING_REVIEW,
        actorId: actor.id,
        reason,
        auditAction: 'project:material_edit_re_review',
      });
      return true;
    }
    return false;
  }

  // ==================== QUERIES (MEMBER + ADMIN) ====================

  async listProjects(user: AuthenticatedUser, query: FilterProjectsDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const visibilityWhere = this.visibleProjectsFor(user, {
      scope: query.scope,
      churchId: query.churchId,
    });

    const andFilters: any[] = [visibilityWhere];
    if (query.category) {
      andFilters.push({
        category: { equals: query.category.trim(), mode: 'insensitive' },
      });
    }
    if (query.status) {
      andFilters.push({ status: query.status });
    }
    if (query.churchId && query.scope !== 'church') {
      andFilters.push({ churchId: query.churchId });
    }
    if (query.regionId) {
      andFilters.push({ church: { regionId: query.regionId } });
    }

    const where = andFilters.length === 1 ? andFilters[0] : { AND: andFilters };

    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        include: {
          church: {
            select: {
              id: true,
              name: true,
              state: true,
              lga: true,
              regionId: true,
            },
          },
          _count: {
            select: {
              media: true,
              documents: true,
              updates: true,
              contacts: true,
              contributions: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      data: items.map((p) => this.serializeProjectSummary(p)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async listReviewQueue(actor: AuthenticatedUser, query: FilterProjectsDto) {
    if (!actor.isPlatformAdmin) {
      throw new ForbiddenException('Only Superadmins can access the review queue');
    }
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const where: any = {
      deletedAt: null,
      status: ProjectStatus.PENDING_REVIEW,
    };
    if (query.churchId) where.churchId = query.churchId;
    if (query.regionId) where.church = { regionId: query.regionId };

    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
          createdBy: true,
          _count: {
            select: {
              media: true,
              documents: true,
              contacts: true,
              budgetItems: true,
            },
          },
        },
        orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      data: items.map((p) => ({
        ...this.serializeProjectSummary(p),
        createdBy: serializeMemberCard(p.createdBy, actor),
        completeness: {
          hasSummary: Boolean(p.summary?.trim()),
          hasDescription: Boolean(p.description?.trim()),
          hasTargetAmount: Number(p.targetAmount) > 0,
          hasGallery: (p._count?.media ?? 0) > 0,
          hasDocuments: (p._count?.documents ?? 0) > 0,
          hasContacts: (p._count?.contacts ?? 0) > 0,
        },
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getProjectDetail(user: AuthenticatedUser, projectId: string) {
    const visibilityWhere = this.visibleProjectsFor(user);
    const project = await this.prisma.project.findFirst({
      where: {
        AND: [{ id: projectId }, visibilityWhere],
      },
      include: {
        church: {
          select: { id: true, name: true, state: true, lga: true, regionId: true },
        },
        createdBy: true,
        reviewedBy: true,
        contributions: {
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
          take: 50,
        },
        budgetItems: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        media: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        documents: {
          orderBy: { createdAt: 'desc' },
        },
        updates: {
          include: { createdBy: true },
          orderBy: { createdAt: 'desc' },
        },
        contacts: {
          include: { user: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        statusLogs: {
          include: { actor: true },
          orderBy: { at: 'desc' },
          take: 30,
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found or not visible');
    }

    return this.serializeProjectDetail(project, user);
  }

  // ==================== PROJECT CRUD & WORKFLOW ====================

  async createProject(actor: AuthenticatedUser, dto: CreateProjectDto) {
    const churchId = this.resolveTargetChurchIdForCreate(actor, dto.churchId);
    const church = await this.prisma.church.findFirst({
      where: { id: churchId, deletedAt: null },
    });
    if (!church) throw new NotFoundException('Owning church not found');

    const created = await this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          churchId,
          title: dto.title.trim(),
          summary: dto.summary.trim(),
          description: dto.description.trim(),
          category: dto.category.trim(),
          locationText: dto.locationText.trim(),
          status: ProjectStatus.DRAFT,
          progressStatus: dto.progressStatus ?? ProjectProgressStatus.PLANNED,
          startDate: dto.startDate ? new Date(dto.startDate) : null,
          targetEndDate: dto.targetEndDate ? new Date(dto.targetEndDate) : null,
          coverImageUrl: dto.coverImageUrl?.trim() || null,
          currency: (dto.currency || 'NGN').trim().toUpperCase(),
          targetAmount: dto.targetAmount,
          amountRaised: 0,
          createdById: actor.id,
        },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });

      await this.logStatusTransition(tx, {
        projectId: project.id,
        fromStatus: null,
        toStatus: ProjectStatus.DRAFT,
        actorId: actor.id,
        reason: 'Project created as draft',
        auditAction: 'project:create',
      });

      return project;
    });

    return this.serializeProjectSummary(created);
  }

  async updateProject(
    actor: AuthenticatedUser,
    projectId: string,
    dto: UpdateProjectDto,
  ) {
    const existing = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, existing.churchId);

    const isMaterialEdit =
      (dto.title !== undefined && dto.title.trim() !== existing.title) ||
      (dto.summary !== undefined && dto.summary.trim() !== existing.summary) ||
      (dto.description !== undefined &&
        dto.description.trim() !== existing.description) ||
      (dto.category !== undefined && dto.category.trim() !== existing.category) ||
      (dto.locationText !== undefined &&
        dto.locationText.trim() !== existing.locationText) ||
      (dto.targetAmount !== undefined &&
        Number(dto.targetAmount) !== Number(existing.targetAmount)) ||
      (dto.coverImageUrl !== undefined &&
        (dto.coverImageUrl?.trim() || null) !== existing.coverImageUrl);

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.project.update({
        where: { id: projectId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.summary !== undefined ? { summary: dto.summary.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.category !== undefined
            ? { category: dto.category.trim() }
            : {}),
          ...(dto.locationText !== undefined
            ? { locationText: dto.locationText.trim() }
            : {}),
          ...(dto.progressStatus !== undefined
            ? { progressStatus: dto.progressStatus }
            : {}),
          ...(dto.startDate !== undefined
            ? { startDate: dto.startDate ? new Date(dto.startDate) : null }
            : {}),
          ...(dto.targetEndDate !== undefined
            ? {
                targetEndDate: dto.targetEndDate
                  ? new Date(dto.targetEndDate)
                  : null,
              }
            : {}),
          ...(dto.coverImageUrl !== undefined
            ? { coverImageUrl: dto.coverImageUrl?.trim() || null }
            : {}),
          ...(dto.currency !== undefined
            ? { currency: dto.currency.trim().toUpperCase() }
            : {}),
          ...(dto.targetAmount !== undefined
            ? { targetAmount: dto.targetAmount }
            : {}),
        },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });

      if (isMaterialEdit) {
        await this.maybeDemoteApprovedForMaterialEdit(
          tx,
          existing,
          actor,
          'Material project details edited; returned to central review',
        );
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'project:update',
          entityType: 'project',
          entityId: projectId,
          metadata: {
            isMaterialEdit,
            fields: Object.keys(dto),
          },
        },
      });

      return tx.project.findUniqueOrThrow({
        where: { id: projectId },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });
    });

    return this.serializeProjectSummary(result);
  }

  async publishLocal(
    actor: AuthenticatedUser,
    projectId: string,
    dto: PublishLocalProjectDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.project.update({
        where: { id: projectId },
        data: { status: ProjectStatus.LOCAL },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });
      await this.logStatusTransition(tx, {
        projectId,
        fromStatus: project.status,
        toStatus: ProjectStatus.LOCAL,
        actorId: actor.id,
        reason: 'Published to local church members',
        auditAction: 'project:publish_local',
      });
      return next;
    });

    if (dto.announceToChurch) {
      await this.broadcastProjectAlert(actor, updated, AlertScope.CHURCH);
    }

    return this.serializeProjectSummary(updated);
  }

  async submitForGlobalReview(actor: AuthenticatedUser, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    if (
      project.status !== ProjectStatus.DRAFT &&
      project.status !== ProjectStatus.LOCAL &&
      project.status !== ProjectStatus.REJECTED &&
      project.status !== ProjectStatus.UNPUBLISHED
    ) {
      throw new BadRequestException(
        `Project in status ${project.status} cannot be submitted for review`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.PENDING_REVIEW,
          submittedAt: new Date(),
        },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });
      await this.logStatusTransition(tx, {
        projectId,
        fromStatus: project.status,
        toStatus: ProjectStatus.PENDING_REVIEW,
        actorId: actor.id,
        reason: 'Submitted for central NKST global approval',
        auditAction: 'project:submit_global',
      });
      return next;
    });

    return this.serializeProjectSummary(updated);
  }

  async withdrawSubmission(actor: AuthenticatedUser, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    if (project.status !== ProjectStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        'Only PENDING_REVIEW submissions can be withdrawn',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.project.update({
        where: { id: projectId },
        data: { status: ProjectStatus.LOCAL },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });
      await this.logStatusTransition(tx, {
        projectId,
        fromStatus: project.status,
        toStatus: ProjectStatus.LOCAL,
        actorId: actor.id,
        reason: 'Submission withdrawn back to local visibility',
        auditAction: 'project:withdraw_submission',
      });
      return next;
    });

    return this.serializeProjectSummary(updated);
  }

  async approveProject(
    actor: AuthenticatedUser,
    projectId: string,
    dto: ApproveProjectDto,
  ) {
    if (!actor.isPlatformAdmin) {
      throw new ForbiddenException(
        'Only Superadmins can approve projects for global NKST visibility',
      );
    }
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.APPROVED_GLOBAL,
          reviewedAt: now,
          reviewedById: actor.id,
          reviewNote: dto.note?.trim() || 'Approved for global NKST visibility',
        },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });
      await this.logStatusTransition(tx, {
        projectId,
        fromStatus: project.status,
        toStatus: ProjectStatus.APPROVED_GLOBAL,
        actorId: actor.id,
        reason: dto.note?.trim() || 'Approved for global NKST visibility',
        auditAction: 'project:approve',
      });
      await tx.notification.create({
        data: {
          memberId: project.createdById,
          type: 'project:approved',
          subjectType: 'project',
          subjectId: project.id,
          title: 'Project Approved for Global Visibility',
          body: `"${project.title}" has been approved for everyone in NKST.`,
        },
      });
      return next;
    });

    if (dto.announceToEveryone) {
      await this.broadcastProjectAlert(actor, updated, AlertScope.GLOBAL);
    }

    return this.serializeProjectSummary(updated);
  }

  async rejectProject(
    actor: AuthenticatedUser,
    projectId: string,
    dto: RejectProjectDto,
  ) {
    if (!actor.isPlatformAdmin) {
      throw new ForbiddenException('Only Superadmins can reject projects');
    }
    if (!dto.reason || !dto.reason.trim()) {
      throw new BadRequestException('A rejection reason is required');
    }

    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');

    const reason = dto.reason.trim();
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.REJECTED,
          reviewedAt: now,
          reviewedById: actor.id,
          reviewNote: reason,
        },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });
      await this.logStatusTransition(tx, {
        projectId,
        fromStatus: project.status,
        toStatus: ProjectStatus.REJECTED,
        actorId: actor.id,
        reason,
        auditAction: 'project:reject',
      });
      await tx.notification.create({
        data: {
          memberId: project.createdById,
          type: 'project:rejected',
          subjectType: 'project',
          subjectId: project.id,
          title: 'Project Changes Requested',
          body: `"${project.title}" was returned: ${reason}`,
        },
      });
      return next;
    });

    return this.serializeProjectSummary(updated);
  }

  async unpublishProject(
    actor: AuthenticatedUser,
    projectId: string,
    dto: UnpublishProjectDto,
  ) {
    if (!actor.isPlatformAdmin) {
      throw new ForbiddenException('Only Superadmins can unpublish projects');
    }
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');

    const reason = dto.reason?.trim() || 'Withdrawn from global NKST visibility';
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.UNPUBLISHED,
          reviewedAt: new Date(),
          reviewedById: actor.id,
          reviewNote: reason,
        },
        include: {
          church: { select: { id: true, name: true, state: true, lga: true } },
        },
      });
      await this.logStatusTransition(tx, {
        projectId,
        fromStatus: project.status,
        toStatus: ProjectStatus.UNPUBLISHED,
        actorId: actor.id,
        reason,
        auditAction: 'project:unpublish',
      });
      return next;
    });

    return this.serializeProjectSummary(updated);
  }

  private async broadcastProjectAlert(
    actor: AuthenticatedUser,
    project: {
      id: string;
      churchId: string;
      title: string;
      summary: string;
    },
    scope: AlertScope,
    customTitle?: string,
    customBody?: string,
  ) {
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    try {
      await this.alertsService.createAlert(actor, {
        typeKey: 'project',
        title: (customTitle || project.title).slice(0, 80),
        body: (customBody || project.summary).slice(0, 500),
        scope,
        targetChurchIds: scope === AlertScope.CHURCH ? [project.churchId] : [],
        targetRegionIds: [],
        ctaLabel: 'View Project',
        ctaAction: `/projects/${project.id}`,
        linkedProjectId: project.id,
        expiresAt,
      });
    } catch {
      // Do not fail primary workflow if alert dispatch hits optional config constraint
    }
  }

  // ==================== FINANCIALS ====================

  async recordContribution(
    actor: AuthenticatedUser,
    projectId: string,
    dto: CreateContributionDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    return this.prisma.$transaction(async (tx) => {
      const contribution = await tx.projectContribution.create({
        data: {
          projectId,
          amount: dto.amount,
          date: dto.date ? new Date(dto.date) : new Date(),
          donorName: dto.donorName?.trim() || null,
          donorConsent: Boolean(dto.donorConsent),
          method: dto.method.trim(),
          note: dto.note?.trim() || null,
          recordedById: actor.id,
        },
      });

      const aggregate = await tx.projectContribution.aggregate({
        where: { projectId },
        _sum: { amount: true },
      });
      const totalRaised = Number(aggregate._sum.amount ?? 0);

      const updatedProject = await tx.project.update({
        where: { id: projectId },
        data: { amountRaised: totalRaised },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'project:contribution_add',
          entityType: 'project',
          entityId: projectId,
          metadata: {
            contributionId: contribution.id,
            amount: dto.amount,
            method: dto.method,
            newAmountRaised: totalRaised,
          },
        },
      });

      return {
        contribution,
        amountRaised: Number(updatedProject.amountRaised),
        targetAmount: Number(updatedProject.targetAmount),
        progressPercent: this.computeProgressPercent(
          Number(updatedProject.amountRaised),
          Number(updatedProject.targetAmount),
        ),
      };
    });
  }

  async deleteContribution(
    actor: AuthenticatedUser,
    projectId: string,
    contributionId: string,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const existing = await this.prisma.projectContribution.findFirst({
      where: { id: contributionId, projectId },
    });
    if (!existing) throw new NotFoundException('Contribution not found');

    return this.prisma.$transaction(async (tx) => {
      await tx.projectContribution.delete({ where: { id: contributionId } });
      const aggregate = await tx.projectContribution.aggregate({
        where: { projectId },
        _sum: { amount: true },
      });
      const totalRaised = Number(aggregate._sum.amount ?? 0);
      await tx.project.update({
        where: { id: projectId },
        data: { amountRaised: totalRaised },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: 'project:contribution_delete',
          entityType: 'project',
          entityId: projectId,
          metadata: { contributionId, amount: Number(existing.amount), newAmountRaised: totalRaised },
        },
      });
      return { deleted: true, amountRaised: totalRaised };
    });
  }

  async addBudgetItem(
    actor: AuthenticatedUser,
    projectId: string,
    dto: CreateBudgetItemDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    return this.prisma.projectBudgetItem.create({
      data: {
        projectId,
        label: dto.label.trim(),
        plannedAmount: dto.plannedAmount,
        spentAmount: dto.spentAmount ?? 0,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  // ==================== GALLERY ====================

  async uploadProjectImage(
    actor: AuthenticatedUser,
    projectId: string,
    file: { originalname: string; mimetype: string; buffer: Buffer },
    caption?: string,
    makeCover = false,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const existingCount = await this.prisma.projectMedia.count({
      where: { projectId },
    });
    if (existingCount >= PROJECT_MEDIA_MAX_COUNT) {
      throw new BadRequestException(
        `Maximum ${PROJECT_MEDIA_MAX_COUNT} gallery items allowed per project`,
      );
    }

    if (!file?.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Image file is required');
    }
    if (file.buffer.length > PROJECT_IMAGE_MAX_BYTES) {
      throw new BadRequestException('Project image must be 5 MB or smaller');
    }

    const meta = await validateJpegOrPngImage(
      file.buffer,
      file.mimetype,
      file.originalname,
    );
    const isPng = meta.format === 'png';
    const ext = isPng ? 'png' : 'jpg';
    const baseName = `${projectId}_${randomUUID()}`;
    const mainFilename = `${baseName}.${ext}`;
    const thumbFilename = `${baseName}_thumb.jpg`;

    await fs.mkdir(PROJECT_STORAGE_ROOT, { recursive: true });
    const mainBuf = isPng
      ? await sharp(file.buffer).rotate().png({ compressionLevel: 8 }).toBuffer()
      : await sharp(file.buffer).rotate().jpeg({ quality: 82 }).toBuffer();
    const thumbBuf = await sharp(file.buffer)
      .rotate()
      .resize(400, 300, { fit: 'cover' })
      .jpeg({ quality: 75 })
      .toBuffer();

    await Promise.all([
      fs.writeFile(path.join(PROJECT_STORAGE_ROOT, mainFilename), mainBuf),
      fs.writeFile(path.join(PROJECT_STORAGE_ROOT, thumbFilename), thumbBuf),
    ]);

    const imageUrl = `/projects/files/${mainFilename}`;
    const thumbUrl = `/projects/files/${thumbFilename}`;

    return this.prisma.$transaction(async (tx) => {
      if (makeCover) {
        await tx.projectMedia.updateMany({
          where: { projectId },
          data: { isCover: false },
        });
      }

      const media = await tx.projectMedia.create({
        data: {
          projectId,
          type: ProjectMediaType.IMAGE,
          url: imageUrl,
          thumbnailUrl: thumbUrl,
          caption: caption?.trim() || null,
          sortOrder: existingCount,
          isCover: makeCover || !project.coverImageUrl,
          uploadedById: actor.id,
        },
      });

      if (makeCover || !project.coverImageUrl) {
        await tx.project.update({
          where: { id: projectId },
          data: { coverImageUrl: imageUrl },
        });
      }

      await this.maybeDemoteApprovedForMaterialEdit(
        tx,
        project,
        actor,
        'Project gallery image added; returned to central review',
      );

      return media;
    });
  }

  async addProjectVideo(
    actor: AuthenticatedUser,
    projectId: string,
    dto: AddProjectVideoDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const existingCount = await this.prisma.projectMedia.count({
      where: { projectId },
    });
    if (existingCount >= PROJECT_MEDIA_MAX_COUNT) {
      throw new BadRequestException(
        `Maximum ${PROJECT_MEDIA_MAX_COUNT} gallery items allowed per project`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const media = await tx.projectMedia.create({
        data: {
          projectId,
          type: ProjectMediaType.VIDEO,
          url: dto.url.trim(),
          caption: dto.caption?.trim() || null,
          takenAt: dto.takenAt ? new Date(dto.takenAt) : null,
          sortOrder: existingCount,
          uploadedById: actor.id,
        },
      });
      await this.maybeDemoteApprovedForMaterialEdit(
        tx,
        project,
        actor,
        'Project gallery video added; returned to central review',
      );
      return media;
    });
  }

  async reorderProjectMedia(
    actor: AuthenticatedUser,
    projectId: string,
    dto: ReorderProjectMediaDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < dto.orderedMediaIds.length; i++) {
        await tx.projectMedia.updateMany({
          where: { id: dto.orderedMediaIds[i], projectId },
          data: { sortOrder: i },
        });
      }
    });
    return { reordered: true };
  }

  async deleteProjectMedia(
    actor: AuthenticatedUser,
    projectId: string,
    mediaId: string,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const existing = await this.prisma.projectMedia.findFirst({
      where: { id: mediaId, projectId },
    });
    if (!existing) throw new NotFoundException('Project media item not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.projectMedia.delete({ where: { id: mediaId } });
      await this.maybeDemoteApprovedForMaterialEdit(
        tx,
        project,
        actor,
        'Project gallery media deleted; returned to central review',
      );
    });
    return { deleted: true, id: mediaId };
  }

  // ==================== DOCUMENTS ====================

  async uploadProjectDocument(
    actor: AuthenticatedUser,
    projectId: string,
    file: { originalname: string; mimetype: string; buffer: Buffer; size: number },
    dto: CreateProjectDocumentDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    if (!file?.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Document file is required');
    }
    if (file.buffer.length > PROJECT_DOC_MAX_BYTES) {
      throw new BadRequestException('Document exceeds maximum 10 MB size');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase().trim();
    if (
      (!ext || !ALLOWED_DOCUMENT_EXTENSIONS.has(ext)) ||
      (mime && !ALLOWED_DOCUMENT_MIMES.has(mime))
    ) {
      throw new BadRequestException(
        'Allowed document formats: PDF, DOCX, XLSX, JPG, PNG',
      );
    }

    await fs.mkdir(PROJECT_STORAGE_ROOT, { recursive: true });
    const filename = `${projectId}_doc_${randomUUID()}${ext}`;
    await fs.writeFile(path.join(PROJECT_STORAGE_ROOT, filename), file.buffer);
    const fileUrl = `/projects/files/${filename}`;

    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.projectDocument.create({
        data: {
          projectId,
          title: dto.title.trim(),
          fileUrl,
          fileType: ext.replace('.', '').toUpperCase(),
          sizeBytes: file.buffer.length,
          visibility: dto.visibility ?? ProjectDocumentVisibility.CHURCH,
          uploadedById: actor.id,
        },
      });
      await this.maybeDemoteApprovedForMaterialEdit(
        tx,
        project,
        actor,
        'Project document added; returned to central review',
      );
      return doc;
    });
  }

  async deleteProjectDocument(
    actor: AuthenticatedUser,
    projectId: string,
    documentId: string,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const doc = await this.prisma.projectDocument.findFirst({
      where: { id: documentId, projectId },
    });
    if (!doc) throw new NotFoundException('Document not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.projectDocument.delete({ where: { id: documentId } });
      await this.maybeDemoteApprovedForMaterialEdit(
        tx,
        project,
        actor,
        'Project document removed; returned to central review',
      );
    });
    return { deleted: true, id: documentId };
  }

  // ==================== TIMELINE UPDATES (NON-MATERIAL) ====================

  async createProjectUpdate(
    actor: AuthenticatedUser,
    projectId: string,
    dto: CreateProjectUpdateDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    // Non-material edit: intentionally preserves APPROVED_GLOBAL status
    const update = await this.prisma.projectUpdate.create({
      data: {
        projectId,
        title: dto.title.trim(),
        body: dto.body.trim(),
        images: dto.images ?? [],
        createdById: actor.id,
      },
      include: { createdBy: true },
    });

    if (dto.broadcastAlert) {
      const targetScope =
        project.status === ProjectStatus.APPROVED_GLOBAL
          ? AlertScope.GLOBAL
          : AlertScope.CHURCH;
      await this.broadcastProjectAlert(
        actor,
        project,
        targetScope,
        dto.title,
        dto.body,
      );
    }

    return {
      ...update,
      createdBy: serializeMemberCard(update.createdBy, actor),
    };
  }

  // ==================== CONTACTS (NON-MATERIAL + CONSENT GATED) ====================

  async addProjectContact(
    actor: AuthenticatedUser,
    projectId: string,
    dto: AddProjectContactDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const member = await this.prisma.member.findFirst({
      where: { id: dto.userId, deletedAt: null, deactivatedAt: null },
    });
    if (!member) {
      throw new NotFoundException('Contact person must be an existing active member');
    }

    if (!actor.isPlatformAdmin && member.churchId !== project.churchId) {
      throw new ForbiddenException(
        'Subadmins can only assign members of their own church as project contacts',
      );
    }

    const existing = await this.prisma.projectContact.findUnique({
      where: { projectId_userId: { projectId, userId: dto.userId } },
    });
    if (existing) {
      throw new ConflictException('Member is already listed as a contact on this project');
    }

    // Non-material edit: does not alter project review status
    const contact = await this.prisma.projectContact.create({
      data: {
        projectId,
        userId: dto.userId,
        roleLabel: dto.roleLabel.trim(),
        showPhone: Boolean(dto.showPhone),
        showEmail: Boolean(dto.showEmail),
        sortOrder: dto.sortOrder ?? 0,
      },
      include: { user: true },
    });

    return this.serializeContact(contact);
  }

  async deleteProjectContact(
    actor: AuthenticatedUser,
    projectId: string,
    contactId: string,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundException('Project not found');
    this.assertCanManageChurchProject(actor, project.churchId);

    const existing = await this.prisma.projectContact.findFirst({
      where: { id: contactId, projectId },
    });
    if (!existing) throw new NotFoundException('Contact not found');

    await this.prisma.projectContact.delete({ where: { id: contactId } });
    return { deleted: true, id: contactId };
  }

  // ==================== SERIALIZATION & PRIVACY FILTERS ====================

  private computeProgressPercent(raised: number, target: number): number {
    if (!target || target <= 0) return 0;
    return Math.min(100, Math.round((raised / target) * 10000) / 100);
  }

  private serializeProjectSummary(project: any) {
    const targetAmount = Number(project.targetAmount ?? 0);
    const amountRaised = Number(project.amountRaised ?? 0);
    return {
      id: project.id,
      churchId: project.churchId,
      church: project.church,
      title: project.title,
      summary: project.summary,
      description: project.description,
      category: project.category,
      locationText: project.locationText,
      status: project.status,
      progressStatus: project.progressStatus,
      startDate: project.startDate,
      targetEndDate: project.targetEndDate,
      coverImageUrl: project.coverImageUrl,
      currency: project.currency,
      targetAmount,
      amountRaised,
      progressPercent: this.computeProgressPercent(amountRaised, targetAmount),
      reviewNote: project.reviewNote,
      submittedAt: project.submittedAt,
      reviewedAt: project.reviewedAt,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      _count: project._count,
    };
  }

  private serializeProjectDetail(project: any, viewer: AuthenticatedUser) {
    const isAdminViewer =
      viewer.isPlatformAdmin ||
      viewer.administeredChurchIds.includes(project.churchId);
    const isOwnChurchViewer = viewer.churchId === project.churchId || isAdminViewer;

    const visibleDocs = (project.documents ?? []).filter((doc: any) => {
      if (isAdminViewer) return true;
      if (doc.visibility === ProjectDocumentVisibility.ADMINS_ONLY) return false;
      if (doc.visibility === ProjectDocumentVisibility.CHURCH) {
        return isOwnChurchViewer;
      }
      // PUBLIC visibility applies globally only once APPROVED_GLOBAL
      if (project.status === ProjectStatus.APPROVED_GLOBAL) return true;
      return isOwnChurchViewer;
    });

    const visibleContributions = (project.contributions ?? []).map((c: any) => ({
      id: c.id,
      projectId: c.projectId,
      amount: Number(c.amount),
      date: c.date,
      donorName:
        c.donorConsent || isAdminViewer ? c.donorName : null,
      donorConsent: c.donorConsent,
      method: c.method,
      note: c.note,
      createdAt: c.createdAt,
    }));

    return {
      ...this.serializeProjectSummary(project),
      createdBy: project.createdBy
        ? serializeMemberCard(project.createdBy, viewer)
        : undefined,
      reviewedBy: project.reviewedBy
        ? serializeMemberCard(project.reviewedBy, viewer)
        : undefined,
      contributions: visibleContributions,
      budgetItems: (project.budgetItems ?? []).map((b: any) => ({
        ...b,
        plannedAmount: Number(b.plannedAmount),
        spentAmount: Number(b.spentAmount),
      })),
      media: project.media ?? [],
      documents: visibleDocs,
      updates: (project.updates ?? []).map((u: any) => ({
        ...u,
        createdBy: u.createdBy ? serializeMemberCard(u.createdBy, viewer) : undefined,
      })),
      contacts: (project.contacts ?? []).map((ct: any) =>
        this.serializeContact(ct, viewer),
      ),
      statusLogs: isAdminViewer
        ? (project.statusLogs ?? []).map((log: any) => ({
            ...log,
            actor: log.actor ? serializeMemberCard(log.actor, viewer) : undefined,
          }))
        : [],
    };
  }

  private serializeContact(contact: any, viewer?: AuthenticatedUser) {
    const memberCard = serializeMemberCard(contact.user, viewer);
    return {
      id: contact.id,
      projectId: contact.projectId,
      userId: contact.userId,
      roleLabel: contact.roleLabel,
      showPhone: contact.showPhone,
      showEmail: contact.showEmail,
      sortOrder: contact.sortOrder,
      phone: contact.showPhone ? contact.user?.phone ?? null : null,
      email: contact.showEmail ? contact.user?.email ?? null : null,
      member: memberCard,
    };
  }
}
