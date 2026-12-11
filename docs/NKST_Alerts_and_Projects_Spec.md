# NKST Mobile App: Alerts & Projects Modules

> Build spec for Antigravity. Implement the two modules below inside the existing NKST mobile app. Where this document is ambiguous, follow the **Rules** sections literally and list any assumption you make in `ASSUMPTIONS.md`.

---

## 1. Goals

1. When a member opens the app, the **first thing they see** is a full-screen, swipeable **Announcement Carousel** (graphic, dots indicator, optional countdown).
2. **Central Admins (Superadmins)** publish alerts to all NKST members, or to chosen regions/churches.
3. **Church Admins (Subadmins)** publish local alerts to their own church members only.
4. Alerts have **types** (e.g. Security, Communion, Project, General) so they can be styled, filtered and prioritised.
5. A **Projects module** lets church admins record ongoing projects with financial targets, galleries, documents and contact persons.
6. **Visibility rule (critical):** only projects approved by Central Admins appear to the global NKST audience. Local projects are automatically visible to members of the owning church.

---

## 2. Roles & Permissions

| Role | Scope | Description |
|---|---|---|
| `SUPERADMIN` | Whole denomination | Central admin. Approves projects, sends global alerts, manages alert types, manages church admins. |
| `SUBADMIN` | One church (can be assigned more than one) | Church admin. Creates local alerts and local projects, submits projects for global review. |
| `MEMBER` | One church | Reads alerts and projects. Cannot create content. |

### Permission matrix

| Action | Superadmin | Subadmin | Member |
|---|---|---|---|
| Create global alert (all churches) | Yes | No | No |
| Create targeted alert (selected regions/churches) | Yes | No | No |
| Create local alert (own church) | Yes | Yes (own church only) | No |
| Edit/delete own alert | Yes | Yes | No |
| Edit/delete any alert | Yes | No | No |
| Manage alert types | Yes | No | No |
| Create project | Yes | Yes (own church) | No |
| Submit project for global approval | n/a | Yes | No |
| Approve / reject / unpublish project | Yes | No | No |
| Add contact persons to a project | Yes | Yes (own church projects) | No |
| View local projects of own church | Yes | Yes | Yes |
| View approved global projects | Yes | Yes | Yes |
| View other churches' unapproved projects | Yes | No | No |

All permissions must be enforced **on the server**. Hiding buttons in the UI is not enough.

---

## 3. Organisation Hierarchy

Keep the hierarchy **configurable**, not hard-coded:

```
Central (denomination)
 └─ Region / Council   (optional, configurable levels)
     └─ Church
```

- `Church` is the unit that owns local alerts and local projects.
- Alert targeting can address: everyone, one or more regions, or one or more churches.

---

## 4. Alerts Module

### 4.1 Alert Types

Types are **data**, not an enum. Superadmin can add, edit and deactivate them. Seed these:

| Key | Label | Colour | Icon / Illustration | Priority default | Notes |
|---|---|---|---|---|---|
| `communion` | Holy Communion | Wine + gold | Chalice and bread | normal | Supports countdown |
| `event` | Event / Programme | Green + amber | Event illustration | normal | Supports countdown |
| `security` | Security Concern | Red | Warning triangle | urgent | Can be location-targeted |
| `urgent` | Urgent Notice | Red | Warning | urgent | Service changes, emergencies |
| `project` | Project Update | Blue | Building / tools | normal | Can link to a Project |
| `general` | General Announcement | Neutral | Default | low | Fallback |

Type fields: `key`, `label`, `colorPrimary`, `colorAccent`, `illustrationAsset`, `defaultPriority`, `supportsCountdown`, `isActive`.

