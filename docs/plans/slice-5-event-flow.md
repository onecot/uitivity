# Slice 5 plan — Events, registration, check-in, and points

**Status:** approved on 2026-11-20; implementation follows the milestones below.

## Fixed decision

Events can be created and managed by:

- an `ACTIVE` `OWNER` or `OFFICER` of the organizing club; or
- a user whose global role is `STAFF` and who has a `department_staff` row for
  the organizing department.

The event creator chooses `organizer: { type: "CLUB" | "DEPARTMENT", id }`.
The server verifies the caller's authority for that exact club/department. It
never trusts a role or membership implied by the request body. `ADMIN` has no
automatic override unless the owner asks for one.

No schema change, migration, or dependency is planned. `organizers` rows for all
seeded clubs and departments are a prerequisite from Slice 4.

## Schema audit (before code)

Audited `backend/prisma/schema.prisma` at the approved revision:

- `Role`: lines 13–17 (`STUDENT`, `STAFF`, `ADMIN`).
- `ClubStatus`: 77–81; `MemberStatus`: 97–101; `ClubPosition`: 104–108.
- `OrganizerType`: 127–131; `Organizer` fields: 134–149. FKs are nullable and
  there is no database uniqueness on club/department; seed will create exactly
  one row per organizer and the service will resolve it explicitly.
- `EventStatus`: 151–157; `Event`: 159–184. Required columns exist:
  `startTime`, `endTime`, `location`, `trainingPoints`, `capacity`,
  `registrationDeadline`, plus optional description/cover/speaker.
- `RegistrationStatus`: 187–191; `Registration`: 193–211. `qrToken` is unique
  and nullable (199), `checkedInAt` exists (200), `checkedInBy` exists and is
  nullable (202), `createdAt` exists (203), and `@@unique([userId,eventId])` is
  present (209). There is no stored waitlist position; it must be derived.
- `TrainingPointLog`: 214–229. It has `studentId`, `eventId`, `points`,
  `semester`, and unique `@@unique([studentId,eventId])` at line 227.
- No `attended` status and no `registered_at` column; attendance derives from
  `checkedInAt`, and re-registration timestamps derive from `createdAt`.

All required columns and constraints exist. No migration is needed. If the
schema changes before implementation, stop and re-audit rather than adding a
migration silently.

## 1. Event lifecycle

### Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/events` | club officer/owner or department staff | Create a DRAFT event |
| GET | `/api/v1/events` | public | Paginated list of public events |
| GET | `/api/v1/events/:id` | public with optional auth | Event detail + `viewer` |
| PATCH | `/api/v1/events/:id` | event organizer manager | Edit a DRAFT event |
| POST | `/api/v1/events/:id/publish` | event organizer manager | DRAFT → PUBLISHED |
| POST | `/api/v1/events/:id/cancel` | event organizer manager | PUBLISHED/ONGOING → CANCELLED |

Event creation payload:

```jsonc
{
  "organizer": { "type": "CLUB", "id": 1 },
  "name": "Workshop Git",
  "description": "Beginner workshop",
  "coverUrl": null,
  "speaker": "Nguyen Van B",
  "startTime": "2026-12-01T01:00:00.000Z",
  "endTime": "2026-12-01T04:00:00.000Z",
  "location": "UIT Hall",
  "trainingPoints": 5,
  "capacity": 100,
  "registrationDeadline": "2026-11-29T17:00:00.000Z"
}
```

Validation: non-empty name/location, `endTime > startTime`,
`registrationDeadline <= startTime`, future `startTime` when publishing,
`capacity > 0`, `trainingPoints >= 0`, valid absolute URLs when optional URLs are
present, and no unknown fields.

### Public visibility

- `GET /events` defaults to `PUBLISHED` and `ONGOING`, sorted by `startTime`.
- A DRAFT or CANCELLED event returns 404 unless the caller can manage its
  organizer. This avoids confirming drafts to outsiders.
- Detail response includes organizer `{ type, id, name }`, capacity, registered
  count, and waitlist count for managers. Viewer permissions are derived from
  whether the caller can manage the event organizer.

### Authorization

- Resolve the organizer from the supplied type + ID.
- CLUB: require an `ACTIVE` `club_members` row with `OWNER`/`OFFICER`.
- DEPARTMENT: require `users.role = STAFF` and a matching `department_staff` row.
- Management checks repeat the same rule for the organizer attached to the
  event; a club manager cannot edit another club's event.
- `GET /events/:id` uses optional authentication for `viewer`, like clubs.

**Lifecycle limitation:** this delivery has no endpoint that changes an event to
`ONGOING` or `ENDED`. Those values can exist in seed data or be set manually in
the database, but runtime transitions stop at `DRAFT → PUBLISHED` and
`PUBLISHED/ONGOING → CANCELLED`.

