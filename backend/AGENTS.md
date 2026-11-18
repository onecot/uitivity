# backend/AGENTS.md

Express + TypeScript + Prisma. The process gate in the root `AGENTS.md` applies.

## Layers (MVC)

`route → middleware (auth, validate) → controller → model`

- **route** — path and middleware wiring only.
- **controller** — HTTP in/out. No SQL, no business rules.
- **model** — Prisma access for one table, or a narrow aggregate. Accepts an
  optional transaction client so services can compose it.
- **service** — only multi-step flows that must share one transaction:
  auth, registration + waitlist promotion, check-in + training points. Anything
  else stays in the controller or model.
- **validators** — Zod schemas, one file per resource.
- **middlewares** — cross-cutting only (error handler, validate, auth guard).
- **config** — env, Prisma client, Swagger. No business configuration.

## Rules

1. Zod parses **every** input (body, query, params) via `validate()` before it
   reaches a controller. Never trust `req.body`.
2. Errors: throw `ApiError(status, CODE, message, details?)`. The single error
   handler renders `{ error: { code, message, details } }`.
3. Use the right status code: 200 read, 201 created, 204 no content,
   400 validation, 401 unauthenticated, 403 forbidden, 404 missing,
   409 conflict, 422 business-rule violation, 500 unexpected. Never 200 for an
   error.
4. Lists are paginated with `validators/pagination.ts` and return
   `meta: { page, limit, total, totalPages }`.
5. **Never return `password_hash`.** Select the fields you need; the API never
   exposes it, not even hashed.
6. Every endpoint appears in `src/config/swagger.ts` and has at least one
   Supertest test in `tests/`.
7. Controllers and services never import the Prisma client directly; they go
   through `src/models/*`.
