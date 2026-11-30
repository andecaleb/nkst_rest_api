---
description: Master build instructions for the NKST Admin Frontend application
---

# NKST Admin Frontend — Build Instructions

Execute these instruction files in order when building or extending the NKST Admin Web Application against the NestJS backend (`http://localhost:8080/api/v1`).

## Workflow Order

1. `01-auth-and-permissions-shell.md` — Auth, JSON:API 1.1 client, `my-permissions` hydration, and HQ vs Branch layout shell
2. `02-hq-positions-ui.md` — HQ Admin (`PLATFORM_ADMIN`) Position Catalog CRUD UI
3. `03-branch-positions-and-permissions-ui.md` — Local Church Position Assignments & Per-Position Permissions Checklist UI
4. `04-members-verification-and-inbox-ui.md` — Members, Verification Queue, Message Approval Queue & Flagged Keywords UI
5. `05-e2e-verification-checklist.md` — End-to-End Frontend & Security Verification Checklist

---

## Global API Contract Rules

- **Base URL:** `http://localhost:8080/api/v1` (configurable via `VITE_API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL`).
- **OpenAPI Schema:** `http://localhost:8080/openapi.json` (interactive docs at `http://localhost:8080/docs`).
- **JSON:API 1.1 Success Envelope:** Every response returns `{ jsonapi: { version: "1.1" }, data, meta, links }`. Unwrap `response.data` in your API client.
- **JSON:API 1.1 Error Envelope:** Errors return `{ jsonapi, errors: [{ status, title, detail, source }], meta }`. Always display `errors[0].detail` (or join multiple details) in toast/inline form alerts.
- **Strict Branch Isolation:** Never send `branchId` or `churchId` in `/api/v1/branch/positions/*` request bodies—the backend derives the branch exclusively from the authenticated user's JWT session and rejects extra body fields (`400 Bad Request`).
- **Design System Alignment:** Dark forest charcoal (`#0b1310` / `#111c17`), warm ivory text (`#f3efe6`), antique gold accents (`#c6a15b`), emerald operational/verified badges (`#4ea878`), and muted crimson (`#c76258`) for warnings/rejections.
