# 04 — Local Church: Member Position Assignments

## Endpoints (`/api/v1/branch/positions`)

`churchId` (branch scope) is **always derived from the authenticated user's DB context** (`AuthorizationService.resolveUserBranchId(user)`). Passing `branchId`/`churchId` in the request body is rejected by `ValidationPipe` (`forbidNonWhitelisted: true`).

| Method | Path | Required Permission | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/branch/positions` | `positions.assign` | List every active HQ position with `maxSeats`, `seatLabel`, `filled`, `remaining`, `isFull`, `permissions`, and active `holders`. |
| `POST` | `/api/v1/branch/positions/:positionId/assignments` | `positions.assign` | Assign `{ memberId }` to an active position in the acting user's church. |
| `DELETE` | `/api/v1/branch/positions/assignments/:assignmentId` | `positions.assign` | Soft-end an active assignment (`endedAt = now()`), preserving history and enforcing last-admin protection. |

## Transactional Concurrency & Invariants

Inside `PositionAssignmentsService.assign(...)`:
1. Acquires PostgreSQL row locks (`SELECT id FROM positions WHERE id = $1 FOR UPDATE` and `SELECT id FROM churches WHERE id = $1 FOR UPDATE`) within a single `$transaction`.
2. Verifies the position is active, the member belongs to the same church, no active duplicate exists, and `activeCount < maxSeats`.
3. Inserts `PositionAssignment` with `assignedById` and records a `position_assignment.created` audit log entry.