### Errors

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad event fields or path/query values |
| 401 | `UNAUTHENTICATED` / `TOKEN_EXPIRED` | Protected action without a valid token |
| 403 | `FORBIDDEN` | Caller cannot act for this organizer |
| 404 | `NOT_FOUND` | Event/organizer/department/club missing or hidden |
| 409 | `EVENT_STATE_CONFLICT` | Publish/cancel from an invalid state |
| 422 | `ORGANIZER_NOT_CONFIGURED` | Seed/config invariant is missing |

## 2. Registration, QR ticket, and waitlist

### Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/events/:id/registrations` | STUDENT | Register or join waitlist |
| GET | `/api/v1/me/registrations` | authenticated | Own tickets/waitlist entries, including event status |
| DELETE | `/api/v1/registrations/:id` | ticket owner | Cancel ticket |

Registration response:

```jsonc
{
  "data": {
    "id": 88,
    "status": "REGISTERED",
    "qrToken": "<64-char crypto-random token>",
    "waitlistPosition": null
  }
}
```

### Rules

- Registration is allowed only for `PUBLISHED` events, before
  `registrationDeadline`, and with `users.role = STUDENT`.
- The caller must have a `student_profiles` row because check-in awards points by
  `student_id`.
- In one transaction, lock the event row with `SELECT ... FOR UPDATE`, count
  seat-holding `REGISTERED` tickets, then choose `REGISTERED` or `WAITLISTED`.
  A unique index does not protect capacity.
- Existing active row returns `409 ALREADY_REGISTERED`.
- A `CANCELLED` row is updated in place: new status, new random QR token when
  `REGISTERED`, `qrToken = NULL` when `WAITLISTED`, reset `createdAt`,
  `checkedInAt`, and `checkedInBy`. This follows ADR 001.
- `qrToken = crypto.randomBytes(32).toString("hex")` for `REGISTERED`; it is not
  a JWT and is never derivable from the registration ID.
- Waitlist has no configured cap in the schema. It stays open while registration
  is open. `waitlistPosition` counts older WAITLISTED rows plus one, ordered by
  `(created_at, id)`.
- Cancellation takes the **same lock order as registration**: lock the event row
  first (`SELECT ... FOR UPDATE`), then read/update the registration and promote
  the oldest waitlisted row with `ORDER BY created_at ASC, id ASC`. This avoids
  capacity races between simultaneous registration and cancellation.
- Cancel a `REGISTERED` ticket: set `CANCELLED`, clear its QR/check-in fields,
  then promote the oldest WAITLISTED row in the same transaction (new QR token,
  status REGISTERED). Cancel a WAITLISTED row without promotion.
- A checked-in ticket cannot be cancelled through this endpoint; return
  `409 TICKET_ALREADY_CHECKED_IN`.
- `/me/registrations` embeds the event status so the client can tell whether a
  ticket belongs to a cancelled event without fetching `/registrations/:id`.
- Schedule-conflict detection stays cut.

### Errors

`400 VALIDATION_ERROR`; `401 UNAUTHENTICATED`; `403 FORBIDDEN` for non-students;
`404 NOT_FOUND`; `409 ALREADY_REGISTERED`, `REGISTRATION_CLOSED`,
`EVENT_CANCELLED`, or `TICKET_ALREADY_CHECKED_IN`.

## 3. Check-in, training points, and point history

### Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/check-in` | Event organizer manager | Scan a QR token |
| GET | `/api/v1/me/training-points?semester=` | STUDENT with profile | Point total and per-event history |

Body for check-in: `{ "qrToken": "..." }`.

### Scanner authority

The scanner must be able to manage the event's organizer. Use one shared
`canManageEvent(event, caller)` check for event management and check-in:

- CLUB organizer: caller has an `ACTIVE` `club_members` row with `OWNER` or
  `OFFICER` for that club.
- DEPARTMENT organizer: caller has global role `STAFF` and a matching
  `department_staff` row for that department.
- `ADMIN` has no global override.
- There is no "any STAFF can scan any event" rule.

### Check-in transaction

1. Load the event by registration's `eventId` and verify the scanner with
   `canManageEvent`; unauthorized scanners get 403.
2. Find the registration by unique `qrToken`, including student profile.
3. Reject missing token, `CANCELLED`, `WAITLISTED`, a cancelled event, or an
   already-checked-in ticket.
4. Conditionally set `checkedInAt = now()`, `checkedInBy = scanner.id` where
   `checkedInAt IS NULL` and status is `REGISTERED`.
