# Slice 2 plan — Authentication

**Status:** proposed; implementation waits for owner approval.

## Scope and fixed decisions

Deliver student registration, login, current-user lookup, and reusable auth
middleware. Use one HS256 JWT access token with `expiresIn: "1d"`, no refresh
token or refresh-token table, and async bcrypt hashing. `JWT_SECRET` remains a
mandatory environment value of at least 32 characters; boot fails if invalid.
Users log in with email. `users.email` and `student_profiles.student_id` are
unique. No route accepts a role: public registration always creates `STUDENT`;
`STAFF` and `ADMIN` accounts will come from the future seed. No schema or
migration changes are needed.

## 1. Endpoints and HTTP contract

All paths are under `/api/v1`. Errors use
`{ "error": { "code", "message", "details" } }`; unexpected failures return
`500 INTERNAL_ERROR` without internals.

### `POST /auth/register` — public

Request, validated with Zod (`name`, `email`, `password`, `studentId` required;
`phone` optional):

```json
{ "name": "Nguyen Van A", "email": "a@uit.edu.vn", "password": "secret123",
  "phone": "0901234567", "studentId": "22520001" }
```

`201` response (proposal: register also logs the student in):

```json
{ "data": { "user": { "id": 1, "name": "Nguyen Van A", "email": "a@uit.edu.vn",
  "phone": "0901234567", "role": "STUDENT", "createdAt": "...",
  "studentProfile": { "studentId": "22520001", "className": null,
  "department": null } }, "accessToken": "..." } }
```

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing/invalid fields, including malformed email or password |
| 409 | `EMAIL_TAKEN` | Email already exists, including a concurrent-create race |
| 409 | `STUDENT_ID_TAKEN` | MSSV already exists, including a concurrent-create race |

### `POST /auth/login` — public

Request: `{ "email": "a@uit.edu.vn", "password": "secret123" }`.
`200` returns `{ "data": { "user": <same safe user shape>, "accessToken": "..." } }`.
An unknown email and a wrong password both return **401 `INVALID_CREDENTIALS`**
with the same message, `Invalid email or password`. Invalid input returns
`400 VALIDATION_ERROR`; there is no 404 for an unknown email.

### `GET /auth/me` — authenticated

Request header: `Authorization: Bearer <accessToken>`; no body. `200` returns
`{ "data": <safe user shape including studentProfile> }`, without a new token.

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | A supplied query/body is rejected rather than silently trusted |
| 401 | `UNAUTHENTICATED` | Missing/malformed Bearer token, bad signature, or deleted token owner |
| 401 | `TOKEN_EXPIRED` | Signature is valid but `exp` is in the past |

## 2. Registration transaction and uniqueness

`auth.service.register` runs one Prisma `$transaction`: create the user with
`role: STUDENT` and a bcrypt `passwordHash`, then create its `StudentProfile`
with the unique `studentId`; any failure rolls back both rows. Models accept the
transaction client so neither service nor controller uses Prisma directly.

Normalize email with trim + lowercase and trim MSSV before duplicate checks.
Check email and MSSV first to return the precise 409 code, but do not rely on
those checks for correctness: MySQL unique constraints close the concurrent
race. Translate Prisma `P2002` by its unique target to `EMAIL_TAKEN` or
`STUDENT_ID_TAKEN`; never leave a user without its required profile.

## 3. Passwords and JWT

- Use async `bcrypt.hash(password, 10)` and `bcrypt.compare`; cost **10** matches
  `docs/seed-data.md` and the current environment default (change only if the
  open cost question below is resolved differently). It deliberately adds work
  to every password guess; it is not a rate limit.
- Zod rejects passwords over bcrypt's 72-byte input limit instead of allowing
  silent truncation. Never log request bodies, passwords, hashes, or tokens.
- The login service fetches the hash internally but all outward model selects
  use a safe allowlist without `passwordHash`. For a nonexistent email, compare
  against a fixed dummy bcrypt hash to reduce the timing difference.
- Sign `{ id: user.id, role: user.role }` using `env.JWT_SECRET`, HS256, and
  `expiresIn: "1d"`; jsonwebtoken adds `iat`/`exp`. Do not put email, MSSV,
  password material, or profile data in the token.
- Remove the configurable `JWT_EXPIRES_IN=15m` setting so the one-day decision
  has one source of truth. Tests create their own expired tokens independently.

