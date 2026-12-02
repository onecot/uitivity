# UITivity

**UITivity** puts every UIT club and event in one place. Students discover clubs,
apply to join, and register for events. Each registration gets a QR ticket,
organizers scan tickets at the door, and training points are awarded after
check-in. When an event is full, students join a waitlist and are promoted
automatically when someone cancels.

**Tagline:** _Every UIT activity, one place._

## Status

Live:

- Frontend: https://uitivity.vercel.app
- API: https://uitivity.onrender.com/api/v1
- Swagger: https://uitivity.onrender.com/api/docs/

Backend features that work today:

- Auth: register, login, `GET /auth/me`; one-day JWT access tokens, no refresh tokens
- Clubs: public discovery, details, join/leave, member management for officers
- Events: organizer creates, edits, publishes and cancels; public list and detail
- Registration: seats, automatic waitlist, own tickets, cancellation with promotion
- Check-in: QR scan by the event organizer manager; one training point log per ticket
- Training points: `SUM(points)` per semester with history

Frontend, all Vietnamese and mobile-first: landing, login/register, event discovery
and detail with QR tickets, the ticket wallet, organizer QR scan, training points,
club discovery and membership, followed topics, reminder settings, the organizer
console and the admin console. See [docs/release-notes.md](docs/release-notes.md)
for the current state and what is still open.


## Third-party UI

Interactive components (ticket, status marks, toasts, filter controls, the ASCII
field and the dot-grid page texture) are vendored TS-TW files from
[React Bits](https://reactbits.dev) under `frontend/src/components/reactbits/`. The free library is MIT + Commons Clause:
fine for this course project, not for resale. No React Bits Pro source is
included; Pro is licence-gated and cannot be committed to a public repository.

## Stack

Node LTS · Express 5 · TypeScript · Prisma 7 · MySQL 8 · Zod · JWT + bcrypt ·
Jest + Supertest · swagger-ui-express. Frontend: React 19 + Vite, Tailwind CSS,
shadcn/ui, React Router.

## Structure

```
.
├── AGENTS.md                 working contract (read this first)
├── docker-compose.yml        MySQL for local development
├── docs/                     spec, API contract, seed data, roadmap, UI guide
├── backend/
│   ├── AGENTS.md             backend conventions
│   ├── prisma/               schema.prisma + migrations
│   ├── src/                  config, controllers, middlewares, models, routes,
│   │                         services, validators
│   └── tests/                Jest + Supertest
└── frontend/
    └── src/
        ├── components/       ui/ (shadcn-style primitives), common/, layout/
        ├── lib/              api client, auth context, formatting, error copy
        ├── pages/            every screen from landing to the admin console
        └── types/            API response types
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

Open http://localhost:5173 for the app and http://localhost:3000/api/docs for
Swagger. `JWT_SECRET` is required and must be at least 32 characters; the API
refuses to start without it.

The browser calls `/api/v1/...` and Vite proxies `/api` to `localhost:3000`, so
local development needs no CORS setup and no frontend env file.

## Frontend

```bash
npm run dev:frontend   # Vite only, expects the API on :3000
npm run build          # typecheck and production bundle in frontend/dist
```

| Variable | When it is needed | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Deployed builds, where there is no dev proxy | `https://uitivity.onrender.com/api/v1` |

Vite inlines `VITE_*` values at build time, so they are public and changing one
requires a new deploy. Copy `frontend/.env.example` to `frontend/.env` if you
want to point a local build at the deployed API.

### Deploying the frontend to Vercel

1. Project settings keep **Root Directory** at `frontend` (monorepo). Build
   command `npm run build`, output `dist`.
2. In the Vercel dashboard open the project → **Settings → Environment
   Variables** and confirm `VITE_API_BASE_URL` is set for **Production** to
   `https://uitivity.onrender.com/api/v1`.
3. Redeploy so the new value is baked into the bundle; environment changes do
   not affect an existing deployment.

The API side needs `CORS_ORIGIN` set to the exact Vercel origin (no trailing
slash) and `DATABASE_SSL_CA` when managed MySQL requires verified TLS.

## Tests

Backend integration tests use `uitivity_test`, never the development database.
Create and migrate it once while MySQL is running:

```bash
docker compose exec mysql mysql -uroot -ppass \
  -e "CREATE DATABASE IF NOT EXISTS uitivity_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
DATABASE_URL=mysql://root:pass@127.0.0.1:3306/uitivity_test npm run db:deploy
npm test
```

## Data

The local database currently holds the real demo dataset: 16 managed events,
20 approved clubs, 60 student accounts `<mssv>@gm.uit.edu.vn` (2552 and 2556
ranges), 615 registrations (one full event with a waitlist), 409 check-ins with
point logs, and topic links on the events. Demo password: `UitDemo@2026`.

| Command | What it does |
|---|---|
| `npm run db:import-clubs` | add the clubs in `backend/prisma/data/uit-clubs.json` (`--apply` writes) |
| `npm run db:demo-passwords` | reset the `<mssv>@gm.uit.edu.vn` accounts to the demo password (`--apply` writes) |

All three are dry-run by default, refuse non-local hosts, and never delete.

`npm run db:seed` is a **destructive reset**: it recreates the original mock
dataset from `docs/seed-data.md` (53 users, 6 clubs, 14 mock events) and deletes
every existing row first, so it must not be run on a database holding the real
events.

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

## Image storage (Vercel Blob)

Uploaded images (event covers now; avatars and club logos later) live in one
public Vercel Blob store, split by prefix: `covers/`, `avatars/`, `logos/`. The
database keeps only the returned URL (`events.cover_url`, `clubs.logo_url`).

`BLOB_READ_WRITE_TOKEN` is a project environment variable, not a separate
dashboard tab:

1. Create the store from the project (Storage → Create → Blob, access **Public**)
   and tick **"Add a read-write token env var to this connection"**; or run
   `vercel blob create-store uitivity-media --access public --yes`, which
   connects Production, Preview and Development and adds the variable.
2. Read it in **Project → Settings → Environment Variables →
   `BLOB_READ_WRITE_TOKEN`**, or locally with `vercel env pull`.
3. Put the same value in the API environment (**Render**) and `backend/.env`.
   Never commit it.

OIDC (`VERCEL_OIDC_TOKEN` + `BLOB_STORE_ID`) only works for code running on
Vercel; the API runs on Render, so it needs the read-write token.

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
| `npm run db:seed` | destructive reset to the original mock dataset (needs `SEED_DEMO_PASSWORD` and `SEED_ALLOW_RESET=yes`) |
| `npm run db:import-clubs` | idempotent club import from `backend/prisma/data/` |
| `npm run db:demo-passwords` | reset the demo student passwords |

## Domain constraints worth knowing

- `organizers` is polymorphic (user, club, or department); exactly one FK is
  set, enforced in the service layer.
- `registrations` is unique on `(user_id, event_id)`. Re-registering after a
  cancellation updates that row; capacity is protected separately by a
  transaction and an event row lock.
- Training points are `SUM(training_point_logs.points)`, never a stored counter.
- `qr_token` is a crypto-random unique value, NULL for waitlisted or cancelled
  tickets.

Process and review rules: [AGENTS.md](AGENTS.md).
