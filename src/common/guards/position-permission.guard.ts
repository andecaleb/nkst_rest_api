import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  REQUIRED_POSITION_PERMISSIONS_KEY,
  RequirePermissionMetadata,
} from '../decorators/require-permission.decorator';
import { AuthenticatedUser } from '../decorators/current-user.decorator';
import { AuthorizationService } from '../../modules/positions/authorization.service';
import { PositionPermissionKey } from '../constants/position-permissions.constant';

@Injectable()
export class PositionPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: AuthorizationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const metadata = this.reflector.getAllAndOverride<RequirePermissionMetadata | undefined>(
      REQUIRED_POSITION_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!metadata || metadata.permissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedUser | undefined = request.user;
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (!request.__effectivePermissionsCache) {
      request.__effectivePermissionsCache = new Map<string, Set<PositionPermissionKey>>();
    }
    const requestCache: Map<string, Set<PositionPermissionKey>> =
      request.__effectivePermissionsCache;

    for (const perm of metadata.permissions) {
      const allowed = await this.authorizationService.can(user, perm, {
        requestCache,
        allowPlatformAdmin: metadata.allowPlatformAdmin,
      });
      if (!allowed) {
        throw new ForbiddenException(`Missing required branch permission: ${perm}`);
      }
    }

    return true;
  }
}
