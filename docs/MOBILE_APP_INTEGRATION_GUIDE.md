# NKST Mobile App — Complete 3-Phase Integration Guide

**Default Local Port:** `8080`  
**Base URL:** `http://localhost:8080/api/v1` (Android Emulator: `http://10.0.2.2:8080/api/v1` · Production: `<API_HOST>/api/v1`)  
**Scalar Interactive Docs:** `http://localhost:8080/docs`  
**Raw OpenAPI JSON:** `http://localhost:8080/openapi.json`  
**Health Check:** `http://localhost:8080/health`  
**Protocol & Envelope:** JSON:API 1.1 (`{ jsonapi: { version: "1.1" }, data, meta, errors }`)  
**Authentication:** `Authorization: Bearer <accessToken>`  
**Modules & Mobile Admin Moderation Guide:** [`MOBILE_MODULES_AND_MODERATION_GUIDE.md`](./MOBILE_MODULES_AND_MODERATION_GUIDE.md)

---

## Global Client Architecture Rules

1. **Token Storage & Refresh Interceptor**:
   - Store `accessToken` and `refreshToken` in secure device storage (Keychain / Keystore).
   - On `401 Unauthorized`, call `POST /auth/refresh` once with `{ refreshToken }`, update stored tokens, and retry the failed request. If refresh fails, clear tokens and route to Login.
2. **Member Verification Gating (`verificationState`)**:
   - `unverified` / `pending_verification`: Member can sign in, edit profile, submit verification requests, and browse public/church content, but gated creation actions (e.g. submitting jobs, uploading public-eligible media, creating posts depending on policy) are held or blocked until `verified`.
   - `suspended`: Blocked by `NotSuspendedGuard` on interactive/posting endpoints; display suspension notice clearly.
3. **Privacy & Safeguarding**:
   - Never expose raw `email` or `phone` if omitted by backend `privacy.util.ts` rules.
   - Respect `allowDownload === false` (`hasMinors === true`) on gallery media by disabling image save/download/share actions.

---

# Phase 1 — Foundation, Authentication, Onboarding & Profile

Goal: Allow users to discover their NKST church, register, sign in (credentials or Google/Facebook social login), manage sessions, complete profile/privacy settings, submit church verification, and register for push notifications.

## Task 1.1: Church & Nigerian Location Discovery
- `GET /churches/locations` *(Public)* — Fetch Nigerian States and LGAs for registration/profile pickers.
- `GET /churches` *(Public)* — List/search NKST churches (`?search=&state=&lga=&page=&limit=`).
- `GET /churches/map` *(Public)* — Fetch church map coordinates/distribution.
- `GET /churches/:churchId` *(Public)* — View church details, pastor/admin summary, and counts.

## Task 1.2: Registration, Login, Social Login & Password Recovery
- `POST /auth/register` *(Public)* — Register a new member (`firstName`, `middleName?`, `surname`, `email`, `phone`, `password`, `churchId`, `gender`, `state`, `lga`, `residentialLocation?`).
- `POST /auth/login` *(Public)* — Sign in with email/phone + password (`{ identifier, password, deviceInfo? }`); returns `{ accessToken, refreshToken, member, roles, ... }`.
- `GET /auth/social-providers` *(Public)* — Check configured Google & Facebook OAuth client IDs (`{ google: { enabled, clientId }, facebook: { enabled, appId } }`).
- `POST /auth/social-login` *(Public)* — Sign in with Google or Facebook (`{ provider: "google" | "facebook", idToken?, accessToken?, deviceInfo? }`); auto-links verified social accounts to existing members and returns standard JWT session tokens.
- `POST /auth/refresh` *(Public)* — Rotate/refresh expired `accessToken` using `{ refreshToken }`.
- `POST /auth/password-recovery/request` *(Public)* — Request a password reset for a registered email or phone.
- `POST /auth/password-recovery/reset` *(Public)* — Complete password reset with the recovery verification code and new password.

