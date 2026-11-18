# ADR 001: Registration uniqueness

## Context
Each student needs at most one registration row per event, but a cancelled
registration must be usable again without changing the current Prisma schema.

## Decision
Keep `@@unique([userId, eventId])`. Look up this pair before writing: create a
missing row, or update a `CANCELLED` row to `REGISTERED`/`WAITLISTED`. Reuse
resets `createdAt`, `checkedInAt`, and `checkedInBy`; it generates a fresh
crypto-random QR token only for `REGISTERED`, otherwise stores NULL. Active or
checked-in rows return `409 ALREADY_REGISTERED`. Prisma `P2002`, possible when
two requests race for the same pair, also becomes 409.

Capacity uses a separate invariant: inside `$transaction`, lock the event row
with `SELECT ... FOR UPDATE`, count `REGISTERED` tickets including checked-in
tickets, then choose `REGISTERED` or `WAITLISTED`. Cancelling a seat-holding
registration promotes the oldest waitlisted row in the same transaction.

## Trade-offs and rationale
Updating the row loses cancellation/re-registration history; we accept this to
keep the schema unchanged. The unique index only distinguishes users, so it
cannot prevent many different users from taking the last seat concurrently.
Only serialized capacity decisions under the event row lock prevent overbooking.
