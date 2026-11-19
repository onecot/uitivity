# Slice 5 plan — Events, registration, check-in, and points

**Status:** proposed; implementation waits for approval.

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
| GET | `/api/v1/me/registrations` | authenticated | Own tickets/waitlist entries |
| GET | `/api/v1/registrations/:id` | ticket owner | Ticket detail |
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
  is open. `waitlistPosition` counts older WAITLISTED rows plus one.
- Cancel a `REGISTERED` ticket: set `CANCELLED`, clear its QR/check-in fields,
  then promote the oldest WAITLISTED row in the same transaction (new QR token,
  status REGISTERED). Cancel a WAITLISTED row without promotion.
- A checked-in ticket cannot be cancelled through this endpoint; return
  `409 TICKET_ALREADY_CHECKED_IN`.
- Schedule-conflict detection stays cut.

### Errors

`400 VALIDATION_ERROR`; `401 UNAUTHENTICATED`; `403 FORBIDDEN` for non-students;
`404 NOT_FOUND`; `409 ALREADY_REGISTERED`, `REGISTRATION_CLOSED`,
`EVENT_CANCELLED`, or `TICKET_ALREADY_CHECKED_IN`.

## 3. Check-in and training points

### Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/check-in` | STAFF or event organizer manager | Scan a QR token |

Body: `{ "qrToken": "..." }`.

The scanner scope is **open question 2** below. Proposed simple rule: any
authenticated `STAFF`, plus an active officer/owner of the organizing club, may
check in a ticket for that event. Department events require STAFF authority.

### Check-in transaction

1. Find the registration by unique `qrToken`, including event and student
   profile.
2. Reject missing token, `CANCELLED`, `WAITLISTED`, a cancelled event, or an
   already-checked-in ticket.
3. Conditionally set `checkedInAt = now()`, `checkedInBy = scanner.id` where
   `checkedInAt IS NULL` and status is `REGISTERED`.
4. Insert one `training_point_logs` row with `studentId`, `eventId`,
   `event.trainingPoints`, and derived semester. The unique
   `(student_id, event_id)` constraint is the final duplicate guard.
5. Commit both writes together. A duplicate log rolls back the check-in and
   returns `409 ALREADY_CHECKED_IN`.

Proposed semester rule, pending confirmation: academic years run August–July;
August–December maps to `"<year>-1"`, January–July to `"<year-1>-2"`.

For this demo slice, check-in has no time-window check once the event is
`PUBLISHED` or `ONGOING`. This keeps the seed event scannable before its start.
The trade-off is that a manager can scan early; add a time window later if
required.

Response includes registration ID, checked-in time, points awarded, safe attendee
name/student ID/class, and event ID/name. No password, email, or phone is logged
or returned.

## 4. Files

| File | Responsibility |
|---|---|
| `backend/src/validators/event.ts` (new) | Organizer/event create, edit, list, path Zod schemas |
| `backend/src/validators/registration.ts` (new) | Registration/id/cancel/list query schemas |
| `backend/src/validators/checkin.ts` (new) | QR body schema |
| `backend/src/models/event.model.ts` (new) | Event/organizer reads, count aggregates, create/update state |
| `backend/src/models/registration.model.ts` (new) | Registration lookups and state writes inside a tx |
| `backend/src/models/training-point.model.ts` (new) | Point-history insert and semester/sum queries |
| `backend/src/services/event.service.ts` (new) | Organizer permission resolution and event state transitions |
| `backend/src/services/registration.service.ts` (new) | Row lock, capacity/waitlist/reuse/promotion transaction |
| `backend/src/services/checkin.service.ts` (new) | Conditional check-in + point insert transaction |
| `backend/src/controllers/event.controller.ts` (new) | Event HTTP envelopes |
| `backend/src/controllers/registration.controller.ts` (new) | Registration/ticket HTTP envelopes |
| `backend/src/controllers/checkin.controller.ts` (new) | Check-in HTTP envelope |
| `backend/src/routes/event.routes.ts` (new) | Event routes and role/auth middleware |
| `backend/src/routes/registration.routes.ts` (new) | Registration and `/me/registrations` routes |
| `backend/src/routes/checkin.routes.ts` (new) | Check-in route |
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

- Implement QR scan, check-in transaction, point log, and semester derivation.
- Prove duplicate/concurrent scans award at most one point row.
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
9. Cancel a registered ticket promotes the oldest waitlisted student in the same
   transaction.
10. Registration after deadline, for cancelled event, or by STAFF/ADMIN returns
    the specified error.
11. Valid QR checks in once, awards event.trainingPoints once, and stores
    `checkedInBy`; second scan returns 409.
12. Waitlisted, cancelled, invalid, and wrong-event tokens are rejected without
    point rows.
13. Concurrent scans produce one point log.
14. `GET /me/registrations` never exposes another user's tickets and never
    exposes qrToken for non-active rows.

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

## 8. Open questions

1. Confirm `ADMIN` has no automatic event-management override.
2. Should any global STAFF scan any event, or only the event organizer's
   department/club managers? Plan proposes STAFF + that event's organizer
   managers, not a universal STAFF pass.
3. Should check-in enforce an event time window? Plan proposes no window for the
   demo.
4. Should event editing be DRAFT-only, or also allowed after publish? Plan
   proposes DRAFT-only.
5. `docs/seed-data.md` event 15 uses `organizer.type = USER`. New event creation
   supports only CLUB/DEPARTMENT. Keep that event only as historical seed data,
   remove it, or add USER-organizer creation later?
6. Confirm semester mapping: Aug–Dec = `<year>-1`; Jan–Jul = `<year-1>-2`.
7. Confirm waitlist has no cap; it remains open while registration is open.
8. Should students be able to register for their own organizer's event? Plan
   proposes yes unless it creates a demo problem.
