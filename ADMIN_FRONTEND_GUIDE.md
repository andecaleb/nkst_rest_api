# NKST API — Frontend Admin Application Guide

This document is a complete backend integration summary for building the **NKST Digital Platform Admin Web Application** against the NestJS API service (`nkst_api`).

> **Step-by-Step Build Instructions:** For modular, screen-by-screen frontend build instructions (including HQ Positions, Branch Assignments, Per-Position Permissions, and Moderated Inbox UI), start at [`docs/admin-frontend/00-run-all.md`](./docs/admin-frontend/00-run-all.md).

---

## 1. Service Endpoints & Environment

| Resource | Default Local URL | Notes |
| --- | --- | --- |
| **API Base URL** | `http://localhost:8080/api/v1` | Global prefix from `API_PREFIX` (`api/v1`) |
| **Scalar Interactive Docs** | `http://localhost:8080/docs` | Full interactive OpenAPI 3.1 reference |
| **Raw OpenAPI JSON** | `http://localhost:8080/openapi.json` | Use for TypeScript type / client generation (`openapi-typescript`, `orval`, etc.) |
| **Health Check** | `http://localhost:8080/health` | Returns status, service name, version, environment, and `apiBasePath` |
| **API Homepage** | `http://localhost:8080/` | Static developer portal |

- **CORS**: Enabled with `origin: true, credentials: true`.
- **Rate Limiting**: Global throttler defaults to `100` requests per `60s` (`10/min` on login/register, `5/min` on OTP/password recovery).
- **IDs**: All resource IDs (`churchId`, `memberId`, `postId`, `requestId`, `groupId`, `photoId`, `resourceId`, `orderId`, etc.) are **UUIDs** validated by `UuidValidationPipe`.

---

## 2. Response & Error Envelopes (JSON:API 1.1)

Every controller response is wrapped by `JsonApiInterceptor`, and every error is formatted by `AllExceptionsFilter`.

### Standard Success Response

```json
{
  "jsonapi": { "version": "1.1" },
  "data": {},
  "meta": {
    "timestamp": "2026-11-25T18:00:00.000Z"
  },
  "links": {
    "self": "/api/v1/audit/counts"
  }
}
```

### Paginated Response (`meta` fields)

Query params: `page` (default `1`, min `1`) and `limit` (default `20`, min `1`, max `100`).

```json
{
  "jsonapi": { "version": "1.1" },
  "data": [],
  "meta": {
    "total": 142,
    "page": 1,
    "limit": 20,
    "totalPages": 8,
    "hasNextPage": true,
    "hasPreviousPage": false,
    "timestamp": "2026-11-25T18:00:00.000Z"
  },
  "links": {
    "self": "/api/v1/churches?page=1&limit=20"
  }
}
```

### Standard Error Response

```json
{
  "jsonapi": { "version": "1.1" },
  "errors": [
    {
      "status": "401",
      "title": "Unauthorized",
      "detail": "Unauthorized",
      "source": { "pointer": "/api/v1/audit/counts" }
    }
  ],
  "meta": {
    "timestamp": "2026-11-25T18:00:00.000Z",
    "path": "/api/v1/audit/counts",
    "method": "GET"
  }
}
```

> **Frontend HTTP Client Tip:** Build a single API client wrapper that unwraps `response.data`, exposes `response.meta`, and normalizes `response.errors[].detail` into user-friendly toast/form error messages.

---

## 3. Authentication & Session Flow

Protected routes require the header:

```http
Authorization: Bearer <accessToken>
```

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Authenticate with `{ identifier, password }` (email or phone). Returns `accessToken`, `refreshToken`, and member/session info. |
| `POST` | `/api/v1/auth/refresh` | Exchange `{ refreshToken }` for fresh access & refresh tokens. |
| `GET` | `/api/v1/members/me` | Fetch the signed-in admin's profile, roles, and church affiliation on app boot. |
| `GET` | `/api/v1/auth/sessions` | View active device sessions. |
| `POST` | `/api/v1/auth/logout` | Sign out current session. |
| `POST` | `/api/v1/auth/logout-all` | Revoke all active sessions across devices. |
| `POST` | `/api/v1/auth/password-recovery/request` | Request password reset OTP. |
| `POST` | `/api/v1/auth/password-recovery/reset` | Complete password reset with OTP. |

### Default Seeded Platform Admin (Development Only)

- **Email:** `admin@nkst.org.ng`
- **Phone:** `+2348000000001`
- **Password:** `ChangeMe@123!`
- **Church:** NKST National Headquarters, Mkar (Gboko LGA, Benue State)

---

## 4. Admin Roles & Access Matrix

