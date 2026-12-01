import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  JobApplicationMethodType,
  JobAudience,
  JobListingStatus,
  JobListingType,
  Prisma,
  VerificationState,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { ROLES } from '../../common/constants/roles.constant';
import { POSITION_PERMISSIONS } from '../../common/constants/position-permissions.constant';
import {
  isValidNigeriaLga,
  isValidNigeriaState,
} from '../../common/constants/nigeria-locations.constant';
import { buildPaginationMeta } from '../../common/utils/pagination.util';
import {
  BulkJobActionDto,
  CreateAdminVacancyDto,
  CreateMemberJobDto,
  FilterJobsDto,
  JobApplicationMethodDto,
  PublishJobDto,
  ReviewJobDto,
  UpdateJobDto,
} from './dto/jobs.dto';

export function computeDeadlineMeta(deadline: Date | null | undefined, now = new Date()) {
  if (!deadline) {
    return {
      daysRemaining: null as number | null,
      deadlineLabel: 'Open Until Filled',
      isExpired: false,
      isClosingToday: false,
      availabilityType: 'OPEN_UNTIL_FILLED' as const,
    };
  }

  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const deadlineDay = new Date(
    Date.UTC(deadline.getUTCFullYear(), deadline.getUTCMonth(), deadline.getUTCDate()),
  );
  const diffDays = Math.floor(
    (deadlineDay.getTime() - startOfToday.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (deadline.getTime() < now.getTime() && diffDays < 0) {
    return {
      daysRemaining: diffDays,
      deadlineLabel: 'Expired',
      isExpired: true,
      isClosingToday: false,
      availabilityType: 'FIXED_DEADLINE' as const,
    };
  }
  if (diffDays === 0) {
    const isPastInstant = deadline.getTime() < now.getTime();
    return {
      daysRemaining: 0,
      deadlineLabel: isPastInstant ? 'Expired' : 'Closing Today',
      isExpired: isPastInstant,
      isClosingToday: !isPastInstant,
      availabilityType: 'FIXED_DEADLINE' as const,
    };
  }
  return {
    daysRemaining: diffDays,
    deadlineLabel: diffDays === 1 ? '1 day remaining' : `${diffDays} days remaining`,
    isExpired: false,
    isClosingToday: false,
    availabilityType: 'FIXED_DEADLINE' as const,
  };
}

const JOB_INCLUDE = {
  industry: { select: { id: true, name: true, isActive: true } },
  church: { select: { id: true, name: true, state: true, lga: true } },
  submittedBy: {
    select: {
      id: true,
      firstName: true,
      surname: true,
      churchId: true,
      email: true,
    },
  },
  reviewedBy: {
    select: { id: true, firstName: true, surname: true },
  },
  publishedBy: {
    select: { id: true, firstName: true, surname: true },
  },
  requiredSkills: {
    include: {
      skill: { select: { id: true, name: true, category: true } },
    },
  },
  applicationMethods: true,
} satisfies Prisma.JobListingInclude;

@Injectable()
export class JobsService {
  constructor(private readonly prisma: PrismaService) {}

  private async hasPermission(
    actor: AuthenticatedUser,
    key: string,
    churchId?: string | null,
  ): Promise<boolean> {
    if (actor.isPlatformAdmin) return true;
    const scoped = this.getScopedChurchIds(actor);
    if (
      actor.roles.includes(ROLES.CHURCH_ADMIN) &&
      (!churchId || scoped.includes(churchId))
    ) {
      return true;
    }

    const assignments = await this.prisma.positionAssignment.findMany({
      where: {
        memberId: actor.id,
        endedAt: null,
        ...(churchId ? { churchId } : {}),
        position: { isActive: true },
      },
      select: { churchId: true, positionId: true },
    });
    if (assignments.length === 0) return false;

    const perms = await this.prisma.positionPermission.findMany({
      where: {
        OR: assignments.map((a) => ({
          churchId: a.churchId,
          positionId: a.positionId,
        })),
        permissionKey: {
          in: [key, POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN],
        },
      },
      select: { id: true },
      take: 1,
    });
    return perms.length > 0;
  }

  private getScopedChurchIds(actor: AuthenticatedUser): string[] {
    if (actor.administeredChurchIds.length > 0) {
      return actor.administeredChurchIds;
    }
    return actor.churchId ? [actor.churchId] : [];
  }

  private async assertCanReview(
    actor: AuthenticatedUser,
    churchId?: string | null,
  ) {
    if (actor.isPlatformAdmin) return;
    const scoped = this.getScopedChurchIds(actor);
    if (!churchId || !scoped.includes(churchId)) {
      throw new ForbiddenException(
        'You can only review job opportunities within your church scope.',
      );
    }
    const allowed = await this.hasPermission(
      actor,
      POSITION_PERMISSIONS.JOBS_REVIEW,
      churchId,
    );
    if (!allowed) {
      throw new ForbiddenException(
        'Missing permission to review job opportunities.',
      );
    }
  }

  private async assertCanManage(
    actor: AuthenticatedUser,
    churchId?: string | null,
  ) {
    if (actor.isPlatformAdmin) return;
    const scoped = this.getScopedChurchIds(actor);
    if (!churchId || !scoped.includes(churchId)) {
      throw new ForbiddenException(
        'You can only manage vacancies within your church scope.',
      );
    }
    const allowed = await this.hasPermission(
      actor,
      POSITION_PERMISSIONS.JOBS_MANAGE,
      churchId,
    );
    if (!allowed) {
      throw new ForbiddenException(
        'Missing permission to manage or publish vacancies.',
      );
    }
  }

  private formatLocationSummary(
    state?: string | null,
    lga?: string | null,
    streetAddress?: string | null,
    fallback?: string | null,
  ): string | null {
    const parts = [streetAddress, lga, state].filter((p) => Boolean(p && p.trim()));
    if (parts.length > 0) return parts.join(', ');
    return fallback?.trim() || null;
  }

  private validateLocation(state?: string | null, lga?: string | null) {
    const cleanState = state?.trim() || '';
    const cleanLga = lga?.trim() || '';

    if (cleanLga && !cleanState) {
      throw new BadRequestException('A State must be selected before choosing a Local Government Area.');
    }
    if (cleanState && !isValidNigeriaState(cleanState)) {
      throw new BadRequestException(`"${cleanState}" is not a valid Nigerian State.`);
    }
    if (cleanState && cleanLga && !isValidNigeriaLga(cleanState, cleanLga)) {
      throw new BadRequestException(
        `"${cleanLga}" is not a valid Local Government Area in ${cleanState}.`,
      );
    }
  }

  private validateContactPerson(dto: {
    hasContactPerson?: boolean;
    contactName?: string | null;
    contactPosition?: string | null;
    contactOrganization?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
  }) {
    if (!dto.hasContactPerson) {
      return {
        hasContactPerson: false,
        contactName: null,
        contactPosition: null,
        contactOrganization: null,
        contactPhone: null,
        contactEmail: null,
      };
    }

    if (
      !dto.contactName?.trim() ||
      !dto.contactPosition?.trim() ||
      !dto.contactOrganization?.trim() ||
      !dto.contactPhone?.trim() ||
      !dto.contactEmail?.trim()
    ) {
      throw new BadRequestException(
        'All contact person fields (name, position, organization, phone, email) are required when designated contact person is enabled.',
      );
    }

    return {
      hasContactPerson: true,
      contactName: dto.contactName.trim(),
      contactPosition: dto.contactPosition.trim(),
      contactOrganization: dto.contactOrganization.trim(),
      contactPhone: dto.contactPhone.trim(),
      contactEmail: dto.contactEmail.trim(),
    };
  }

  private validateApplicationMethods(
    methods: JobApplicationMethodDto[] | undefined,
    applicationInstructions: string | undefined,
    requireAtLeastOne: boolean,
  ) {
    const list = methods ?? [];
    for (const m of list) {
      if (m.methodType === JobApplicationMethodType.ONLINE_PORTAL && !m.applicationUrl?.trim()) {
        throw new BadRequestException('Application URL is required for Online Application Portal.');
      }
      if (m.methodType === JobApplicationMethodType.APPLICATION_EMAIL && !m.applicationEmail?.trim()) {
        throw new BadRequestException('Application Email Address is required for Application Email.');
      }
      if (m.methodType === JobApplicationMethodType.TELEPHONE && !m.applicationPhone?.trim()) {
        throw new BadRequestException('Application Phone Number is required for Telephone Application.');
      }
      if (
        m.methodType === JobApplicationMethodType.PHYSICAL_SUBMISSION &&
        !m.submissionAddress?.trim() &&
        !m.instructions?.trim()
      ) {
        throw new BadRequestException(
          'Submission Address or instructions are required for Physical Submission.',
        );
      }
      if (m.methodType === JobApplicationMethodType.OTHER_INSTRUCTIONS && !m.instructions?.trim()) {
        throw new BadRequestException('Instructions are required for Other Application Instructions.');
      }
    }

    if (requireAtLeastOne && list.length === 0 && !applicationInstructions?.trim()) {
      throw new BadRequestException(
        'Provide at least one application method or application instruction before publishing.',
      );
    }
  }

  private serializeJob(
    job: Prisma.JobListingGetPayload<{ include: typeof JOB_INCLUDE }>,
  ) {
    const deadlineMeta = computeDeadlineMeta(job.deadline);
    const effectiveStatus =
      deadlineMeta.isExpired &&
      job.status !== JobListingStatus.ARCHIVED &&
      job.status !== JobListingStatus.WITHDRAWN &&
      job.status !== JobListingStatus.REJECTED &&
      job.status !== JobListingStatus.DRAFT
        ? JobListingStatus.EXPIRED
        : job.status;

    return {
      ...job,
      location:
        this.formatLocationSummary(job.state, job.lga, job.streetAddress, job.location) || '—',
      status: effectiveStatus,
      ...deadlineMeta,
      requiredSkills: job.requiredSkills.map((rs) => rs.skill),
      submittedBy: job.submittedBy
        ? {
            id: job.submittedBy.id,
            fullName: `${job.submittedBy.firstName} ${job.submittedBy.surname}`.trim(),
            churchId: job.submittedBy.churchId,
            email: job.submittedBy.email,
          }
        : null,
      reviewedBy: job.reviewedBy
        ? {
            id: job.reviewedBy.id,
            fullName: `${job.reviewedBy.firstName} ${job.reviewedBy.surname}`.trim(),
          }
        : null,
      publishedBy: job.publishedBy
        ? {
            id: job.publishedBy.id,
            fullName: `${job.publishedBy.firstName} ${job.publishedBy.surname}`.trim(),
          }
        : null,
    };
  }

  async syncExpiredListings(): Promise<void> {
    const now = new Date();
    await this.prisma.jobListing.updateMany({
      where: {
        deadline: { not: null, lt: now },
        status: {
          in: [
            JobListingStatus.PENDING_REVIEW,
            JobListingStatus.NEEDS_INFORMATION,
            JobListingStatus.APPROVED,
            JobListingStatus.PUBLISHED,
          ],
        },
      },
      data: {
        status: JobListingStatus.EXPIRED,
      },
    });
  }

  private async validateIndustryAndSkills(industryId: string, skillIds?: string[]) {
    const industry = await this.prisma.industry.findUnique({
      where: { id: industryId },
    });
    if (!industry || !industry.isActive) {
      throw new BadRequestException('Selected industry does not exist or is inactive.');
    }

    if (skillIds && skillIds.length > 0) {
      const skills = await this.prisma.skill.findMany({
        where: { id: { in: skillIds }, isActive: true },
        select: { id: true },
      });
      if (skills.length !== skillIds.length) {
        throw new BadRequestException('One or more selected skills are invalid or inactive.');
      }
    }
  }

  async submitMemberJob(dto: CreateMemberJobDto, actor: AuthenticatedUser) {
    if (
      !actor.isPlatformAdmin &&
      actor.verificationState !== VerificationState.verified
    ) {
      throw new ForbiddenException(
        'Only verified members may submit job opportunities.',
      );
    }

    if (!dto.description?.trim()) {
      throw new BadRequestException('Job description is required.');
    }

    let deadline: Date | null = null;
    if (dto.deadline) {
      deadline = new Date(dto.deadline);
      if (Number.isNaN(deadline.getTime()) || deadline.getTime() <= Date.now()) {
        throw new BadRequestException('Application deadline must be a valid future date.');
      }
    }

    this.validateLocation(dto.state, dto.lga);
    const contact = this.validateContactPerson(dto);
    this.validateApplicationMethods(
      dto.applicationMethods,
      dto.applicationInstructions,
      true,
    );
    await this.validateIndustryAndSkills(dto.industryId, dto.skillIds);

    const created = await this.prisma.jobListing.create({
      data: {
        listingType: JobListingType.MEMBER_POSTING,
        status: JobListingStatus.PENDING_REVIEW,
        audience: JobAudience.CHURCH_ONLY,
        churchId: actor.churchId,
        title: dto.title.trim(),
        organization: dto.organization.trim(),
        industryId: dto.industryId,
        description: dto.description.trim(),
        qualifications: dto.qualifications?.trim() || null,
        employmentType: dto.employmentType ?? null,
        state: dto.state?.trim() || null,
        lga: dto.lga?.trim() || null,
        streetAddress: dto.streetAddress?.trim() || null,
        location: this.formatLocationSummary(
          dto.state,
          dto.lga,
          dto.streetAddress,
          dto.location,
        ),
        applicationInstructions: dto.applicationInstructions?.trim() || null,
        deadline,
        ...contact,
        submittedById: actor.id,
        requiredSkills: dto.skillIds?.length
          ? {
              create: dto.skillIds.map((skillId) => ({ skillId })),
            }
          : undefined,
        applicationMethods: dto.applicationMethods?.length
          ? {
              create: dto.applicationMethods.map((m) => ({
                methodType: m.methodType,
                applicationUrl: m.applicationUrl?.trim() || null,
                applicationEmail: m.applicationEmail?.trim() || null,
                applicationPhone: m.applicationPhone?.trim() || null,
                submissionAddress: m.submissionAddress?.trim() || null,
                instructions: m.instructions?.trim() || null,
              })),
            }
          : undefined,
      },
      include: JOB_INCLUDE,
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'job.member_submitted',
        entityType: 'job_listing',
        entityId: created.id,
        metadata: {
          title: created.title,
          organization: created.organization,
          churchId: created.churchId,
          status: created.status,
        },
      },
    });

    return this.serializeJob(created);
  }

  async createAdminVacancy(dto: CreateAdminVacancyDto, actor: AuthenticatedUser) {
    const requestedAudience = dto.audience ?? JobAudience.CHURCH_ONLY;
    const scopedChurchIds = this.getScopedChurchIds(actor);

    let targetChurchId: string | null = dto.churchId ?? null;
    if (!actor.isPlatformAdmin) {
      targetChurchId = dto.churchId || scopedChurchIds[0] || actor.churchId;
      if (!targetChurchId || !scopedChurchIds.includes(targetChurchId)) {
        throw new ForbiddenException(
          'You can only create vacancies for your administered church.',
        );
      }
      if (!(await this.hasPermission(actor, POSITION_PERMISSIONS.JOBS_MANAGE, targetChurchId))) {
        throw new ForbiddenException('Missing permission to create vacancies.');
      }
      if (requestedAudience === JobAudience.ENTIRE_NKST) {
        throw new ForbiddenException(
          'Only HQ Platform Administrators can publish vacancies to the entire NKST community.',
        );
      }
    } else if (requestedAudience === JobAudience.CHURCH_ONLY && !targetChurchId) {
      targetChurchId = actor.churchId;
    }

    const isDraft = Boolean(dto.saveAsDraft);
    const publishNow = !isDraft && (dto.publishImmediately ?? true);

    if (!isDraft && !dto.description?.trim()) {
      throw new BadRequestException('Job description is required.');
    }

    let deadline: Date | null = null;
    if (dto.deadline) {
      deadline = new Date(dto.deadline);
      if (Number.isNaN(deadline.getTime()) || (!isDraft && deadline.getTime() <= Date.now())) {
        throw new BadRequestException('Application deadline must be a valid future date.');
      }
    }

    this.validateLocation(dto.state, dto.lga);
    const contact = this.validateContactPerson(dto);
    this.validateApplicationMethods(
      dto.applicationMethods,
      dto.applicationInstructions,
      publishNow,
    );
    await this.validateIndustryAndSkills(dto.industryId, dto.skillIds);

    const now = new Date();
    const initialStatus = isDraft
      ? JobListingStatus.DRAFT
      : publishNow
        ? JobListingStatus.PUBLISHED
        : JobListingStatus.APPROVED;

    const created = await this.prisma.jobListing.create({
      data: {
        listingType: JobListingType.ADMIN_VACANCY,
        status: initialStatus,
        audience: requestedAudience,
        churchId:
          requestedAudience === JobAudience.CHURCH_ONLY ? targetChurchId : null,
        title: dto.title.trim(),
        organization: dto.organization.trim(),
        industryId: dto.industryId,
        description: dto.description?.trim() || '',
        qualifications: dto.qualifications?.trim() || null,
        employmentType: dto.employmentType ?? null,
        state: dto.state?.trim() || null,
        lga: dto.lga?.trim() || null,
        streetAddress: dto.streetAddress?.trim() || null,
        location: this.formatLocationSummary(
          dto.state,
          dto.lga,
          dto.streetAddress,
          dto.location,
        ),
        applicationInstructions: dto.applicationInstructions?.trim() || null,
        deadline,
        ...contact,
        submittedById: actor.id,
        reviewedById: isDraft ? null : actor.id,
        reviewedAt: isDraft ? null : now,
        publishedById: publishNow ? actor.id : null,
        publishedAt: publishNow ? now : null,
        requiredSkills: dto.skillIds?.length
          ? {
              create: dto.skillIds.map((skillId) => ({ skillId })),
            }
          : undefined,
        applicationMethods: dto.applicationMethods?.length
          ? {
              create: dto.applicationMethods.map((m) => ({
                methodType: m.methodType,
                applicationUrl: m.applicationUrl?.trim() || null,
                applicationEmail: m.applicationEmail?.trim() || null,
                applicationPhone: m.applicationPhone?.trim() || null,
                submissionAddress: m.submissionAddress?.trim() || null,
                instructions: m.instructions?.trim() || null,
              })),
            }
          : undefined,
      },
      include: JOB_INCLUDE,
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: isDraft ? 'job.admin_draft_saved' : 'job.admin_vacancy_created',
        entityType: 'job_listing',
        entityId: created.id,
        metadata: {
          title: created.title,
          audience: created.audience,
          churchId: created.churchId,
          status: created.status,
        },
      },
    });

    return this.serializeJob(created);
  }

  private buildWhereFromFilter(
    query: FilterJobsDto,
    now = new Date(),
  ): Prisma.JobListingWhereInput {
    const where: Prisma.JobListingWhereInput = {};

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { organization: { contains: q, mode: 'insensitive' } },
        { location: { contains: q, mode: 'insensitive' } },
        { state: { contains: q, mode: 'insensitive' } },
        { lga: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (query.industryId) where.industryId = query.industryId;
    if (query.listingType) where.listingType = query.listingType;
    if (query.audience) where.audience = query.audience;
    if (query.status) where.status = query.status;

    if (query.deadlineFilter === 'active') {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        { OR: [{ deadline: null }, { deadline: { gte: now } }] },
      ];
    } else if (query.deadlineFilter === 'open_until_filled') {
      where.deadline = null;
    } else if (query.deadlineFilter === 'expired') {
      where.deadline = { not: null, lt: now };
    } else if (query.deadlineFilter === 'closing_today') {
      const start = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
      );
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      where.deadline = { gte: now, lt: end };
    } else if (query.deadlineFilter === 'closing_soon') {
      const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      where.deadline = { gte: now, lte: end };
    }

    return where;
  }

  async listAdminJobs(query: FilterJobsDto, actor: AuthenticatedUser) {
    const canViewAdminJobs =
      actor.isPlatformAdmin ||
      actor.roles.includes(ROLES.CHURCH_ADMIN) ||
      (await this.hasPermission(actor, POSITION_PERMISSIONS.JOBS_REVIEW)) ||
      (await this.hasPermission(actor, POSITION_PERMISSIONS.JOBS_MANAGE));

    if (!canViewAdminJobs) {
      throw new ForbiddenException('Missing permission to access Jobs & Vacancies console.');
    }

    await this.syncExpiredListings();

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const now = new Date();
    const where = this.buildWhereFromFilter(query, now);

    if (!actor.isPlatformAdmin) {
      const scoped = this.getScopedChurchIds(actor);
      where.churchId = { in: scoped };
    } else if (query.churchId) {
      where.churchId = query.churchId;
    }

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [total, rows] = await Promise.all([
      this.prisma.jobListing.count({ where }),
      this.prisma.jobListing.findMany({
        where,
        include: JOB_INCLUDE,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: rows.map((r) => this.serializeJob(r)),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async listPublicJobs(query: FilterJobsDto, actor: AuthenticatedUser) {
    await this.syncExpiredListings();

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const now = new Date();

    const baseWhere = this.buildWhereFromFilter(
      { ...query, status: JobListingStatus.PUBLISHED },
      now,
    );

    const audienceConstraint: Prisma.JobListingWhereInput = {
      OR: [
        { audience: JobAudience.ENTIRE_NKST },
        {
          audience: JobAudience.CHURCH_ONLY,
          churchId: actor.churchId,
        },
      ],
    };

    const availabilityConstraint: Prisma.JobListingWhereInput = {
      OR: [{ deadline: null }, { deadline: { gte: now } }],
    };

    const where: Prisma.JobListingWhereInput = {
      AND: [baseWhere, audienceConstraint, availabilityConstraint],
    };

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [total, rows] = await Promise.all([
      this.prisma.jobListing.count({ where }),
      this.prisma.jobListing.findMany({
        where,
        include: JOB_INCLUDE,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: rows.map((r) => this.serializeJob(r)),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async getJobById(id: string, actor: AuthenticatedUser) {
    await this.syncExpiredListings();

    const job = await this.prisma.jobListing.findUnique({
      where: { id },
      include: JOB_INCLUDE,
    });
    if (!job) {
      throw new NotFoundException('Job listing not found.');
    }

    const isAdminForScope =
      actor.isPlatformAdmin ||
      (((await this.hasPermission(actor, POSITION_PERMISSIONS.JOBS_REVIEW, job.churchId)) ||
        (await this.hasPermission(actor, POSITION_PERMISSIONS.JOBS_MANAGE, job.churchId))) &&
        Boolean(job.churchId && this.getScopedChurchIds(actor).includes(job.churchId)));

    const isSubmitter = job.submittedById === actor.id;
    const isPublishedToActor =
      job.status === JobListingStatus.PUBLISHED &&
      (job.audience === JobAudience.ENTIRE_NKST ||
        (job.audience === JobAudience.CHURCH_ONLY && job.churchId === actor.churchId));

    if (!isAdminForScope && !isSubmitter && !isPublishedToActor) {
      throw new ForbiddenException('You do not have access to view this job listing.');
    }

    return this.serializeJob(job);
  }

  async updateJob(id: string, dto: UpdateJobDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.jobListing.findUnique({
      where: { id },
      include: { applicationMethods: true },
    });
    if (!existing) {
      throw new NotFoundException('Job listing not found.');
    }

    const isSubmitterEditable =
      existing.submittedById === actor.id &&
      (existing.status === JobListingStatus.PENDING_REVIEW ||
        existing.status === JobListingStatus.NEEDS_INFORMATION);

    if (!isSubmitterEditable) {
      await this.assertCanManage(actor, existing.churchId);
    }

    if (
      dto.audience === JobAudience.ENTIRE_NKST &&
      !actor.isPlatformAdmin
    ) {
      throw new ForbiddenException(
        'Only HQ Platform Administrators can set audience to Entire NKST.',
      );
    }

    const nextState = dto.state !== undefined ? dto.state : existing.state;
    const nextLga = dto.lga !== undefined ? dto.lga : existing.lga;
    const nextStreet =
      dto.streetAddress !== undefined ? dto.streetAddress : existing.streetAddress;
    this.validateLocation(nextState, nextLga);

    const contactPatch =
      dto.hasContactPerson !== undefined
        ? this.validateContactPerson(dto)
        : undefined;

    if (dto.applicationMethods !== undefined) {
      this.validateApplicationMethods(
        dto.applicationMethods,
        dto.applicationInstructions ?? existing.applicationInstructions ?? undefined,
        existing.status === JobListingStatus.PUBLISHED,
      );
    }

    if (dto.industryId || dto.skillIds) {
      await this.validateIndustryAndSkills(
        dto.industryId ?? existing.industryId,
        dto.skillIds,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.skillIds !== undefined) {
        await tx.jobListingSkill.deleteMany({ where: { jobListingId: id } });
        if (dto.skillIds.length > 0) {
          await tx.jobListingSkill.createMany({
            data: dto.skillIds.map((skillId) => ({ jobListingId: id, skillId })),
          });
        }
      }

      if (dto.applicationMethods !== undefined) {
        await tx.jobApplicationMethod.deleteMany({ where: { jobListingId: id } });
        if (dto.applicationMethods.length > 0) {
          await tx.jobApplicationMethod.createMany({
            data: dto.applicationMethods.map((m) => ({
              jobListingId: id,
              methodType: m.methodType,
              applicationUrl: m.applicationUrl?.trim() || null,
              applicationEmail: m.applicationEmail?.trim() || null,
              applicationPhone: m.applicationPhone?.trim() || null,
              submissionAddress: m.submissionAddress?.trim() || null,
              instructions: m.instructions?.trim() || null,
            })),
          });
        }
      }

      return tx.jobListing.update({
        where: { id },
        data: {
          title: dto.title !== undefined ? dto.title.trim() : undefined,
          organization:
            dto.organization !== undefined ? dto.organization.trim() : undefined,
          industryId: dto.industryId,
          description:
            dto.description !== undefined ? dto.description.trim() : undefined,
          qualifications:
            dto.qualifications !== undefined
              ? dto.qualifications?.trim() || null
              : undefined,
          employmentType:
            dto.employmentType !== undefined ? dto.employmentType : undefined,
          state: dto.state !== undefined ? dto.state?.trim() || null : undefined,
          lga: dto.lga !== undefined ? dto.lga?.trim() || null : undefined,
          streetAddress:
            dto.streetAddress !== undefined
              ? dto.streetAddress?.trim() || null
              : undefined,
          location: this.formatLocationSummary(
            nextState,
            nextLga,
            nextStreet,
            dto.location ?? existing.location,
          ),
          applicationInstructions:
            dto.applicationInstructions !== undefined
              ? dto.applicationInstructions?.trim() || null
              : undefined,
          deadline:
            dto.deadline === null
              ? null
              : dto.deadline
                ? new Date(dto.deadline)
                : undefined,
          ...(contactPatch ?? {}),
          audience: dto.audience,
          churchId:
            dto.audience === JobAudience.ENTIRE_NKST
              ? null
              : dto.churchId ?? existing.churchId,
          status:
            isSubmitterEditable &&
            existing.status === JobListingStatus.NEEDS_INFORMATION
              ? JobListingStatus.PENDING_REVIEW
              : undefined,
        },
        include: JOB_INCLUDE,
      });
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'job.updated',
        entityType: 'job_listing',
        entityId: updated.id,
        metadata: { title: updated.title, status: updated.status },
      },
    });

    return this.serializeJob(updated);
  }

  async reviewJob(id: string, dto: ReviewJobDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.jobListing.findUnique({
      where: { id },
      include: { applicationMethods: true },
    });
    if (!existing) {
      throw new NotFoundException('Job listing not found.');
    }

    await this.assertCanReview(actor, existing.churchId);

    if (
      dto.audience === JobAudience.ENTIRE_NKST &&
      !actor.isPlatformAdmin
    ) {
      throw new ForbiddenException(
        'Only HQ Platform Administrators can set audience to Entire NKST.',
      );
    }

    if (
      (dto.action === 'REJECT' || dto.action === 'REQUEST_INFORMATION') &&
      !dto.reviewNotes?.trim()
    ) {
      throw new BadRequestException(
        'Review notes are required when rejecting or requesting additional information.',
      );
    }

    const now = new Date();
    let nextStatus: JobListingStatus;
    if (dto.action === 'APPROVE') {
      if (dto.publishImmediately) {
        await this.assertCanManage(actor, existing.churchId);
        if (
          existing.applicationMethods.length === 0 &&
          !existing.applicationInstructions?.trim()
        ) {
          throw new BadRequestException(
            'Cannot publish without at least one application method or instruction.',
          );
        }
        nextStatus = JobListingStatus.PUBLISHED;
      } else {
        nextStatus = JobListingStatus.APPROVED;
      }
    } else if (dto.action === 'REJECT') {
      nextStatus = JobListingStatus.REJECTED;
    } else {
      nextStatus = JobListingStatus.NEEDS_INFORMATION;
    }

    const updated = await this.prisma.jobListing.update({
      where: { id },
      data: {
        status: nextStatus,
        audience: dto.audience ?? existing.audience,
        churchId:
          (dto.audience ?? existing.audience) === JobAudience.ENTIRE_NKST
            ? null
            : dto.churchId ?? existing.churchId,
        reviewNotes: dto.reviewNotes?.trim() || existing.reviewNotes,
        reviewedById: actor.id,
        reviewedAt: now,
        publishedById:
          nextStatus === JobListingStatus.PUBLISHED ? actor.id : existing.publishedById,
        publishedAt:
          nextStatus === JobListingStatus.PUBLISHED ? now : existing.publishedAt,
      },
      include: JOB_INCLUDE,
    });

    if (existing.submittedById && existing.submittedById !== actor.id) {
      await this.prisma.notification.create({
        data: {
          memberId: existing.submittedById,
          type: 'job_review',
          subjectType: 'job_listing',
          subjectId: existing.id,
          title: `Job Opportunity ${nextStatus.replace('_', ' ')}`,
          body:
            dto.reviewNotes?.trim() ||
            `Your job opportunity "${existing.title}" has been updated to ${nextStatus}.`,
        },
      });
    }

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: `job.review_${dto.action.toLowerCase()}`,
        entityType: 'job_listing',
        entityId: updated.id,
        metadata: {
          beforeStatus: existing.status,
          afterStatus: updated.status,
          audience: updated.audience,
          reviewNotes: updated.reviewNotes,
        },
      },
    });

    return this.serializeJob(updated);
  }

  async publishJob(id: string, dto: PublishJobDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.jobListing.findUnique({
      where: { id },
      include: { applicationMethods: true },
    });
    if (!existing) {
      throw new NotFoundException('Job listing not found.');
    }

    await this.assertCanManage(actor, existing.churchId);

    const nextAudience = dto.audience ?? existing.audience;
    if (nextAudience === JobAudience.ENTIRE_NKST && !actor.isPlatformAdmin) {
      throw new ForbiddenException(
        'Only HQ Platform Administrators can publish vacancies to the entire NKST community.',
      );
    }

    if (!existing.title?.trim() || !existing.organization?.trim() || !existing.description?.trim()) {
      throw new BadRequestException(
        'Job Title, Organization, and Job Description are required before publishing.',
      );
    }

    if (
      existing.applicationMethods.length === 0 &&
      !existing.applicationInstructions?.trim()
    ) {
      throw new BadRequestException(
        'At least one application method or instruction is required before publishing.',
      );
    }

    if (existing.deadline && existing.deadline.getTime() < Date.now()) {
      throw new BadRequestException(
        'Cannot publish an expired job listing. Update the deadline or clear it for Open Until Filled.',
      );
    }

    const updated = await this.prisma.jobListing.update({
      where: { id },
      data: {
        status: JobListingStatus.PUBLISHED,
        audience: nextAudience,
        churchId:
          nextAudience === JobAudience.ENTIRE_NKST
            ? null
            : dto.churchId ?? existing.churchId,
        publishedById: actor.id,
        publishedAt: new Date(),
      },
      include: JOB_INCLUDE,
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'job.published',
        entityType: 'job_listing',
        entityId: updated.id,
        metadata: {
          beforeStatus: existing.status,
          afterStatus: updated.status,
          audience: updated.audience,
        },
      },
    });

    return this.serializeJob(updated);
  }

  async archiveJob(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.jobListing.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Job listing not found.');
    }

    await this.assertCanManage(actor, existing.churchId);

    const updated = await this.prisma.jobListing.update({
      where: { id },
      data: {
        status: JobListingStatus.ARCHIVED,
        archivedAt: new Date(),
      },
      include: JOB_INCLUDE,
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'job.archived',
        entityType: 'job_listing',
        entityId: updated.id,
        metadata: {
          beforeStatus: existing.status,
          afterStatus: updated.status,
        },
      },
    });

    return this.serializeJob(updated);
  }

  async withdrawJob(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.jobListing.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Job listing not found.');
    }

    if (existing.submittedById !== actor.id) {
      await this.assertCanManage(actor, existing.churchId);
    }

    const updated = await this.prisma.jobListing.update({
      where: { id },
      data: {
        status: JobListingStatus.WITHDRAWN,
      },
      include: JOB_INCLUDE,
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'job.withdrawn',
        entityType: 'job_listing',
        entityId: updated.id,
        metadata: {
          beforeStatus: existing.status,
          afterStatus: updated.status,
        },
      },
    });

    return this.serializeJob(updated);
  }

  async bulkAction(dto: BulkJobActionDto, actor: AuthenticatedUser) {
    const results: unknown[] = [];
    for (const id of dto.ids) {
      if (dto.action === 'APPROVE') {
        results.push(
          await this.reviewJob(
            id,
            { action: 'APPROVE', reviewNotes: dto.reviewNotes },
            actor,
          ),
        );
      } else if (dto.action === 'REJECT') {
        results.push(
          await this.reviewJob(
            id,
            {
              action: 'REJECT',
              reviewNotes: dto.reviewNotes || 'Rejected in bulk review.',
            },
            actor,
          ),
        );
      } else if (dto.action === 'PUBLISH') {
        results.push(await this.publishJob(id, {}, actor));
      } else if (dto.action === 'ARCHIVE') {
        results.push(await this.archiveJob(id, actor));
      }
    }
    return { count: results.length, items: results };
  }
}
