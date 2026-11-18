# Slice 3 plan — Clubs and membership

**Status:** approved by the owner and implemented on 2026-11-18 on branch
`feat/clubs-membership`. Open questions in §9 were decided: task paths (OQ-1),
exclude `LEFT` from "my clubs" (OQ-2), no admin override (OQ-3), reuse `LEFT`
for rejection with no migration (OQ-4), 404 for unapproved clubs (OQ-5), no
contact fields in the member list (OQ-6), seed stays a separate slice (OQ-7),
no status filter on the public list (OQ-8). Nothing is pushed and no PR exists.

**Scope:** read a club, browse clubs, request to join, list members, approve or
reject a join request. Club creation, club editing, club deletion, leaving a
club, `SET_POSITION`, and notifications are out of scope.

---

## 1. Schema audit

Audited `backend/prisma/schema.prisma` (230 lines) and
`docs/uitivity-spec.md` §3.1, §4, §5.

### 1.1 A club-level position column exists — no migration needed

`ClubMember.position` exists at `schema.prisma:115` with enum `ClubPosition`
`MEMBER | OFFICER | OWNER` at `:104-108`, defaulting to `MEMBER`.

`docs/uitivity-spec.md:51-64` is explicit that `users.role` and
`club_members.position` are different concepts: `role` is system-wide, `position`
is inside one club, and `position` must not grant a system role. This means
"only an officer of *this* club may approve" is expressible today. **No
migration is required for authorization.**

Two caveats:

- Nothing prevents `position = OFFICER` on a `PENDING` or `LEFT` row. A guard
  must therefore require `status = ACTIVE` **and** `position IN (OFFICER, OWNER)`.
- `docs/seed-data.md:37-39` seeds user 1 as `OFFICER` of club 1 but seeds **no
  `OWNER` anywhere**. That is harmless for this slice because `SET_POSITION` is
  out of scope, but it means no demo account can currently exercise an
  owner-only rule.

### 1.2 Rejection has nowhere to go — this is the decision that needs you

`MemberStatus` is `PENDING | ACTIVE | LEFT` (`schema.prisma:97-101`). There is no
`REJECTED`. Rejecting an application was decided as `PENDING -> LEFT` in
`docs/api-contract.md:216`, so the contract already answers the question, but it
merges "was never accepted" with "was a member and later left".

**Option A — no migration: reuse `LEFT` (contract already says this).**

- `APPROVE`: `PENDING -> ACTIVE`, set `joinedAt`.
- `REJECT`: `PENDING -> LEFT`, set `leftAt`.
- Cost: one status cannot distinguish a rejected applicant from a former member.
  Any later report ("how many applications were rejected") is impossible.
- Benefit: zero migration, and the FE label map `CLUB_MEMBER_STATUS_LABEL` in
  `api-contract.md:102-106` already has exactly three keys, so nothing downstream
  breaks.

**Option B — migration: add `REJECTED` to `MemberStatus`.**

- `APPROVE`: `PENDING -> ACTIVE`. `REJECT`: `PENDING -> LEFT`.
- Benefit: rejection and leaving stay distinguishable; reports stay honest.
- Cost: one migration, and `CLUB_MEMBER_STATUS_LABEL` gains a fourth key, so the
  frontend (and any typed map) must be updated in the same change.

**Recommendation: Option A for this slice.** It matches the locked contract, adds
no migration inside a planning-only task, and the loss of information is
recoverable later by a migration plus a backfill is *not* recoverable — so if
you want rejection reported, choose B now. Your call.

### 1.3 Uniqueness and dates already exist

- `@@unique([clubId, userId])` at `schema.prisma:122` — one row per user per
  club, forever.
- `joinedAt`, `leftAt` at `:116-117`.

Consequence: **re-applying must UPDATE the existing row, never INSERT.** A
`LEFT` row (from leaving or from a rejection under Option A) is reset to
`PENDING` with `joinedAt = null` and `leftAt = null`. This is the same shape as
the locked registration rule in `docs/adr/001-registration-uniqueness.md` and
must be covered by a test.

### 1.4 Public listing must filter on `clubs.status`

`clubs.status` defaults to `PENDING` (`schema.prisma:88`) and the comment at `:76`
says *"Only APPROVED clubs are public"*. `docs/seed-data.md:64` seeds club 6 as
`PENDING` with zero members.

Consequence: `GET /clubs` and `GET /clubs/:id` must not expose a non-`APPROVED`
club to a non-member. Without an explicit filter, an unapproved club becomes
public by accident.

