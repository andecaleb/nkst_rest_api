# Church Positions & Permissions — Implementation Summary

## What Changed

Implemented the full HQ-defined church positions catalog, per-branch member assignment workflow with transactional seat-limit locking, per-branch configurable position permissions, centralized `can(user, permissionKey)` authorization, `branch.super_admin` delegation, last-admin safety, and audit logging.

## New Database Tables & Migration

Migration: `prisma/migrations/20261126045124_add_church_positions_and_permissions/` (`migration.sql` + `down.sql`)

- **`positions`**: `id`, `title` (case-insensitive unique index `positions_title_lower_uidx`), `description`, `max_seats` (`NULL` = unlimited, `CHECK (max_seats IS NULL OR max_seats >= 1)`), `is_active`, timestamps.
- **`position_assignments`**: `id`, `church_id`, `position_id`, `member_id`, `assigned_by`, `started_at`, `ended_at` (soft-end), partial unique index `position_assignments_active_uidx` on `(church_id, position_id, member_id) WHERE ended_at IS NULL`.
- **`position_permissions`**: `id`, `church_id`, `position_id`, `permission_key`, unique `(church_id, position_id, permission_key)`.

Dev seed (`prisma/seeds/seed-positions.ts`): Senior Pastor (1), Pastor (unlimited), Elders (unlimited), Women's Leader (1), Catechism Leader (1).

## Permission Keys

Defined in `src/common/constants/position-permissions.constant.ts`:

| Key | Purpose |
| --- | --- |
| `members.view` | View the branch member directory |
| `members.edit` | Edit branch member profiles |
| `members.verify` | Approve/reject verification requests, direct-validate, and unverify branch members |
| `positions.assign` | View branch positions and assign/unassign branch members |
| `branch.super_admin` | Full branch control including configuring position permissions (never grants HQ access) |

## How to Add a New Permission Key

1. Add the key to `POSITION_PERMISSIONS` and its `{ key, label, description }` entry to `POSITION_PERMISSION_CATALOG` in `src/common/constants/position-permissions.constant.ts`.
2. Protect the target controller route with `@RequirePermission(POSITION_PERMISSIONS.YOUR_KEY)` (pass `{ allowPlatformAdmin: true }` only if HQ Platform Admin should also access it).
3. Add unit/integration/security tests verifying delegated access, revocation, and branch isolation.

## Known Limitations

- This repository (`api_serv`) is the backend NestJS API only; frontend HQ and Branch Admin UI screens should consume the `/api/v1/hq/positions` and `/api/v1/branch/positions` endpoints documented here and in `/docs` (`/openapi.json`).
- A branch's `church.adminMemberId` continues to function as a full branch admin alongside delegated `branch.super_admin` position holders for backward compatibility.