### 4.2 Alert fields

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `typeKey` | string | FK to alert type |
| `title` | string (max 80) | |
| `body` | text (max 500) | Short, readable on a phone |
| `imageUrl` | string, optional | Overrides type illustration |
| `scope` | enum | `GLOBAL`, `REGION`, `CHURCH` |
| `targetRegionIds` | uuid[] | Used when scope is `REGION` |
| `targetChurchIds` | uuid[] | Used when scope is `CHURCH` |
| `locationTag` | string, optional | E.g. "Makurdi", for security alerts |
| `priority` | enum | `LOW`, `NORMAL`, `URGENT` |
| `eventStartsAt` | datetime, optional | Enables countdown |
| `startsShowingAt` | datetime | Scheduled publish |
| `expiresAt` | datetime | Auto-hide after this time |
| `ctaLabel`, `ctaAction` | optional | E.g. "View service details", deep link |
| `linkedProjectId` | uuid, optional | For project alerts |
| `createdBy`, `createdAt`, `updatedAt` | | |
| `status` | enum | `DRAFT`, `SCHEDULED`, `ACTIVE`, `EXPIRED`, `ARCHIVED` |

Per-user table `alert_reads`: `alertId`, `userId`, `seenAt`, `dismissedAt`, `acknowledgedAt`.

### 4.3 Rules

1. A **Subadmin** can only create alerts with `scope = CHURCH` where `targetChurchIds` contains **only** their own church(es). Reject anything else with `403`.
2. A **Superadmin** can use any scope.
3. A member sees an alert if: it is `ACTIVE`, not expired, and the member's church or region matches the scope (or scope is `GLOBAL`).
4. `URGENT` alerts: appear first in the carousel, trigger a push notification with high priority, and require acknowledgement ("I understand") before they stop showing at launch.
5. Expired alerts leave the carousel but stay in the Notifications page history for 90 days (configurable).
6. Countdown shows only if `eventStartsAt` is set and the type `supportsCountdown`. After the event starts, show a "Happening now" label until `expiresAt`.

### 4.4 Launch Carousel (first screen)

Reference design: the four sample screens in the design canvas "NKST App – Full-Screen Announcements".

Behaviour:

- On app open (after auth), fetch active alerts for the user. If there are none, go straight to Home.
- Show alerts as a full-screen horizontal **pager**, one alert per page.
- **Order:** URGENT first, then by `eventStartsAt` soonest, then newest.
- **Page dots** at the bottom; the current dot is wider. Maximum 5 pages in the carousel; the rest are reachable from the Notifications page.
- **Skip** button top right goes to Home. The last page's button also goes to Home.
- Background colour, tag and illustration come from the alert type. Text must keep a contrast ratio of at least 4.5:1.
- **Countdown** (Days / Hours / Mins) updates every second while the screen is visible. It must be calculated from server-synced time to avoid wrong device clocks.
- Illustrations are vector assets (SVG or Lottie) for offline use. Cache the latest alerts so the carousel works without network.
- Minimum 44 px touch targets. Support screen readers (labels on dots, skip and buttons).
- Show the carousel at most **once per session**, and again at launch only if there are new or unacknowledged urgent alerts.

### 4.5 Notifications page

- List of all alerts for the user: icon colour by type, title, short body, relative time, unread dot.
- Filter chips: All, Services, Events, plus Security and Projects.
- "Mark all read". Tap opens the full alert view.
- Pull to refresh. Paginated (20 per page).

### 4.6 Admin screens

**Superadmin**
- Alert list (all scopes) with filters: type, scope, status, region.
- Create/edit alert form with scope selector (Global / Regions / Churches), type picker, schedule, expiry, countdown date, preview of how it will look full-screen.
- Alert types manager.

**Subadmin**
- Alert list for own church.
- Same form, but scope is fixed to own church and cannot be changed.
- Show reach estimate ("Will be sent to 342 members").

### 4.7 Push notifications

- Use FCM (Android) and APNs (iOS).
- Topics or segments: `all`, `region:{id}`, `church:{id}`, plus `urgent` priority channel.
- Send on publish (or at `startsShowingAt` when scheduled).
- Optional reminder push 24 h and 1 h before `eventStartsAt`.
- Members can mute non-urgent types in Settings. **Urgent and security alerts cannot be muted.**

---

## 5. Projects Module

### 5.1 Concept

