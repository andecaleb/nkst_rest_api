# 03 — Local Church: Position Assignments & Permissions UI

## Part A: Branch Position Assignments Screen

**Access:** Users with `can('positions.assign')` (includes Church Admin and `branch.super_admin`).

### Endpoints
- `GET /api/v1/branch/positions` — returns active HQ positions with `{ id, title, description, maxSeats, seatLabel, filled, remaining, isFull, permissions, holders }`.
- `POST /api/v1/branch/positions/:positionId/assignments` — body `{ memberId }` (never pass `branchId`/`churchId`).
- `DELETE /api/v1/branch/positions/assignments/:assignmentId` — soft-ends assignment (`endedAt = now()`).
- `GET /api/v1/members?search=...` — searchable picker source (automatically scoped to the acting user's church by the backend).

### UI Specification
1. **Position Cards / Grid**:
   - Title & description.
   - Capacity badge:
     - If `maxSeats === null`: `"{filled} / Unlimited"`
     - Otherwise: `"{filled} / {maxSeats} filled"` (highlight amber/gold when `isFull === true`).
   - Current holders list: avatar (`photoUrl`), full name, `startedAt` date, and a **Remove** button (opens confirmation modal before calling `DELETE .../assignments/:assignmentId`).
   - Active permission pills preview (e.g., `members.verify`, `branch.super_admin`).
2. **Add Member Picker**:
   - Searchable dropdown backed by `GET /api/v1/members?search=...`, excluding members already in `holders`.
   - When `isFull === true`: disable the **Add Member** button and show tooltip/caption `"All seats filled ({filled}/{maxSeats}). Remove a current holder before assigning another member."`
   - Handle `409 Conflict` (race condition or duplicate) gracefully by showing the API error and refreshing `GET /api/v1/branch/positions`.
   - Handle `400 Bad Request` on `DELETE` (last-admin protection) by displaying the exact error message.

---

## Part B: Per-Position Permissions Checklist Screen

**Access:** Strictly `can('branch.super_admin')` (Branch Admin or delegated `branch.super_admin` of this church). Hide/block for users who only have `positions.assign`.

### Endpoints
- `GET /api/v1/branch/positions/permission-catalog` — returns `[{ key, label, description, warning? }]`.
- `GET /api/v1/branch/positions/:positionId/permissions` — returns `{ churchId, positionId, positionTitle, permissions: string[] }`.
- `PUT /api/v1/branch/positions/:positionId/permissions` — body `{ permissions: string[] }` (replaces permissions for THIS church only).

### UI Specification
1. Render the checklist dynamically from `GET /api/v1/branch/positions/permission-catalog`—never hardcode permission labels/descriptions in the UI.
2. For any item with a `warning` field (specifically `branch.super_admin`), render an amber/crimson warning callout whenever checked or hovered:
   > *"Holders get full control of this church's settings and members."*
3. Save button calls `PUT /api/v1/branch/positions/:positionId/permissions`.
4. After saving, refetch `GET /api/v1/branch/positions/my-permissions` so any self-permission changes reflect immediately in the UI.
5. Display `400 Bad Request` errors inline if the backend blocks revoking `branch.super_admin` due to last-admin protection.
