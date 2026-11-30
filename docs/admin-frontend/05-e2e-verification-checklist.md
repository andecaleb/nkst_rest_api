# 05 — Frontend End-to-End & Security Verification Checklist

Run through these scenarios against the running NestJS backend (`http://localhost:8080`) before releasing the Admin Frontend:

## 1. HQ Positions Flow (`admin@nkst.org.ng`)
- [ ] HQ Admin sees **HQ Positions** in the sidebar and views the 5 seeded positions (`Senior Pastor`, `Pastor`, `Elders`, `Women's Leader`, `Catechism Leader`).
- [ ] Creating a duplicate title (e.g., `"senior pastor"`) shows an inline `409` conflict message.
- [ ] Lowering `maxSeats` on a position below an existing branch's active count displays the backend's list of affected branches and active counts.
- [ ] Deactivating a position shows a confirmation warning and switches the status badge to `Inactive`.

## 2. Branch Assignments & Capacity Flow (`admin.ikorodu@nkst.org.ng`)
- [ ] Church Admin does **not** see **HQ Positions** in the sidebar; direct URL navigation to `/hq/positions` redirects or displays `403`.
- [ ] Assigning 2 members to **Elders** updates the badge to `2 / Unlimited`.
- [ ] Assigning 1 member to **Catechism Leader** updates the badge to `1 / 1 filled` and disables the **Add Member** picker with a clear full-capacity message.
- [ ] Removing a holder shows confirmation, removes them from the active list, and re-enables the picker.

## 3. Delegated Permissions & Super-Admin Flow
- [ ] Grant `members.verify` ONLY to **Catechism Leader** in Ikorodu.
- [ ] Sign in as that Catechism Leader (`dooshima.tarkaa@nkst.org.ng`):
  - [ ] Sees **Verification Queue** and successfully verifies & unverifies a branch member.
  - [ ] Does **not** see **Edit Member** actions or **Position Permissions**; direct API attempt returns `403`.
- [ ] Assign **Senior Pastor** (`aondowase.orngu@nkst.org.ng`) without permissions → has no admin access.
- [ ] Grant `branch.super_admin` to **Senior Pastor** (verify warning text is shown in checklist) → Senior Pastor gains full Ikorodu branch access, still receives `403` on HQ endpoints, and cannot view/edit Port Harcourt members.
- [ ] Revoke `branch.super_admin` → Senior Pastor immediately loses branch admin access on next request/refresh.

## 4. Moderated Member Inbox & Flagged Keywords Flow
- [ ] HQ Admin adds a flagged keyword (e.g., `"wire transfer"`, severity `high`).
- [ ] Member sends a message containing `"wire transfer"` to an Ikorodu member → recipient's inbox does **not** show it yet.
- [ ] Ikorodu Church Admin sees it at the top of **Message Approval Queue** with the `"wire transfer"` flagged badge.
- [ ] HQ Admin sees it in **All Platform Messages** (`flaggedOnly=true`).
- [ ] Approving delivers it into the recipient's inbox; rejecting (with reason) blocks delivery.
