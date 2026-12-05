# NKST Mobile App — Interactive Modules & Mobile Admin Moderation Guide

**Default Local Port:** `8080`  
**Base URL:** `http://localhost:8080/api/v1` (Android Emulator: `http://10.0.2.2:8080/api/v1`)  
**Companion Guide:** [`MOBILE_APP_INTEGRATION_GUIDE.md`](./MOBILE_APP_INTEGRATION_GUIDE.md)

This guide covers the **member interactive flows** and **mobile admin moderation flows** for **Media Gallery**, **Messages (Inbox)**, **Communications (Posts, Reports, Announcements & Recitations)**, and **Jobs & Vacancies** so that both members and admins (Church Admins, HQ Super Admins, and delegated office-holders) can act directly from the mobile app.

---

## Mobile Admin Detection & Gating

On login and app resume, hydrate:
1. `GET /api/v1/members/me` → `isPlatformAdmin`, `roles`, `churchId`
2. `GET /api/v1/branch/positions/my-permissions` → `{ branchId, permissions }`

Show the **Mobile Moderation Center** tab/drawer when **any** of the following is true:
- `isPlatformAdmin === true` (**HQ Super Admin** — global scope)
- `roles.includes('CHURCH_ADMIN')` (**Church Admin** — own church scope)
- `roles.includes('GROUP_ADMIN')` (**Group Admin** — own group posts/reports)
- `permissions` includes any of: `branch.super_admin`, `media_gallery.moderate`, `jobs.review`, `jobs.manage`, `members.verify`

> **Mobile Moderation Concern:** Always require a non-empty `reason` / `reviewNotes` input in a confirmation bottom-sheet before submitting any **Reject**, **Request Correction**, or **Remove** action.

---

## 1. Media Gallery (Member + Mobile Admin Moderation)

### A. Member Interactive Flows
- **Browse Public Church Albums & Media:**
  - `GET /gallery/churches/:churchId/albums` *(Public)* — List active albums in a church.
  - `GET /gallery/photos?churchId=&category=&albumId=&eventName=&uploaderId=` *(Public / optional Bearer)* — Browse publicly visible (`approved` + `VERIFIED` + `ACTIVE` album) media.
- **Load Image Files:**
  - `GET /gallery/media/:photoId/file?variant=processed|thumbnail|original`
  - **Concern:** Always attach `Authorization: Bearer <accessToken>` when loading the member's own pending/unverified media or when an admin previews items in the moderation queue.
  - **Minors Safeguarding:** If `allowDownload === false` (`hasMinors === true`), disable save/download/share buttons in the mobile viewer.
- **Personal Album & Uploads (20-Image Cap):**
  - `GET /gallery/me/personal-album` *(Bearer, `NotSuspendedGuard`)* — Provision/fetch personal album with `imageCount`, `imageLimit` (`20`), and `remainingImageAllowance`.
  - `GET /gallery/me/media` *(Bearer)* — View own uploaded items with `status`, `verificationStatus`, and `rejectionReason`.
  - `POST /gallery/me/photos/upload` *(Bearer, `multipart/form-data`)* — Upload 1–20 images (`files`, `caption?`, `category?`, `eventName?`, `hasMinors`, `consentConfirmed: true`, `parentalConsentConfirmed?`). Processed to AVIF preserving original dimensions.
  - `POST /gallery/me/videos` *(Bearer)* — Add external video link (`{ externalUrl, caption?, category?, eventName? }`). Videos do **not** count against the 20-image cap.
  - `DELETE /gallery/photos/:photoId` *(Bearer)* — Delete own media item and physical file.

### B. Mobile Admin Moderation (`CHURCH_ADMIN`, `PLATFORM_ADMIN`, `media_gallery.moderate`, `branch.super_admin`)
- **View Pending Media Queue:**
  - `GET /gallery/review-queue` *(Bearer)* — Returns pending photos/videos scoped to the admin's church (or all churches for HQ Super Admin). Highlight `hasMinors === true` and verify `parentalConsentConfirmed` before allowing approval.
- **Approve / Reject / Move a Media Item:**
  - `PATCH /gallery/photos/:photoId/review` *(Bearer)*
  - Body: `{ decision: 'approve' | 'reject', reason?: string, moveToAlbumId?: string }`
- **Verify / Unverify Media Independently:**
  - `PATCH /gallery/photos/:photoId/verify` *(Bearer)*
  - Body: `{ verificationStatus: 'VERIFIED' | 'UNVERIFIED', reason?: string }`