## Task 1.3: Session & Account Lifecycle
- `GET /auth/sessions` *(Bearer)* — List active device sessions.
- `POST /auth/logout` *(Bearer)* — Revoke current session.
- `POST /auth/logout-all` *(Bearer)* — Revoke all sessions across devices.
- `POST /auth/deactivate` *(Bearer)* — Member-initiated account deactivation.

## Task 1.4: Member Profile, Directory, Privacy & Social Links
- `GET /members/me` *(Bearer)* — Fetch signed-in member's full profile, `church`, `verificationState`, and `socialLinks`.
- `PATCH /members/me` *(Bearer)* — Update profile details (bio, residentialLocation, photoUrl, etc.).
- `PATCH /members/me/privacy` *(Bearer)* — Update `profileVisibility` (`public` | `church_only` | `private`) and field visibility flags.
- `PATCH /members/me/church` *(Bearer)* — Request/update church transfer.
- `POST /members/me/social-links` *(Bearer)* — Add a social profile link.
- `DELETE /members/me/social-links/:linkId` *(Bearer)* — Remove a social profile link.
- `GET /members` *(Bearer)* — Search/browse member directory (privacy-filtered).
- `GET /members/:memberId` *(Bearer)* — View a member's profile (`{ profile, ... }`).

## Task 1.5: Church Membership Verification (Onboarding)
- `GET /verification/me` *(Bearer)* — Check current verification status and active/past verification requests.
- `POST /verification/requests` *(Bearer)* — Submit membership verification request to the member's church.
- `POST /verification/requests/:requestId/acknowledge` *(Bearer)* — Acknowledge/respond to verification feedback or request updates.

## Task 1.6: Push Notifications & Preferences
- `POST /communication/notifications/device-token` *(Bearer)* — Register FCM/APNs push token on app launch/login.
- `PATCH /communication/notifications/preferences` *(Bearer)* — Update notification preferences.
- `GET /communication/notifications` *(Bearer)* — Fetch in-app notification feed.
- `PATCH /communication/notifications/:notificationId/read` *(Bearer)* — Mark a single notification read.
- `PATCH /communication/notifications/read-all` *(Bearer)* — Mark all notifications read.

---

# Phase 2 — Community Feed, Announcements, Messaging, Groups & Media Gallery

Goal: Deliver core church social & communication features—posts, announcements, weekly recitations, direct messages, church groups, and the unified Media Gallery.

## Task 2.1: Posts Feed, Comments, Reactions, Sharing & Reporting
- `GET /posts/feed` *(Bearer / Public-aware)* — Fetch paginated church/national/group feed.
- `POST /posts` *(Bearer, `NotSuspendedGuard`)* — Create a member post (`text` | `image` | `link`, `category`, `audience`, optional `groupId`).
- `PATCH /posts/:postId` *(Bearer)* — Edit own post.
- `DELETE /posts/:postId` *(Bearer)* — Delete own post.
- `GET /posts/:postId/comments` *(Public/Bearer)* — Load comments on a post.
- `POST /posts/:postId/comments` *(Bearer, `NotSuspendedGuard`)* — Add a comment.
- `POST /posts/reactions` *(Bearer, `NotSuspendedGuard`)* — Toggle/add reaction on a post.
- `POST /posts/:postId/share` *(Bearer, `NotSuspendedGuard`)* — Share/repost.
- `POST /posts/reports` *(Bearer)* — Report inappropriate post/comment/photo.

## Task 2.2: Announcements & Weekly Recitations
- `GET /communication/announcements` *(Bearer / Public)* — Fetch church & national announcements.
- `GET /communication/recitations` *(Bearer / Public)* — Fetch published weekly recitations / memory verses.

