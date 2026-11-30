# 02 — Data Model & Legacy Admin Migration Notes

## 1. Seat Capacity Convention

- **`positions.max_seats`**:
  - `NULL` means **unlimited seats** ("many").
  - Otherwise an integer `>= 1` (enforced by PostgreSQL `CHECK (max_seats IS NULL OR max_seats >= 1)`).

## 2. Database-Level Constraints & Indexes

- **`positions_title_lower_uidx`**: Case-insensitive unique index on `LOWER(title)` so `"Senior Pastor"` and `"senior pastor"` cannot coexist.
- **`positions_max_seats_check`**: `CHECK (max_seats IS NULL OR max_seats >= 1)`.
- **`position_assignments_active_uidx`**: Partial unique index on `(church_id, position_id, member_id) WHERE ended_at IS NULL` preventing duplicate active assignments while allowing historical re-assignment after `unassign()` sets `ended_at`.
- **`position_permissions`**: Unique constraint on `(church_id, position_id, permission_key)`.

## 3. Mapping Legacy Admin Columns onto the New Authorization System

No existing columns or tables (`members.is_platform_admin`, `churches.admin_member_id`, `roles`, `permissions`, `member_roles`) were removed.

| Legacy Mechanism | Mapping in New Authorization Engine |
| --- | --- |
| `member.isPlatformAdmin === true` (or `PLATFORM_ADMIN` role) | **HQ Admin**: authorized for HQ position catalog CRUD (`positions`). Never constrained to a single branch; does not rely on `branch.super_admin`. |
| `church.adminMemberId === member.id` (reflected in `user.administeredChurchIds`) | **Branch (Local) Admin**: automatically receives all branch-scoped permissions (`members.view`, `members.edit`, `members.verify`, `positions.assign`, `branch.super_admin`) for that church in `getEffectivePermissions()`. Counts toward the church's admin headcount for last-admin protection. |
| Active `PositionAssignment` on an active `Position` with `PositionPermission(permissionKey = 'branch.super_admin')` | **Delegated Branch Super Admin**: receives all branch-scoped permissions for their own church (`user.churchId`), can edit that church's `PositionPermission` rows, and counts toward the church's admin headcount. **Never** gains HQ (`PLATFORM_ADMIN`) capabilities. |
| Active `PositionAssignment` on an active `Position` with specific `PositionPermission` keys | **Delegated Branch Leader** (e.g. Catechism Leader with `members.verify`): receives only the union of granted permission keys for their own church. Deactivating the position or ending the assignment revokes those permissions immediately. |