### 1.5 No index on `clubs.name`

Search will use `contains` on `name`. There is no index, so MySQL scans. With six
seed clubs this is irrelevant; `docs/uitivity-spec.md:236-237` says to add an
index only when a query needs one. **No index is planned.** Revisit if the club
table grows.

Existing `@@index([userId, status])` at `schema.prisma:123` already covers the
"my clubs" query.

---

## 2. Endpoints and HTTP contract

All paths are under `/api/v1`. Success envelope `{ "data": ... }`, optional
`"meta"` when paginated; errors `{ "error": { code, message, details } }`
(`docs/api-contract.md:64-66`).

**Path conflict to resolve first (OQ-1).** This task names
`POST /clubs/:id/join` and `PATCH /clubs/:id/members/:userId`.
`docs/api-contract.md:186-188` names `POST /clubs/:id/join-requests` and
`PATCH /api/club-members/:id`. The task's paths are used below; the contract must
be corrected in the same PR if you accept them. This is blocked on your decision.

**`viewer` is mandatory.** `docs/api-contract.md:79-89` (D-PERM) requires every
interactive club response to carry `viewer: { canManage, myMembership }` so the
frontend never infers permission from `role`.

### 2.1 Milestone 1 — reads

#### `GET /clubs` — public

Query, validated by Zod, extending `paginationQuerySchema`:
`?search=<text>&page=1&limit=20`.

- `search` optional, trimmed, max 191; matched with `contains` on `name`
  (case-insensitive under the `utf8mb4_unicode_ci` collation).
- Hard filter `status = APPROVED` (see §1.4). No `status` parameter in this
  slice; the admin list is a separate future endpoint.
- `include` an active member count.

```jsonc
{ "data": [ { "id": 3, "name": "CLB Lap trinh UIT", "logoUrl": null,
              "description": "...", "memberCount": 13, "status": "APPROVED" } ],
  "meta": { "page": 1, "limit": 20, "total": 5, "totalPages": 1 } }
```

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `page`, `limit`, or `search` fails Zod |

#### `GET /clubs/:id` — public, but gated for unapproved clubs

```jsonc
{ "data": { "id": 1, "name": "...", "description": null, "logoUrl": null,
            "status": "APPROVED", "memberCount": 13, "createdAt": "...",
            "viewer": { "canManage": true,
                        "myMembership": { "id": 12, "status": "ACTIVE",
                                          "position": "OFFICER" } } } }
```

`viewer` is `null` when there is no bearer token; `myMembership` is `null` when
the caller has no `PENDING`/`ACTIVE` row for this club.

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `:id` is not a positive integer |
| 404 | `NOT_FOUND` | No such club, **or** it is not `APPROVED` and the caller is not `ACTIVE`/`OFFICER`/`OWNER`/`ADMIN` |

The 404 (rather than 403) for an unapproved club is deliberate: it does not
confirm that a pending club exists.

#### `GET /me/clubs` — authenticated

Returns the caller's memberships, using the `(user_id, status)` index.

```jsonc
{ "data": [ { "club": { "id": 1, "name": "...", "logoUrl": null },
              "id": 12, "status": "ACTIVE", "position": "OFFICER",
              "joinedAt": "..." } ] }
```

Includes `PENDING` and `ACTIVE`; excludes `LEFT` (OQ-2 asks whether `LEFT`
should be included).

| HTTP | Code | Meaning |
|---|---|---|
| 401 | `UNAUTHENTICATED` / `TOKEN_EXPIRED` | Missing or invalid bearer token |

### 2.2 Milestone 2 — join request

#### `POST /clubs/:id/join` — `STUDENT` only

No body. `201 { "data": { "id": 12, "status": "PENDING", "position": "MEMBER" } }`.

Rules, in order:

1. Authenticate; caller must have `users.role = STUDENT`, otherwise 403.
2. Club must exist and be `APPROVED`, otherwise 404 / 422.
3. No `PENDING` or `ACTIVE` row for this pair, otherwise 409.
4. An existing `LEFT` row is **updated** back to `PENDING` (`joinedAt = null`,
   `leftAt = null`, `position = MEMBER`). No new row is inserted (§1.3).
5. A concurrent insert can still race; `P2002` on
   `club_members_club_id_user_id_key` maps to 409 `ALREADY_MEMBER`.