## Task 2.3: Direct Messaging
- `POST /messages` *(Bearer, `NotSuspendedGuard`)* — Send a direct message to another member (flagged keywords enter admin `approval-queue` before delivery).
- `GET /messages/inbox` *(Bearer)* — List received messages.
- `GET /messages/sent` *(Bearer)* — List sent messages (and moderation status if held).
- `GET /messages/:messageId` *(Bearer)* — Read message thread/detail.
- `PATCH /messages/:messageId/read` *(Bearer)* — Mark message as read.

## Task 2.4: Church & National Groups
- `GET /groups` *(Public)* — Browse/filter groups (`?search=&churchId=&scope=&visibility=`).
- `POST /groups/:groupId/join` *(Bearer, `NotSuspendedGuard`)* — Join an open group or submit a join request for an approval-required group.
- `DELETE /groups/:groupId/leave` *(Bearer)* — Leave a group.
- `GET /groups/:groupId/members` *(Public / Bearer)* — List group members (respecting privacy).
- *(For Group Admins in-app)*:
  - `GET /groups/:groupId/requests`, `PATCH /groups/:groupId/requests/:requestId`, `POST /groups/:groupId/invite`, `PATCH /groups/:groupId/members/:memberId/promote`, `DELETE /groups/:groupId/members/:memberId`.

## Task 2.5: Media Gallery (Official Albums, Personal Album, AVIF Images & Video Links)
- **Key Rules**:
  - Each member has **1 personal album** per church (`albumType: "MEMBER"`), capped at **20 retained images** (videos excluded from the 20-image limit).
  - Images (`jpeg`, `png`, `webp`, `avif`, max 10 MB) are stored as **AVIF** preserving original dimensions (no cropping/padding). Center images with `contain` in full-screen viewer and clip thumbnails (e.g. `5:3` or `4:3` `cover`) in grids.
  - Video links support **YouTube, Dailymotion, Vimeo, Facebook Video, Twitter/X**, and any valid `http(s)://` video/embed URL. Show a video placeholder tile when `thumbnailUrl` is empty.
  - Member uploads default to `pending_review` / `held_unverified` and `UNVERIFIED` until moderated by an admin.
  - Disable download/save when `allowDownload === false` (`hasMinors === true`).
- **Endpoints**:
  - `GET /gallery/churches/:churchId/albums` *(Public)* — Browse active church albums.
  - `GET /gallery/photos` *(Public, optional Bearer)* — Browse publicly visible (`approved` + `VERIFIED` + `ACTIVE` album) media (`?churchId=&category=&albumId=&eventName=&uploaderId=`).
  - `GET /gallery/me/personal-album` *(Bearer, `NotSuspendedGuard`)* — Get/provision member's personal album and `imageCount`, `imageLimit` (`20`), `remainingImageAllowance`.
  - `GET /gallery/me/media` *(Bearer)* — List member's own submitted media with `status`, `verificationStatus`, and `rejectionReason`.
  - `POST /gallery/me/photos/upload` *(Bearer, `NotSuspendedGuard`, `multipart/form-data`)* — Upload 1–20 images (`files`, `caption?`, `category?`, `eventName?`, `hasMinors`, `consentConfirmed: true`, `parentalConsentConfirmed?`).
  - `POST /gallery/me/videos` *(Bearer, `NotSuspendedGuard`)* — Add video link (`{ externalUrl, caption?, category?, eventName? }`).
  - `GET /gallery/media/:photoId/file?variant=processed|thumbnail|original` *(Public for approved+verified; attach `Authorization: Bearer` when loading own pending/unverified media)*.
  - `DELETE /gallery/photos/:photoId` *(Bearer)* — Delete own media item and its physical file from storage.

---

# Phase 3 — Ecosystem: Resources, Marketplace, Jobs & Delegated Permissions

Goal: Integrate NKST's resource library, church marketplace & order fulfillment, jobs/vacancies ecosystem, and optional delegated branch permissions for office-holding members.

## Task 3.1: Classifications (Industries & Vocational Skills)
- `GET /classifications/industries` *(Public/Bearer)* — List active industries (used in Jobs & member skills).
- `GET /classifications/skills` *(Public/Bearer)* — List active vocational skills.

