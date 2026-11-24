# Release notes — release candidate 1

Date: 2026-11-24 · Branch: `feat/reactbits` · Version: `0.1.0` (unchanged)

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
  reschedule, QR), `/admin/*` (clubs, departments, events, topics, accounts)

Design system: one control scale (`docs/plans/control-system.md`), open page
surfaces with hairline separators, Inter headings + SF Pro body, dot-grid page
texture, ASCII backdrop on auth and 404, no shadowed controls.

## Data in the database

- **16 events, all `MANAGED`** (imported from official UIT sources, then run as
  normal UITivity events: capacity 30–100, 5–8 training points, deadlines).
- **20 clubs** (6 seeded + 14 imported), all `APPROVED`.
- **60 student accounts** `<mssv>@gm.uit.edu.vn` in the 2552 and 2556 ranges,
  plus the original three demo accounts.
- **615 registrations** (including a full event with 8 on the waitlist), **409
  check-ins** with matching point logs, **25 event-topic links**.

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

Useful data commands: `db:import-events`, `db:import-clubs`,
`db:demo-passwords` (all dry-run by default, all localhost only, none delete
data). `db:seed` is a **destructive reset**: it deletes every row and recreates
the old mock dataset, so do not run it on a database holding the real events.

## Verification at this checkpoint

- `npm run typecheck`, `npm run build`: pass.
- `npm test`: 18 suites, 174 tests, pass.
- Manual: events (card/list, filters, date ↔ timeframe exclusivity, lazy
  batches), event detail (registered, waitlist, ended), tickets, scan,
  points, clubs, club detail, topics, settings, manage, admin, auth (light,
  dark, 375), 404. No horizontal overflow at 375/1280.

## Known limitations (deferred to the final release)

1. **LISTED is legacy in the schema**: every row is `MANAGED` and no screen
   branches on it, but the column, the API rule and the importer still exist.
   Removing them is a migration and a backend refactor.
2. **A >100-event catalogue** would truncate: `/events` loads 100 public events
   once and filters in the browser.
3. **Fonts differ off Apple**: SF Pro is the system face, Inter is fetched from
   Google Fonts; offline or on Windows/mobile the headings and body fall back.
4. **Camera scan** is verified at data level (valid QR tokens, check-in writes,
   point logs) but not yet with a physical camera at the door.
5. **Demo dataset is not reproducible by a script**: accounts, registrations
   and tags were created outside the repo; only the password reset is codified.
6. **Touch targets**: admin and manage row actions use the 32px `sm` button.
7. **Not pushed**: `feat/reactbits` is local; no PR to `dev` yet.
8. The `data/` source folder and `frontend/public/khoa/khmt.png` are untracked
   on purpose (author's files).

## Final-release checklist

1. Decide on 1 (migration) and 5 (script) above; both change the release scope.
2. Push `feat/reactbits`, open the PR into `dev`, request the peer review.
3. Re-run typecheck, build, tests; walk the demo script from `AGENTS.md`.
4. Export the presentation data (16 events, 20 clubs) to the deployment database
   with the import commands, then run `db:demo-passwords -- --apply` there.
5. Update `docs/seed-data.md` and the runbook if the LISTED decision lands.