| HTTP | Code | Meaning |
|---|---|---|
| 401 | `UNAUTHENTICATED` | No valid token |
| 403 | `FORBIDDEN` | Caller is `STAFF`/`ADMIN`, not `STUDENT` |
| 404 | `NOT_FOUND` | Club does not exist |
| 422 | `CLUB_NOT_APPROVED` | Club exists but is `PENDING`/`REJECTED` |
| 409 | `ALREADY_MEMBER` | Existing `PENDING` or `ACTIVE` row (including `P2002`) |

### 2.3 Milestone 3 — member management

#### `GET /clubs/:id/members` — officer/owner of that club

Query: `?status=PENDING|ACTIVE|LEFT&page=&limit=`. Default `ACTIVE`.
Paginated with the standard `meta`.

```jsonc
{ "data": [ { "userId": 5, "name": "Nguyen Van A", "studentId": "22520001",
              "className": "KTMT2022", "status": "PENDING",
              "position": "MEMBER", "joinedAt": null } ],
  "meta": { "page": 1, "limit": 20, "total": 3, "totalPages": 1 } }
```

Deliberately omits `email` and `phone`: approving an application does not
require contacting the applicant, and the roster is not a directory.

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad `status`, `page`, `limit`, or `:id` |
| 401 | `UNAUTHENTICATED` | No valid token |
| 403 | `FORBIDDEN` | Authenticated, club exists, caller is not an `ACTIVE` officer/owner of **this** club |
| 404 | `NOT_FOUND` | Club does not exist |

#### `PATCH /clubs/:id/members/:userId` — officer/owner of that club

Body: `{ "action": "APPROVE" }` or `{ "action": "REJECT" }`.

- `APPROVE`: `PENDING -> ACTIVE`, `joinedAt = now()`.
- `REJECT`: `PENDING -> LEFT`, `leftAt = now()` (Option A in §1.2).

Both are a **conditional update**: `where: { clubId, userId, status: PENDING }`.
A `count` of 0 means the row is not `PENDING` (or does not exist) and returns 409
rather than silently succeeding. This closes the double-approve race without a
transaction.

`SET_POSITION` is out of scope for this slice.

```jsonc
{ "data": { "userId": 5, "status": "ACTIVE", "position": "MEMBER",
            "joinedAt": "..." } }
```

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Unknown `action`, bad `:id`/`:userId` |
| 401 | `UNAUTHENTICATED` | No valid token |
| 403 | `FORBIDDEN` | Caller is not an `ACTIVE` officer/owner of **this** club |
| 404 | `NOT_FOUND` | Club does not exist, or the user has no membership row in this club |
| 409 | `NOT_PENDING` | The row exists but is not `PENDING` |

---

## 3. Per-club authorization

### 3.1 Why `requireRole` cannot do this

`requireRole` (`backend/src/middlewares/auth.ts:66-78`) reads `req.auth.role`
from the signed JWT. It answers "is this user a STUDENT/STAFF/ADMIN" — a
**global** question. It cannot answer "is this user an officer of club 7",
because that depends on the `:id` in the URL and on a database row.

Concrete example: user 5 is `STUDENT` (global) and `OFFICER` of club 1. They call
`PATCH /clubs/2/members/9`. `requireRole("STUDENT")` passes; the correct answer
is **403**, because their only membership is in club 1. The decision therefore
needs `club_members`, not the token.

### 3.2 The check

Read `ClubMember` where `clubId = :id` and `userId = req.auth.id`, then require:

```
status = ACTIVE  AND  position IN (OFFICER, OWNER)
```

`status` matters: a `PENDING` applicant must never inherit the `position` they
will hold later, and a `LEFT` member must lose access immediately.

### 3.3 Two placement options

**Option A — one guard helper in the model layer (recommended).**

Add `assertClubManager(clubId, userId, db?)` to
`backend/src/models/club-member.model.ts`. It runs the query above and throws
`ApiError(403, "FORBIDDEN", ...)` on failure; the controller calls it as one
line before doing its work.

- Matches `backend/AGENTS.md:16-17`: middlewares are cross-cutting only, and
  per-resource rules belong to controllers/models.
- One implementation, two call sites — no copy-pasted check.
- No new layer, no service: an approve is a guard plus one conditional update,
  which is not a multi-step transaction.

**Option B — a `requireClubManager` middleware factory.**

`requireClubManager("OFFICER", "OWNER")` mounted on the route, reading `:id`.