5. Insert one `training_point_logs` row with `studentId`, `eventId`,
   `event.trainingPoints`, and `semesterFor(event.startTime)`. The unique
   `(student_id, event_id)` constraint is the final duplicate guard.
6. Commit both writes together. A duplicate log rolls back the check-in and
   returns `409 ALREADY_CHECKED_IN`.

No check-in time window is enforced in this delivery; a manager can scan before
the event starts. This is an explicit demo simplification. Event status must not
be `DRAFT` or `CANCELLED`.

### Semester configuration

Put the mapping in one file, `backend/src/config/semester.ts`, with no database
or controller logic. Input is the event start instant; convert it to
**Asia/Ho_Chi_Minh** before choosing the month.

- August–December: `<year>-1`
- January–July: `<year-1>-2`

Boundary tests must cover:

- 2026-07-31 23:59 Asia/Ho_Chi_Minh → `2025-2`
- 2026-08-01 00:00 Asia/Ho_Chi_Minh → `2026-1`
- 2026-12-31 23:59 Asia/Ho_Chi_Minh → `2026-1`
- 2027-01-01 00:00 Asia/Ho_Chi_Minh → `2026-2`

### Training-point history

`GET /me/training-points?semester=2026-1`:

- Requires authentication and a `student_profiles` row.
- Joins logs for that student and optionally filters the single `semester`
  query value.
- Computes `totalPoints` with `SUM(training_point_logs.points)` in the database;
  never stores or derives a running total on the profile.
- Lists logs joined to event `{ id, name, startTime, status }`, newest first.
- If the query is omitted, totals and logs cover all semesters; `semester` in the
  response is then `null`.
- No `/me/training-points/semesters` endpoint is added in this delivery.

Response shape:

```jsonc
{
  "data": {
    "semester": "2026-1",
    "totalPoints": 12,
    "logs": [
      {
        "id": 5,
        "points": 6,
        "createdAt": "2026-11-18T...",
        "event": { "id": 4, "name": "Ngay hoi CLB UIT", "startTime": "...", "status": "ENDED" }
      }
    ]
  }
}
```

Check-in response includes registration ID, checked-in time, points awarded, safe
attendee name/student ID/class, and event ID/name. No password, email, or phone
is logged or returned.

## 4. Files

| File | Responsibility |
|---|---|
| `backend/src/validators/event.ts` (new) | Organizer/event create, edit, list, path Zod schemas |
| `backend/src/validators/registration.ts` (new) | Registration/id/cancel/list query schemas |
| `backend/src/validators/checkin.ts` (new) | QR body schema |
| `backend/src/validators/training-point.ts` (new) | Optional validated `semester` query |
| `backend/src/config/semester.ts` (new) | Asia/Ho_Chi_Minh month-to-semester mapping and boundary helper |
| `backend/src/models/event.model.ts` (new) | Event/organizer reads, count aggregates, create/update state |
| `backend/src/models/registration.model.ts` (new) | Registration lookups and state writes inside a tx |
| `backend/src/models/training-point.model.ts` (new) | Point-history insert, SUM aggregate, and history query |
| `backend/src/services/event.service.ts` (new) | Organizer permission resolution, shared `canManageEvent`, event state transitions |
| `backend/src/services/registration.service.ts` (new) | Row lock, capacity/waitlist/reuse/promotion transaction |
| `backend/src/services/checkin.service.ts` (new) | Conditional check-in + point insert transaction |
| `backend/src/controllers/event.controller.ts` (new) | Event HTTP envelopes |
| `backend/src/controllers/registration.controller.ts` (new) | Registration/ticket HTTP envelopes |
| `backend/src/controllers/checkin.controller.ts` (new) | Check-in HTTP envelope |
| `backend/src/controllers/training-point.controller.ts` (new) | `/me/training-points` HTTP envelope |
| `backend/src/routes/event.routes.ts` (new) | Event routes and role/auth middleware |
| `backend/src/routes/registration.routes.ts` (new) | Registration and `/me/registrations` routes |
| `backend/src/routes/checkin.routes.ts` (new) | Check-in route |
| `backend/src/routes/me.routes.ts` (edit) | Mount `/training-points` beside `/clubs` |
| `backend/src/routes/index.ts` (edit) | Mount the new routers |
| `backend/src/config/swagger.ts` (edit) | All new endpoints, errors, and examples |
| `backend/tests/events.test.ts` (new) | Authorization, CRUD state, visibility, validation |
| `backend/tests/registrations.test.ts` (new) | Capacity race, waitlist, cancel/promote, reuse, QR |
| `backend/tests/checkin.test.ts` (new) | Scan validity, concurrency, point uniqueness |
| `backend/tests/helpers/events.ts` (new) | Deterministic fixtures and prefix cleanup |
| `docs/api-contract.md` (edit) | Align event payloads, registration, check-in, and statuses |
| `docs/qa.md` (edit at slice completion) | Append the approved interview questions |

