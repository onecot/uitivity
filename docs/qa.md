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
