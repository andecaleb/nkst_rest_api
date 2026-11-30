# 00 — Codebase Discovery (`church-positions-domain`)

## 1. Stack Summary

- **Language / Runtime:** TypeScript `^5.8.2` on Node.js (`commonjs`, target `ES2022`)
- **Backend Framework:** NestJS `^11.0.12` on Express (`@nestjs/platform-express`)
- **ORM / Database:** Prisma `^6.6.0` + PostgreSQL (`DATABASE_URL` in `.env`)
- **Migrations:** `prisma migrate dev` / `prisma migrate deploy` (SQL migrations in `prisma/migrations/`)
- **API Documentation:** OpenAPI 3.1 via `@nestjs/swagger` (`/openapi.json`) + Scalar Interactive Reference (`/docs`)
- **Test Runner:** Jest `^29.7.0` + `ts-jest` + `supertest`
  - Unit tests: `npm run test:unit` (`jest test/unit test/privacy.util.spec.ts`)
  - Integration E2E: `npm run test:integration` (`jest --config ./test/jest-e2e.json test/integration --runInBand`)
  - Security E2E: `npm run test:security` (`jest --config ./test/jest-e2e.json test/security --runInBand`)
  - All tests: `npm run test:all`
- **Frontend Framework:** None in this repository (`api_serv` is backend-only; `src/public/` holds a static developer portal landing page).

## 2. Authentication & Current User / Church Context

- **JWT Strategy:** `src/modules/auth/strategies/jwt.strategy.ts`
  - Extracts Bearer JWT, verifies active non-revoked `Session` in DB, loads `Member` with `administeredChurches`, `memberRoles`, and `groupMemberships` (where `role = 'admin'`).
  - Attaches `AuthenticatedUser` (`src/common/decorators/current-user.decorator.ts`) to `request.user`:
    - `id`: member UUID
    - `email`, `phone`
    - `churchId`: member's single affiliated church UUID (**Branch = `Church`**)
    - `verificationState`: `registered | pending_verification | verified | rejected | suspended`
    - `isPlatformAdmin`: boolean (**HQ Admin = `PLATFORM_ADMIN`**)
    - `administeredChurchIds`: `string[]` (churches where `church.adminMemberId === member.id`)
    - `roles`: `string[]` (`MEMBER`, `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN`)
- **Global Guards (`src/app.module.ts`):** `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`.

## 3. Existing Member & Church Models (`prisma/schema.prisma`)

- **`Church` (`churches` table — maps to "Branch"):**
  - `id`, `name`, `state`, `lga`, `town`, `address`, `adminMemberId` (nullable FK to `Member`), `isHeadquarters`, `status` (`active | inactive`), `deletedAt`.
- **`Member` (`members` table):**
  - `id`, `firstName`, `middleName`, `surname`, `email`, `phone`, `churchId` (required FK to `Church` — every member belongs to exactly one church), `verificationState` (`VerificationState` enum), `platformVerified` (boolean), `isPlatformAdmin` (boolean), `profileVisibility`, `deletedAt`.

## 4. Existing Role / Permission / Admin Logic

Files currently performing admin/role checks:
- **Global Guards & Decorators:**
  - `src/common/guards/roles.guard.ts` (`@Roles(...)` + `isPlatformAdmin` bypass)
  - `src/common/decorators/roles.decorator.ts`
  - `src/common/decorators/permissions.decorator.ts` (exists as metadata decorator, no guard implemented yet)
  - `src/common/utils/privacy.util.ts` (`isPlatformAdmin`, `administeredChurchIds`)
- **HQ (`PLATFORM_ADMIN`) & Local (`CHURCH_ADMIN`) Controllers / Services:**
  - `src/modules/identity/identity.controller.ts` & `identity.service.ts` (create/update/deactivate churches, assign church admin)
  - `src/modules/members/members.controller.ts` & `members.service.ts` (list members, suspend/reinstate)
  - `src/modules/onboarding/onboarding.controller.ts` & `onboarding.service.ts` (verification queue, approve, reject, direct-validate)
  - `src/modules/roles/roles.controller.ts` & `roles.service.ts` (functional RBAC catalog & assignments)
  - `src/modules/audit/audit.controller.ts` & `audit.service.ts` (admin counts, audit logs, moderation actions)
  - `src/modules/communication/posts.controller.ts`, `announcements.controller.ts`, `messages.controller.ts`
  - `src/modules/events/groups/groups.controller.ts`, `gallery/gallery.controller.ts`, `resources/resources.controller.ts`, `marketplace/marketplace.controller.ts`

## 5. Exact Commands

- **Generate Prisma Client:** `npm run prisma:generate`
- **Create & apply migration:** `npx prisma migrate dev --name <migration_name>`
- **Seed database:** `npm run prisma:seed`
- **Build:** `npm run build`
- **Unit tests:** `npm run test:unit`
- **Integration tests:** `npm run test:integration`
- **Security tests:** `npm run test:security`

## 6. Conflicts & Gaps Relative to `church-positions-domain.md`

1. **No Position / Assignment / Per-Branch PositionPermission models yet:** Existing `Role` / `Permission` / `MemberRole` tables model global functional roles (`VISITOR`, `MEMBER`, `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN`), not HQ-defined church leadership positions (e.g., Senior Pastor, Elders, Catechism Leader) with per-branch seat limits and branch-configurable permissions.
2. **No centralized `can(user, permissionKey)` helper or `@RequirePermission(...)` guard:** `permissions.decorator.ts` exists but has no guard; authorization checks currently inspect `isPlatformAdmin` and `administeredChurchIds` directly in services.
3. **Member edit & unverify endpoints for delegated branch leaders:** `MembersController` supports `GET /members` (`members.view`) and `PATCH /members/me`, but does not yet have an admin/delegated `PATCH /members/:memberId` (`members.edit`) or `PATCH /verification/members/:memberId/unverify` (`members.verify`) endpoint.
4. **Coexistence with legacy admin model:** Per `02-data-model.md`, existing `isPlatformAdmin`, `church.adminMemberId`, and `MemberRole` tables must **not** be removed; they will bridge seamlessly into `getEffectivePermissions()` and `can(user, permissionKey)`.
