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
  (simulated data), `qa.md` (archived understanding Q&A).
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
5. **Event authority**: an ACTIVE club OWNER/OFFICER, a STAFF with a matching
   `department_staff` row, or an **ADMIN** (full authority through the admin
   console) may manage an event. The admin console also creates accounts and
   assigns department rights; it never bypasses the API.
6. **`events.listing_type` splits two kinds of event.** `MANAGED` events run the
   full flow inside UITivity (registration, QR ticket, check-in, points).
   `LISTED` events are curated links to public announcements: **no registration,
   no check-in, no training points**, and no one manages them through the API
   (`EVENT_NOT_REGISTRABLE`, `EVENT_NOT_CHECKABLE`, `EVENT_NOT_MANAGED`). The
   import upsert key is `(source_url, start_time)`, so one post with several
   sessions stays several rows. See `docs/adr/002-listed-events.md`.

## Working process

1. **Plan for large slices.** Post the plan (slice, files, endpoints, tests)
   and wait for approval. Small fixes go straight to code.
2. Work in **small slices**; one slice is one vertical piece that runs.
3. **Definition of done**: Zod validation on every input, tests green, Swagger
   updated, typecheck and build pass.
4. When a slice is finished, report in **at most five lines**: what changed,
   real typecheck/test/build results, how to try it in Swagger or the UI, and
   anything you are unsure about. Do not ask understanding questions and do not
   add them to `docs/qa.md`.

Agents may write code in any folder, including `services/`, as long as this
process is followed. Never run a migration or change `prisma/schema.prisma`
without asking first.

## Delivery priorities

Ship what the audience can see, in this order:

1. Screens that run the real flow end to end.
2. Loading, empty and error states for every fetch.
3. Vietnamese error messages that say what to do next.
4. Mobile layout from 375px up.
5. Demo data that matches `docs/seed-data.md`.
6. README a new teammate can follow, and Swagger with example payloads.

When time runs short, cut secondary backend work first. Never cut the main demo
flow or the data it needs.

## Demo script

The presentation walks this one path:

1. Organizer creates an event and publishes it.
2. Student registers and receives a QR ticket.
3. The event fills up; the next student lands on the waitlist.
4. A registered student cancels.
5. The oldest waitlist entry is promoted and gets a QR ticket.
6. Organizer scans the QR at the door and the check-in is recorded.
7. Training points appear on the student's profile.

## Known TODOs

Feature work is complete for the release candidate; see
`docs/release-notes.md` for the remaining decisions and limitations. In short:

- LISTED still exists in the schema/API although every row is managed now.
- The demo dataset (accounts, registrations, tags) is not reproducible by a
  script; only the password reset is. `db:seed` is a destructive mock reset, not
  the live data.
- `/events` loads up to 100 events and filters in the browser.
- `feat/reactbits` is not pushed; the PR into `dev` is still to open.
- `docs/api-contract.md` still contains `/api` examples for future endpoints;
  implemented auth uses `/api/v1`.
- Login rate limiting is deferred; add no dependency without approval.
