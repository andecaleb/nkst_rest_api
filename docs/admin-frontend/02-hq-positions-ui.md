# 02 — HQ Admin: Position Catalog UI

**Access:** `PLATFORM_ADMIN` (`isHqAdmin`) only. Hide route for all other users and handle `403` gracefully.

## Endpoints

- `GET /api/v1/hq/positions?includeInactive=true`
- `POST /api/v1/hq/positions`
- `PATCH /api/v1/hq/positions/:positionId`
- `PATCH /api/v1/hq/positions/:positionId/deactivate`
- `PATCH /api/v1/hq/positions/:positionId/reactivate`
- `DELETE /api/v1/hq/positions/:positionId`

## UI Specification

### 1. Positions Table
Columns:
- **Title** (e.g., `Senior Pastor`, `Elders`, `Catechism Leader`)
- **Description**
- **Seats** — display `seatLabel` (`"1"`, `"5"`, or `"Unlimited"`)
- **Status** — badge (`Active` in emerald / `Inactive` in muted slate)
- **Branches Using** — `branchesUsingCount` (and tooltip showing `activeAssignmentsCount` total holders)
- **Actions** — `Edit`, `Deactivate` / `Reactivate`, `Delete` (only enable Delete if `activeAssignmentsCount === 0`, and still handle `400` if historical ended assignments exist).

### 2. Create / Edit Position Modal
Fields:
- `title` (required, 2–100 chars; show inline `409 Conflict` error on case-insensitive duplicate).
- `description` (required, 5–500 chars).
- **Seat Capacity Control**:
  - Radio/segmented toggle:
    1. **Single holder** → sends `maxSeats: 1`
    2. **Multiple holders — set limit** → number input (`min: 1`) → sends `maxSeats: <number>`
    3. **Multiple holders — unlimited** → sends `maxSeats: null`

### 3. Seat Reduction Error Handling
When lowering `maxSeats` on `PATCH /api/v1/hq/positions/:positionId`:
- If any branch currently exceeds the new limit, the API returns `400 Bad Request` with a message listing every affected branch and active count (e.g., `Cannot lower maxSeats to 1: branches currently exceed this limit — NKST Church Ikorodu (2 active).`).
- Display this message verbatim in a prominent alert banner inside the Edit modal so HQ knows which branches must unassign members first.

### 4. Deactivation Confirmation
Before calling `PATCH .../deactivate`, show a confirmation modal explaining:
> *"Deactivating this position keeps all historical records, blocks new assignments, and immediately suspends permissions granted through this position across all branches."*
