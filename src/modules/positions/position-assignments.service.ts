import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import {
  isValidPositionPermissionKey,
  POSITION_PERMISSIONS,
  PositionPermissionKey,
} from '../../common/constants/position-permissions.constant';
import { AuthorizationService } from './authorization.service';

const HOLDER_SELECT = {
  id: true,
  firstName: true,
  middleName: true,
  surname: true,
  email: true,
  photoUrl: true,
  verificationState: true,
};

@Injectable()
export class PositionAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  /**
   * List every active HQ position for a branch with capacity stats, active holders, and configured permissions.
   */
  async listForBranch(branchId: string) {
    const [positions, assignments, permissions] = await Promise.all([
      this.prisma.position.findMany({
        where: { isActive: true },
        orderBy: { title: 'asc' },
      }),
      this.prisma.positionAssignment.findMany({
        where: { churchId: branchId, endedAt: null },
        include: {
          member: { select: HOLDER_SELECT },
          assignedBy: { select: { id: true, firstName: true, surname: true } },
        },
        orderBy: { startedAt: 'asc' },
      }),
      this.prisma.positionPermission.findMany({
        where: { churchId: branchId },
        select: { positionId: true, permissionKey: true },
      }),
    ]);

    const assignmentsByPos = new Map<string, typeof assignments>();
    for (const a of assignments) {
      const list = assignmentsByPos.get(a.positionId) ?? [];
      list.push(a);
      assignmentsByPos.set(a.positionId, list);
    }

    const permsByPos = new Map<string, string[]>();
    for (const p of permissions) {
      const list = permsByPos.get(p.positionId) ?? [];
      list.push(p.permissionKey);
      permsByPos.set(p.positionId, list);
    }

    return positions.map((pos) => {
      const holders = assignmentsByPos.get(pos.id) ?? [];
      const filled = holders.length;
      const remaining = pos.maxSeats === null ? null : Math.max(0, pos.maxSeats - filled);
      const isFull = pos.maxSeats !== null && filled >= pos.maxSeats;

      return {
        id: pos.id,
        title: pos.title,
        description: pos.description,
        maxSeats: pos.maxSeats,
        seatLabel: pos.maxSeats === null ? 'Unlimited' : String(pos.maxSeats),
        filled,
        remaining,
        isFull,
        permissions: permsByPos.get(pos.id) ?? [],
        holders: holders.map((h) => ({
          assignmentId: h.id,
          startedAt: h.startedAt,
          assignedBy: h.assignedBy,
          member: h.member,
        })),
      };
    });
  }

  /**
   * Assign a member to an active HQ position in `branchId` inside a single DB transaction
   * with row-level locking to enforce seat capacity under concurrency.
   */
  async assign(
    branchId: string,
    positionId: string,
    memberId: string,
    actingUser: AuthenticatedUser,
  ) {
    const allowed = await this.authorizationService.can(
      actingUser,
      POSITION_PERMISSIONS.POSITIONS_ASSIGN,
      { branchId },
    );
    if (!allowed) {
      throw new ForbiddenException('You do not have permission to assign positions in this church.');
    }

    return this.prisma.$transaction(async (tx) => {
      // Lock the position row (and church row) to serialize concurrent last-seat requests
      if (typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM "positions" WHERE id = ${positionId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM "churches" WHERE id = ${branchId} FOR UPDATE`;
      }

      const position = await tx.position.findUnique({ where: { id: positionId } });
      if (!position) {
        throw new NotFoundException('Position not found.');
      }
      if (!position.isActive) {
        throw new BadRequestException('Cannot assign members to an inactive position.');
      }

      const member = await tx.member.findFirst({
        where: { id: memberId, deletedAt: null },
        select: { id: true, churchId: true, firstName: true, surname: true },
      });
      if (!member) {
        throw new NotFoundException('Member not found.');
      }
      if (member.churchId !== branchId) {
        throw new ForbiddenException(
          'Cross-branch assignment is not allowed: member does not belong to this church.',
        );
      }

      const duplicate = await tx.positionAssignment.findFirst({
        where: {
          churchId: branchId,
          positionId,
          memberId,
          endedAt: null,
        },
      });
      if (duplicate) {
        throw new ConflictException('Member already holds this position in this church.');
      }

      const activeCount = await tx.positionAssignment.count({
        where: {
          churchId: branchId,
          positionId,
          endedAt: null,
        },
      });
      if (position.maxSeats !== null && activeCount >= position.maxSeats) {
        throw new ConflictException(
          `Position "${position.title}" is full (${activeCount}/${position.maxSeats} seats filled).`,
        );
      }

      const assignment = await tx.positionAssignment.create({
        data: {
          churchId: branchId,
          positionId,
          memberId,
          assignedById: actingUser.id,
        },
        include: {
          position: { select: { id: true, title: true, maxSeats: true } },
          member: { select: HOLDER_SELECT },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actingUser.id,
          action: 'position_assignment.created',
          entityType: 'position_assignment',
          entityId: assignment.id,
          metadata: {
            branchId,
            positionId,
            positionTitle: position.title,
            memberId,
            before: null,
            after: { id: assignment.id, startedAt: assignment.startedAt },
          },
        },
      });

      return assignment;
    });
  }

  /**
   * Soft-end an active position assignment (`endedAt = now()`). Never deletes history.
   * Blocks removing the last branch admin.
   */
  async unassign(assignmentId: string, actingUser: AuthenticatedUser) {
    const branchId = this.authorizationService.resolveUserBranchId(actingUser);
    const allowed = await this.authorizationService.can(
      actingUser,
      POSITION_PERMISSIONS.POSITIONS_ASSIGN,
      { branchId },
    );
    if (!allowed) {
      throw new ForbiddenException('You do not have permission to unassign positions in this church.');
    }

    const assignment = await this.prisma.positionAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        position: { select: { id: true, title: true, isActive: true } },
      },
    });
    if (!assignment) {
      throw new NotFoundException('Position assignment not found.');
    }
    if (assignment.churchId !== branchId) {
      throw new ForbiddenException('Cannot modify assignments belonging to another church.');
    }
    if (assignment.endedAt !== null) {
      throw new BadRequestException('This position assignment has already ended.');
    }

    // Invariant 7: last-admin protection
    const grantsSuperAdmin = await this.prisma.positionPermission.findUnique({
      where: {
        churchId_positionId_permissionKey: {
          churchId: branchId,
          positionId: assignment.positionId,
          permissionKey: POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN,
        },
      },
    });

    if (grantsSuperAdmin && assignment.position.isActive) {
      const remainingAdmins = await this.countBranchAdminsExcluding(branchId, {
        excludeAssignmentId: assignment.id,
      });
      if (remainingAdmins < 1) {
        throw new BadRequestException(
          'Cannot unassign the last remaining admin of this church.',
        );
      }
    }

    const endedAt = new Date();
    const updated = await this.prisma.positionAssignment.update({
      where: { id: assignment.id },
      data: { endedAt },
      include: {
        position: { select: { id: true, title: true } },
        member: { select: HOLDER_SELECT },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actingUser.id,
        action: 'position_assignment.ended',
        entityType: 'position_assignment',
        entityId: assignment.id,
        metadata: {
          branchId,
          positionId: assignment.positionId,
          memberId: assignment.memberId,
          before: { endedAt: null },
          after: { endedAt },
        },
      },
    });

    return updated;
  }

  /**
   * Get configured permissions for a position in a branch.
   */
  async getPositionPermissions(branchId: string, positionId: string) {
    const position = await this.prisma.position.findUnique({ where: { id: positionId } });
    if (!position) {
      throw new NotFoundException('Position not found.');
    }

    const rows = await this.prisma.positionPermission.findMany({
      where: { churchId: branchId, positionId },
      select: { permissionKey: true },
      orderBy: { permissionKey: 'asc' },
    });

    return {
      churchId: branchId,
      positionId,
      positionTitle: position.title,
      permissions: rows.map((r) => r.permissionKey),
    };
  }

  /**
   * Replace a position's permissions for THIS branch only.
   * Restricted strictly to the branch admin or an existing `branch.super_admin` of this branch.
   * Enforces last-admin protection and logs before/after to AuditLog.
   */
  async setPositionPermissions(
    branchId: string,
    positionId: string,
    permissions: PositionPermissionKey[],
    actingUser: AuthenticatedUser,
  ) {
    const canEditPermissions = await this.authorizationService.isBranchAdminOrSuperAdmin(
      actingUser,
      branchId,
    );
    if (!canEditPermissions) {
      throw new ForbiddenException(
        'Only the branch admin or a branch super-admin can configure position permissions.',
      );
    }

    const position = await this.prisma.position.findUnique({ where: { id: positionId } });
    if (!position) {
      throw new NotFoundException('Position not found.');
    }

    const normalized = Array.from(new Set(permissions));
    for (const key of normalized) {
      if (!isValidPositionPermissionKey(key)) {
        throw new BadRequestException(`Unknown permission key: ${key}`);
      }
    }

    const existingRows = await this.prisma.positionPermission.findMany({
      where: { churchId: branchId, positionId },
      select: { permissionKey: true },
    });
    const beforeKeys = existingRows.map((r) => r.permissionKey).sort();
    const afterKeys = [...normalized].sort();

    // Invariant 7: if revoking branch.super_admin from this position, ensure at least 1 admin remains
    const hadSuperAdmin = beforeKeys.includes(POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN);
    const keepsSuperAdmin = afterKeys.includes(POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN);
    if (hadSuperAdmin && !keepsSuperAdmin) {
      const remainingAdmins = await this.countBranchAdminsExcluding(branchId, {
        excludeSuperAdminPositionId: positionId,
      });
      if (remainingAdmins < 1) {
        throw new BadRequestException(
          'Cannot revoke branch.super_admin: this church must keep at least one admin.',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.positionPermission.deleteMany({
        where: { churchId: branchId, positionId },
      });

      if (afterKeys.length > 0) {
        await tx.positionPermission.createMany({
          data: afterKeys.map((permissionKey) => ({
            churchId: branchId,
            positionId,
            permissionKey,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actingUser.id,
          action: 'position_permissions.updated',
          entityType: 'position_permission',
          entityId: positionId,
          metadata: {
            branchId,
            positionId,
            positionTitle: position.title,
            before: beforeKeys,
            after: afterKeys,
          },
        },
      });
    });

    return {
      churchId: branchId,
      positionId,
      positionTitle: position.title,
      permissions: afterKeys,
    };
  }

  /**
   * Count distinct active admins for a branch (legacy `church.adminMemberId` + active holders of
   * active positions with `branch.super_admin`), optionally excluding an assignment or position.
   */
  private async countBranchAdminsExcluding(
    branchId: string,
    opts: { excludeAssignmentId?: string; excludeSuperAdminPositionId?: string },
  ): Promise<number> {
    const adminMemberIds = new Set<string>();

    const church = await this.prisma.church.findUnique({
      where: { id: branchId },
      select: { adminMemberId: true },
    });
    if (church?.adminMemberId) {
      adminMemberIds.add(church.adminMemberId);
    }

    const superAdminPerms = await this.prisma.positionPermission.findMany({
      where: {
        churchId: branchId,
        permissionKey: POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN,
        ...(opts.excludeSuperAdminPositionId
          ? { positionId: { not: opts.excludeSuperAdminPositionId } }
          : {}),
      },
      select: { positionId: true },
    });

    const superAdminPosIds = superAdminPerms.map((p) => p.positionId);
    if (superAdminPosIds.length > 0) {
      const holders = await this.prisma.positionAssignment.findMany({
        where: {
          churchId: branchId,
          endedAt: null,
          positionId: { in: superAdminPosIds },
          position: { isActive: true },
          ...(opts.excludeAssignmentId ? { id: { not: opts.excludeAssignmentId } } : {}),
        },
        select: { memberId: true },
      });
      for (const h of holders) {
        adminMemberIds.add(h.memberId);
      }
    }

    return adminMemberIds.size;
  }
}