- Keeps controllers thin and puts authorization next to `authenticate`.
- Tension with `backend/AGENTS.md:16-17`, which limits middlewares to
  cross-cutting concerns. A club-specific guard that needs a DB read is arguably
  not cross-cutting.
- It must re-read the param the route already validated, and it performs a query
  that the controller may then repeat.

**Recommendation: Option A.** It is the smallest thing that is both DRY and
consistent with the written layering rules. This is a design choice, not a
schema decision — say if you prefer B.

### 3.4 401 vs 403 vs 404 — exact order

| Situation | Status | Code |
|---|---|---|
| No bearer token, bad signature, expired token | 401 | `UNAUTHENTICATED` / `TOKEN_EXPIRED` |
| Token valid; club `:id` does not exist | 404 | `NOT_FOUND` |
| Token valid; club exists; caller has no `ACTIVE` officer/owner row for it | 403 | `FORBIDDEN` |
| Token valid; caller is a manager; `:userId` has no row in this club | 404 | `NOT_FOUND` |
| Token valid; caller is a manager; row is not `PENDING` | 409 | `NOT_PENDING` |

Order as implemented: **identity (401) -> club existence (404) -> permission
(403)**. For `PATCH`, the manager check runs before the target lookup, so a
non-manager cannot probe whether a given user belongs to the club; only then is
a missing target a 404 and a wrong state a 409. Checking 403 before 404 for the
club itself would return "forbidden" for a club that does not exist, hiding a
real client bug. Club existence is not a secret (`GET /clubs/:id` is public), so
404-first leaks nothing.

### 3.5 Can an admin approve instead?

`docs/uitivity-spec.md:49` gives `ADMIN` "quan ly khoa, duyet CLB" — department
management and **club** approval, not club **membership** approval.
`uitivity-spec.md:57-58` says `position` is what decides who approves
applications.

**Recommendation: no admin override for membership approval.** An admin gets 403
on `GET /clubs/:id/members` and `PATCH /clubs/:id/members/:userId`. Rationale:
it keeps one rule ("officer of this club"), and the admin's club-level tools
already exist in the contract. If you want an override, it is one extra
`role === "ADMIN"` branch in `assertClubManager` — but it must be stated
explicitly, not inferred. **OQ-3.**

---

## 4. Files to create or edit

| File | Responsibility |
|---|---|
| `backend/src/models/club.model.ts` (new) | List approved clubs with search + pagination + active member count; find one club with its count and the caller's membership. Mirrors `user.model.ts:8-56`: named `select` objects, no `passwordHash`-style leaks, optional `db` parameter. |
| `backend/src/models/club-member.model.ts` (new) | Membership lookup, `assertClubManager`, join upsert/reset, conditional approve/reject, paginated member list. Same shape as `user.model.ts` helpers. |
| `backend/src/validators/club.ts` (new) | Zod: query (search + pagination), positive-int params, `status` enum for the member list, `{ action: "APPROVE" \| "REJECT" }` body. Same `.strict()` style as `validators/auth.ts`. |
| `backend/src/controllers/club.controller.ts` (new) | Six handlers: read validated input, call models, emit `200`/`201` envelopes. Mirrors `controllers/auth.controller.ts:7-26` — no business rules, no Prisma. |
| `backend/src/routes/club.routes.ts` (new) | Wire `authenticate` + `validate` + handlers. Same shape as `routes/auth.routes.ts:7-11`. |
| `backend/src/routes/index.ts` (edit) | Mount `apiRouter.use("/clubs", clubRouter)` and the `/me/clubs` route; remove the `TODO(slice-clubs)` line at `:8`. |
| `backend/src/config/swagger.ts` (edit) | Add a `Clubs` tag and six operations with request/response/error schemas. Follows the existing `Auth` block, including the shared `ErrorResponse` and `ValidationError` components. |
| `backend/tests/clubs.test.ts` (new) | Supertest integration tests against `uitivity_test`. |
| `backend/tests/helpers/clubs.ts` (new) | Factories for club, membership and users; prefix-based cleanup, like `tests/helpers/auth.ts:9,49-53`. |
| `docs/api-contract.md` (edit at implementation) | Record the final paths from OQ-1 and the reject semantics from §1.2. |
| `docs/qa.md` (edit only at slice completion) | Append the §8 questions, not before. |

**No service file is planned.** Per `backend/AGENTS.md:14-15`, services exist only
for multi-step flows sharing one transaction. Join is one upsert; approve is a
guard plus one conditional update. If you choose a stricter join flow (e.g. a
transaction that also checks capacity), this moves to `club.service.ts`.

