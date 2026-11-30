# 05 — Centralized Permissions, `can()` Helper & Super-Admin Delegation

## Central Authorization Module

- **Catalog:** `src/common/constants/position-permissions.constant.ts`
  - `members.view`, `members.edit`, `members.verify`, `positions.assign`, `branch.super_admin` (with UI labels, descriptions, and warning text for `branch.super_admin`).
- **Service:** `src/modules/positions/authorization.service.ts`
  - `getEffectivePermissions(user, { requestCache, branchId })`: union of `PositionPermission` keys across all active assignments on active positions in `user.churchId`, expanded to all branch permissions if the user is the branch's `adminMemberId` or holds `branch.super_admin`.
  - `can(user, permissionKey, options)`: per-request cached boolean check (cache lives on `request.__effectivePermissionsCache` and is never shared across users or requests).
- **Decorator & Global Guard:** `@RequirePermission(...)` + `PositionPermissionGuard` registered in `AppModule`.

## Branch Permission Endpoints (`/api/v1/branch/positions`)

| Method | Path | Guard | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/branch/positions/permission-catalog` | Authenticated | Returns fixed permission catalog for UI checklists. |
| `GET` | `/api/v1/branch/positions/my-permissions` | Authenticated | Returns the signed-in user's effective permissions in their branch. |
| `GET` | `/api/v1/branch/positions/:positionId/permissions` | `branch.super_admin` | Returns configured permission keys for a position in this branch. |
| `PUT` | `/api/v1/branch/positions/:positionId/permissions` | `branch.super_admin` | Replaces `{ permissions: PositionPermissionKey[] }` for this branch only (with last-admin protection and before/after audit logging). |

## Wired Existing Features

- `GET /api/v1/members` → `@RequirePermission('members.view', { allowPlatformAdmin: true })`
- `PATCH /api/v1/members/:memberId` → `@RequirePermission('members.edit', { allowPlatformAdmin: true })`
- `GET /api/v1/verification/queue`, `PATCH /api/v1/verification/requests/:requestId/approve`, `PATCH /api/v1/verification/requests/:requestId/reject`, `POST /api/v1/verification/direct-validate`, `PATCH /api/v1/verification/members/:memberId/unverify` → `@RequirePermission('members.verify', { allowPlatformAdmin: true })`
- `GET/POST/DELETE /api/v1/branch/positions...` → `@RequirePermission('positions.assign')`
