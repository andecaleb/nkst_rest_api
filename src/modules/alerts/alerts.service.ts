import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { AlertPriority, AlertScope, AlertStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { serializeMemberCard } from '../../common/utils/privacy.util';
import {
  CreateAlertDto,
  CreateAlertTypeDto,
  FilterAlertsQueryDto,
  UpdateAlertDto,
  UpdateAlertMutePreferencesDto,
  UpdateAlertTypeDto,
} from './alerts.dto';

export const DEFAULT_ALERT_TYPES: Array<{
  key: string;
  label: string;
  colorPrimary: string;
  colorAccent: string;
  illustrationAsset: string;
  defaultPriority: AlertPriority;
  supportsCountdown: boolean;
  sortOrder: number;
}> = [
  {
    key: 'communion',
    label: 'Holy Communion',
    colorPrimary: '#6B1D2F',
    colorAccent: '#D4AF37',
    illustrationAsset: 'communion_chalice',
    defaultPriority: AlertPriority.NORMAL,
    supportsCountdown: true,
    sortOrder: 1,
  },
  {
    key: 'event',
    label: 'Event / Programme',
    colorPrimary: '#125C36',
    colorAccent: '#D97706',
    illustrationAsset: 'event_programme',
    defaultPriority: AlertPriority.NORMAL,
    supportsCountdown: true,
    sortOrder: 2,
  },
  {
    key: 'security',
    label: 'Security Concern',
    colorPrimary: '#991B1B',
    colorAccent: '#FCA5A5',
    illustrationAsset: 'security_warning',
    defaultPriority: AlertPriority.URGENT,
    supportsCountdown: false,
    sortOrder: 3,
  },
  {
    key: 'urgent',
    label: 'Urgent Notice',
    colorPrimary: '#B91C1C',
    colorAccent: '#FDE047',
    illustrationAsset: 'urgent_notice',
    defaultPriority: AlertPriority.URGENT,
    supportsCountdown: false,
    sortOrder: 4,
  },
  {
    key: 'project',
    label: 'Project Update',
    colorPrimary: '#1E40AF',
    colorAccent: '#93C5FD',
    illustrationAsset: 'project_building',
    defaultPriority: AlertPriority.NORMAL,
    supportsCountdown: false,
    sortOrder: 5,
  },
  {
    key: 'general',
    label: 'General Announcement',
    colorPrimary: '#1F2937',
    colorAccent: '#9CA3AF',
    illustrationAsset: 'general_announcement',
    defaultPriority: AlertPriority.LOW,
    supportsCountdown: false,
    sortOrder: 6,
  },
];

export const UNMUTABLE_ALERT_TYPE_KEYS = new Set(['security', 'urgent']);

const CHIP_TO_TYPE_KEYS: Record<string, string[]> = {
  services: ['communion'],
  events: ['event'],
  security: ['security'],
  projects: ['project'],
  urgent: ['urgent'],
  general: ['general'],
  communion: ['communion'],
  event: ['event'],
  project: ['project'],
};

@Injectable()
export class AlertsService implements OnModuleInit {
  private readonly retentionDays = Number(
    process.env.ALERT_HISTORY_RETENTION_DAYS || 90,
  );

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    // Non-fatal in test mocks or early startup before schema push
    try {
      await this.ensureDefaultAlertTypes();
    } catch {
      // Ignored during isolated unit test boot
    }
  }

  async ensureDefaultAlertTypes() {
    for (const seed of DEFAULT_ALERT_TYPES) {
      await this.prisma.alertType.upsert({
        where: { key: seed.key },
        update: {},
        create: {
          key: seed.key,
          label: seed.label,
          colorPrimary: seed.colorPrimary,
          colorAccent: seed.colorAccent,
          illustrationAsset: seed.illustrationAsset,
          defaultPriority: seed.defaultPriority,
          supportsCountdown: seed.supportsCountdown,
          sortOrder: seed.sortOrder,
          isActive: true,
        },
      });
    }
  }

  getServerTime() {
    const now = new Date();
    return {
      serverTime: now.toISOString(),
      epochMs: now.getTime(),
    };
  }

  // ==================== INTERNAL LIFECYCLE SYNC ====================

  async syncAlertLifecycleStatuses(now = new Date()) {
    await Promise.all([
      this.prisma.alert.updateMany({
        where: {
          deletedAt: null,
          status: AlertStatus.SCHEDULED,
          startsShowingAt: { lte: now },
          expiresAt: { gt: now },
        },
        data: { status: AlertStatus.ACTIVE },
      }),
      this.prisma.alert.updateMany({
        where: {
          deletedAt: null,
          status: { in: [AlertStatus.SCHEDULED, AlertStatus.ACTIVE] },
          expiresAt: { lte: now },
        },
        data: { status: AlertStatus.EXPIRED },
      }),
    ]);
  }

  private async resolveMemberRegionChain(churchId: string): Promise<string[]> {
    const church = await this.prisma.church.findUnique({
      where: { id: churchId },
      select: { regionId: true },
    });
    const regionIds: string[] = [];
    let cursor = church?.regionId ?? null;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      regionIds.push(cursor);
      const reg = await this.prisma.region.findUnique({
        where: { id: cursor },
        select: { parentId: true },
      });
      cursor = reg?.parentId ?? null;
    }
    return regionIds;
  }

  private buildMemberScopeFilter(churchId: string, regionIds: string[]) {
    const scopeOr: any[] = [
      { scope: AlertScope.GLOBAL },
      {
        scope: AlertScope.CHURCH,
        targetChurchIds: { has: churchId },
      },
    ];
    if (regionIds.length > 0) {
      scopeOr.push({
        scope: AlertScope.REGION,
        targetRegionIds: { hasSome: regionIds },
      });
    }
    return { OR: scopeOr };
  }

  private sortLaunchAlerts<
    T extends {
      priority: AlertPriority;
      eventStartsAt: Date | null;
      createdAt: Date;
    },
  >(alerts: T[]): T[] {
    const priorityRank = (p: AlertPriority) =>
      p === AlertPriority.URGENT ? 0 : p === AlertPriority.NORMAL ? 1 : 2;
    return [...alerts].sort((a, b) => {
      const rankDiff = priorityRank(a.priority) - priorityRank(b.priority);
      if (rankDiff !== 0) return rankDiff;

      if (a.eventStartsAt && b.eventStartsAt) {
        const diff = a.eventStartsAt.getTime() - b.eventStartsAt.getTime();
        if (diff !== 0) return diff;
      } else if (a.eventStartsAt && !b.eventStartsAt) {
        return -1;
      } else if (!a.eventStartsAt && b.eventStartsAt) {
        return 1;
      }

      return b.createdAt.getTime() - a.createdAt.getTime();
    });
  }

  // ==================== MEMBER ALERTS API ====================

  async getLaunchAlerts(user: AuthenticatedUser) {
    const now = new Date();
    await this.syncAlertLifecycleStatuses(now);
    const regionIds = await this.resolveMemberRegionChain(user.churchId);

    const raw = await this.prisma.alert.findMany({
      where: {
        deletedAt: null,
        status: AlertStatus.ACTIVE,
        startsShowingAt: { lte: now },
        expiresAt: { gt: now },
        ...this.buildMemberScopeFilter(user.churchId, regionIds),
      },
      include: {
        alertType: true,
        linkedProject: {
          select: { id: true, title: true, status: true, churchId: true },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            middleName: true,
            surname: true,
            photoUrl: true,
            churchId: true,
            verificationState: true,
            profileVisibility: true,
          },
        },
        reads: {
          where: { userId: user.id },
        },
      },
      take: 50,
    });

    const filtered = raw.filter((alert) => {
      const read = alert.reads[0];
      if (!read) return true;
      if (alert.priority === AlertPriority.URGENT) {
        return read.acknowledgedAt === null;
      }
      return read.dismissedAt === null && read.acknowledgedAt === null;
    });

    const sorted = this.sortLaunchAlerts(filtered);
    return {
      data: sorted.map((a) => this.serializeAlert(a, user)),
      meta: {
        serverTime: now.toISOString(),
        epochMs: now.getTime(),
        totalActive: sorted.length,
        carouselMaxPages: 5,
      },
    };
  }

  async listMemberAlerts(user: AuthenticatedUser, query: FilterAlertsQueryDto) {
    const now = new Date();
    await this.syncAlertLifecycleStatuses(now);
    const regionIds = await this.resolveMemberRegionChain(user.churchId);
    const retentionCutoff = new Date(
      now.getTime() - this.retentionDays * 24 * 60 * 60 * 1000,
    );

    const limit = Math.min(query.limit ?? 20, 100);
    const page = query.page ?? 1;

    const where: any = {
      deletedAt: null,
      status: { in: [AlertStatus.ACTIVE, AlertStatus.EXPIRED] },
      startsShowingAt: { lte: now },
      expiresAt: { gte: retentionCutoff },
      ...this.buildMemberScopeFilter(user.churchId, regionIds),
    };

    if (query.type && query.type.toLowerCase() !== 'all') {
      const normalized = query.type.toLowerCase().trim();
      const mapped = CHIP_TO_TYPE_KEYS[normalized];
      if (mapped) {
        where.typeKey = { in: mapped };
      } else {
        where.typeKey = normalized;
      }
    }

    const [alerts, unreadCandidates] = await Promise.all([
      this.prisma.alert.findMany({
        where,
        include: {
          alertType: true,
          linkedProject: {
            select: { id: true, title: true, status: true, churchId: true },
          },
          createdBy: {
            select: {
              id: true,
              firstName: true,
              middleName: true,
              surname: true,
              photoUrl: true,
              churchId: true,
              verificationState: true,
              profileVisibility: true,
            },
          },
          reads: { where: { userId: user.id } },
        },
        orderBy: [{ startsShowingAt: 'desc' }, { createdAt: 'desc' }],
        ...(query.cursor
          ? { cursor: { id: query.cursor }, skip: 1, take: limit }
          : { skip: (page - 1) * limit, take: limit }),
      }),
      this.prisma.alert.count({
        where: {
          ...where,
          reads: { none: { userId: user.id, seenAt: { not: null } } },
        },
      }),
    ]);

    const nextCursor =
      alerts.length === limit ? alerts[alerts.length - 1]?.id ?? null : null;

    return {
      data: alerts.map((a) => this.serializeAlert(a, user)),
      meta: {
        serverTime: now.toISOString(),
        epochMs: now.getTime(),
        unreadCount: unreadCandidates,
        page,
        limit,
        nextCursor,
        hasMore: alerts.length === limit,
      },
    };
  }

  async getMemberAlertDetail(user: AuthenticatedUser, alertId: string) {
    const now = new Date();
    await this.syncAlertLifecycleStatuses(now);
    const regionIds = await this.resolveMemberRegionChain(user.churchId);

    const alert = await this.prisma.alert.findFirst({
      where: {
        id: alertId,
        deletedAt: null,
        ...(!user.isPlatformAdmin
          ? {
              status: { in: [AlertStatus.ACTIVE, AlertStatus.EXPIRED] },
              ...this.buildMemberScopeFilter(user.churchId, regionIds),
            }
          : {}),
      },
      include: {
        alertType: true,
        linkedProject: {
          select: { id: true, title: true, status: true, churchId: true },
        },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            middleName: true,
            surname: true,
            photoUrl: true,
            churchId: true,
            verificationState: true,
            profileVisibility: true,
          },
        },
        reads: { where: { userId: user.id } },
      },
    });
    if (!alert) throw new NotFoundException('Alert not found');
    return this.serializeAlert(alert, user);
  }

  async markSeen(user: AuthenticatedUser, alertId: string) {
    await this.assertAlertAccessibleToUser(user, alertId);
    const now = new Date();
    return this.prisma.alertRead.upsert({
      where: { alertId_userId: { alertId, userId: user.id } },
      update: { seenAt: now },
      create: { alertId, userId: user.id, seenAt: now },
    });
  }

  async markDismissed(user: AuthenticatedUser, alertId: string) {
    await this.assertAlertAccessibleToUser(user, alertId);
    const now = new Date();
    return this.prisma.alertRead.upsert({
      where: { alertId_userId: { alertId, userId: user.id } },
      update: { seenAt: now, dismissedAt: now },
      create: { alertId, userId: user.id, seenAt: now, dismissedAt: now },
    });
  }

  async markAcknowledged(user: AuthenticatedUser, alertId: string) {
    await this.assertAlertAccessibleToUser(user, alertId);
    const now = new Date();
    return this.prisma.alertRead.upsert({
      where: { alertId_userId: { alertId, userId: user.id } },
      update: { seenAt: now, dismissedAt: now, acknowledgedAt: now },
      create: {
        alertId,
        userId: user.id,
        seenAt: now,
        dismissedAt: now,
        acknowledgedAt: now,
      },
    });
  }

  async markAllRead(user: AuthenticatedUser) {
    const now = new Date();
    const regionIds = await this.resolveMemberRegionChain(user.churchId);
    const alerts = await this.prisma.alert.findMany({
      where: {
        deletedAt: null,
        status: { in: [AlertStatus.ACTIVE, AlertStatus.EXPIRED] },
        ...this.buildMemberScopeFilter(user.churchId, regionIds),
      },
      select: { id: true },
      take: 250,
    });
    for (const a of alerts) {
      await this.prisma.alertRead.upsert({
        where: { alertId_userId: { alertId: a.id, userId: user.id } },
        update: { seenAt: now },
        create: { alertId: a.id, userId: user.id, seenAt: now },
      });
    }
    return { markedCount: alerts.length };
  }

  private async assertAlertAccessibleToUser(
    user: AuthenticatedUser,
    alertId: string,
  ) {
    if (user.isPlatformAdmin) {
      const exists = await this.prisma.alert.findFirst({
        where: { id: alertId, deletedAt: null },
        select: { id: true },
      });
      if (!exists) throw new NotFoundException('Alert not found');
      return;
    }
    const regionIds = await this.resolveMemberRegionChain(user.churchId);
    const alert = await this.prisma.alert.findFirst({
      where: {
        id: alertId,
        deletedAt: null,
        ...this.buildMemberScopeFilter(user.churchId, regionIds),
      },
      select: { id: true },
    });
    if (!alert) throw new NotFoundException('Alert not found or out of scope');
  }

  // ==================== ALERT MUTE SETTINGS ====================

  async getMutePreferences(userId: string) {
    const pref = await this.prisma.notificationPreference.findUnique({
      where: { memberId: userId },
    });
    const types = await this.prisma.alertType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return {
      mutedAlertTypeKeys: pref?.mutedAlertTypeKeys ?? [],
      unmutableKeys: Array.from(UNMUTABLE_ALERT_TYPE_KEYS),
      availableTypes: types.map((t) => ({
        key: t.key,
        label: t.label,
        canMute: !UNMUTABLE_ALERT_TYPE_KEYS.has(t.key),
        isMuted:
          !UNMUTABLE_ALERT_TYPE_KEYS.has(t.key) &&
          (pref?.mutedAlertTypeKeys ?? []).includes(t.key),
      })),
    };
  }

  async updateMutePreferences(
    userId: string,
    dto: UpdateAlertMutePreferencesDto,
  ) {
    const requested = (dto.mutedAlertTypeKeys ?? []).map((k) =>
      k.trim().toLowerCase(),
    );
    const blocked = requested.filter((k) => UNMUTABLE_ALERT_TYPE_KEYS.has(k));
    if (blocked.length > 0) {
      throw new ForbiddenException(
        `Urgent and security alerts (${blocked.join(', ')}) cannot be muted.`,
      );
    }

    const updated = await this.prisma.notificationPreference.upsert({
      where: { memberId: userId },
      update: { mutedAlertTypeKeys: Array.from(new Set(requested)) },
      create: {
        memberId: userId,
        mutedAlertTypeKeys: Array.from(new Set(requested)),
      },
    });
    return {
      mutedAlertTypeKeys: updated.mutedAlertTypeKeys,
      unmutableKeys: Array.from(UNMUTABLE_ALERT_TYPE_KEYS),
    };
  }

  // ==================== ADMIN ALERT TYPES ====================

  async listAlertTypes(includeInactive = false) {
    await this.ensureDefaultAlertTypes();
    return this.prisma.alertType.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    });
  }

  async createAlertType(actor: AuthenticatedUser, dto: CreateAlertTypeDto) {
    if (!actor.isPlatformAdmin) {
      throw new ForbiddenException('Only Superadmins can manage alert types');
    }
    const key = dto.key.trim().toLowerCase();
    const existing = await this.prisma.alertType.findUnique({ where: { key } });
    if (existing) {
      throw new ConflictException(`Alert type "${key}" already exists`);
    }
    const created = await this.prisma.alertType.create({
      data: {
        key,
        label: dto.label.trim(),
        colorPrimary: dto.colorPrimary.trim(),
        colorAccent: dto.colorAccent.trim(),
        illustrationAsset: dto.illustrationAsset.trim(),
        defaultPriority: dto.defaultPriority ?? AlertPriority.NORMAL,
        supportsCountdown: dto.supportsCountdown ?? false,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 10,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'alert_type:create',
        entityType: 'alert_type',
        entityId: created.id,
        metadata: { key: created.key, label: created.label },
      },
    });
    return created;
  }

  async updateAlertType(
    actor: AuthenticatedUser,
    keyOrId: string,
    dto: UpdateAlertTypeDto,
  ) {
    if (!actor.isPlatformAdmin) {
      throw new ForbiddenException('Only Superadmins can manage alert types');
    }
    const existing = await this.prisma.alertType.findFirst({
      where: { OR: [{ id: keyOrId }, { key: keyOrId.toLowerCase() }] },
    });
    if (!existing) throw new NotFoundException('Alert type not found');

    const updated = await this.prisma.alertType.update({
      where: { id: existing.id },
      data: {
        ...(dto.label !== undefined ? { label: dto.label.trim() } : {}),
        ...(dto.colorPrimary !== undefined
          ? { colorPrimary: dto.colorPrimary.trim() }
          : {}),
        ...(dto.colorAccent !== undefined
          ? { colorAccent: dto.colorAccent.trim() }
          : {}),
        ...(dto.illustrationAsset !== undefined
          ? { illustrationAsset: dto.illustrationAsset.trim() }
          : {}),
        ...(dto.defaultPriority !== undefined
          ? { defaultPriority: dto.defaultPriority }
          : {}),
        ...(dto.supportsCountdown !== undefined
          ? { supportsCountdown: dto.supportsCountdown }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'alert_type:update',
        entityType: 'alert_type',
        entityId: updated.id,
        metadata: dto as any,
      },
    });
    return updated;
  }

  // ==================== ADMIN ALERTS CRUD + SCOPE SECURITY ====================

  private assertCanPublishAlert(
    actor: AuthenticatedUser,
    scope: AlertScope,
    targetRegionIds: string[],
    targetChurchIds: string[],
  ) {
    if (actor.isPlatformAdmin) {
      if (scope === AlertScope.REGION && targetRegionIds.length === 0) {
        throw new BadRequestException(
          'Select at least one region for REGION-scoped alerts',
        );
      }
      if (scope === AlertScope.CHURCH && targetChurchIds.length === 0) {
        throw new BadRequestException(
          'Select at least one church for CHURCH-scoped alerts',
        );
      }
      return;
    }

    if (actor.administeredChurchIds.length === 0) {
      throw new ForbiddenException('Only Superadmins or Church Admins can publish alerts');
    }

    if (scope !== AlertScope.CHURCH) {
      throw new ForbiddenException(
        'Subadmins can only create CHURCH-scoped alerts for their assigned church(es)',
      );
    }

    if (targetRegionIds.length > 0) {
      throw new ForbiddenException(
        'Subadmins cannot target regions',
      );
    }

    if (targetChurchIds.length === 0) {
      throw new ForbiddenException(
        'Subadmins must specify targetChurchIds within their assigned church(es)',
      );
    }

    const unauthorizedChurch = targetChurchIds.find(
      (cid) => !actor.administeredChurchIds.includes(cid),
    );
    if (unauthorizedChurch) {
      throw new ForbiddenException(
        'Subadmins cannot publish alerts to another church',
      );
    }
  }

  async getReachEstimate(
    actor: AuthenticatedUser,
    scope: AlertScope,
    targetRegionIds: string[] = [],
    targetChurchIds: string[] = [],
  ) {
    this.assertCanPublishAlert(
      actor,
      scope,
      targetRegionIds,
      targetChurchIds.length > 0 || actor.isPlatformAdmin
        ? targetChurchIds
        : actor.administeredChurchIds,
    );

    const where: any = { deletedAt: null, deactivatedAt: null };
    if (scope === AlertScope.CHURCH) {
      where.churchId = {
        in:
          targetChurchIds.length > 0
            ? targetChurchIds
            : actor.administeredChurchIds,
      };
    } else if (scope === AlertScope.REGION && targetRegionIds.length > 0) {
      where.church = { regionId: { in: targetRegionIds } };
    }

    const memberCount = await this.prisma.member.count({ where });
    return { scope, memberCount };
  }

  async listAdminAlerts(actor: AuthenticatedUser, query: FilterAlertsQueryDto) {
    await this.syncAlertLifecycleStatuses();
    const limit = Math.min(query.limit ?? 20, 100);
    const page = query.page ?? 1;

    const where: any = { deletedAt: null };
    if (!actor.isPlatformAdmin) {
      if (actor.administeredChurchIds.length === 0) {
        throw new ForbiddenException('Admin role required');
      }
      where.scope = AlertScope.CHURCH;
      where.targetChurchIds = { hasSome: actor.administeredChurchIds };
    } else {
      if (query.scope) where.scope = query.scope;
      if (query.regionId) where.targetRegionIds = { has: query.regionId };
    }

    if (query.status) where.status = query.status;
    if (query.type && query.type.toLowerCase() !== 'all') {
      where.typeKey = query.type.toLowerCase().trim();
    }

    const [alerts, total] = await Promise.all([
      this.prisma.alert.findMany({
        where,
        include: {
          alertType: true,
          linkedProject: { select: { id: true, title: true, status: true } },
          createdBy: {
            select: {
              id: true,
              firstName: true,
              middleName: true,
              surname: true,
              photoUrl: true,
              churchId: true,
              verificationState: true,
              profileVisibility: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.alert.count({ where }),
    ]);

    return {
      data: alerts.map((a) => this.serializeAlert(a, actor)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async createAlert(actor: AuthenticatedUser, dto: CreateAlertDto) {
    await this.ensureDefaultAlertTypes();
    const typeKey = dto.typeKey.trim().toLowerCase();
    const alertType = await this.prisma.alertType.findUnique({
      where: { key: typeKey },
    });
    if (!alertType || !alertType.isActive) {
      throw new BadRequestException(`Unknown or inactive alert type: ${typeKey}`);
    }

    const targetRegionIds = dto.targetRegionIds ?? [];
    const targetChurchIds = dto.targetChurchIds ?? [];
    this.assertCanPublishAlert(actor, dto.scope, targetRegionIds, targetChurchIds);

    const now = new Date();
    const startsShowingAt = dto.startsShowingAt
      ? new Date(dto.startsShowingAt)
      : now;
    const expiresAt = new Date(dto.expiresAt);
    if (expiresAt <= startsShowingAt) {
      throw new BadRequestException('expiresAt must be after startsShowingAt');
    }

    const effectiveStatus =
      dto.status === AlertStatus.DRAFT
        ? AlertStatus.DRAFT
        : startsShowingAt > now
          ? AlertStatus.SCHEDULED
          : AlertStatus.ACTIVE;

    const created = await this.prisma.alert.create({
      data: {
        typeKey,
        title: dto.title.trim(),
        body: dto.body.trim(),
        imageUrl: dto.imageUrl?.trim() || null,
        scope: dto.scope,
        targetRegionIds,
        targetChurchIds,
        locationTag: dto.locationTag?.trim() || null,
        priority: dto.priority ?? alertType.defaultPriority,
        eventStartsAt: dto.eventStartsAt ? new Date(dto.eventStartsAt) : null,
        startsShowingAt,
        expiresAt,
        ctaLabel: dto.ctaLabel?.trim() || null,
        ctaAction: dto.ctaAction?.trim() || null,
        linkedProjectId: dto.linkedProjectId ?? null,
        status: effectiveStatus,
        createdById: actor.id,
      },
      include: {
        alertType: true,
        linkedProject: { select: { id: true, title: true, status: true } },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            middleName: true,
            surname: true,
            photoUrl: true,
            churchId: true,
            verificationState: true,
            profileVisibility: true,
          },
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action:
          effectiveStatus === AlertStatus.ACTIVE
            ? 'alert:publish'
            : 'alert:create',
        entityType: 'alert',
        entityId: created.id,
        metadata: {
          typeKey: created.typeKey,
          scope: created.scope,
          priority: created.priority,
          status: created.status,
          targetRegionIds: created.targetRegionIds,
          targetChurchIds: created.targetChurchIds,
        },
      },
    });

    if (effectiveStatus === AlertStatus.ACTIVE) {
      await this.dispatchAlertPushAndNotifications(created);
    }

    return this.serializeAlert(created, actor);
  }

  async updateAlert(
    actor: AuthenticatedUser,
    alertId: string,
    dto: UpdateAlertDto,
  ) {
    const existing = await this.prisma.alert.findFirst({
      where: { id: alertId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Alert not found');

    if (!actor.isPlatformAdmin) {
      if (existing.createdById !== actor.id) {
        throw new ForbiddenException('Subadmins can only edit their own alerts');
      }
      const nextScope = dto.scope ?? existing.scope;
      const nextRegions = dto.targetRegionIds ?? existing.targetRegionIds;
      const nextChurches = dto.targetChurchIds ?? existing.targetChurchIds;
      this.assertCanPublishAlert(actor, nextScope, nextRegions, nextChurches);
    }

    const updated = await this.prisma.alert.update({
      where: { id: alertId },
      data: {
        ...(dto.typeKey !== undefined ? { typeKey: dto.typeKey.trim().toLowerCase() } : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.body !== undefined ? { body: dto.body.trim() } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl?.trim() || null } : {}),
        ...(dto.scope !== undefined ? { scope: dto.scope } : {}),
        ...(dto.targetRegionIds !== undefined ? { targetRegionIds: dto.targetRegionIds } : {}),
        ...(dto.targetChurchIds !== undefined ? { targetChurchIds: dto.targetChurchIds } : {}),
        ...(dto.locationTag !== undefined ? { locationTag: dto.locationTag?.trim() || null } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.eventStartsAt !== undefined
          ? { eventStartsAt: dto.eventStartsAt ? new Date(dto.eventStartsAt) : null }
          : {}),
        ...(dto.startsShowingAt !== undefined
          ? { startsShowingAt: new Date(dto.startsShowingAt) }
          : {}),
        ...(dto.expiresAt !== undefined ? { expiresAt: new Date(dto.expiresAt) } : {}),
        ...(dto.ctaLabel !== undefined ? { ctaLabel: dto.ctaLabel?.trim() || null } : {}),
        ...(dto.ctaAction !== undefined ? { ctaAction: dto.ctaAction?.trim() || null } : {}),
        ...(dto.linkedProjectId !== undefined
          ? { linkedProjectId: dto.linkedProjectId || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: {
        alertType: true,
        linkedProject: { select: { id: true, title: true, status: true } },
        createdBy: {
          select: {
            id: true,
            firstName: true,
            middleName: true,
            surname: true,
            photoUrl: true,
            churchId: true,
            verificationState: true,
            profileVisibility: true,
          },
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'alert:update',
        entityType: 'alert',
        entityId: alertId,
        metadata: dto as any,
      },
    });

    return this.serializeAlert(updated, actor);
  }

  async deleteAlert(actor: AuthenticatedUser, alertId: string) {
    const existing = await this.prisma.alert.findFirst({
      where: { id: alertId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Alert not found');

    if (!actor.isPlatformAdmin && existing.createdById !== actor.id) {
      throw new ForbiddenException('Subadmins can only delete their own alerts');
    }

    const now = new Date();
    await this.prisma.alert.update({
      where: { id: alertId },
      data: { deletedAt: now, status: AlertStatus.ARCHIVED },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'alert:delete',
        entityType: 'alert',
        entityId: alertId,
        metadata: { title: existing.title, scope: existing.scope },
      },
    });

    return { deleted: true, id: alertId };
  }

  // ==================== PUSH TOPICS & NOTIFICATION DISPATCH ====================

  buildPushTopicsForAlert(alert: {
    scope: AlertScope;
    targetRegionIds: string[];
    targetChurchIds: string[];
    priority: AlertPriority;
  }): { topics: string[]; channel: string } {
    const topics: string[] = [];
    if (alert.scope === AlertScope.GLOBAL) {
      topics.push('all');
    } else if (alert.scope === AlertScope.REGION) {
      for (const rid of alert.targetRegionIds) topics.push(`region:${rid}`);
    } else if (alert.scope === AlertScope.CHURCH) {
      for (const cid of alert.targetChurchIds) topics.push(`church:${cid}`);
    }
    const channel = alert.priority === AlertPriority.URGENT ? 'urgent' : 'default';
    return { topics, channel };
  }

  async dispatchAlertPushAndNotifications(alert: {
    id: string;
    typeKey: string;
    title: string;
    body: string;
    scope: AlertScope;
    targetRegionIds: string[];
    targetChurchIds: string[];
    priority: AlertPriority;
  }) {
    const memberWhere: any = { deletedAt: null, deactivatedAt: null };
    if (alert.scope === AlertScope.CHURCH) {
      memberWhere.churchId = { in: alert.targetChurchIds };
    } else if (alert.scope === AlertScope.REGION) {
      memberWhere.church = { regionId: { in: alert.targetRegionIds } };
    }

    const isUnmutable =
      alert.priority === AlertPriority.URGENT ||
      UNMUTABLE_ALERT_TYPE_KEYS.has(alert.typeKey);

    const recipients = await this.prisma.member.findMany({
      where: memberWhere,
      select: {
        id: true,
        notificationPreference: { select: { mutedAlertTypeKeys: true } },
      },
      take: 2000,
    });

    const eligibleIds = recipients
      .filter((r) => {
        if (isUnmutable) return true;
        const muted = r.notificationPreference?.mutedAlertTypeKeys ?? [];
        return !muted.includes(alert.typeKey);
      })
      .map((r) => r.id);

    if (eligibleIds.length > 0) {
      await this.prisma.notification.createMany({
        data: eligibleIds.map((memberId) => ({
          memberId,
          type: `alert:${alert.typeKey}`,
          subjectType: 'alert',
          subjectId: alert.id,
          title: alert.title,
          body: alert.body.slice(0, 140), // Never leak member PII in push/notification payloads
        })),
      });
    }

    await this.prisma.alert.update({
      where: { id: alert.id },
      data: { pushSentAt: new Date() },
    });

    return {
      notifiedCount: eligibleIds.length,
      ...this.buildPushTopicsForAlert(alert),
    };
  }

  async processScheduledAlertsAndReminders(now = new Date()) {
    await this.syncAlertLifecycleStatuses(now);

    // Dispatch publish pushes for active alerts that haven't pushed yet
    const unpushed = await this.prisma.alert.findMany({
      where: {
        deletedAt: null,
        status: AlertStatus.ACTIVE,
        startsShowingAt: { lte: now },
        expiresAt: { gt: now },
        pushSentAt: null,
      },
    });
    for (const a of unpushed) {
      await this.dispatchAlertPushAndNotifications(a);
    }

    // 24h & 1h event reminders
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const in1h = new Date(now.getTime() + 60 * 60 * 1000);

    const due24h = await this.prisma.alert.findMany({
      where: {
        deletedAt: null,
        status: AlertStatus.ACTIVE,
        eventStartsAt: { gt: now, lte: in24h },
        reminder24hSentAt: null,
      },
    });
    for (const a of due24h) {
      await this.dispatchAlertPushAndNotifications({
        ...a,
        title: `Reminder (24h): ${a.title}`,
      });
      await this.prisma.alert.update({
        where: { id: a.id },
        data: { reminder24hSentAt: now },
      });
    }

    const due1h = await this.prisma.alert.findMany({
      where: {
        deletedAt: null,
        status: AlertStatus.ACTIVE,
        eventStartsAt: { gt: now, lte: in1h },
        reminder1hSentAt: null,
      },
    });
    for (const a of due1h) {
      await this.dispatchAlertPushAndNotifications({
        ...a,
        title: `Starting in 1h: ${a.title}`,
      });
      await this.prisma.alert.update({
        where: { id: a.id },
        data: { reminder1hSentAt: now },
      });
    }

    return {
      publishedCount: unpushed.length,
      reminded24h: due24h.length,
      reminded1h: due1h.length,
    };
  }

  private serializeAlert(alert: any, viewer?: AuthenticatedUser) {
    const read = Array.isArray(alert.reads) ? alert.reads[0] ?? null : null;
    const { reads: _reads, ...rest } = alert;
    return {
      ...rest,
      createdBy: alert.createdBy
        ? serializeMemberCard(alert.createdBy, viewer)
        : undefined,
      isRead: Boolean(read?.seenAt),
      isDismissed: Boolean(read?.dismissedAt),
      isAcknowledged: Boolean(read?.acknowledgedAt),
      seenAt: read?.seenAt ?? null,
      dismissedAt: read?.dismissedAt ?? null,
      acknowledgedAt: read?.acknowledgedAt ?? null,
    };
  }
}