## Task 3.2: Resources Library (Sermons, Books, Study Guides)
- `GET /resources/library` *(Public/Bearer)* — Browse published church/national resources.
- `GET /resources/my-library` *(Bearer)* — List resources submitted by or saved to the member.
- `POST /resources` *(Bearer)* — Create/draft a resource submission.
- `PATCH /resources/:resourceId` *(Bearer)* — Update own draft/pending resource.
- `PATCH /resources/:resourceId/submit` *(Bearer)* — Submit draft for admin review.
- `PATCH /resources/:resourceId/archive` *(Bearer)* — Archive own resource.
- `GET /resources/:resourceId/download` *(Bearer/Public)* — Download/stream resource file.

## Task 3.3: Marketplace & Order Fulfillment
- `GET /marketplace/listings` *(Public/Bearer)* — Browse active marketplace listings.
- `POST /marketplace/orders` *(Bearer)* — Place an order on a listing.
- `GET /marketplace/orders/my-orders` *(Bearer)* — Buyer's order history and statuses.
- `GET /marketplace/orders/my-sales` *(Bearer)* — Seller's incoming orders.
- `GET /marketplace/fulfilment-pool` *(Bearer)* — View open fulfillment orders (for authorized sellers/fulfillers).
- `PATCH /marketplace/orders/:orderId/accept` *(Bearer)* — Seller accepts order.
- `PATCH /marketplace/orders/:orderId/decline` *(Bearer)* — Seller declines order.
- `PATCH /marketplace/orders/:orderId/confirm-receipt` *(Bearer)* — Buyer confirms receipt.
- `PATCH /marketplace/orders/:orderId/close` *(Bearer)* — Close completed order.
- `PATCH /marketplace/orders/:orderId/cancel` *(Bearer)* — Cancel order.
- `GET /marketplace/orders/:orderId/messages` *(Bearer)* — Order-specific chat messages.
- `POST /marketplace/orders/:orderId/messages` *(Bearer)* — Send order chat message.

## Task 3.4: Jobs & Vacancies
- **Key Rules**:
  - **Audiences**:
    - `CHURCH_ONLY` (*Church Members Only*): Visible only to members of the poster's `churchId`.
    - `ENTIRE_NKST` (*NKST General*): Visible to all NKST members across all churches once verified and published by a Church Admin (of that church) or HQ Super Admin.
  - All member-submitted jobs (`POST /jobs/submit`) start as `PENDING_REVIEW` and require Church Admin or HQ Super Admin verification before becoming `PUBLISHED`.
  - Deadlines are optional (`deadline: null` displays `"Open Until Filled"`). Contact person is optional (`hasContactPerson: false`).
- **Endpoints**:
  - `GET /jobs/public` *(Bearer)* — List published, non-expired jobs visible to the member (`?search=&industryId=&skillId=&employmentType=&state=&lga=&audience=&deadlineFilter=&page=&limit=`).
  - `POST /jobs/submit` *(Bearer)* — Verified member submits a job (`title`, `organization`, `industryId`, `description`, `qualifications?`, `employmentType?`, `audience?` (`CHURCH_ONLY` | `ENTIRE_NKST`), `state?`, `lga?`, `streetAddress?`, `deadline?`, `hasContactPerson`, `contactName?`, `contactPhone?`, `contactEmail?`, `skillIds?`, `applicationMethods`, `applicationInstructions?`).
  - `GET /jobs/:id` *(Bearer)* — Full job detail (includes `submittedBy`, `industry`, `requiredSkills`, `applicationMethods`, `deadlineLabel`, `isExpired`).
  - `PATCH /jobs/:id` *(Bearer)* — Edit own submission while `PENDING_REVIEW` or `NEEDS_INFORMATION`.
  - `PATCH /jobs/:id/archive` *(Bearer)* — Archive own listing.
  - `PATCH /jobs/:id/withdraw` *(Bearer)* — Withdraw own submission.

