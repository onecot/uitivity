# AGENTS.md — UITivity working contract

## What this is

UITivity is a club and event platform for the University of Information
Technology (Vietnam). Students find clubs, apply to join, and register for
events; each registration gets a QR ticket; organizers scan tickets at the door
and training points are awarded after check-in.

The course instructor requires that **every team member can explain the whole
system**, not only their own slice. Write code a teammate can retell.

Code, files and comments are English.

## Layout

- `backend/` — Express + TypeScript + Prisma (MySQL). MVC, see `backend/AGENTS.md`.
- `frontend/` — Vite + React + TypeScript. Bare template: one health screen.
- `docs/` — source of truth: `uitivity-spec.md` (domain + schema),
  `api-contract.md` (envelopes, error codes, JSON shapes), `seed-data.md`
  (simulated data), `qa.md` (interview questions per slice).
- `docker-compose.yml` — MySQL for local development.

## Stack

Node LTS (>= 22.18) · Express 5 · TypeScript · Prisma 7 + MySQL 8 · Zod ·
JWT + bcrypt · Jest + Supertest · swagger-ui-express.
Frontend: React + Vite, Tailwind CSS, shadcn/ui, React Router.
Socket.IO is out of scope for this delivery.

Frontend dependencies that are allowed:

- **Tailwind CSS** and **shadcn/ui** (Radix primitives, `cva`, `clsx`,
  `tailwind-merge`) for styling and accessible components.
- **React Router** for routing.
- One QR display library and one camera QR scanner library.

Deliberately **not** used — do not add:

- Nuxt / Vue (the frontend is React + Vite)
- MUI or another component kit next to shadcn/ui
- any state manager (Redux, Zustand, TanStack Query, …)
- any chart library
- any i18n library
- any form library (React Hook Form, Formik, …)
- Redis, message queue, scheduler
- refresh tokens (one access token per session, see `api-contract.md` D-AUTH)

Any other dependency needs explicit approval before it is installed.

## Commands

Exact scripts from `package.json`:

```
npm run dev              # backend :3000 + frontend :5173
npm run dev:backend      # API only
npm run dev:frontend     # Vite only
npm run build            # backend tsc + frontend tsc/vite build
npm run typecheck        # both workspaces
npm test                 # backend Jest suite
npm run prisma:generate  # regenerate the Prisma client
npm run db:up            # docker compose up -d mysql
npm run db:down
npm run db:migrate       # prisma migrate dev
npm run db:deploy        # prisma migrate deploy
```

First run: `cp .env.example .env`, `cp backend/.env.example backend/.env`,
`npm install`, `npm run db:up`, `npm run db:migrate`, `npm run dev`.

Backend tests use a separate database; prepare it once while MySQL is running:
```
docker compose exec mysql mysql -uroot -ppass -e "CREATE DATABASE IF NOT EXISTS uitivity_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
DATABASE_URL=mysql://root:pass@127.0.0.1:3306/uitivity_test npm run db:deploy
```

## Git flow

- `main` is stable and deploys production; `dev` integrates completed work.
- Branch `feat/<name>` off `dev`; one slice per branch.
- Conventional commits, e.g. `feat(backend): add event registration endpoint`.
- Open a PR into `dev`; the other member reviews and approves before merge.
- Merge `dev` into `main` at stable milestones, also through a reviewed PR.
- Never push to `main` or `dev` directly and never rewrite a shared branch.

## Locked database constraints

Settled decisions. Reuse them; do not redesign them.

1. **`organizers` is polymorphic**: exactly one of `user_id`, `club_id`,
   `department_id` is set. MySQL cannot express that, so it is enforced in the
   service layer (reject zero or two-plus FKs) and covered by a test.
2. **`registrations` keeps unique `(user_id, event_id)`; re-registering after
   cancellation updates the old row.** Active duplicates return 409, including
   Prisma `P2002` from concurrent requests. Capacity is protected separately:
   in one transaction, lock the event row, count seat-holding registrations,
   then choose `REGISTERED` or `WAITLISTED`. Cancellation promotes the oldest
   waitlisted row in the same transaction. See `docs/adr/001-registration-uniqueness.md`.
3. **Training points are derived**: `SUM(training_point_logs.points)`. Never
   store a running total on `student_profiles` or `users`.
4. **`registrations.qr_token`** is a crypto-random unique value
   (`crypto.randomBytes`), created only for active tickets; NULL while
   `WAITLISTED` or `CANCELLED`.

## Mandatory process — the understanding gate

1. **Plan first, code second.** Post the plan (slice, files, endpoints, tests)
   and wait for approval.
2. Work in **small slices**; one slice is one vertical piece that runs.
3. When a slice is finished, **explain the flow in plain words**, then ask 3–5
   questions that check understanding.
4. A slice is done only when all of these hold: Zod validation on every input,
   tests green, Swagger updated, typecheck and build pass, and the other member
   can explain it back.
5. Add the 3–5 questions of every slice to `docs/qa.md`.

Agents may write code in any folder, including `services/`, as long as this
process is followed. Never run a migration or change `prisma/schema.prisma`
without asking first.

## Known TODOs

Auth is complete: register/login/me, JWT middleware, Swagger, and tests. Remaining:

- `backend/prisma/seed.ts` and its STAFF/ADMIN demo accounts
- Clubs and club members, including organizer validation
- Events and their organizer-facing flows
- Registration, QR tickets, and waitlist promotion
- Check-in and training points
- Minimal product frontend (about six screens)
- Final README, Swagger audit, PPT, Word brief, and interview practice
- `docs/api-contract.md` still contains `/api` examples for future endpoints;
  implemented auth uses `/api/v1`
- Login rate limiting is deferred; add no dependency without approval
