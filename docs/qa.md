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

5. Constraint: `registrations` must not be unique on `(event_id, user_id)`, but
   the current schema still is. What breaks if someone relies on that index, and
   why is the transaction the real guarantee?
   *Must mention:* re-registration after cancel, race between two requests,
   locked row + `REGISTERED`/`WAITLISTED` check before insert.