## Task 3.5: Delegated Branch Position Permissions (Optional Office-Holder Tools)
- `GET /branch/positions/my-permissions` *(Bearer)* — Returns `{ branchId, permissions }` for members holding active branch positions (e.g. `members.view`, `members.edit`, `members.verify`, `positions.assign`, `jobs.review`, `jobs.manage`, `media_gallery.moderate`, `branch.super_admin`).
- If the mobile app exposes lightweight moderator actions for office-holders, gate them strictly on `permissions` returned from this endpoint.

---

# Role Capabilities & Separation of Concerns

All three actor tiers authenticate through the same `/api/v1/auth/*` endpoints, but their capabilities and boundaries are strictly enforced by backend guards (`RolesGuard`, `PositionPermissionGuard`, `VerifiedMemberGuard`, `NotSuspendedGuard`) and service-level branch isolation.

## 1. Member Functionality (`MEMBER`)
- **Scope:** Personal account & single affiliated church (`member.churchId`).
- **Capabilities:**
  - Discover churches, register, sign in (credentials or Google/Facebook social login), manage active sessions, and update own profile, employment profile, social links, and privacy settings.
  - Submit membership verification requests (`POST /verification/requests`) and acknowledge peers (`POST /verification/requests/:requestId/acknowledge`).
  - Browse feeds, announcements, recitations, church albums, Central Library resources, marketplace listings, and `CHURCH_ONLY` / `ENTIRE_NKST` published jobs.
  - Create posts, comments, reactions, shares, content reports; send direct messages (`POST /messages`); join/leave groups; manage 1 personal album (up to 20 AVIF images + video links); submit resources & jobs (`PENDING_REVIEW`); place marketplace orders & message sellers.
- **Concerns & Constraints:**
  - Unverified members (`registered` / `pending_verification`) have creation/public-visibility actions held (`held_unverified`) or blocked until `verified`.
  - Suspended members (`suspended`) are blocked by `NotSuspendedGuard` from interactive/write actions and must be shown a read-only suspension notice.
  - Sent direct messages (`POST /messages`) do not enter the recipient's inbox until approved by the recipient's Church Admin.

## 2. Church Admin Functionality (`CHURCH_ADMIN` & Delegated Position Holders)
- **Scope:** Strictly **one assigned church** (`administeredChurchIds` / `branchId` derived from JWT). Cannot view, edit, or moderate other churches.
- **Capabilities:**
  - **Members & Verification:** View branch members (`GET /members`), edit branch member profiles (`PATCH /members/:memberId`), suspend/reinstate (`PATCH /members/:memberId/suspend|reinstate`), review verification queue (`GET /verification/queue`, `approve`, `reject`, `direct-validate`, `unverify`).
  - **Moderation & Messaging:** Moderate branch posts & reports (`GET /posts/moderation/queue`, `PATCH /posts/:postId/moderate`, `GET/PATCH /posts/reports/*`), approve/reject pending member inbox messages (`GET /messages/approval-queue`, `PATCH /messages/:messageId/approve|reject`), view flagged keywords (`GET /messages/flagged-keywords`), publish church announcements (`POST /communication/announcements`).
  - **Groups, Gallery & Resources:** Create church groups and manage join requests; create official church albums, review uploaded photos/videos (with minors safeguarding checks), and resolve media reports; review submitted church resources (`GET /resources/review-queue`, `PATCH /resources/:resourceId/review`).
  - **Marketplace & Jobs:** Grant/revoke seller access, hide listings, close/cancel orders (`PATCH /marketplace/orders/:orderId/close|cancel`); review/approve/reject/publish branch jobs (`GET /jobs/admin`, `PATCH /jobs/:id/review`, `POST /jobs/admin`, `PATCH /jobs/:id/publish`).
  - **Branch Positions & Delegation:** Assign/unassign members to active HQ positions within seat limits (`GET/POST /branch/positions/*`, `DELETE /branch/positions/assignments/:assignmentId`) and configure per-position permissions for their church (`PUT /branch/positions/:positionId/permissions`).
