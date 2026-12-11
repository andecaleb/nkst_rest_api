import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AlertPriority, AlertScope, AlertStatus, VerificationState } from '@prisma/client';
import { AlertsService } from '../../src/modules/alerts/alerts.service';
import { AuthenticatedUser } from '../../src/common/decorators/current-user.decorator';

describe('AlertsService (Section 10 Acceptance Criteria)', () => {
  const churchAId = '11111111-1111-4111-8111-111111111111';
  const churchBId = '22222222-2222-4222-8222-222222222222';
  const regionAId = '33333333-3333-4333-8333-333333333333';

  const superadmin: AuthenticatedUser = {
    id: 'super-1',
    email: 'super@nkst.org',
    phone: '+2348000000001',
    churchId: churchAId,
    verificationState: VerificationState.verified,
    isPlatformAdmin: true,
    administeredChurchIds: [churchAId],
    roles: ['MEMBER', 'PLATFORM_ADMIN'],
  };

  const subadminA: AuthenticatedUser = {
    id: 'sub-a',
    email: 'suba@nkst.org',
    phone: '+2348000000002',
    churchId: churchAId,
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: [churchAId],
    roles: ['MEMBER', 'CHURCH_ADMIN'],
  };

  const memberA: AuthenticatedUser = {
    id: 'member-a',
    email: 'membera@nkst.org',
    phone: '+2348000000003',
    churchId: churchAId,
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: [],
    roles: ['MEMBER'],
  };

  function makePrismaMock() {
    const auditLogs: any[] = [];
    const alertsStore: any[] = [];
    const alertReads: any[] = [];
    const notifications: any[] = [];

    return {
      auditLogs,
      alertsStore,
      alertReads,
      notifications,
      alertType: {
        upsert: jest.fn(async ({ create }) => create),
        findUnique: jest.fn(async ({ where }) => ({
          id: `type-${where.key}`,
          key: where.key,
          label: where.key.toUpperCase(),
          colorPrimary: '#125C36',
          colorAccent: '#D4AF37',
          illustrationAsset: 'general_announcement',
          defaultPriority:
            where.key === 'security' || where.key === 'urgent'
              ? AlertPriority.URGENT
              : AlertPriority.NORMAL,
          supportsCountdown: where.key === 'communion' || where.key === 'event',
          isActive: true,
        })),
        findMany: jest.fn(async () => []),
      },
      church: {
        findUnique: jest.fn(async ({ where }) => ({
          id: where.id,
          regionId: where.id === churchAId ? regionAId : null,
        })),
      },
      region: {
        findUnique: jest.fn(async () => ({ parentId: null })),
      },
      alert: {
        updateMany: jest.fn(async () => ({ count: 0 })),
        create: jest.fn(async ({ data }) => {
          const rec = {
            id: `alert-${alertsStore.length + 1}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
            alertType: {
              key: data.typeKey,
              label: data.typeKey,
              colorPrimary: '#125C36',
              colorAccent: '#D4AF37',
              illustrationAsset: 'general_announcement',
              supportsCountdown: data.typeKey === 'communion',
            },
            createdBy: {
              id: data.createdById,
              firstName: 'Admin',
              surname: 'User',
              profileVisibility: 'public',
              verificationState: 'verified',
              churchId: churchAId,
            },
          };
          alertsStore.push(rec);
          return rec;
        }),
        findMany: jest.fn<any, any[]>(async () => alertsStore),
        findFirst: jest.fn(async ({ where }) =>
          alertsStore.find((a) => a.id === where.id) ?? null,
        ),
        update: jest.fn(async ({ where, data }) => {
          const found = alertsStore.find((a) => a.id === where.id) ?? {};
          return { ...found, ...data };
        }),
        count: jest.fn(async () => alertsStore.length),
      },
      alertRead: {
        upsert: jest.fn(async ({ where, update, create }) => {
          const idx = alertReads.findIndex(
            (r) =>
              r.alertId === where.alertId_userId.alertId &&
              r.userId === where.alertId_userId.userId,
          );
          if (idx >= 0) {
            alertReads[idx] = { ...alertReads[idx], ...update };
            return alertReads[idx];
          }
          alertReads.push(create);
          return create;
        }),
      },
      member: {
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 42),
      },
      notification: {
        createMany: jest.fn(async ({ data }) => {
          notifications.push(...data);
          return { count: data.length };
        }),
      },
      notificationPreference: {
        findUnique: jest.fn(async () => null),
        upsert: jest.fn(async ({ create }) => create),
      },
      auditLog: {
        create: jest.fn(async ({ data }) => {
          auditLogs.push(data);
          return data;
        }),
      },
    };
  }

  it('prevents Subadmin from publishing an alert to another church or GLOBAL scope (403)', async () => {
    const prisma = makePrismaMock();
    const service = new AlertsService(prisma as any);
    const future = new Date(Date.now() + 86400000).toISOString();

    await expect(
      service.createAlert(subadminA, {
        typeKey: 'general',
        title: 'Unauthorized Church B Alert',
        body: 'Attempting to cross scope',
        scope: AlertScope.CHURCH,
        targetChurchIds: [churchBId],
        expiresAt: future,
      }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.createAlert(subadminA, {
        typeKey: 'general',
        title: 'Unauthorized Global Alert',
        body: 'Attempting global scope',
        scope: AlertScope.GLOBAL,
        expiresAt: future,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows Subadmin to publish CHURCH-scoped alert strictly for their own church', async () => {
    const prisma = makePrismaMock();
    const service = new AlertsService(prisma as any);
    const future = new Date(Date.now() + 86400000).toISOString();

    const created = await service.createAlert(subadminA, {
      typeKey: 'communion',
      title: 'Sunday Communion',
      body: 'Holy Communion at 8:00 AM',
      scope: AlertScope.CHURCH,
      targetChurchIds: [churchAId],
      eventStartsAt: future,
      expiresAt: future,
    });

    expect(created.scope).toBe(AlertScope.CHURCH);
    expect(created.targetChurchIds).toEqual([churchAId]);
    expect(prisma.auditLogs.some((l) => l.action === 'alert:publish')).toBe(true);
  });

  it('queries Church-scoped + Region-scoped + GLOBAL alerts without leaking Church B alerts', async () => {
    const prisma = makePrismaMock();
    const service = new AlertsService(prisma as any);

    await service.getLaunchAlerts(memberA);

    const callArg = (prisma.alert.findMany.mock.calls[0] as any)[0];
    const scopeOr = callArg.where.OR;
    expect(scopeOr).toEqual(
      expect.arrayContaining([
        { scope: AlertScope.GLOBAL },
        { scope: AlertScope.CHURCH, targetChurchIds: { has: churchAId } },
        { scope: AlertScope.REGION, targetRegionIds: { hasSome: [regionAId] } },
      ]),
    );
  });

  it('orders URGENT alerts first and keeps URGENT alerts in launch until acknowledged', async () => {
    const prisma = makePrismaMock();
    const now = Date.now();
    prisma.alertsStore.push(
      {
        id: 'normal-early',
        typeKey: 'event',
        title: 'Youth Event',
        body: 'Soon event',
        scope: AlertScope.GLOBAL,
        priority: AlertPriority.NORMAL,
        eventStartsAt: new Date(now + 3600000),
        createdAt: new Date(now - 5000),
        reads: [],
      },
      {
        id: 'urgent-later',
        typeKey: 'security',
        title: 'Security Advisory',
        body: 'Stay alert',
        scope: AlertScope.GLOBAL,
        priority: AlertPriority.URGENT,
        eventStartsAt: null,
        createdAt: new Date(now - 10000),
        reads: [],
      },
    );

    const service = new AlertsService(prisma as any);
    const launch1 = await service.getLaunchAlerts(memberA);
    expect(launch1.data[0].id).toBe('urgent-later');
    expect(launch1.data[1].id).toBe('normal-early');

    // Dismissing URGENT without acknowledging keeps it active at launch
    prisma.alertsStore[1].reads = [{ seenAt: new Date(), dismissedAt: new Date(), acknowledgedAt: null }];
    const launch2 = await service.getLaunchAlerts(memberA);
    expect(launch2.data.some((a: any) => a.id === 'urgent-later')).toBe(true);

    // Once acknowledged, it leaves launch carousel
    prisma.alertsStore[1].reads = [
      { seenAt: new Date(), dismissedAt: new Date(), acknowledgedAt: new Date() },
    ];
    const launch3 = await service.getLaunchAlerts(memberA);
    expect(launch3.data.some((a: any) => a.id === 'urgent-later')).toBe(false);
  });

  it('excludes EXPIRED alerts from launch but includes them in Notifications history', async () => {
    const prisma = makePrismaMock();
    const service = new AlertsService(prisma as any);

    await service.getLaunchAlerts(memberA);
    const launchWhere = (prisma.alert.findMany.mock.calls[0] as any)[0].where;
    expect(launchWhere.status).toBe(AlertStatus.ACTIVE);

    await service.listMemberAlerts(memberA, { page: 1, limit: 20 });
    const historyWhere = (prisma.alert.findMany.mock.calls[1] as any)[0].where;
    expect(historyWhere.status).toEqual({
      in: [AlertStatus.ACTIVE, AlertStatus.EXPIRED],
    });
  });

  it('blocks muting security and urgent alert types', async () => {
    const prisma = makePrismaMock();
    const service = new AlertsService(prisma as any);

    await expect(
      service.updateMutePreferences(memberA.id, {
        mutedAlertTypeKeys: ['security'],
      }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.updateMutePreferences(memberA.id, {
        mutedAlertTypeKeys: ['urgent'],
      }),
    ).rejects.toThrow(ForbiddenException);

    const allowed = await service.updateMutePreferences(memberA.id, {
      mutedAlertTypeKeys: ['general', 'event'],
    });
    expect(allowed.mutedAlertTypeKeys).toEqual(['general', 'event']);
  });

  it('exposes server UTC time for countdown clock sync', () => {
    const prisma = makePrismaMock();
    const service = new AlertsService(prisma as any);
    const time = service.getServerTime();
    expect(typeof time.epochMs).toBe('number');
    expect(Date.parse(time.serverTime)).not.toBeNaN();
  });

  it('prevents Superadmin from creating alert with expiry before start time', async () => {
    const prisma = makePrismaMock();
    const service = new AlertsService(prisma as any);
    const start = new Date(Date.now() + 86400000).toISOString();
    const end = new Date(Date.now() + 3600000).toISOString();

    await expect(
      service.createAlert(superadmin, {
        typeKey: 'general',
        title: 'Bad Dates',
        body: 'Expires before showing',
        scope: AlertScope.GLOBAL,
        startsShowingAt: start,
        expiresAt: end,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
