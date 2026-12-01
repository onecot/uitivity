# ADR 002 — Listed events next to managed events

## Context

Real UIT events mostly live outside UITivity: organisers publish a post on a
faculty site or the student forum and take registrations through Google Forms or
bit.ly. Those events have no ticket, no check-in and no training points, but
students still need one place to find them. At the same time the demo flow needs
events whose registration, QR ticket, check-in and points run inside the app.

Two separate tables would double the list, calendar, detail and search code. A
second table also cannot share the `(source_url, start_time)` upsert key with the
managed rows.

## Data conventions (curated JSON)

`backend/prisma/data/uit-events.json` is the review file that feeds
`npm run db:import-events`:

- `retrievedAt` is the moment **the person reviewing the source** checked the
  announcement, not the moment the text was collected. It is updated when the
  source is verified, so `source_checked_at` on the row always points at a real
  human check.
- `endsAtLocal` stays `null` when the announcement has no end time; the importer
  estimates `start + 2 hours` for the `NOT NULL` column and the API never shows
  that estimate.
- `uit-events-rejected.json` is a local note file and is **not tracked**; only
  `uit-events.json` is committed, after each source has been checked.

## Decision

Keep one `events` table and add `listing_type` (`MANAGED` default, `LISTED`):

- `MANAGED` keeps every existing behaviour. Nothing changes for it.
- `LISTED` rows are curated link-outs. They carry `source_url`,
  `registration_url`, `partner_name`, `source_channel` and `source_checked_at`,
  plus the same `name`, `description`, `speaker`, `start_time`, `end_time` and
  `location` columns.
- The upsert key is `(source_url, start_time)`: one post can describe several
  sessions, and MySQL allows repeated `NULL` values, so every `MANAGED` row stays
  out of the constraint.
- A `LISTED` row has `capacity = 0`, `training_points = 0` and a registration
  deadline equal to its start time; those columns are required by the schema but
  are never used. `end_time` is `start + 2 hours` when the announcement omits it;
  the API marks that as an estimate and never shows it.
- The API derives `phase` from the times (`UPCOMING`, `ONGOING`, `ENDED`) for
  both kinds, so a listed event needs no status transition job.
- Guards: a `LISTED` event cannot be registered for (`EVENT_NOT_REGISTRABLE`),
  checked in (`EVENT_NOT_CHECKABLE`), managed through the organizer endpoints
  (`EVENT_NOT_MANAGED`) or listed in `/me/events`. `canManageEvent` returns false
  for every `LISTED` row.

## Trade-offs

- Two kinds of row in one table means every new event query must decide whether
  it wants both kinds. The rule is written down in `AGENTS.md`.
- `capacity`, `training_points` and `registration_deadline` carry meaningless
  values on `LISTED` rows. The API hides them (`null`) so a client cannot show a
  seat count that does not exist.
- The estimated `end_time` is stored, not computed. It makes the "is it over?"
  question a simple comparison and keeps `GET /events?timeframe=past` a single
  indexed query, at the cost of a slightly wrong duration for a listed event.

## What qualifies for import

A public announcement becomes a `LISTED` row only when it is a **seminar, information
session, hội thảo, workshop or talkshow** with a date and a start time. Tournaments,
competitions, sports fixtures, recruitment drives and internal club activities stay
out, even when they are open to students. Facebook posts are accepted as a
source (2026-12-01); the URL-only importer was removed and every event is
created through the app or a small data script.
Club data (name, field, contact) is imported separately from
`prisma/data/uit-clubs.json` with `npm run db:import-clubs`.

## Status update (2026-11-24)

The product now treats every event as `MANAGED`: the UI has no link-out panel or
"Bài đăng gốc" badge, and the imported rows were converted to managed events so
they take registrations, QR tickets, check-in and points. The column, the API
rule (`EVENT_NOT_REGISTRABLE`) and the importer remain for provenance; removing
them needs a migration and a backend refactor, so it is deferred (see
`docs/release-notes.md`).
