# Delivery roadmap

Dates are working-day offsets; the target submission window is 2026-11-28/29.
Both members must be able to explain every step.

| Step | Window | Owner | Done when |
|---|---|---|---|
| Deploy skeleton (API + cloud MySQL + frontend URL) | Day 1–2 | member A | Public HTTPS API returns health with `db: up`; frontend can call it |
| Seed demo data and STAFF/ADMIN accounts | Day 1–2 | member B | `seed.ts` is repeatable and the login accounts work |
| Clubs and club members | Day 3–4 | member B | List/detail/join/approve flows pass tests and appear in Swagger |
| Events | Day 3–5 | member A | Organizer can create/publish an event; public list/detail works |
| Registration, QR ticket, waitlist | Day 5–7 | member A | Capacity is race-safe; cancel promotes the oldest waitlisted student |
| Minimal frontend shell + API client | Day 5–7 | member B | Deployed frontend reaches the public API |
| Check-in and training points | Day 8–9 | member A | QR check-in awards points once and handles invalid/replayed tickets |
| Six minimal product screens | Day 8–9 | member B | Login, clubs, events, event detail/registration, tickets, check-in |
| Final README and Swagger audit | Day 10–11 | member A | Commands, URLs, endpoints, and examples match the live build |
| PPT, Word brief, interview practice | Day 10–11 | member B | Both files are ready and both members answer the QA prompts aloud |

## Rules

- If registration is not running end-to-end on the live deployment by the end of
  Day 7, keep check-in on the live build and cut unfinished scope.
- Day 10–11 is documentation and interview practice only. Do not add features.

## Cut from this delivery

- Schedule-conflict detection
- Socket.IO dashboards and realtime updates
- Excel/report export
- Admin creation and approval of clubs (demo clubs come from seed)
- Statistics and recommendations