The backend defines five roles (`VISITOR`, `MEMBER`, `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN`). The Admin Frontend should gate navigation and actions based on the three administrative roles:

| Role | Scope | Key Admin Capabilities |
| --- | --- | --- |
| **`PLATFORM_ADMIN`** | Global (all churches & national) | Full access: create/deactivate churches, assign sole Church Admins, assign/revoke roles, view system audit logs, create/publish national recitations, all Church Admin capabilities across all congregations. |
| **`CHURCH_ADMIN`** | Assigned church(es) | Church-scoped dashboard counts, update own church profile, approve/reject verification queue & direct-validate members, suspend/reinstate members, moderate posts/reports, create church groups, manage church gallery albums & photo review queue, review submitted resources, grant/revoke seller access, hide listings, close/cancel marketplace orders, publish official announcements. |
| **`GROUP_ADMIN`** | Assigned group(s) | Manage group join requests, invite/promote/remove group members, moderate group posts & reports, publish official group announcements. |

> **Frontend Auth Guard:** If a logged-in user only has `MEMBER` or `VISITOR` role (none of `PLATFORM_ADMIN`, `CHURCH_ADMIN`, `GROUP_ADMIN`), deny access to the admin shell and display an unauthorized notice.

---

## 5. Admin Modules & Endpoint Reference

### A. Dashboard, Counts & Audit Trail

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/audit/counts` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Dashboard KPIs: `totalChurches`, `openReports`, `membersByVerificationState`, `membersByState`, `membersByChurch` (automatically scoped for Church Admins). |
| `GET` | `/api/v1/audit/logs?limit=50` | `PLATFORM_ADMIN` | System audit trail with actor details (`limit` capped at `200`). |
| `GET` | `/api/v1/audit/moderation-actions?limit=50` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Cross-module moderation log (posts, photos, resources). |

### B. Churches & Congregations

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/churches` | Public / Admin | Search & filter churches directory. |
| `GET` | `/api/v1/churches/locations` | Public / Admin | Nigerian states & LGAs lookup (for dropdowns). |
| `GET` | `/api/v1/churches/map?state=` | Public / Admin | Church geo-coordinates for map view. |
| `GET` | `/api/v1/churches/:churchId` | Public / Admin | Church detail with counts and previews. |
| `POST` | `/api/v1/churches` | `PLATFORM_ADMIN` | Create a new church record. |
| `PATCH` | `/api/v1/churches/:churchId` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Update church metadata/location details. |
| `PATCH` | `/api/v1/churches/:churchId/admin` | `PLATFORM_ADMIN` | Assign or replace the sole Church Admin. |
| `PATCH` | `/api/v1/churches/:churchId/deactivate` | `PLATFORM_ADMIN` | Deactivate church (blocks new registrations). |

### C. Members & Membership Verification (4-Pathway)

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/members/:memberId` | Auth / Admin | Inspect member profile (admins see unmasked governance fields where permitted). |
| `PATCH` | `/api/v1/members/:memberId/suspend` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Suspend a member with a mandatory reason. |
| `PATCH` | `/api/v1/members/:memberId/reinstate` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Reinstate a suspended member. |
| `GET` | `/api/v1/verification/queue?churchId=` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | View pending verification requests. |
| `PATCH` | `/api/v1/verification/requests/:requestId/approve` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Approve request and release held content. |
| `PATCH` | `/api/v1/verification/requests/:requestId/reject` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Reject request with a mandatory reason. |
| `POST` | `/api/v1/verification/direct-validate` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Directly validate a member via Church (Pathway C) or Platform (Pathway D). |

*Note: Pathway B peer acknowledgement requires `10` verified-member acknowledgements (`REQUIRED_ACKNOWLEDGEMENTS = 10`).*

### D. Roles & Permissions (RBAC)

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/roles` | Authenticated | List all roles and attached permissions. |
| `GET` | `/api/v1/roles/permissions` | Authenticated | List all seeded permissions. |
| `GET` | `/api/v1/roles/member/:memberId` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | List role assignments for a specific member. |
| `POST` | `/api/v1/roles/member/:memberId` | `PLATFORM_ADMIN` | Assign role `{ roleName, churchId?, groupId? }` to a member. |
| `DELETE` | `/api/v1/roles/assignment/:memberRoleId` | `PLATFORM_ADMIN` | Revoke a member role assignment. |

### E. Posts Moderation & Content Reports

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/posts/moderation/queue` | `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN` | List posts awaiting moderation (`pending_review`, etc.). |
| `PATCH` | `/api/v1/posts/:postId/moderate` | `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Approve, reject, or request corrections on a post. |
| `GET` | `/api/v1/posts/:postId/moderation-history` | `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Audit trail of moderation decisions for a post. |
| `GET` | `/api/v1/posts/reports/queue?status=` | `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN` | View reported posts, comments, or photos. |
| `PATCH` | `/api/v1/posts/reports/:reportId` | `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Dismiss, hide, or remove reported content. |