- **Album Management & Bulk Moderation:**
  - `GET /gallery/admin/albums` *(Bearer)* & `GET /gallery/admin/albums/:albumId` *(Bearer)* — Inspect album items, moderation logs, and reports.
  - `POST /gallery/churches/:churchId/albums` *(Bearer)* — Create official church album.
  - `PATCH /gallery/admin/albums/:albumId/status` *(Bearer)* — Change album status (`ACTIVE` | `UNDER_REVIEW` | `BLOCKED` | `REJECTED`).
  - `POST /gallery/admin/media/bulk` *(Bearer)* — `{ photoIds: string[], decision: 'approve' | 'reject', reason?: string }`.
  - `POST /gallery/admin/albums/:albumId/approve-pending` *(Bearer)* — Bulk-approve all eligible pending items in an album.
- **Escalating Album Reports to HQ Super Admin:**
  - `POST /gallery/albums/:albumId/report` *(Bearer)* — Report an album to HQ Superadmin.
  - `GET /gallery/superadmin/reports` *(HQ `PLATFORM_ADMIN` only)* — Review escalated album reports on mobile.

---

## 2. Messages & Member Inbox (Member + Mobile Admin Approval)

### A. Member Interactive Flows
- **Send a Message:**
  - `POST /messages` *(Bearer, `NotSuspendedGuard`)* — Body: `{ recipientId, subject?, body }`.
  - **Concern:** Messages start in `pending_approval` and **do not appear in the recipient's inbox** until approved by the recipient's Church Admin (or HQ Super Admin). Automatically scans platform-wide flagged keywords.
- **Inbox & Sent Tracking:**
  - `GET /messages/inbox?page=1&limit=20` *(Bearer)* — Approved messages delivered to the member (`meta.unreadCount` included for badge counts).
  - `GET /messages/sent?page=1&limit=20` *(Bearer)* — Sent messages showing `pending_approval`, `approved`, or `rejected` (`rejectionReason`).
  - `GET /messages/:messageId` *(Bearer)* & `PATCH /messages/:messageId/read` *(Bearer)*.

### B. Mobile Admin Message Approval (`CHURCH_ADMIN`, `PLATFORM_ADMIN`)
- **Approval Queue:**
  - `GET /messages/approval-queue?flaggedOnly=&search=&page=1&limit=20` *(Bearer)*
  - Flagged messages (`isFlagged === true`) are sorted to the top; render `matchedKeywords` as warning pills on mobile cards.
- **Approve Message into Recipient Inbox:**
  - `PATCH /messages/:messageId/approve` *(Bearer)* — Body: `{ reviewNote?: string }`. Delivers message and notifies recipient.
- **Reject Message (Block Delivery):**
  - `PATCH /messages/:messageId/reject` *(Bearer)* — Body: `{ reason: string }` (mandatory, min 3 chars). Blocks delivery and notifies sender.
- **HQ Super Admin Global Oversight & Flagged Keywords (`PLATFORM_ADMIN` only):**
  - `GET /messages/admin/all?churchId=&status=&flaggedOnly=&search=` *(Bearer)* — View all messages across all churches.
  - `GET /messages/flagged-keywords` *(Church Admin & Platform Admin)*
  - `POST /messages/flagged-keywords`, `PATCH /messages/flagged-keywords/:keywordId`, `DELETE /messages/flagged-keywords/:keywordId` *(HQ `PLATFORM_ADMIN` only)*.

---

## 3. Communications: Posts, Reports, Announcements & Recitations

### A. Member Interactive Flows
- **Feed & Posts:**
  - `GET /posts/feed?page=1&limit=20&category=&type=&churchId=&groupId=` *(Public / optional Bearer)* — Approved posts.
  - `POST /posts` *(Bearer, `NotSuspendedGuard`)* — Create post (`held_unverified` if unverified; `pending_review` if verified).
  - `PATCH /posts/:postId` *(Bearer, `NotSuspendedGuard`)* — Edit own post (editing an approved post re-queues it for moderation).
  - `DELETE /posts/:postId` *(Bearer)* — Soft-delete own post.
- **Comments, Reactions, Shares & Reports:**
  - `GET /posts/:postId/comments` *(Public / Bearer)* & `POST /posts/:postId/comments` *(Bearer, `NotSuspendedGuard`)*.
  - `POST /posts/reactions` *(Bearer, `NotSuspendedGuard`, `VerifiedMemberGuard`)* — Toggle `like` | `amen` | `love`.
  - `POST /posts/:postId/share` *(Bearer, `NotSuspendedGuard`)*.
  - `POST /posts/reports` *(Bearer, `VerifiedMemberGuard`)* — Report inappropriate post, comment, or photo.
- **Announcements & Recitations:**
  - `GET /communication/announcements?category=&churchId=` *(Public / Bearer)*
  - `GET /communication/recitations?search=` *(Public / Bearer)*

### B. Mobile Admin Post & Report Moderation (`GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN`)
- **Post Moderation Queue:**
  - `GET /posts/moderation/queue?page=1&limit=20` *(Bearer)* — Lists `pending_review` posts scoped to the admin's church or group.