- **Concerns & Constraints:**
  - **Strict Branch Isolation:** Never trust `churchId` / `branchId` from client bodies on `/branch/positions/*`; backend derives it exclusively from the authenticated user.
  - **Seat-Limit Enforcement:** Concurrent assignments to 1-seat or capped positions are serialized via DB row locks (`SELECT ... FOR UPDATE`).
  - **Minors Safeguarding:** Gallery items with `hasMinors === true` enforce `allowDownload === false` and require guardian consent before approval.

## 3. Super Admin Functionality (`PLATFORM_ADMIN` vs `branch.super_admin`)
The platform distinguishes two distinct super-admin levels—**never conflate them in UI or authorization checks**:

### A. HQ Super Admin (`PLATFORM_ADMIN` / `isPlatformAdmin === true`)
- **Scope:** Global across **all NKST churches and national operations**.
- **Capabilities:**
  - **Churches & RBAC:** Create, update, and deactivate churches (`POST/PATCH /churches/*`), assign/replace sole Church Admins (`PATCH /churches/:churchId/admin`), and assign/revoke functional roles (`POST/DELETE /roles/*`).
  - **HQ Position Catalog:** Create, edit, deactivate/reactivate, and delete global positions (`GET/POST/PATCH/DELETE /hq/positions/*`). Lowering `maxSeats` below any branch's active usage is rejected with affected branch counts.
  - **Global Oversight & Governance:** View all platform messages across every church (`GET /messages/admin/all`), manage platform-wide flagged keywords (`POST/PATCH/DELETE /messages/flagged-keywords/*`), create/publish/unpublish national recitations (`POST/PATCH /communication/recitations/*`), view global admin KPIs & system audit logs (`GET /audit/counts`, `GET /audit/logs`).
  - **Fallback Authority:** Can perform any Church Admin review/moderation action across any church when needed.

### B. Branch Super Admin (`branch.super_admin` position permission)
- **Scope:** **Single branch only** (`user.churchId`).
- **Capabilities:** Grants all branch-scoped permissions (`members.view`, `members.edit`, `members.verify`, `positions.assign`, `jobs.review`, `jobs.manage`, `media_gallery.moderate`, `branch.super_admin`), including configuring per-position permissions (`PUT /branch/positions/:positionId/permissions`) for their church.
- **Concerns & Constraints:**
  - **Never Gains HQ Access:** `branch.super_admin` is strictly rejected (`403 Forbidden`) on all `/hq/positions/*`, `/audit/logs`, `/messages/admin/all`, `/churches` creation/admin-assignment, and cross-branch endpoints.
  - **Last-Admin Protection:** Backend blocks removing, unassigning, or revoking `branch.super_admin` if doing so would leave a church with zero active admins.
  - **Immediate Revocation & Auditability:** Unassigning a position (`endedAt`), revoking a permission, or deactivating an HQ position revokes delegated powers immediately; all changes write before/after snapshots to `audit_logs`.

---

## Recommended Mobile Delivery Milestones

| Phase | Scope | Exit Criteria |
| --- | --- | --- |
| **Phase 1** | Auth, Social Login, Refresh, Churches, Profile, Privacy, Verification, Push Tokens | Member can register, log in via credentials or Google/Facebook, stay signed in via refresh token, and submit church verification. |
| **Phase 2** | Posts, Comments/Reactions, Announcements, Recitations, Messages, Groups, Media Gallery | Member can browse feeds, chat, join groups, upload up to 20 AVIF images + video links to personal album, and view public albums. |
| **Phase 3** | Resources, Marketplace + Orders, Jobs & Vacancies, Delegated Permissions | Member can browse/download resources, place/track marketplace orders, browse/submit `CHURCH_ONLY` & `ENTIRE_NKST` jobs. |