### F. Groups Administration

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/groups` | Public / Admin | Browse/filter groups (`search`, `churchId`, `scope`, `visibility`). |
| `POST` | `/api/v1/groups` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Create a church or national group with eligibility rules. |
| `GET` | `/api/v1/groups/:groupId/members` | Public / Admin | View group members. |
| `GET` | `/api/v1/groups/:groupId/requests` | Group/Church/Platform Admin | View pending join requests queue. |
| `PATCH` | `/api/v1/groups/:groupId/requests/:requestId` | Group/Church/Platform Admin | Approve or reject a join request. |
| `POST` | `/api/v1/groups/:groupId/invite` | Group/Church/Platform Admin | Invite an eligible member `{ memberId }`. |
| `PATCH` | `/api/v1/groups/:groupId/members/:memberId/promote` | Group/Church/Platform Admin | Promote a member to `GROUP_ADMIN`. |
| `DELETE` | `/api/v1/groups/:groupId/members/:memberId` | Group/Church/Platform Admin | Remove a member from the group. |

### G. Church Galleries & Minors Safeguarding

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/gallery/churches/:churchId/albums` | Public / Admin | List albums for a church. |
| `POST` | `/api/v1/gallery/churches/:churchId/albums` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Create a new church gallery album. |
| `GET` | `/api/v1/gallery/review-queue` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | View photo moderation queue (**highlight the minors safeguarding & consent flags prominently in the UI**). |
| `PATCH` | `/api/v1/gallery/photos/:photoId/review` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Approve, reject, or move a submitted photo. |

### H. Resources & Central Library Moderation

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/resources/library` | Public / Admin | Browse approved Central Library resources (supports `search`, `churchId`, `category`, `resourceType`, `access`, `format`, `ownerId`, `inStock`). |
| `GET` | `/api/v1/resources/review-queue` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | View resources submitted for church collection review. |
| `PATCH` | `/api/v1/resources/:resourceId/review` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Approve or reject a submitted resource. |

### I. Non-Financial Marketplace Governance

> **Important Domain Rule:** The marketplace is **non-financial** (`payment_status = not_enabled`). Do not build checkout/payment gateway UI; focus on seller authorization, listing moderation, and hard-copy fulfilment coordination.

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/marketplace/listings` | Public / Admin | Browse active marketplace listings with filters. |
| `POST` | `/api/v1/marketplace/sellers/grant` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Grant seller access period to a verified member. |
| `PATCH` | `/api/v1/marketplace/sellers/:sellerAccessId/revoke` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Revoke seller access with a reason. |
| `PATCH` | `/api/v1/marketplace/listings/:resourceId/hide` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Hide a listing with a reason. |
| `GET` | `/api/v1/marketplace/fulfilment-pool` | Auth / Admin | Monitor hard-copy fulfilment pool & waiting times. |
| `PATCH` | `/api/v1/marketplace/orders/:orderId/close` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Acknowledge receipt confirmation and close an order. |
| `PATCH` | `/api/v1/marketplace/orders/:orderId/cancel` | Buyer / `CHURCH_ADMIN` / `PLATFORM_ADMIN` | Cancel an order after acceptance (Church/Platform Admin). |

### J. Official Announcements & National Recitations

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/communication/announcements` | Public / Admin | List official announcements (`category`, `churchId`). |
| `POST` | `/api/v1/communication/announcements` | `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Publish an official announcement directly (skips moderation). |
| `GET` | `/api/v1/communication/recitations?search=` | Public / Admin | List published national NKST recitations. |
| `POST` | `/api/v1/communication/recitations` | `PLATFORM_ADMIN` | Create a draft national recitation. |
| `PATCH` | `/api/v1/communication/recitations/:recitationId/publish` | `PLATFORM_ADMIN` | Publish recitation and broadcast notifications to all members. |
| `PATCH` | `/api/v1/communication/recitations/:recitationId/unpublish` | `PLATFORM_ADMIN` | Unpublish a recitation. |

### K. Member Inbox, Church Admin Message Approval & Platform Flagged Keywords

Every member has an inbox (`GET /api/v1/messages/inbox`), but sent messages start as `pending_approval` and **must be approved by the recipient's Church Admin (or General/Platform Admin) before entering the member's inbox**. Active platform-wide keywords are scanned automatically on send, marking matches with `isFlagged: true` and `matchedKeywords: string[]`.