**No new dependency.** Zod, Express, Prisma and Supertest cover everything.

**Reuse from auth:** the `validate({ body, params, query })` contract, `ApiError`
codes, `paginationQuerySchema` / `buildPaginationMeta` / `toPrismaPagination`
(`validators/pagination.ts`), `authenticate`, the model `select`-object pattern,
and the test-fixture cleanup pattern.

---

## 5. Three milestones

Each milestone is a **stop point**. Do not start the next one until the previous
criteria hold.

### Milestone 1 — browse and read (easy)

Endpoints: `GET /clubs`, `GET /clubs/:id`, `GET /me/clubs`.

Done when:
- All three return the shapes in §2.1 and appear in Swagger.
- `GET /clubs` never returns a non-`APPROVED` club, even when one exists.
- `GET /clubs/:id` returns 404 for an unapproved club to an anonymous caller.
- `viewer.canManage` is `true` only for an `ACTIVE` officer/owner.
- Search, pagination and `meta` pass tests.
- `npm run typecheck`, `npm test`, `npm run build` pass.

### Milestone 2 — join request

Endpoint: `POST /clubs/:id/join`.

Done when:
- A `STUDENT` gets `201 PENDING`; `STAFF`/`ADMIN` get 403.
- A second join returns 409 `ALREADY_MEMBER`.
- A `LEFT` row is reset to `PENDING`, not duplicated (asserted by row count).
- A `PENDING` club returns 422 `CLUB_NOT_APPROVED`.
- A missing club returns 404.
- `npm run typecheck`, `npm test`, `npm run build` pass.

### Milestone 3 — member management (hard)

Endpoints: `GET /clubs/:id/members`, `PATCH /clubs/:id/members/:userId`.

Done when:
- An officer of the club can list by status and approve/reject.
- An officer of club A calling club B's endpoints gets **403**.
- A plain `ACTIVE` `MEMBER` gets **403**.
- A `PENDING` applicant gets **403** even if their `position` is `OFFICER`.
- A missing club gets **404**; a missing membership row gets **404**.
- Approving a non-`PENDING` row gets **409**.
- Approve sets `joinedAt`; reject sets `leftAt` and (Option A) `LEFT`.
- `npm run typecheck`, `npm test`, `npm run build` pass.

---

## 6. Tests

Run against `uitivity_test`, never the development database. Clean up only rows
created by these tests, via a helper prefix.

1. **Search and pagination:** 6 clubs, 5 approved -> `GET /clubs` returns 5;
   `?search=` matches case-insensitively; `meta.total`/`totalPages` are correct;
   `?limit=101` returns 400.
2. **Unapproved club is hidden:** a `PENDING` club is absent from `GET /clubs`
   and returns 404 from `GET /clubs/:id` for an anonymous caller.
3. **Viewer flags:** officer sees `canManage: true`; plain member sees
   `canManage: false` with `myMembership.position = "MEMBER"`; anonymous sees
   `viewer: null`.
4. **My clubs:** returns `PENDING` + `ACTIVE`, excludes `LEFT`; 401 without a token.
5. **Join happy path:** `201`, row is `PENDING`, `joinedAt` is `null`.
6. **Duplicate join:** second call returns 409 `ALREADY_MEMBER` and creates no
   second row.
7. **Re-join after leaving:** a `LEFT` row returns 201 and the row count stays 1;
   `leftAt` is cleared.
8. **Role gate:** `STAFF` and `ADMIN` get 403.
9. **Unapproved club:** join returns 422; missing club returns 404.
10. **Cross-club authorization (mandatory):** officer of club A calls
    `PATCH /clubs/B/members/:userId` -> **403**, and the target row is unchanged.
11. **Member cannot manage:** plain `ACTIVE` member -> 403 on both endpoints.
12. **Not-pending:** approving an already-`ACTIVE` row -> 409 `NOT_PENDING`.
13. **Approve and reject effects:** `joinedAt`/`leftAt` set; status transitions
    match §1.2.
14. **401 vs 404 vs 403 ordering:** no token -> 401; missing club -> 404 even for
    a non-officer; existing club + non-officer -> 403.
15. **Member list pagination and filter:** `?status=PENDING` returns only pending;
    `meta` is correct.

---

## 7. Seed data