- **Approve / Reject / Request Correction on a Post:**
  - `PATCH /posts/:postId/moderate` *(Bearer)*
  - Body: `{ action: 'approve' | 'reject' | 'request_correction' | 'hide' | 'remove', reason?: string }` (`reason` required for `reject` and `request_correction`).
  - `GET /posts/:postId/moderation-history` *(Bearer)* — View prior moderation actions on a post.
- **Content Reports Queue:**
  - `GET /posts/reports/queue?status=open` *(Bearer)* — Inspect reported posts, comments, or photos.
  - `PATCH /posts/reports/:reportId` *(Bearer)* — Body: `{ decision: 'dismiss' | 'hide' | 'remove', resolutionNote?: string }`.
- **Official Announcements & National Recitations:**
  - `POST /communication/announcements` *(Bearer — `GROUP_ADMIN`, `CHURCH_ADMIN`, `PLATFORM_ADMIN`)* — Publish official announcement directly (bypasses moderation queue).
  - `POST /communication/recitations`, `PATCH /communication/recitations/:recitationId/publish`, `PATCH /communication/recitations/:recitationId/unpublish` *(HQ `PLATFORM_ADMIN` only)*.

---

## 4. Jobs & Vacancies (Member + Mobile Admin Moderation)

### A. Member Interactive Flows
- **Browse & View Published Jobs:**
  - `GET /jobs/public?search=&industryId=&skillId=&employmentType=&state=&lga=&audience=&deadlineFilter=&page=1&limit=20` *(Bearer)* — Automatically filters `CHURCH_ONLY` to the member's `churchId` and `ENTIRE_NKST` to all members.
  - `GET /jobs/:id` *(Bearer)* — Full job details, application methods, and `deadlineLabel`.
- **Submit & Manage Own Job Submissions:**
  - `POST /jobs/submit` *(Bearer, verified members)* — Starts in `PENDING_REVIEW` until approved by Church Admin or HQ Super Admin.
  - `PATCH /jobs/:id` *(Bearer)* — Edit while `PENDING_REVIEW` or `NEEDS_INFORMATION`.
  - `PATCH /jobs/:id/withdraw` *(Bearer)* & `PATCH /jobs/:id/archive` *(Bearer)*.

### B. Mobile Admin Job Moderation (`CHURCH_ADMIN`, `PLATFORM_ADMIN`, `jobs.review`, `jobs.manage`, `branch.super_admin`)
- **Review Queue & Listing Management:**
  - `GET /jobs/admin?status=PENDING_REVIEW&page=1&limit=20` *(Bearer)* — Scoped to the admin's church (or all churches for HQ Super Admin).
- **Approve / Reject / Request Information:**
  - `PATCH /jobs/:id/review` *(Bearer)*
  - Body: `{ action: 'APPROVE' | 'REJECT' | 'REQUEST_INFORMATION', audience?: 'CHURCH_ONLY' | 'ENTIRE_NKST', churchId?: string, reviewNotes?: string, publishImmediately?: boolean }`
  - **Concern:** `reviewNotes` is mandatory when `action` is `'REJECT'` or `'REQUEST_INFORMATION'`.
- **Publish / Create / Bulk Actions:**
  - `PATCH /jobs/:id/publish` *(Bearer)* — `{ audience?: 'CHURCH_ONLY' | 'ENTIRE_NKST', churchId?: string }`.
  - `POST /jobs/admin` *(Bearer)* — Create an official vacancy directly.
  - `POST /jobs/admin/bulk` *(Bearer)* — Bulk `APPROVE`, `REJECT`, `PUBLISH`, or `ARCHIVE`.

---

## 5. Summary of Mobile Admin Moderation Endpoints

| Content Type | Queue Endpoint | Decision Endpoint | Required Guard / Permission |
| --- | --- | --- | --- |
| **Posts** | `GET /posts/moderation/queue` | `PATCH /posts/:postId/moderate` | `GROUP_ADMIN` / `CHURCH_ADMIN` / `PLATFORM_ADMIN` |
| **Reported Content** | `GET /posts/reports/queue` | `PATCH /posts/reports/:reportId` | `GROUP_ADMIN` / `CHURCH_ADMIN` / `PLATFORM_ADMIN` |
| **Member Messages** | `GET /messages/approval-queue` | `PATCH /messages/:messageId/approve` & `/reject` | `CHURCH_ADMIN` / `PLATFORM_ADMIN` |
| **Gallery Media** | `GET /gallery/review-queue` | `PATCH /gallery/photos/:photoId/review` & `/verify` | `CHURCH_ADMIN` / `PLATFORM_ADMIN` / `media_gallery.moderate` |
| **Jobs & Vacancies** | `GET /jobs/admin?status=PENDING_REVIEW` | `PATCH /jobs/:id/review` & `/publish` | `CHURCH_ADMIN` / `PLATFORM_ADMIN` / `jobs.review` / `jobs.manage` |
