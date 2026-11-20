# docs/qa.md — understanding gate

Every slice ends with 3–5 questions. Answer them out loud, without reading the
code. If an answer is shaky, that slice is not finished.

## Slice 0 — skeleton, health check, tooling

1. A request hits `GET /api/v1/health`. Name every file it passes through, in
   order, starting from `backend/src/server.ts`.
   *Must mention:* `server.ts` → `app.ts` (middleware chain) → `routes/index.ts`
   → `routes/health.routes.ts` → `controllers/health.controller.ts` →
   `config/prisma.ts` → `config/env.ts`.

2. The API answers 200 even when MySQL is down. Why is that acceptable here, and
   what would you change if a load balancer used this endpoint to decide whether
   to send traffic?
   *Must mention:* liveness vs readiness, `503` + separating the DB probe.

3. You must add `POST /api/v1/auth/login`. Which files do you create or edit,
   and what goes in each?
   *Must mention:* `validators/auth.ts`, `controllers/auth.controller.ts`,
   `services/auth.service.ts`, `models/user.model.ts`, `routes/auth.routes.ts`,
   mount in `routes/index.ts`, spec in `config/swagger.ts`, test in `tests/`.

4. A controller throws `new ApiError(409, "EMAIL_TAKEN", …)`. Walk through what
   the client receives. What is different for a raw `Error`?
   *Must mention:* `errorHandler`, `{ error: { code, message, details } }`,
   status 409 vs a generic 500 with no internals leaked.

5. `registrations` is unique on `(user_id, event_id)`. A student cancels and
   registers again: what does the code do? And why does this unique index NOT
   stop an event from being overbooked?
   *Must mention:* update the cancelled row (new `qr_token`, reset
   `checked_in_at`); duplicate active registration -> 409; unique only blocks
   the same user twice; capacity needs a transaction + row lock on the event;
   count active registrations before choosing REGISTERED vs WAITLISTED.

## Slice 2 — authentication

1. A registration request creates a user but profile creation fails because the
   MSSV is already taken. What does the client receive, and what exists in the
   database afterward?
   *Must mention:* 409 `STUDENT_ID_TAKEN`; one transaction; rollback; no orphan
   user; unique `P2002` closes races after application-level checks.

2. Why do unknown email and wrong password return the same login response, and
   how is the password actually checked?
   *Must mention:* reduce account enumeration; generic 401 `INVALID_CREDENTIALS`;
   stored bcrypt hash; async `bcrypt.compare`; dummy hash for missing users;
   never return/log the hash.

3. Trace `GET /api/v1/auth/me` from middleware to response. What are the token
   contents and expiry, and which failures produce 401?
   *Must mention:* Bearer parsing; `jwt.verify`; `{ id, role }`, `iat`, `exp`;
   one day; expired vs invalid codes; current safe user/profile; no hash.

4. Why is `requireRole("ADMIN")` mounted after `authenticate`, why does a
   student receive 403, and what happens after an admin changes that student's
   role?
   *Must mention:* identity before authorization; valid student lacks ADMIN;
   401 vs 403; requireRole trusts the signed JWT role without a DB query; role
   changes/revocation wait for re-login or one-day expiry—the accepted trade-off.

5. How do you test an expired token, why must registration still catch `P2002`,
   and where will the future frontend store its token?
   *Must mention:* sign with a past expiry and run real verification; concurrent
   creates can pass pre-checks; DB unique is the final guard; map unique target
   to 409; client uses localStorage for persistence across reloads, accepting XSS
   exposure; this does not change the Slice 2 backend.

## Slice 5, Milestone 1 — events

1. A STUDENT is an ACTIVE `OFFICER` of club A and submits
   `POST /api/v1/events` with `organizer: { type: "CLUB", id: clubB }`. Which
   code decides the result, what status is returned, and why can't the JWT role
   answer this alone?
   *Must mention:* route → `authenticate` → Zod → controller → event service;
   `canManageEvent` reads `club_members` for the organizer's club ID; the body ID
   is not authorization; a plain STUDENT token cannot prove club-office;
   403 `FORBIDDEN`.

2. An organizer row has both `clubId` and `departmentId` set. What happens when
   its club officer tries to create an event, and why is this enforced in the
   service rather than only in Zod?
   *Must mention:* the service resolves an existing organizer, counts non-null
   FKs, requires exactly one matching `type`, returns 422 `ORGANIZER_INVALID`;
   MySQL cannot express the XOR constraint; no organizer is created; no migration
   is added.

3. A `DRAFT` event exists. Explain its visibility, editing, publishing, and
   cancellation rules, including what ADMIN can do.
   *Must mention:* 404 for outsiders, 200 for its organizer manager with
   `viewer.canManage`; only DRAFT is editable; publish only DRAFT → PUBLISHED;
   cancel only PUBLISHED/ONGOING → CANCELLED; ADMIN has no override.