| Method | Endpoint | Roles | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/messages` | Authenticated (non-suspended) | Send a message to a member `{ recipientId, subject?, body }`. Queued as `pending_approval`. |
| `GET` | `/api/v1/messages/inbox` | Authenticated | List **approved** messages in the signed-in member's inbox (includes `meta.unreadCount`). |
| `GET` | `/api/v1/messages/sent` | Authenticated | List messages sent by the signed-in member with approval status. |
| `GET` | `/api/v1/messages/:messageId` | Sender, Approved Recipient, Church/Platform Admin | Read a single message. |
| `PATCH` | `/api/v1/messages/:messageId/read` | Recipient | Mark an approved inbox message as read. |
| `GET` | `/api/v1/messages/approval-queue` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | View `pending_approval` messages for the admin's church(es) (`flaggedOnly`, `search`, `churchId`). |
| `PATCH` | `/api/v1/messages/:messageId/approve` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Approve a pending message so it enters the recipient's inbox and notifies them. |
| `PATCH` | `/api/v1/messages/:messageId/reject` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | Reject a pending message with mandatory `{ reason }` (never enters recipient's inbox). |
| `GET` | `/api/v1/messages/admin/all` | `PLATFORM_ADMIN` | General Admin oversight: view all messages across all churches (`churchId`, `status`, `flaggedOnly`, `search`). |
| `GET` | `/api/v1/messages/flagged-keywords` | `CHURCH_ADMIN`, `PLATFORM_ADMIN` | List platform-wide flagged keywords. |
| `POST` | `/api/v1/messages/flagged-keywords` | `PLATFORM_ADMIN` | Add a platform-wide flagged keyword `{ keyword, severity? }`. |
| `PATCH` | `/api/v1/messages/flagged-keywords/:keywordId` | `PLATFORM_ADMIN` | Update keyword `severity` or `isActive` toggle. |
| `DELETE` | `/api/v1/messages/flagged-keywords/:keywordId` | `PLATFORM_ADMIN` | Remove a platform-wide flagged keyword. |

---

## 6. Recommended Admin Frontend Structure

Suggested sidebar navigation grouped by operational workflow:

1. **Dashboard** — KPIs from `/audit/counts` (total churches, open reports, verification state breakdown, members by state/church) + recent moderation actions.
2. **Verification Queue** — Pending requests (`/verification/queue`), approve/reject modals (mandatory rejection reason), and Direct Validate action.
3. **Moderation Center**
   - Posts Queue (`/posts/moderation/queue`)
   - Content Reports (`/posts/reports/queue`)
   - Gallery Review (`/gallery/review-queue` — with minors safeguarding badge)
   - Resources Review (`/resources/review-queue`)
4. **Churches** — Directory, map view (`/churches/map`), church detail editor, Church Admin assignment & deactivation (`PLATFORM_ADMIN`).
5. **Members & RBAC** — Member lookup, suspend/reinstate actions, and role assignment manager (`PLATFORM_ADMIN`).
6. **Groups** — Group directory, group creation, join requests queue, invitations, and member management.
7. **Marketplace Governance** — Seller access grants/revocations, hidden listings, and hard-copy fulfilment pool & order closing.
8. **Communications** — Official announcements publisher and national recitations manager (`PLATFORM_ADMIN`).
9. **Audit Logs** — System audit log table (`/audit/logs`, `PLATFORM_ADMIN`) and moderation history (`/audit/moderation-actions`).

---

## 7. Frontend Implementation Notes

- **Generate Typed API Contracts:** Point `openapi-typescript` (or `orval` / `openapi-fetch`) at `http://localhost:8080/openapi.json` to get exact TypeScript interfaces for every DTO and enum (`ReportStatus`, `PostCategory`, `GroupScope`, `GroupVisibility`, `PhotoCategory`, `ResourceCategory`, `ResourceType`, `ResourceAccess`, `ResourceFormat`).
- **Upload Validation Limits (Mirror Backend Constants):**
  - Images: max `10 MB` each, max `10` images
  - Videos: max `100 MB`
  - Documents: max `20 MB` (`PDF`, `DOCX`, `XLSX`)
- **Mandatory Reason Fields:** Several admin mutations require an explicit `reason` string (member suspension, verification rejection, seller revocation, listing hide, order cancellation/decline). Always prompt with a confirmation modal containing a required reason input.
- **Visual Consistency:** To match the NKST API Developer Portal, you can reuse the brand palette: dark forest charcoal (`#0b1310` / `#111c17`), warm ivory (`#f3efe6`), antique gold accents (`#c6a15b`), and restrained emerald (`#4ea878`) for verified/operational states.
