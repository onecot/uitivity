# Release notes — release candidate 1

Date: 2026-12-01 · Branch: `dev` · Version: `0.1.0` (unchanged)

This is a **pre-release checkpoint**, not the final submission. It records what
the build contains, how to run it, how the demo data is shaped, and what is
still open so the final release is only packaging and review.

## What is in this candidate

Screens (all Vietnamese, 375px up, light + dark):

- `/` landing, `/login`, `/register`, `/register` succeeds into the app
- `/events` discovery: card/list switch, day timeline, mini-month, timeframe
  tabs, multi-select topics, host filter, expanding search
- `/events/:id`: registration, QR ticket, cancel, waitlist, calendar, map link,
  "Thông tin chi tiết" source link, registration facts
- `/tickets` (wallet + history), `/scan` (camera QR + manual code),
  `/points` (semester total, ledger), `/clubs`, `/clubs/:id` (+ join,
  member management), `/topics`, `/settings/notifications`
- `/manage/events` (organizer list, create/edit form, publish, cancel,
  reschedule, QR, co-managers, announcements, report & CSV export), `/profile`
  (avatar, profile & password update), `/admin/*` (clubs, departments, events,
  topics, accounts, logo uploads)

Design system: one control scale (`docs/plans/control-system.md`), open page
surfaces with hairline separators, Inter headings + SF Pro body, dot-grid page
texture, ASCII backdrop on auth and 404, no shadowed controls.

## Data in the database (local)

- **23 events, all `MANAGED`** (all with Vercel Blob cover images).
- **20 clubs** (6 seeded + 14 imported), all `APPROVED`, all with Blob logos.
- **17 departments**, **8 tags**.
- **63 user accounts** (60 student accounts `<mssv>@gm.uit.edu.vn` + 3 demo accounts).
- **615 registrations**, **409 training point logs**.

Demo sign-ins (password `UitDemo@2026`): `student@uit.edu.vn`,
`staff@uit.edu.vn`, `admin@uit.edu.vn`, and any `<mssv>@gm.uit.edu.vn` such as
`25560001@gm.uit.edu.vn`. If those accounts lose the password, run
`npm run db:demo-passwords -- --apply` (dry run by default, localhost only).

## How to run

```bash
cp .env.example .env && cp backend/.env.example backend/.env
npm install
npm run db:up && npm run db:migrate
npm run dev            # API :3000, web :5173
```

Useful data commands: `db:import-clubs`, `db:import-new-events`, `db:migrate-images`, `db:demo-passwords` (all dry-run by default, all localhost only unless `MIGRATE_ALLOW_REMOTE=yes` is set on `db:migrate-images`, none delete data). `db:seed` is a **destructive reset**: it deletes every row and recreates the old mock dataset, so do not run it on a database holding the real events.

## Verification at this checkpoint

- `npm run typecheck`, `npm run build`: pass.
- `npm test`: 18 suites, 174 tests, pass.
- Manual: events (card/list, filters, date ↔ timeframe exclusivity, lazy
  batches), event detail (registered, waitlist, ended), tickets, scan,
  points, clubs, club detail, topics, settings, manage, admin, auth (light,
  dark, 375), 404. No horizontal overflow at 375/1280.

## Known limitations (deferred to the final release)

1. ~~LISTED is legacy in the schema~~ — **resolved**: the column, the API rules,
   the importer, its tests and the rollout runbook were removed; every event is
   managed.
2. **A >100-event catalogue** would truncate: `/events` loads 100 public events
   once and filters in the browser.
3. **Fonts differ off Apple**: SF Pro is the system face, Inter is fetched from
   Google Fonts; offline or on Windows/mobile the headings and body fall back.
4. **Camera scan** is verified at data level (valid QR tokens, check-in writes,
   point logs) but not yet with a physical camera at the door.
5. **Demo dataset is not reproducible by a script**: accounts, registrations
   and tags were created outside the repo; only the password reset is codified.
6. **Touch targets**: admin and manage row actions use the 32px `sm` button.
7. **Local vs production DB**: local has 23 events / 20 clubs with Blob media;
   production DB is separate (16 events) until synced.
8. The `data/` source folder is untracked on purpose (author's source files).

## Final-release checklist

1. Decide on demo data reproducibility script (#5 above) and production DB sync (#7 above).
2. Re-run typecheck, build, tests; walk the demo script from `AGENTS.md`.
3. Sync the presentation data (23 events, 20 clubs, 17 departments, Blob media)
   to the deployment database, then run `db:demo-passwords -- --apply` there.