A project is something a church is building or running (a church building, borehole, school block, outreach, etc.) with a funding target and supporting material.

### 5.2 Project visibility states

```
DRAFT ──► LOCAL ──► PENDING_REVIEW ──► APPROVED_GLOBAL
                          │
                          └──► REJECTED ──► (edit) ──► PENDING_REVIEW
```

| State | Who can see it | How it gets there |
|---|---|---|
| `DRAFT` | Creator and church admins | Default when created |
| `LOCAL` | **All members of the owning church** (automatic) | Subadmin publishes locally |
| `PENDING_REVIEW` | Owning church plus Superadmins | Subadmin clicks "Submit for global visibility" |
| `APPROVED_GLOBAL` | **Everyone in NKST** | Superadmin approves |
| `REJECTED` | Owning church plus Superadmins | Superadmin rejects, with a reason |
| `UNPUBLISHED` | Owning church only | Superadmin withdraws global visibility |

**Critical rules:**

1. **Only `APPROVED_GLOBAL` projects are returned to users outside the owning church.** Enforce this in the query layer (a single reusable visibility filter), not just in the UI.
2. A project in `LOCAL` or `PENDING_REVIEW` is **automatically visible to every member of its own church**. No extra approval is needed for local visibility.
3. Only a Superadmin can move a project to `APPROVED_GLOBAL` or `UNPUBLISHED`. A Subadmin can never do this, even for their own church.
4. If a Subadmin edits **material fields** of an `APPROVED_GLOBAL` project (title, description, financial target, gallery, documents), it returns to `PENDING_REVIEW` and is hidden from the global audience until re-approved. It stays visible locally. Non-material edits (adding an update or a contact) do not trigger re-review.
5. Every status change is written to an audit log: who, when, from, to, reason.

### 5.3 Project fields

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `churchId` | uuid | Owner |
| `title` | string | |
| `summary` | string (max 200) | Shown on cards |
| `description` | rich text / markdown | |
| `category` | string | E.g. Building, Water, Education, Outreach |
| `locationText` | string | |
| `status` | enum | See 5.2 |
| `progressStatus` | enum | `PLANNED`, `ONGOING`, `COMPLETED`, `ON_HOLD` |
| `startDate`, `targetEndDate` | date | |
| `coverImageUrl` | string | |
| `reviewNote` | string | Last approve/reject reason |
| `submittedAt`, `reviewedAt`, `reviewedBy` | | |
| `createdBy`, `createdAt`, `updatedAt` | | |

### 5.4 Financials

| Field | Type | Notes |
|---|---|---|
| `currency` | string | Default `NGN` |
| `targetAmount` | decimal | Required |
| `amountRaised` | decimal | Computed from recorded contributions |
| `contributions[]` | table | `projectId`, `amount`, `date`, `donorName` (optional), `method`, `note`, `recordedBy` |
| `budgetItems[]` | table, optional | `label`, `plannedAmount`, `spentAmount` |

- Progress % = `amountRaised / targetAmount`, shown as a progress bar.
- Only admins of the owning church (and Superadmins) can record contributions. Every record is audit-logged.
- **Phase 1 records contributions manually.** Online payment integration is out of scope unless stated later.
- Donor names are optional and hidden from the public view unless the donor consents.

### 5.5 Gallery

- Table `project_media`: `id`, `projectId`, `type` (`IMAGE` | `VIDEO`), `url`, `caption`, `takenAt`, `sortOrder`, `uploadedBy`.
- Upload limits: images up to 5 MB (compress client-side), maximum 30 per project. Videos can be added as links.
- Drag to reorder, one image marked as cover.

### 5.6 Documentation

- Table `project_documents`: `id`, `projectId`, `title`, `fileUrl`, `fileType`, `sizeBytes`, `visibility`, `uploadedBy`.
- Allowed types: PDF, DOCX, XLSX, JPG, PNG. Maximum 10 MB each.
- `visibility`: `ADMINS_ONLY`, `CHURCH`, `PUBLIC` (public only takes effect once the project is `APPROVED_GLOBAL`).
- Examples: bill of quantities, architectural drawing, approval letter, progress report.

