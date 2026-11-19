# Slice 4 plan — Seed data and staff/admin accounts

**Status:** proposed; implementation waits for approval.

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
- A full reseed is destructive. Require `SEED_ALLOW_RESET=yes`; print the target
  host and database (never the password) before deleting anything.
- Run in one transaction. If any insert or final count fails, roll back and exit
  non-zero.
- Refuse to touch `information_schema` or `mysql`; only the configured database.
- Do not add a production bypass. Running against Azure requires the owner's
  explicit `SEED_ALLOW_RESET=yes` and a recent backup.

## Data creation

1. Delete in FK-safe order:
   `training_point_logs → registrations → events → organizers → club_members →
   student_profiles → department_staff → clubs → departments → users`.
2. Create 3 departments and one department-staff row for the STAFF account.
3. Create the fixed demo accounts with IDs 1–3:
   - `student@uit.edu.vn` — STUDENT, profile `22520001`, class `KTMT2022`
   - `staff@uit.edu.vn` — STAFF, department 1
   - `admin@uit.edu.vn` — ADMIN, no student profile
   - Shared password `Uit@12345`, bcrypt cost 10.
4. Create 50 student fixtures with eight-digit IDs `22520002`–`22520051`.
5. Create six clubs, memberships, and the club/department/user organizers.
6. Create 15 events with relative dates from `docs/seed-data.md`.
7. Create registrations, waitlist rows, checked-in rows, and training-point logs.
8. Generate each active QR token with `crypto.randomBytes(32).toString("hex")`.
   Never derive it from the registration ID and never store it for
   `WAITLISTED`/`CANCELLED`.
9. Print row counts and the three demo credentials at the end.

Explicit IDs make the documented demo scenarios stable. The script must not
assume the database is empty: it deletes app rows and recreates them by design.

## Files

| File | Change |
|---|---|
| `backend/prisma/seed.ts` (new) | Guarded reset, data creation, final assertions |
| `backend/package.json` | Add `db:seed` script |
| `package.json` | Add root `db:seed` script |
| `README.md` | Document seed command and destructive guard |
| `docs/seed-data.md` | Resolve the historical-point inconsistency below; describe actual QR format |
| `.github/workflows/ci.yml` | After tests, seed the disposable test DB and verify counts |

No app model/service/controller changes and no new npm package.

## Verification

- Seed exits successfully and prints expected counts.
- Users: 53 total; exactly one STAFF and one ADMIN; all student IDs match
  `^\d{8}$`; no user exposes a plaintext password.
- Clubs: 6; event: 15; organizers: 6 club + 1 department + 1 user.
- Event 3 has 30 `REGISTERED` and 5 `WAITLISTED`.
- Event 4 has 40 registrations and 25 check-ins.
- Every `REGISTERED` row has a unique QR token; every other row has NULL.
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

## Open questions

1. `docs/seed-data.md` gives user 1 training points for events 1 and 2 as
   “last season”, but those events are scheduled in the future. Choose: add two
   historical events for points, or reduce the point history to event 8 only.
2. The spec mentions “student 101” for event 5, but only 50 fixture students are
   defined. Use one of the 50 or add a dedicated fixture?
3. Should seed use fixed IDs 1–3 and fail if unrelated users already occupy
   those IDs, or reset the table so IDs are guaranteed?
4. Should CI reseed after tests (recommended), or keep seed verification manual?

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