## 4. Middleware order and errors

`authenticate` parses exactly one Bearer credential, verifies its signature and
expiry, validates the decoded `{ id, role }`, and puts those safe claims on the
request. `TOKEN_EXPIRED` maps to 401; all other verification failures map to
`401 UNAUTHENTICATED`. `requireRole(...roles)` runs **after** `authenticate` and
returns `403 FORBIDDEN` when authenticated claims lack every allowed role. If
used without authentication, it fails closed with 401.

Public auth routes use validation only. `/me` uses `authenticate` then the
controller. Future role-protected routes use `authenticate`, then
`requireRole("ADMIN")`, then input validation/controller as applicable.

## 5. Files to create or edit

| File | Responsibility |
|---|---|
| `backend/src/validators/auth.ts` (new) | Register/login Zod schemas and inferred input types; password byte limit |
| `backend/src/models/user.model.ts` (new) | User lookup with internal hash vs safe public select; create/find unique conflict handling; optional tx client |
| `backend/src/models/student-profile.model.ts` (new) | Create/find student profile and its department within an optional transaction |
| `backend/src/services/auth.service.ts` (new) | Register transaction, bcrypt login, JWT issuing, duplicate translation, current-user flow |
| `backend/src/controllers/auth.controller.ts` (new) | Extract validated/auth request data and emit 200/201 envelopes only |
| `backend/src/routes/auth.routes.ts` (new) | Wire public register/login and authenticated `/me` with validation middleware |
| `backend/src/routes/index.ts` (edit) | Mount the auth router at `/auth` |
| `backend/src/middlewares/auth.ts` (new) | `authenticate` Bearer verification and `requireRole` authorization |
| `backend/src/types/express.d.ts` (new) | Type the authenticated claims attached to Express requests |
| `backend/src/config/env.ts` (edit) | Retain mandatory secret and bcrypt cost; remove configurable token TTL |
| `backend/src/config/swagger.ts` (edit) | Add Auth tag, three operations, request/safe-user schemas, bearer security, errors |
| `backend/tests/auth.test.ts` (new) | Real HTTP integration tests for register/login/me against MySQL |
| `backend/tests/auth.middleware.test.ts` (new) | Missing/expired tokens and role failure using a test-only Supertest route |
| `backend/tests/helpers/auth.ts` (new) | Safe-user registration fixtures, token creation, and isolated test-data cleanup |
| `backend/tests/setup-env.ts` (edit) | Keep test-only secret/database values; remove obsolete token TTL if present |
| `backend/.env.example` (edit) | Document the required secret and remove `JWT_EXPIRES_IN` |
| `.github/workflows/ci.yml` (edit) | Remove obsolete token TTL while keeping isolated MySQL and test secret |
| `README.md` (edit) | Document auth environment and one-time creation/use of the local `uitivity_test` DB |
| `docs/api-contract.md` (edit during implementation) | Replace retired refresh-flow auth text with the approved three-endpoint contract |
| `docs/qa.md` (edit only at slice completion) | Append the approved questions below, not before implementation |

No new npm dependency, controller-to-Prisma import, placeholder admin endpoint,
or auth UI is planned.

## 6. Tests

Run against `uitivity_test`, never the development database; clean only users
created by auth tests. Required cases:

1. Register returns 201, `STUDENT`, one user plus one matching profile, a token,
   and no `passwordHash`/`password_hash` anywhere; a DB read confirms the hash
   differs from the plaintext password.
2. Duplicate email returns 409 `EMAIL_TAKEN`; duplicate MSSV returns 409
   `STUDENT_ID_TAKEN`; transaction rollback is checked by counting both tables.
3. Correct login returns 200 and a usable one-day token; unknown email and wrong
   password return the identical 401 `INVALID_CREDENTIALS` body.
4. `/me` with a valid token returns that user/profile and no hash; without a
   token it returns 401 `UNAUTHENTICATED` (also test malformed credentials).
5. `/me` with an expired token returns 401 `TOKEN_EXPIRED`. Sign a test token
   with the test secret and `expiresIn: -1` (or an explicit past `exp`), then
   call through the real middleware; do not mock time or bypass JWT verification.
6. A Supertest-only route with `authenticate, requireRole("ADMIN")` returns 403
   `FORBIDDEN` for a signed `STUDENT` token and success for an `ADMIN` token; no
   production dummy admin route is added.