### 5.7 Project updates (timeline)

- Table `project_updates`: `id`, `projectId`, `title`, `body`, `images[]`, `createdBy`, `createdAt`.
- Posting an update can optionally send a `project`-type alert to the audience that can see the project (church, or everyone if approved global).

### 5.8 Contact persons

- Table `project_contacts`: `projectId`, `userId` (must be an existing member), `roleLabel` (e.g. "Chairman, Building Committee"), `showPhone`, `showEmail`, `sortOrder`.
- Subadmins add members of **their own church** as contacts. Superadmins can add anyone.
- Contact details shown to the public only when the member has consented (`showPhone` / `showEmail`) and the project is visible to them.
- Tapping a contact offers Call / WhatsApp / Email.

### 5.9 Project screens

**Member**
- *Projects tab* with two segments: **My Church** (all `LOCAL`, `PENDING_REVIEW`, `APPROVED_GLOBAL` of own church) and **NKST** (only `APPROVED_GLOBAL` from all churches).
- Project card: cover image, title, church name, progress bar, raised / target, progress status chip.
- Project detail: overview, financial summary, gallery, documents, updates timeline, contact persons.

**Subadmin**
- Own church project list with status badges.
- Create/edit form (steps: Details → Financials → Gallery → Documents → Contacts).
- Actions: Save draft, Publish locally, Submit for global visibility, Withdraw submission.
- See review feedback when rejected.

**Superadmin**
- **Review queue** (all `PENDING_REVIEW`), with church, submitted date and completeness checklist.
- Review screen: full project view plus Approve / Reject (reason required) / Request changes.
- All-projects list with filters (church, region, status, category).
- Ability to unpublish an approved project.

### 5.10 Alerts integration

- On `APPROVED_GLOBAL`, Superadmin can tick "Announce to everyone", which auto-creates a `project` alert.
- On rejection or approval, the submitting Subadmin receives an in-app notification and a push.
- On `LOCAL` publish, Subadmin can tick "Announce to my church".

---

## 6. Data Model Summary

```
churches(id, name, regionId, ...)
regions(id, name, parentId)
users(id, name, phone, email, role, churchId, ...)
admin_assignments(userId, churchId)             -- subadmin to church(es)

alert_types(key, label, colorPrimary, colorAccent, illustrationAsset,
            defaultPriority, supportsCountdown, isActive)
alerts(...see 4.2)
alert_reads(alertId, userId, seenAt, dismissedAt, acknowledgedAt)

projects(...see 5.3)
project_contributions(...)
project_budget_items(...)
project_media(...)
project_documents(...)
project_updates(...)
project_contacts(...)
project_status_log(projectId, fromStatus, toStatus, actorId, reason, at)
audit_log(actorId, action, entity, entityId, at, meta)
```

---

## 7. API Outline (REST; adapt to your stack)

### Alerts
| Method | Path | Who |
|---|---|---|
| GET | `/alerts/launch` | Member: active alerts for launch carousel |
| GET | `/alerts?cursor=&type=` | Member: notifications history |
| POST | `/alerts/{id}/seen` , `/dismiss` , `/acknowledge` | Member |
| POST | `/admin/alerts` | Superadmin, Subadmin (scope validated) |
| PATCH / DELETE | `/admin/alerts/{id}` | Owner or Superadmin |
| GET/POST/PATCH | `/admin/alert-types` | Superadmin |
| GET | `/time` | Server time for countdown sync |