`backend/prisma/seed.ts` **does not exist**; it is a known TODO in root
`AGENTS.md`. This slice must not depend on it.

- **Tests create their own data** through `tests/helpers/clubs.ts` and clean up
  by prefix, exactly as auth tests do. No test may assume seed ids.
- **Demo data still needs seeding** before a walkthrough. From
  `docs/seed-data.md`: club 1 with user 1 as `ACTIVE` `OFFICER`, 10 `ACTIVE`
  members, **3 `PENDING` applications**, club 2 with user 1 as `ACTIVE`
  `MEMBER` (gives the cross-club 403 test a second club), and club 6 as
  `PENDING` with no members.
- Because the seed is missing, the demo script step 3 ("officer approves 3
  pending requests") cannot be shown until seed.ts exists. **Recommendation:
  seed.ts is written first or in parallel**, as you already suggested.

---

## 8. Interview questions (append to `docs/qa.md` only after this slice)

1. A student calls `PATCH /clubs/2/members/9` while they are `OFFICER` of club 1.
   What status do they get, and why doesn't `requireRole` stop them?
   *Must mention:* `requireRole` reads the global JWT `role`; `STUDENT` passes;
   club-level authority lives in `club_members`; the `(club_id, user_id)` lookup
   finds no `ACTIVE` officer row for club 2; 403 `FORBIDDEN`; the target row is
   untouched.

2. Explain 401 vs 403 vs 404 for these endpoints, including the order.
   *Must mention:* 401 = no/invalid/expired token; 404 = club or membership row
   does not exist; 403 = authenticated but not an `ACTIVE` officer/owner; check
   existence before permission; an unapproved club returns 404 to a non-member so
   its existence is not confirmed.

3. A user joined, left, and now applies again. What happens in the database, and
   why can't the code just insert a new row?
   *Must mention:* `@@unique([clubId, userId])`; the existing `LEFT` row is
   updated back to `PENDING`; `joinedAt`/`leftAt` cleared; inserting would raise
   `P2002`; the row count stays one.

4. Why must the guard check `status = ACTIVE` and not only `position`?
   *Must mention:* `position` defaults to `MEMBER` but is not cleared on leave;
   a `PENDING` applicant must not act as an officer before approval; a `LEFT`
   member must lose access immediately; status and position are separate columns
   by design (`uitivity-spec.md:51-64`).

5. How do you approve a join request safely when two officers click at once, and
   why is no transaction needed?
   *Must mention:* conditional `updateMany` with `status: PENDING` in the
   `where`; a `count` of 0 means someone already decided; returns 409
   `NOT_PENDING`; MySQL row-level locking makes one update win; a multi-statement
   transaction is only needed when several rows must change together.

---

## 9. Open questions — please decide, do not let me choose

1. **OQ-1 paths.** This task says `POST /clubs/:id/join` and
   `PATCH /clubs/:id/members/:userId`; `docs/api-contract.md:186-188` says
   `POST /clubs/:id/join-requests` and `PATCH /api/club-members/:id`. Which wins?
   The plan follows the task; the contract must be edited if the task wins.
2. **OQ-2 `LEFT` memberships in `GET /me/clubs`.** Exclude them (plan) or include
   them as history?
3. **OQ-3 admin override.** Should `ADMIN` be able to list and approve club
   memberships, or is that officer-only (plan)?
4. **OQ-4 reject semantics.** Option A (`LEFT`, contract, no migration) or
   Option B (`REJECTED`, migration)? This is the one item that needs a second
   person's agreement either way.
5. **OQ-5 `GET /clubs/:id` visibility.** 404 for non-`APPROVED` clubs to
   non-members (plan, backed by the schema comment) or 200 for everyone?
6. **OQ-6 member list fields.** Plan omits `email` and `phone`. Include them for
   officer contact?
7. **OQ-7 seed order.** Write `seed.ts` before this slice (needed for the demo
   script) or run them in parallel?
8. **OQ-8 `status` filter on `GET /clubs`.** Not in this slice. Confirm the admin
   list stays a separate future endpoint.

## 10. What I am not sure about

- Whether `position` on a `PENDING` row should be forced to `MEMBER` by the
  service, or left as-is. The guard checks `status`, so it is safe either way, but
  the data can be misleading.
- Whether `GET /clubs/:id` should return `memberCount` for a non-member viewer of
  an approved club. It is public information; the plan returns it.
- Whether the frontend needs `viewer.canManage` on `GET /me/clubs` entries. The
  plan omits it there.
