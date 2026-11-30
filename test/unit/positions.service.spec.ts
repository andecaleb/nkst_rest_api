import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { VerificationState } from '@prisma/client';
import { PositionsService } from '../../src/modules/positions/positions.service';
import { PositionAssignmentsService } from '../../src/modules/positions/position-assignments.service';
import { AuthorizationService } from '../../src/modules/positions/authorization.service';
import { POSITION_PERMISSIONS } from '../../src/common/constants/position-permissions.constant';
import { AuthenticatedUser } from '../../src/common/decorators/current-user.decorator';

describe('Church Positions, Assignments & Centralized Authorization (Unit Tests)', () => {
  const hqAdmin: AuthenticatedUser = {
    id: 'hq-admin-1',
    email: 'admin@nkst.org.ng',
    phone: '+2348000000001',
    churchId: 'church-hq',
    verificationState: VerificationState.verified,
    isPlatformAdmin: true,
    administeredChurchIds: ['church-hq'],
    roles: ['PLATFORM_ADMIN'],
  };

  const branchAAdmin: AuthenticatedUser = {
    id: 'branch-a-admin',
    email: 'admin.a@nkst.org.ng',
    phone: '+2348011111111',
    churchId: 'branch-a',
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: ['branch-a'],
    roles: ['CHURCH_ADMIN', 'MEMBER'],
  };

  const branchAMember: AuthenticatedUser = {
    id: 'member-a-1',
    email: 'member.a@nkst.org.ng',
    phone: '+2348011111112',
    churchId: 'branch-a',
    verificationState: VerificationState.verified,
    isPlatformAdmin: false,
    administeredChurchIds: [],
    roles: ['MEMBER'],
  };

  describe('PositionsService (HQ Catalog)', () => {
    const createMockPrisma = () =>
      ({
        position: {
          findMany: jest.fn(),
          findFirst: jest.fn(),
          findUnique: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          delete: jest.fn(),
        },
        positionAssignment: {
          groupBy: jest.fn(),
          count: jest.fn(),
        },
        church: {
          findMany: jest.fn(),
        },
        auditLog: {
          create: jest.fn(),
        },
      }) as any;

    it('rejects duplicate case-insensitive position title', async () => {
      const prisma = createMockPrisma();
      prisma.position.findFirst.mockResolvedValue({ id: 'pos-1', title: 'Senior Pastor' });
      const service = new PositionsService(prisma);

      await expect(
        service.createPosition(
          { title: 'senior pastor', description: 'Lead pastor', maxSeats: 1 },
          hqAdmin,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects lowering maxSeats below active branch usage and lists affected branches', async () => {
      const prisma = createMockPrisma();
      prisma.position.findUnique.mockResolvedValue({
        id: 'pos-elders',
        title: 'Elders',
        description: 'Church elders',
        maxSeats: null,
        isActive: true,
      });
      prisma.positionAssignment.groupBy.mockResolvedValue([
        { churchId: 'branch-a', _count: { id: 3 } },
      ]);
      prisma.church.findMany.mockResolvedValue([{ id: 'branch-a', name: 'NKST Church Ikorodu' }]);

      const service = new PositionsService(prisma);
      await expect(
        service.updatePosition('pos-elders', { maxSeats: 2 }, hqAdmin),
      ).rejects.toThrow(/NKST Church Ikorodu \(3 active\)/);
    });

    it('forbids hard delete when assignment history exists', async () => {
      const prisma = createMockPrisma();
      prisma.position.findUnique.mockResolvedValue({ id: 'pos-1', title: 'Senior Pastor' });
      prisma.positionAssignment.count.mockResolvedValue(2);

      const service = new PositionsService(prisma);
      await expect(service.deletePosition('pos-1', hqAdmin)).rejects.toThrow(BadRequestException);
    });

    it('deactivates position while keeping history and logging audit entry', async () => {
      const prisma = createMockPrisma();
      prisma.position.findUnique.mockResolvedValue({
        id: 'pos-1',
        title: 'Catechism Leader',
        isActive: true,
      });
      prisma.position.update.mockResolvedValue({
        id: 'pos-1',
        title: 'Catechism Leader',
        isActive: false,
      });
      prisma.auditLog.create.mockResolvedValue({});

      const service = new PositionsService(prisma);
      const res = await service.setActiveStatus('pos-1', false, hqAdmin);
      expect(res.isActive).toBe(false);
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });
  });

  describe('AuthorizationService (can & getEffectivePermissions)', () => {
    it('computes union of active assignment permissions and caches per request', async () => {
      const prisma = {
        positionAssignment: {
          findMany: jest.fn().mockResolvedValue([
            {
              position: {
                permissions: [{ permissionKey: POSITION_PERMISSIONS.MEMBERS_VERIFY }],
              },
            },
          ]),
        },
      } as any;

      const authService = new AuthorizationService(prisma);
      const cache = new Map();

      expect(
        await authService.can(branchAMember, POSITION_PERMISSIONS.MEMBERS_VERIFY, {
          requestCache: cache,
        }),
      ).toBe(true);
      expect(
        await authService.can(branchAMember, POSITION_PERMISSIONS.MEMBERS_EDIT, {
          requestCache: cache,
        }),
      ).toBe(false);
      // Cached within the same request — only 1 DB query
      expect(prisma.positionAssignment.findMany).toHaveBeenCalledTimes(1);
    });

    it('expands branch.super_admin to all branch permissions only within own branch', async () => {
      const prisma = {
        positionAssignment: {
          findMany: jest.fn().mockResolvedValue([
            {
              position: {
                permissions: [{ permissionKey: POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN }],
              },
            },
          ]),
        },
      } as any;

      const authService = new AuthorizationService(prisma);

      expect(
        await authService.can(branchAMember, POSITION_PERMISSIONS.MEMBERS_EDIT, {
          branchId: 'branch-a',
        }),
      ).toBe(true);
      expect(
        await authService.can(branchAMember, POSITION_PERMISSIONS.MEMBERS_EDIT, {
          branchId: 'branch-b',
        }),
      ).toBe(false);
    });

    it('returns empty permissions when member has no active assignments (e.g. after unassign or deactivate)', async () => {
      const prisma = {
        positionAssignment: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      } as any;

      const authService = new AuthorizationService(prisma);
      expect(await authService.can(branchAMember, POSITION_PERMISSIONS.MEMBERS_VERIFY)).toBe(false);
    });
  });

  describe('PositionAssignmentsService (Capacity, Isolation & Last-Admin Protection)', () => {
    it('rejects assigning a 2nd person to a 1-seat position', async () => {
      const tx = {
        position: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'pos-cat',
            title: 'Catechism Leader',
            maxSeats: 1,
            isActive: true,
          }),
        },
        member: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'member-a-2',
            churchId: 'branch-a',
            firstName: 'Second',
            surname: 'Member',
          }),
        },
        positionAssignment: {
          findFirst: jest.fn().mockResolvedValue(null),
          count: jest.fn().mockResolvedValue(1),
        },
      };
      const prisma = {
        $transaction: jest.fn((cb: any) => cb(tx)),
      } as any;
      const authService = new AuthorizationService(prisma);
      const service = new PositionAssignmentsService(prisma, authService);

      await expect(
        service.assign('branch-a', 'pos-cat', 'member-a-2', branchAAdmin),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects cross-branch member assignment', async () => {
      const tx = {
        position: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'pos-elders',
            title: 'Elders',
            maxSeats: null,
            isActive: true,
          }),
        },
        member: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'member-b-1',
            churchId: 'branch-b',
            firstName: 'Other',
            surname: 'Branch',
          }),
        },
      };
      const prisma = {
        $transaction: jest.fn((cb: any) => cb(tx)),
      } as any;
      const authService = new AuthorizationService(prisma);
      const service = new PositionAssignmentsService(prisma, authService);

      await expect(
        service.assign('branch-a', 'pos-elders', 'member-b-1', branchAAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks revoking branch.super_admin if it would leave the branch with zero admins', async () => {
      const prisma = {
        position: { findUnique: jest.fn().mockResolvedValue({ id: 'pos-sp', title: 'Senior Pastor' }) },
        positionPermission: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([{ permissionKey: POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN }])
            .mockResolvedValueOnce([]),
        },
        church: { findUnique: jest.fn().mockResolvedValue({ adminMemberId: null }) },
        positionAssignment: {
          findMany: jest.fn().mockResolvedValue([
            {
              position: {
                permissions: [{ permissionKey: POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN }],
              },
            },
          ]),
        },
      } as any;

      const authService = new AuthorizationService(prisma);
      const service = new PositionAssignmentsService(prisma, authService);

      await expect(
        service.setPositionPermissions('branch-a', 'pos-sp', [], branchAMember),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