No controller imports Prisma directly; all multi-row writes live in services.
No new npm dependency, no scheduler, no Socket.IO, no stats endpoint.

## 5. Milestones and stop points

### Milestone 1 — Events

- Implement create/list/detail/edit/publish/cancel.
- Prove club officer, other-club officer, department staff, and unrelated user
  permissions.
- Seed prerequisite must exist; no event row without an organizer.
- Stop for review; run typecheck, tests, build, Swagger check.

### Milestone 2 — Registration + ticket + waitlist

- Implement registration, own tickets, ticket detail, cancel/promote.
- Prove last-seat concurrency, waitlist order, cancel promotion, re-registration
  reuse, duplicate active 409, and random QR.
- Stop for review; run the full suite.

### Milestone 3 — Check-in + points

- Implement QR scan, check-in transaction, point log, semester config, and
  `GET /me/training-points?semester=`.
- Prove duplicate/concurrent scans award at most one point row and that totals
  use `SUM`, including semester boundary dates.
- Stop for review and final slice report.

## 6. Required tests

1. Club `OWNER`/`OFFICER` creates a DRAFT for their club; plain member and
   officer of another club get 403.
2. STAFF with the matching department row creates a department event; STAFF from
   another department and a user without department staff get 403.
3. Invalid dates/capacity/points fail with 400; a missing organizer returns 422.
4. Draft/cancelled events are hidden from public list/detail but visible to a
   manager.
5. Publish only from DRAFT; cancel only from PUBLISHED/ONGOING.
6. Last seat race: two students register concurrently, exactly one gets
   `REGISTERED`, the other `WAITLISTED`.
7. Full event returns `WAITLISTED` with correct position; no QR is stored.
8. Duplicate active registration returns 409; re-register after cancel reuses
   the same row and generates a new QR.
9. Cancel a registered ticket locks the event, promotes the oldest waitlisted
   student by `(created_at, id)`, and leaves capacity consistent with a
   concurrent registration attempt.
10. Registration after deadline, for cancelled event, or by STAFF/ADMIN returns
    the specified error.
11. Valid QR checks in once, awards event.trainingPoints once, and stores
    `checkedInBy`; second scan returns 409.
12. A manager of the event's organizer can scan; a manager of another club/
    department, a plain STAFF from another department, and ADMIN are rejected.
13. Waitlisted, cancelled, invalid, and wrong-event tokens are rejected without
    point rows.
14. Concurrent scans produce one point log.
15. `GET /me/registrations` never exposes another user's tickets, never exposes
    qrToken for non-active rows, and includes each event's status.
16. `GET /me/training-points` returns SUM plus per-event logs, filters one
    semester when asked, and rejects a non-student account.
17. Semester boundary tests cover 31/7–1/8 and 31/12–1/1 in
    Asia/Ho_Chi_Minh, including the exact UTC instants around midnight.

## 7. Interview questions

1. Why is a unique `(user_id, event_id)` insufficient to prevent overbooking,
   and where does the event row lock fit?
2. A student cancels and registers again: what row operations and QR changes
   occur?
3. How does waitlist promotion stay atomic with cancellation, and why promote
   the oldest row?
4. Why is check-in one transaction, and how do the conditional update and unique
   point-log index prevent double points?
5. How does the server decide that a STUDENT who is a club officer may create a
   club event, while a plain member may not?

## 8. Decisions

1. `ADMIN` has no automatic event-management override.
2. Check-in is restricted to managers of the event's organizer: ACTIVE
   OWNER/OFFICER of the club, or STAFF with the matching `department_staff` row.
   There is no universal STAFF pass, and check-in shares `canManageEvent` with
   event management.
3. No check-in time window is enforced in this delivery; an event not DRAFT or
   CANCELLED can be checked in early. This is a documented demo simplification.
4. Events can be edited only while DRAFT.
5. Remove event 15 and USER organizers from seed. Creation supports only CLUB
   and DEPARTMENT organizers.
6. Semester mapping is Aug–Dec = `<year>-1`; Jan–Jul = `<year-1>-2`, calculated
   in Asia/Ho_Chi_Minh by `config/semester.ts`.
7. Waitlist has no cap and stays open until the registration deadline.
8. Students may register for an event organized by their own club/department.
9. `GET /registrations/:id` is omitted. `/me/registrations` includes event status
   instead.
10. The runtime has no endpoint to transition events to ONGOING or ENDED; those
    states are seed/manual values only.
