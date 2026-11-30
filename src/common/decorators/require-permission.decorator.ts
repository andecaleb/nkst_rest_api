import { SetMetadata } from '@nestjs/common';
import { PositionPermissionKey } from '../constants/position-permissions.constant';

export const REQUIRED_POSITION_PERMISSIONS_KEY = 'required_position_permissions';

export interface RequirePermissionOptions {
  /** Whether HQ Platform Admin bypasses branch-scoped permission checks (default: false for branch-only mutations) */
  allowPlatformAdmin?: boolean;
}

export interface RequirePermissionMetadata {
  permissions: PositionPermissionKey[];
  allowPlatformAdmin: boolean;
}

export const RequirePermission = (
  permission: PositionPermissionKey | PositionPermissionKey[],
  options: RequirePermissionOptions = {},
) => {
  const permissions = Array.isArray(permission) ? permission : [permission];
  const metadata: RequirePermissionMetadata = {
    permissions,
    allowPlatformAdmin: options.allowPlatformAdmin ?? false,
  };
  return SetMetadata(REQUIRED_POSITION_PERMISSIONS_KEY, metadata);
};
