# 04 — Members, Verification Queue & Moderated Inbox UI

## 1. Members Directory & Branch Member Edit

- **Directory (`GET /api/v1/members?page=1&limit=25&search=&verificationState=`)**:
  - Gate route with `isHqAdmin || can('members.view')`.
  - Display member name, church, verification state badge, and roles.
- **Edit Member Drawer (`PATCH /api/v1/members/:memberId`)**:
  - Render **Edit** button ONLY when `isHqAdmin || can('members.edit')`.
  - Editable fields: `firstName`, `middleName`, `surname`, `bio`, `state`, `lga`, `residentialLocation`, `photoUrl`.
- **Suspend / Reinstate (`PATCH /api/v1/members/:memberId/suspend` & `/reinstate`)**:
  - Render for `isHqAdmin || CHURCH_ADMIN`. Suspend requires a mandatory `reason` input.

## 2. Membership Verification Queue

- Gate route with `isHqAdmin || can('members.verify')` (so a Catechism Leader with `members.verify` sees this screen even without `members.edit`).
- **Endpoints**:
  - `GET /api/v1/verification/queue` — pending requests (`submitted` / `ready_for_review`).
  - `PATCH /api/v1/verification/requests/:requestId/approve` — body `{ decisionNote?, completionDate? }`.
  - `PATCH /api/v1/verification/requests/:requestId/reject` — body `{ reason }` (mandatory).
  - `POST /api/v1/verification/direct-validate` — body `{ memberId, decisionNote? }`.
  - `PATCH /api/v1/verification/members/:memberId/unverify` — body `{ decisionNote? }`.

## 3. Moderated Member Inbox & Flagged Keywords

Every member has an inbox (`GET /api/v1/messages/inbox`), but sent messages stay in `pending_approval` until approved by the recipient's Church Admin (or General/Platform Admin).

### A. Church Admin Message Approval Queue
- **Endpoint:** `GET /api/v1/messages/approval-queue?flaggedOnly=&search=&page=1&limit=20`
- **UI**:
  - Show a filter toggle: `Flagged Only`.
  - Highlight flagged rows (`isFlagged === true`) with crimson pills displaying each keyword in `matchedKeywords`.
  - **Approve** (`PATCH /api/v1/messages/:messageId/approve`, optional `{ reviewNote }`) → delivers to recipient's inbox.
  - **Reject** (`PATCH /api/v1/messages/:messageId/reject`, mandatory `{ reason }`) → blocks delivery and notifies sender.

### B. General Admin (`PLATFORM_ADMIN`) Global Message Oversight
- **Endpoint:** `GET /api/v1/messages/admin/all?churchId=&status=&flaggedOnly=&search=`
- Show summary counters from `meta.flaggedCount` and `meta.pendingCount` above the filterable table across all churches.

### C. Platform Flagged Keywords Manager
- **List:** `GET /api/v1/messages/flagged-keywords` (visible to Church Admin read-only, Platform Admin read/write).
- **Create (`PLATFORM_ADMIN`):** `POST /api/v1/messages/flagged-keywords` `{ keyword, severity: 'low' | 'medium' | 'high' }`.
- **Toggle / Update (`PLATFORM_ADMIN`):** `PATCH /api/v1/messages/flagged-keywords/:keywordId` `{ severity?, isActive? }`.
- **Delete (`PLATFORM_ADMIN`):** `DELETE /api/v1/messages/flagged-keywords/:keywordId`.
