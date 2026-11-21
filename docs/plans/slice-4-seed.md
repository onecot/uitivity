# Slice 4 plan — Seed data and staff/admin accounts

**Status:** approved on 2026-11-20; implementation follows this document.

## Scope

Create deterministic demo data from `docs/seed-data.md`: departments, STAFF and
ADMIN accounts, 50 student accounts, clubs, memberships, organizers, events,
registrations, QR tokens, and training-point history. This slice adds no API
endpoint, no schema change, no migration, and no dependency.

The public registration endpoint only creates `STUDENT` users. Seed is the only
way to create the STAFF account used for department events/check-in and the ADMIN
account used for future administrative demos.

## Seed command and safety

- Add `backend/prisma/seed.ts`.
- Add `db:seed` to `backend/package.json`: `node prisma/seed.ts`.
- Add root `db:seed`: `npm --prefix backend run db:seed`.
- Reuse the application Prisma client and adapter, so the same `DATABASE_URL`,
  TLS CA, and connection pool settings are tested.
- Reuse bcrypt cost 10 from `config/auth.ts`.
- Read the demo password from `SEED_DEMO_PASSWORD`; fail before deleting anything
  when it is absent. A local ignored `.env` may contain a development-only value.
  Never hardcode a shared password in live instructions or commit it.
- A full reseed is destructive. Require `SEED_ALLOW_RESET=yes`; print the target
  host and database (never the password) before deleting anything.
- Hash the demo password exactly once, reuse the hash for all 53 users, and use
  `createMany` for bulk inserts. One bcrypt hash plus bulk writes keeps the seed
  within a reasonable transaction window.
- Run in one transaction with an explicit large timeout (for example 30 seconds);
  Prisma's default interactive-transaction timeout is 5 seconds and is too tight
  for a full demo reset on a cold database. If any insert or final invariant
  fails, roll back and exit non-zero.
- Do not add a production bypass. Running against Azure requires the owner's
  explicit `SEED_ALLOW_RESET=yes`, `SEED_DEMO_PASSWORD`, and a recent backup.

## Data creation

1. Delete in FK-safe order:
   `training_point_logs → registrations → events → organizers → club_members →
   student_profiles → department_staff → clubs → departments → users`.
2. Create 3 departments and one department-staff row for the STAFF account.
3. Create the fixed demo accounts with IDs 1–3:
   - `student@uit.edu.vn` — STUDENT, profile `22520001`, class `KTMT2022`
   - `staff@uit.edu.vn` — STAFF, department 1
   - `admin@uit.edu.vn` — ADMIN, no student profile
   - One bcrypt hash of `SEED_DEMO_PASSWORD`, reused for all users.
4. Create 50 student fixtures with eight-digit IDs `22520002`–`22520051`.
5. Create six clubs, memberships, six CLUB organizers, and one DEPARTMENT
   organizer for department 1. Remove the USER organizer and event 15.
6. Create 14 events with relative dates from `docs/seed-data.md`; use
   `createMany` where relations allow it. Seed events 4 and 8 as `ENDED`.
7. Create registrations, waitlist rows, checked-in rows, and training-point logs.
   Historical points come from checked-in events 4 and 8, not events 1/2.
8. "Student 101" becomes one of the 50 fixture students.
9. Generate each active QR token with `crypto.randomBytes(32).toString("hex")`.
   Never derive it from the registration ID and never store it for
   `WAITLISTED`/`CANCELLED`.
10. Print row counts and the three demo emails at the end; never print the demo
    password or a password hash.

Explicit IDs from a full reset make the documented demo scenarios stable. The
script is destructive by design, protected by the explicit environment guards.

## Files

| File | Change |
|---|---|
| `backend/prisma/seed.ts` (new) | Guarded reset, data creation, final assertions |
| `backend/package.json` | Add `db:seed` script |
| `package.json` | Add root `db:seed` script |
| `README.md` | Document seed command and destructive guard |
| `docs/seed-data.md` | Remove event 15/USER organizer, use 14 events, document event 4/8 point history, password env source, and QR format |
| `.github/workflows/ci.yml` | After tests, seed the disposable test DB and verify counts |

No app model/service/controller changes and no new npm package.

## Verification

- Seed exits successfully and prints expected counts.
- `node prisma/seed.ts` is the real command (no ts-node/tsx dependency); imports
  use explicit `.ts` paths compatible with the project's Node runtime.
- Users: 53 total; exactly one STAFF and one ADMIN; all student IDs match
  `^\d{8}$`; no user exposes a plaintext password.
- Clubs: 6; events: 14; organizers: 6 CLUB + 1 DEPARTMENT, no USER organizer.
- Event 3 has 30 `REGISTERED` and 5 `WAITLISTED`.
- Event 4 has 40 registrations and 25 check-ins.
- Historical training logs come only from checked-in registrations for events 4
  and 8. Every checked-in registration has exactly one matching
  `training_point_logs` row.
- Every `REGISTERED` row has a unique QR token; every other row has NULL.
- All WAITLISTED rows have distinct `createdAt` values so promotion order by
  `(created_at, id)` is deterministic.
- Demo STAFF and ADMIN can log in through the live API after a future seed run.
- Rerunning produces the same IDs and counts, not duplicates.
- CI seeds only its disposable MySQL database after the regular test suite.

## Risks

- The reset deletes all application data in the target database. The explicit
  environment guard and a backup are mandatory before use on Azure.
- `training_point_logs` and `registrations` depend on events and student
  profiles; changed seed IDs can silently break demo scripts.
- Relative dates mean every run changes timestamps.
- A partially completed seed must roll back, not leave a demo database half full.

## Decisions

1. Historical points come from checked-in registrations for events 4 and 8.
   Events 1/2 stay in the future and have no training-point history for user 1.
2. "Student 101" is one of the 50 existing fixture students; no extra account.
3. Seed performs a full reset and recreates fixed IDs, with the explicit reset
   guard and a pre-seed backup for the cloud database.
4. CI seeds the disposable `uitivity_test` database after the normal test suite
   and verifies counts/invariants.
5. Remove event 15 and the USER organizer from seed data. Organizers are six
   CLUB rows plus one DEPARTMENT row for department 1.

## Interview questions

1. Why must `registrations`, `events`, and profiles be deleted in a specific
   order before seeding, and why is the whole seed one transaction?
2. Why is seed the only source of STAFF/ADMIN accounts, and what happens if one
   exposes a plaintext password or a reused JWT secret?
3. Why must a seeded active QR token be crypto-random and NULL for waitlisted or
   cancelled rows?
4. Why does the seed use a destructive reset instead of upserting every table,
   and what guard makes that acceptable?
5. How would you prove a rerun is idempotent without inspecting the code?
