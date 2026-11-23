# ADR 003 — Topics, follows and a derived notification feed

## Context

Students asked two things: a way to find seminars by subject, and a way to hear
about events that match their interests without checking the list every day.
Organisers also cancel and move events, and today nobody is told.

A notification system usually means a `notifications` table plus fan-out on
write, a retry queue and a scheduler. This repo bans new infrastructure
(no Redis, no queue, no scheduler, no Socket.IO) and the delivery is a course
project, so the cheapest design that still behaves correctly wins.

## Decision

1. **Curated topics, not free tags.** `tags` is a small admin-owned list; each
   event links to at most three through `event_tags`. Free tags would need
   moderation, merge and rename tooling that nobody asked for.
2. **Follows are user rows, not fuzzy matching.** `user_tags` and
   `followed_units` (polymorphic: exactly one of `club_id`, `department_id`,
   the same rule `organizers` uses) record a deliberate choice.
3. **Notifications are derived at read time.** `GET /me/notifications` computes
   three groups from existing data:
   - new events created after `users.notifications_seen_at` (14 days back on the
     first visit) whose topic, club or department the caller follows;
   - `event_changes` rows since that moment, for events the caller registered
     for or follows;
   - reminders for `REGISTERED` events inside the caller's lead window.

   Nothing is stored per user and no job runs. The cost is one query set per
   panel open; at this scale that is cheaper than fan-out and cannot go stale.
4. **Reminders are computed, not scheduled.** The first reminder is due at
   `start - reminder_hours_before` (default 24, allowed 1–72); each repeat is
   one hour later, up to `reminder_repeats` (0–3), and stops at the start time.
   The panel therefore says "Bắt đầu sau 3 giờ · Nhắc lần 2" instead of keeping
   a sent-message log. Reminders never count towards the unread badge, so the
   badge can actually reach zero.
5. **`event_changes` is the record of host actions.** Cancelling and
   rescheduling write one row (old and new time/location) in the same
   transaction as the event update. That row feeds both the detail page banner
   and the notification feed. Rescheduling is only allowed before the event
   starts and never earlier than the published registration deadline.
6. **No push, no email.** The UI says "Thông báo trong ứng dụng" in the panel
   and the settings screen. Adding email/push later means a worker and a
   delivery log, not a change to this model.

## Consequences

- The feed query touches `events`, `event_tags`, `event_changes`,
  `registrations`; indexes already exist (`event_changes(event_id, created_at)`,
  `event_tags(tag_id, event_id)`, `registrations(event_id, status)`).
- Marking the feed as read is a single `users.notifications_seen_at` write, so
  "unread" is per account and survives a new browser.
- A topic that is still referenced by an event or a follower cannot be deleted
  (`TAG_IN_USE`); renaming keeps the slug so saved filters keep working.
- LISTED events can carry topics, but the admin UI only tags events through the
  draft form, so curated imports are tagged by data work for now.
- If fan-out is ever needed (email, mobile push), `event_changes` and the
  follow tables are already the correct inputs.
