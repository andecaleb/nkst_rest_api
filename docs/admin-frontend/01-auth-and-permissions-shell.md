# 01 — Auth, API Client & Permission-Aware Admin Shell

## 1. Authentication Flow

- **Login Screen (`POST /api/v1/auth/login`)**:
  - Body: `{ identifier: string, password: string }` (accepts email or phone).
  - Store `accessToken` and `refreshToken` securely; attach `Authorization: Bearer <accessToken>` to every request.
  - On `401 Unauthorized`, call `POST /api/v1/auth/refresh` with `{ refreshToken }` once and retry the failed request; if refresh fails, clear tokens and redirect to `/login`.
- **Logout (`POST /api/v1/auth/logout` / `POST /api/v1/auth/logout-all`)**:
  - Clear local tokens and cached permissions immediately.

### Development Seed Credentials

| Account | Email | Password | Scope |
| --- | --- | --- | --- |
| **HQ Platform Admin** | `admin@nkst.org.ng` | `ChangeMe@123!` | Global HQ (`PLATFORM_ADMIN`) |
| **Ikorodu Church Admin** | `admin.ikorodu@nkst.org.ng` | `Password@123` | NKST Church Ikorodu (8 members) |
| **Port Harcourt Church Admin** | `admin.portharcourt@nkst.org.ng` | `Password@123` | NKST Church Port Harcourt (5 members) |
| **Lokoja Church Admin** | `admin.lokoja@nkst.org.ng` | `Password@123` | NKST Church Lokoja (3 members) |

## 2. Session Hydration & Central `can(permissionKey)` Hook

On app boot (after login or page reload), fetch both in parallel:
1. `GET /api/v1/members/me` → user profile, `isPlatformAdmin`, `roles`, `churchId`, `church`.
2. `GET /api/v1/branch/positions/my-permissions` → `{ branchId, permissions: string[] }`.

Expose a single frontend helper/hook (e.g., `useAuth()`):
- `isHqAdmin`: `Boolean(user?.isPlatformAdmin)`
- `can(key: PositionPermissionKey)`: `permissions.includes(key)` (or `isHqAdmin` only where HQ access is explicitly intended—never treat `branch.super_admin` as `isHqAdmin`!).
- **Admin Shell Gate:** Allow access to the admin app if `isHqAdmin || permissions.length > 0 || roles.includes('CHURCH_ADMIN') || roles.includes('GROUP_ADMIN')`. Otherwise show a "No Administrative Access" screen.

## 3. Role-Driven Sidebar Navigation

| Nav Item | Visibility Rule |
| --- | --- |
| Dashboard | `isHqAdmin` or `CHURCH_ADMIN` |
| **HQ Positions** | **`isHqAdmin` ONLY** (never shown to Church Admin or `branch.super_admin`) |
| **Churches** | `isHqAdmin` (full CRUD) / `CHURCH_ADMIN` (own church) |
| **Branch Positions** | `can('positions.assign')` |
| **Position Permissions** | `can('branch.super_admin')` |
| **Members** | `isHqAdmin \|\| can('members.view')` |
| **Verification Queue** | `isHqAdmin \|\| can('members.verify')` |
| **Message Approval Queue** | `isHqAdmin \|\| CHURCH_ADMIN` |
| **All Platform Messages** | `isHqAdmin` ONLY |
| **Flagged Keywords** | `isHqAdmin` (CRUD) / `CHURCH_ADMIN` (read-only) |
| **Audit Logs** | `isHqAdmin` ONLY |
