# Next features — review and plan

## Review of the avatar work (2026-11-25)

Works and tested end to end (upload → PATCH → `/auth/me` → revert). Known
risks, none blocking:

- `avatarUrl` accepts **any https host**, not only our Blob store. `<img src>` is
  safe, but a user could point at an external image that later disappears.
  Restrict to the Blob host if it matters.
- Replacing an avatar leaves the old blob orphaned; no cleanup job.
- `POST /uploads` lets **any signed-in account** write to any purpose folder
  (`covers/`, `logos/`). Tighten to managers for covers/logos when abuse matters.
- Upload trusts the client `Content-Type`; no magic-byte check.
- `event_managers` exists but nothing reads it, so co-organizer must not be
  advertised until task 4 ships.

## Task 4 — co-organizers (highest priority, schema ready)

**Permission model**

- The event's unit manager (club OWNER/OFFICER or matching department STAFF), a
  user listed in `event_managers`, or an ADMIN may manage the event.
- Only the unit manager or an ADMIN may add/remove co-managers.

**API**

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/events/{id}/managers` | — | `{ data: [{ id, name, email }] }` (unit manager/admin/co-manager) |
| POST | `/events/{id}/managers` | `{ email }` | `201 { data: { id, name, email } }`; `404 USER_NOT_FOUND`, `409 ALREADY_MANAGER`, `403` |
| DELETE | `/events/{id}/managers/{userId}` | — | `204`; `404 NOT_FOUND` |

**Where**

- `canManageEvent` gains the event id and an `EventManager` lookup; callers
  (`event.service`, `checkin.service`, `toEventResponse` viewer flag) pass it.
- The organizer's managed-event list also returns events where the user is a
  co-manager.
- Frontend: `/manage/events` row action "Người quản lý" opens a dialog (add by
  email, list with remove). Copy in Vietnamese.

## Task 1 — club and department logos (no schema change)

| Method | Path | Body | Who |
| --- | --- | --- | --- |
| PATCH | `/clubs/{id}` | `{ logoUrl: string \| null }` | that club's OWNER/OFFICER or ADMIN |
| PATCH | `/admin/departments/{id}` | `{ logoUrl: string \| null }` | ADMIN |

`logoUrl` is an https URL from `POST /uploads?purpose=logos`. UI: club detail
header (managers see "Đổi logo") and the admin "Khoa & quyền" tab (upload per
department). Reuse `uploadImage(file, "logos")`.

## Task 3 — announcements (blocked on one decision)

Sending a message to everyone registered for an event needs storage. Recommended:
a new table `event_announcements (id, event_id, author_id, message, created_at)`
plus a feed entry in the existing bell for ticket holders. The alternative is
extending `event_changes` with an ANNOUNCEMENT type and a message column, which
mixes operational history with messages. **Needs approval for a third migration
before implementation.**

## Ownership and parallel rules

- Task 4 agent owns: `backend/src/{models/event.model.ts, services/event.service.ts,
  services/checkin.service.ts, routes/event.routes.ts, config/swagger.ts}`,
  `backend/tests/managers.test.ts`, `frontend/src/pages/manage-events-page.tsx`,
  new `components/events/event-managers-dialog.tsx`.
- Task 1 agent owns: `backend/src/{routes/club.routes.ts, services/club*.ts,
  models/club*.ts, routes/admin.routes.ts, services/admin.service.ts,
  models/admin.model.ts}`, `frontend/src/pages/club-detail-page.tsx`,
  `frontend/src/pages/admin-page.tsx`, `frontend/src/types/api.ts`.
- Task 3 (later) owns notification model/service, event announcements, bell and
  manage page — one agent, not parallel with task 4.
- Neither agent edits the other's files, `docs/**`, `AGENTS.md`, `package.json`,
  `prisma/**`. No migrations, no `npm test`/`build` (shared DB/dist); verify with
  `tsc --noEmit` only.
