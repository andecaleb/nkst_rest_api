import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import {
  ALL_POSITION_PERMISSION_KEYS,
  isValidPositionPermissionKey,
  POSITION_PERMISSIONS,
  PositionPermissionKey,
} from '../../common/constants/position-permissions.constant';

export interface CanOptions {
  /** Per-request cache map (never shared across requests or users) */
  requestCache?: Map<string, Set<PositionPermissionKey>>;
  /** Explicit branch to evaluate against (defaults to user's branch context) */
  branchId?: string;
  /** Whether HQ Platform Admin is allowed to act on this endpoint (default: false) */
  allowPlatformAdmin?: boolean;
}

@Injectable()
export class AuthorizationService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolve the single branch/church context for a local-branch user.
   * Always derived from the authenticated user's DB-backed context, never from client input.
   */
  resolveUserBranchId(user: AuthenticatedUser): string {
    if (user.administeredChurchIds.length > 0) {
      return user.administeredChurchIds[0];
    }
    return user.churchId;
  }

  /**
   * Compute the effective branch-scoped permissions for a user in a branch:
   * - If the user is the Church Admin of that branch (`administeredChurchIds`), returns all branch permissions.
   * - Otherwise, computes the union of `PositionPermission` keys across all ACTIVE assignments
   *   on ACTIVE positions for that user in that branch.
   * - If the union includes `branch.super_admin`, expands to all branch-scoped permissions.
   * - Never grants HQ (`PLATFORM_ADMIN`) capabilities.
   */
  async getEffectivePermissions(
    user: AuthenticatedUser,
    options: Pick<CanOptions, 'requestCache' | 'branchId'> = {},
  ): Promise<Set<PositionPermissionKey>> {
    const targetBranchId = options.branchId ?? this.resolveUserBranchId(user);
    const cacheKey = `${user.id}:${targetBranchId}`;

    if (options.requestCache?.has(cacheKey)) {
      return options.requestCache.get(cacheKey)!;
    }

    const effective = new Set<PositionPermissionKey>();

    // Legacy Church Admin mapping: sole Church Admin gets all branch-scoped permissions for their branch
    if (user.administeredChurchIds.includes(targetBranchId)) {
      for (const key of ALL_POSITION_PERMISSION_KEYS) {
        effective.add(key);
      }
      options.requestCache?.set(cacheKey, effective);
      return effective;
    }

    // Strict branch isolation: a member can only hold position permissions in their own branch
    if (user.churchId !== targetBranchId) {
      options.requestCache?.set(cacheKey, effective);
      return effective;
    }

    const activeAssignments = await this.prisma.positionAssignment.findMany({
      where: {
        memberId: user.id,
        churchId: targetBranchId,
        endedAt: null,
        position: { isActive: true },
      },
      include: {
        position: {
          include: {
            permissions: {
              where: { churchId: targetBranchId },
              select: { permissionKey: true },
            },
          },
        },
      },
    });

    for (const assignment of activeAssignments) {
      for (const perm of assignment.position.permissions) {
        if (isValidPositionPermissionKey(perm.permissionKey)) {
          effective.add(perm.permissionKey);
        }
      }
    }

    if (effective.has(POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN)) {
      for (const key of ALL_POSITION_PERMISSION_KEYS) {
        effective.add(key);
      }
    }

    options.requestCache?.set(cacheKey, effective);
    return effective;
  }

  /**
   * Central authorization helper: `can(user, permissionKey)`.
   */
  async can(
    user: AuthenticatedUser | undefined,
    permissionKey: PositionPermissionKey,
    options: CanOptions = {},
  ): Promise<boolean> {
    if (!user) return false;

    if (options.allowPlatformAdmin && user.isPlatformAdmin) {
      return true;
    }

    const effective = await this.getEffectivePermissions(user, {
      requestCache: options.requestCache,
      branchId: options.branchId,
    });
    return effective.has(permissionKey);
  }

  /**
   * True iff user is the branch's assigned Church Admin OR holds `branch.super_admin` in that branch.
   * Never grants HQ capabilities; strictly scoped to `branchId`.
   */
  async isBranchAdminOrSuperAdmin(
    user: AuthenticatedUser,
    branchId: string,
    requestCache?: Map<string, Set<PositionPermissionKey>>,
  ): Promise<boolean> {
    if (user.administeredChurchIds.includes(branchId)) {
      return true;
    }
    if (user.churchId !== branchId) {
      return false;
    }
    const effective = await this.getEffectivePermissions(user, { branchId, requestCache });
    return effective.has(POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN);
  }

  /**
   * True if the user holds an active Catechism Leader / Instructor position in the branch.
   */
  async isCatechismLeader(user: AuthenticatedUser, branchId?: string): Promise<boolean> {
    const targetBranchId = branchId ?? this.resolveUserBranchId(user);
    if (!targetBranchId || user.churchId !== targetBranchId) {
      return false;
    }

    const assignment = await this.prisma.positionAssignment.findFirst({
      where: {
        memberId: user.id,
        churchId: targetBranchId,
        endedAt: null,
        position: {
          isActive: true,
          title: { contains: 'catechism', mode: 'insensitive' },
        },
      },
      select: { id: true },
    });

    return Boolean(assignment);
  }
}
