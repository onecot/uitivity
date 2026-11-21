# UITivity

**UITivity** puts every UIT club and event in one place. Students discover clubs,
apply to join, and register for events. Each registration gets a QR ticket,
organizers scan tickets at the door, and training points are awarded after
check-in. When an event is full, students join a waitlist and are promoted
automatically when someone cancels.

**Tagline:** _Every UIT activity, one place._

## Status

Live skeleton:

- Frontend: https://uitivity.vercel.app
- API: https://uitivity.onrender.com/api/v1
- Swagger: https://uitivity.onrender.com/api/docs/

Backend-first **skeleton**. What works today:

- `GET /api/v1/health` — process liveness plus a database probe
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- One-day JWT access tokens and role guards; no refresh tokens
- Swagger UI at `/api/docs` (health and auth endpoints)
- MySQL through `docker-compose.yml`, schema and migrations in place
- CI: backend tests with a MySQL service, frontend typecheck and build

What does not exist yet: clubs, events, registrations, waitlist, tickets,
check-in, training points, real-time updates, the product UI.

## Stack

Node LTS · Express 5 · TypeScript · Prisma 7 · MySQL 8 · Zod · JWT + bcrypt ·
Jest + Supertest · swagger-ui-express · React 19 + Vite (bare template).

## Structure

```
.
├── AGENTS.md                 working contract (read this first)
├── docker-compose.yml        MySQL for local development
├── docs/                     spec, API contract, seed data, interview questions
├── backend/
│   ├── AGENTS.md             backend conventions
│   ├── prisma/               schema.prisma + migrations
│   ├── src/
│   │   ├── config/           env, auth constants, Prisma client, Swagger document
│   │   ├── controllers/      HTTP in/out
│   │   ├── middlewares/      error handler, request validation
│   │   ├── models/           Prisma access
│   │   ├── routes/           route wiring
│   │   ├── services/         multi-step transactional flows
│   │   ├── validators/       Zod schemas
│   │   ├── app.ts            Express app (no listen)
│   │   └── server.ts         process lifecycle
│   └── tests/                Jest + Supertest
└── frontend/                 Vite + React + TypeScript, health screen only
```

## Quick start

```bash
cp .env.example .env
cp backend/.env.example backend/.env
npm install
npm run db:up          # MySQL 8 on :3306
npm run db:migrate     # apply prisma/migrations
npm run dev            # API :3000 + Vite :5173
```

Then open http://localhost:5173 (health screen) and http://localhost:3000/api/docs
(Swagger). `JWT_SECRET` is required and must be at least 32 characters; the API
refuses to start without it. Bcrypt cost and token lifetime are fixed in
`backend/src/config/auth.ts`.

A deployed API also needs `CORS_ORIGIN` set to the exact frontend origin.
`DATABASE_SSL_CA` accepts a CA bundle as PEM text or a path when managed MySQL
requires verified TLS. Local development uses the Vite proxy and can omit both.

## Tests

The auth integration tests use `uitivity_test`, never the development database.
Create and migrate it once while MySQL is running:

```bash
docker compose exec mysql mysql -uroot -ppass \
  -e "CREATE DATABASE IF NOT EXISTS uitivity_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
DATABASE_URL=mysql://root:pass@127.0.0.1:3306/uitivity_test npm run db:deploy
npm test
```

## Seed data

`npm run db:seed` recreates the demo dataset from `docs/seed-data.md`: 53 users
(including the STAFF and ADMIN accounts no public route can create), 6 clubs, 14
events, registrations, waitlist rows, QR tickets, and training points.

The seed deletes every application row first, so it requires explicit consent:

```bash
# backend/.env (ignored) or the shell
SEED_DEMO_PASSWORD=<demo password>
SEED_ALLOW_RESET=yes
```

If `SEED_DEMO_PASSWORD` is missing, or `SEED_ALLOW_RESET` is not exactly `yes`,
the script exits **before** touching the database. It prints the target host and
database before deleting anything and never prints the password. Run it only
against local MySQL or a disposable CI database, never a shared deployment.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | backend and frontend together |
| `npm run dev:backend` / `npm run dev:frontend` | one side only |
| `npm run build` | backend `tsc`, then frontend `tsc -b && vite build` |
| `npm run typecheck` | typecheck both workspaces |
| `npm test` | backend Jest suite |
| `npm run prisma:generate` | regenerate the Prisma client |
| `npm run db:up` / `npm run db:down` | start/stop MySQL in Docker |
| `npm run db:migrate` / `npm run db:deploy` | migrate dev / migrate deploy |
| `npm run db:seed` | reset and recreate the demo dataset (needs `SEED_DEMO_PASSWORD` and `SEED_ALLOW_RESET=yes`) |

## Domain constraints worth knowing

- `organizers` is polymorphic (user, club, or department); exactly one FK is
  set, enforced in the service layer.
- `registrations` is unique on `(user_id, event_id)`. Re-registering after a
  cancellation updates that row; capacity is protected separately by a
  transaction and an event row lock.
- Training points are `SUM(training_point_logs.points)`, never a stored counter.
- `qr_token` is a crypto-random unique value, NULL for waitlisted or cancelled
  tickets.

Details and the mandatory review process: [AGENTS.md](AGENTS.md).