### Projects
| Method | Path | Who |
|---|---|---|
| GET | `/projects?scope=church` | Member: own church projects |
| GET | `/projects?scope=global` | Member: `APPROVED_GLOBAL` only |
| GET | `/projects/{id}` | Member (visibility rules apply) |
| POST | `/admin/projects` | Subadmin (own church), Superadmin |
| PATCH | `/admin/projects/{id}` | Owner church admin, Superadmin |
| POST | `/admin/projects/{id}/publish-local` | Subadmin |
| POST | `/admin/projects/{id}/submit-global` | Subadmin |
| POST | `/admin/projects/{id}/approve` | Superadmin |
| POST | `/admin/projects/{id}/reject` | Superadmin (reason required) |
| POST | `/admin/projects/{id}/unpublish` | Superadmin |
| POST/DELETE | `/admin/projects/{id}/media`, `/documents`, `/contacts`, `/contributions`, `/updates` | Owner church admin, Superadmin |
| GET | `/admin/review-queue` | Superadmin |

**Single visibility filter (implement once, reuse everywhere):**

```
visibleProjectsFor(user):
  status = APPROVED_GLOBAL
  OR (project.churchId = user.churchId AND status IN (LOCAL, PENDING_REVIEW, APPROVED_GLOBAL, REJECTED, UNPUBLISHED))
  OR user.role = SUPERADMIN
```

Note: `REJECTED` and `UNPUBLISHED` are shown to own-church members only if the admin chooses; if in doubt, show them to admins only. Record this decision in `ASSUMPTIONS.md`.

---

## 8. Non-functional Requirements

- **Security:** server-side role checks on every admin endpoint; deny by default. Scope checks use the authenticated user, never IDs sent in the request body.
- **Offline:** cache the latest launch alerts and the last viewed projects.
- **Performance:** launch alert request under 500 ms; images lazy loaded; thumbnails for gallery.
- **Privacy:** respect contact and donor consent flags; no personal data in push payloads.
- **Accessibility:** large text support, contrast of at least 4.5:1, screen reader labels.
- **Localisation:** all strings externalised so Tiv and English can be supported.
- **Audit:** log every alert publish/delete and every project status change and contribution.

---

## 9. Suggested Build Order

1. Roles, church/region hierarchy, admin assignments, server-side permission middleware.
2. Alert types, alerts CRUD with scope validation, read tracking.
3. Launch carousel UI (pager, dots, skip, countdown, type theming, offline cache).
4. Notifications page and push notifications.
5. Admin alert screens (Superadmin and Subadmin).
6. Projects core: CRUD, status workflow, visibility filter, audit log.
7. Financials, gallery, documents, updates, contacts.
8. Superadmin review queue and approve/reject flow with notifications.
9. Member project screens (My Church / NKST tabs, detail view).
10. Polish: accessibility, localisation, analytics, edge cases.

---

## 10. Acceptance Criteria (must pass)

**Alerts**
- [ ] A subadmin cannot publish an alert to another church, even by editing the request payload.
- [ ] A member of Church A never sees a church-scoped alert from Church B.
- [ ] A global alert from a superadmin appears on every member's launch carousel.
- [ ] Urgent alerts appear first and need acknowledgement.
- [ ] Countdown reaches zero correctly even if the device clock is wrong.
- [ ] Expired alerts disappear from the carousel but remain in Notifications history.

**Projects**
- [ ] A new project created by a church admin is visible to that church's members once published locally, and **not** to members of other churches.
- [ ] A project in `PENDING_REVIEW` is **not** visible to the global audience.
- [ ] After a superadmin approves it, members of any church can see it under the NKST tab.
- [ ] A subadmin cannot approve their own project (API returns `403`).
- [ ] Editing a material field of an approved project sends it back to review and removes it from global view until re-approved.
- [ ] Rejection requires a reason, and the submitting admin is notified.
- [ ] Progress percentage equals raised divided by target and updates when a contribution is recorded.
- [ ] Contact persons can only be existing members, and their phone/email show only with consent.
- [ ] Every status change appears in the audit log.

---

## 11. Open Questions (record answers in `ASSUMPTIONS.md`)

1. How many hierarchy levels exist between Central and Church, and what are they called?
2. Can one subadmin manage more than one church?
3. Should rejected or unpublished projects remain visible to the owning church's members?
4. Is online giving (Paystack, Flutterwave, bank transfer) needed in a later phase?
5. Should security alerts be allowed to target a geographic area instead of a church or region?
6. Which languages are required at launch?
