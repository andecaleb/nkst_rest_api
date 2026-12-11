import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  ProjectStatus,
  VerificationState,
} from '@prisma/client';
import { ProjectsService } from '../../src/modules/projects/projects.service';
import { AuthenticatedUser } from '../../src/common/decorators/current-user.decorator';

describe('ProjectsService (Section 10 Acceptance Criteria)', () => {
  const churchAId = '11111111-1111-4111-8111-111111111111';
  const churchBId = '22222222-2222-4222-8222-222222222222';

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

  const memberB: AuthenticatedUser = {
    id: 'member-b',
    email: 'memberb@nkst.org',
    phone: '+2348000000004',
    churchId: churchBId,
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: [],
    roles: ['MEMBER'],
  };

  function makePrismaMock(initialProject?: Partial<any>) {
    const statusLogs: any[] = [];
    const auditLogs: any[] = [];
    const notifications: any[] = [];
    const contributions: any[] = [];
    const updates: any[] = [];
    const contacts: any[] = [];

    const projectRecord: any = {
      id: 'proj-1',
      churchId: churchAId,
      title: 'Sanctuary Roof',
      summary: 'New roof for main hall',
      description: 'Detailed construction plan',
      category: 'Building',
      locationText: 'Mkar',
      status: ProjectStatus.DRAFT,
      progressStatus: 'PLANNED',
      currency: 'NGN',
      targetAmount: 1000000,
      amountRaised: 0,
      coverImageUrl: null,
      createdById: subadminA.id,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      church: { id: churchAId, name: 'NKST Mkar', state: 'Benue', lga: 'Gboko' },
      ...initialProject,
    };

    const txClient: any = {
      project: {
        create: jest.fn(async ({ data }) => ({ ...projectRecord, ...data })),
        findUniqueOrThrow: jest.fn(async () => projectRecord),
        update: jest.fn(async ({ data }) => {
          Object.assign(projectRecord, data);
          return projectRecord;
        }),
      },
      projectContribution: {
        create: jest.fn(async ({ data }) => {
          const rec = { id: `contrib-${contributions.length + 1}`, ...data };
          contributions.push(rec);
          return rec;
        }),
        aggregate: jest.fn(async () => ({
          _sum: {
            amount: contributions.reduce((s, c) => s + Number(c.amount), 0),
          },
        })),
      },
      projectStatusLog: {
        create: jest.fn(async ({ data }) => {
          statusLogs.push(data);
          return data;
        }),
      },
      auditLog: {
        create: jest.fn(async ({ data }) => {
          auditLogs.push(data);
          return data;
        }),
      },
      notification: {
        create: jest.fn(async ({ data }) => {
          notifications.push(data);
          return data;
        }),
      },
    };

    const prisma: any = {
      projectRecord,
      statusLogs,
      auditLogs,
      notifications,
      contributions,
      updates,
      contacts,
      church: {
        findFirst: jest.fn(async () => projectRecord.church),
      },
      member: {
        findFirst: jest.fn(async ({ where }) => {
          if (where.id === 'member-same-church') {
            return {
              id: 'member-same-church',
              firstName: 'Terna',
              surname: 'Aka',
              phone: '+2348011111111',
              email: 'terna@nkst.org',
              churchId: churchAId,
              profileVisibility: 'public',
              verificationState: 'verified',
            };
          }
          if (where.id === 'member-other-church') {
            return {
              id: 'member-other-church',
              firstName: 'Other',
              surname: 'Church',
              phone: '+2348022222222',
              email: 'other@nkst.org',
              churchId: churchBId,
              profileVisibility: 'public',
              verificationState: 'verified',
            };
          }
          return null;
        }),
      },
      project: {
        findFirst: jest.fn(async () => projectRecord),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 0),
        update: txClient.project.update,
      },
      projectUpdate: {
        create: jest.fn(async ({ data }) => {
          const rec = {
            id: `upd-${updates.length + 1}`,
            ...data,
            createdAt: new Date(),
            createdBy: {
              id: subadminA.id,
              firstName: 'Sub',
              surname: 'Admin',
              churchId: churchAId,
              profileVisibility: 'public',
              verificationState: 'verified',
            },
          };
          updates.push(rec);
          return rec;
        }),
      },
      projectContact: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async ({ data }) => {
          const member = await prisma.member.findFirst({ where: { id: data.userId } });
          const rec = { id: `ct-${contacts.length + 1}`, ...data, user: member };
          contacts.push(rec);
          return rec;
        }),
      },
      $transaction: jest.fn(async (cb) => cb(txClient)),
    };

    return prisma;
  }

  const alertsServiceMock = {
    createAlert: jest.fn(async () => ({})),
  };

  it('enforces single visibility filter: global scope returns ONLY APPROVED_GLOBAL', () => {
    const prisma = makePrismaMock();
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    const globalWhere = service.visibleProjectsFor(memberB, { scope: 'global' });
    expect(globalWhere).toEqual({
      deletedAt: null,
      status: ProjectStatus.APPROVED_GLOBAL,
    });

    const ownChurchWhere = service.visibleProjectsFor(memberB, {
      scope: 'church',
    });
    expect(ownChurchWhere).toEqual({
      deletedAt: null,
      churchId: churchBId,
      status: {
        in: [
          ProjectStatus.LOCAL,
          ProjectStatus.PENDING_REVIEW,
          ProjectStatus.APPROVED_GLOBAL,
        ],
      },
    });
  });

  it('prevents Subadmin from approving, rejecting, or unpublishing projects (403)', async () => {
    const prisma = makePrismaMock({ status: ProjectStatus.PENDING_REVIEW });
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    await expect(
      service.approveProject(subadminA, 'proj-1', {}),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.rejectProject(subadminA, 'proj-1', { reason: 'No reason' }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.unpublishProject(subadminA, 'proj-1', {}),
    ).rejects.toThrow(ForbiddenException);
  });

  it('moves APPROVED_GLOBAL project back to PENDING_REVIEW on material edit by Subadmin and logs it', async () => {
    const prisma = makePrismaMock({ status: ProjectStatus.APPROVED_GLOBAL });
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    const updated = await service.updateProject(subadminA, 'proj-1', {
      targetAmount: 2000000,
    });

    expect(updated.status).toBe(ProjectStatus.PENDING_REVIEW);
    expect(prisma.statusLogs.some((l: any) =>
      l.fromStatus === ProjectStatus.APPROVED_GLOBAL &&
      l.toStatus === ProjectStatus.PENDING_REVIEW,
    )).toBe(true);
    expect(prisma.auditLogs.some((l: any) =>
      l.action === 'project:material_edit_re_review',
    )).toBe(true);
  });

  it('keeps APPROVED_GLOBAL intact on non-material timeline update', async () => {
    const prisma = makePrismaMock({ status: ProjectStatus.APPROVED_GLOBAL });
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    await service.createProjectUpdate(subadminA, 'proj-1', {
      title: 'Roofing trusses arrived',
      body: 'Materials delivered to site.',
      broadcastAlert: false,
    });

    expect(prisma.projectRecord.status).toBe(ProjectStatus.APPROVED_GLOBAL);
  });

  it('requires reason when rejecting and sends notification to submitting Subadmin', async () => {
    const prisma = makePrismaMock({ status: ProjectStatus.PENDING_REVIEW });
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    await expect(
      service.rejectProject(superadmin, 'proj-1', { reason: '   ' }),
    ).rejects.toThrow(BadRequestException);

    const rejected = await service.rejectProject(superadmin, 'proj-1', {
      reason: 'Missing architectural drawing',
    });
    expect(rejected.status).toBe(ProjectStatus.REJECTED);
    expect(prisma.notifications).toHaveLength(1);
    expect(prisma.notifications[0].memberId).toBe(subadminA.id);
    expect(prisma.notifications[0].body).toContain('Missing architectural drawing');
  });

  it('triggers global project alert when Superadmin approves with announceToEveryone', async () => {
    alertsServiceMock.createAlert.mockClear();
    const prisma = makePrismaMock({ status: ProjectStatus.PENDING_REVIEW });
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    const approved = await service.approveProject(superadmin, 'proj-1', {
      announceToEveryone: true,
    });
    expect(approved.status).toBe(ProjectStatus.APPROVED_GLOBAL);
    expect(alertsServiceMock.createAlert).toHaveBeenCalledTimes(1);
    expect(prisma.notifications.some((n: any) => n.type === 'project:approved')).toBe(true);
  });

  it('updates amountRaised and progressPercent accurately when contribution recorded', async () => {
    const prisma = makePrismaMock({ targetAmount: 1000000, amountRaised: 0 });
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    const res = await service.recordContribution(subadminA, 'proj-1', {
      amount: 250000,
      method: 'Cash',
      donorName: 'Elder Aondo',
      donorConsent: true,
    });

    expect(res.amountRaised).toBe(250000);
    expect(res.progressPercent).toBe(25);
    expect(prisma.auditLogs.some((l: any) => l.action === 'project:contribution_add')).toBe(true);
  });

  it('validates contact persons exist, belong to owning church for Subadmin, and hides unconsented phone/email', async () => {
    const prisma = makePrismaMock();
    const service = new ProjectsService(prisma, alertsServiceMock as any);

    await expect(
      service.addProjectContact(subadminA, 'proj-1', {
        userId: 'nonexistent',
        roleLabel: 'Chairman',
      }),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.addProjectContact(subadminA, 'proj-1', {
        userId: 'member-other-church',
        roleLabel: 'Chairman',
      }),
    ).rejects.toThrow(ForbiddenException);

    const contact = await service.addProjectContact(subadminA, 'proj-1', {
      userId: 'member-same-church',
      roleLabel: 'Building Committee Chair',
      showPhone: true,
      showEmail: false,
    });

    expect(contact.phone).toBe('+2348011111111');
    expect(contact.email).toBeNull();
  });
});