7. Add validation cases for malformed payloads and confirm Swagger plus
   typecheck, full Jest suite, and build before calling the slice complete.

## 7. Security risks and handling

- **Hash/token leakage:** field allowlists on every outward query/response;
  response assertions ban `passwordHash` and `password_hash`. Logs exclude auth
  bodies, credentials, hashes, and Bearer values.
- **Offline/online guessing:** bcrypt cost 10, a high-entropy deployment secret,
  HS256 algorithm allowlisting, and generic login errors. Compare hashes only
  through `bcrypt.compare`; never compare plaintext or hand-rolled hash strings.
- **User enumeration/timing:** identical unknown-email/wrong-password responses
  and dummy-hash comparison. Registration necessarily exposes duplicate email
  and MSSV through the required conflict responses.
- **Credential stuffing/brute force:** no application rate limit in this slice
  because no rate-limit dependency is approved; defer it explicitly. Before a
  public demo, use the selected host's edge limiter or approve a small follow-up
  limiter for `/auth/login`; bcrypt alone is insufficient.
- **Stale roles/token theft:** a valid one-day token cannot be revoked and its
  role can become stale. HTTPS is mandatory at deployment. The storage and
  revocation trade-offs remain explicit questions below.

## 8. Early deployment immediately after auth

1. Owner selects an API host (open question), nearby region, and Aiven MySQL
   plan/region. Create a least-privilege application database user, not root.
2. Store production `DATABASE_URL`, a generated `JWT_SECRET`, and `NODE_ENV` in
   the host's secret manager. No production credentials or `.env` enter Git.
3. Download the Aiven project CA when required and configure the Prisma MySQL
   adapter for `VERIFY_IDENTITY` (CA + hostname validation), using a secret/file
   supplied by the host rather than disabling certificate checks.
4. Build with `npm ci && npm run build`, run `npm run db:deploy` as the release
   step, and start `node backend/dist/src/server.js`. Do not use `migrate dev`
   or destructive resets in production.
5. Expose only HTTPS, restrict CORS to the approved frontend origin when the UI
   exists, and configure host-level login rate limiting.
6. Verify the live URL with `/api/v1/health`, `/api/docs/`, then a disposable
   student's register → login → `/me` flow. Do not treat current health 200 as
   DB readiness for load-balancer removal until a readiness variant is planned.
7. Record the public API URL, deploy command, rollback to the previous release,
   and Aiven backup/restore owner. Seed staff/admin only in the later seed slice.

## 9. Interview questions (append to `docs/qa.md` only after this slice)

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

4. Why is `requireRole("ADMIN")` mounted after `authenticate`, and why does a
   student receive 403 instead of 401?
   *Must mention:* authentication establishes identity before authorization;
   valid student identity lacks ADMIN; 401 unauthenticated vs 403 authenticated
   but forbidden.

5. How do you test an expired token without waiting one day, and why must
   registration duplicate handling still catch `P2002` after pre-checks?
   *Must mention:* sign with a past expiry and run real verification; two creates
   can pass pre-checks concurrently; DB unique constraint is final guard; map
   unique target to the appropriate 409.

## 10. Open questions / owner decisions

1. Should register return an access token immediately, as proposed and as the old
   contract did, or return only the safe user and require a separate login?
2. Keep bcrypt cost 10 for consistency with the seed spec, or raise it to 12 in
   both auth and the seed spec after measuring CI/deploy latency?
3. Is deferring application login rate limiting approved? If not, approve the
   implementation/dependency approach before coding this slice.
4. Is trusting the JWT role for its one-day lifetime acceptable when an admin
   changes a role, or must `requireRole` re-read the current role from MySQL?
5. For the later frontend, should the access token live in memory (lost on
   reload) or `localStorage` (persists but is readable by XSS)? No refresh-token
   fallback will be introduced.
6. Trim + lowercase email and trim-but-preserve MSSV case are proposed. Should
   MSSV instead be restricted to eight digits or normalized to uppercase?
7. Which API host, Aiven cloud/region/plan, frontend origin, and public URL
   should the deployment use? Provider credentials and spending remain owner's
   decisions; this plan does not select or provision them.

Reference checks: jsonwebtoken `verify` distinguishes `TokenExpiredError`;
bcrypt documents async `hash`/`compare` and 72-byte truncation; Aiven documents
project CA requirements for MySQL `VERIFY_CA`/`VERIFY_IDENTITY`.
