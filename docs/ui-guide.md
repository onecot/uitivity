# UI guide

Internal notes for editing the UITivity frontend. The current UI is a working
version, so it is built to be adjusted in a few known places instead of being
rewritten.

## 1. Design tokens

> The current component and layout rules live in [ui-spec.md](ui-spec.md).
> This guide stays the token reference.


All colours, radii, type sizes and the font live in `frontend/src/index.css`
inside `@theme`. Changing a token changes every screen.

| Token | What it controls |
| --- | --- |
| `--font-sans` | The single app font: SF Pro via the Apple system stack, then Segoe UI, Roboto, system UI |
| `--color-background`, `--color-card` | Page and card surfaces |
| `--color-foreground`, `--color-muted-foreground` | Primary and secondary text |
| `--color-border`, `--color-input` | Borders and input outlines |
| `--color-primary`, `--color-primary-foreground`, `--color-primary-soft` | Brand blue, its text colour, its tint |
| `--color-destructive`, `--color-destructive-soft` | Errors and cancel actions |
| `--color-success`, `--color-success-soft` | Check-in success |
| `--color-warning`, `--color-warning-soft` | Pending / draft states |
| `--color-muted` | Neutral buttons, hover fills |
| `--radius-card`, `--radius-control`, `--radius-chip` | 12px cards, 8px controls, 6px chips |
| `--text-brand`, `--text-body`, `--text-meta`, `--text-caption` | 17 / 15 / 13 / 11 px sizes |
| `--color-cover-1..4`, `--color-cover-1..4-foreground` | Fallback cover palette (event + club) |
| `--color-qr-ink`, `--color-qr-paper` | QR code colours, kept high-contrast so tickets scan |

## 1a. Theme, topics and notifications

- **Theme** – see the `.dark` bullet below; the header button cycles
  Sáng → Tối → Theo hệ thống.
- **Topics** – chips on `/events` only filter (`?tag=<slug>`); follows live on
  `/topics`, one row per topic/club/department with an `aria-pressed` toggle.
  Never put a follow action on a chip: the same pill cannot mean both
  "filter" and "subscribe".
- **Notification bell** – `notification-bell.tsx` in the header, only for signed
  in users. The badge is `unreadCount` (new events + host changes); reminders
  appear in the panel but never in the badge. The panel is a drop-down under the
  bell (a plain positioned `div`, not the modal `Dialog`): it anchors to the
  button rect, closes on outside click, Escape and navigation, and holds three
  sections plus an empty state that links to `/topics` and
  `/settings/notifications`.
- **Reminder settings** – `/settings/notifications`: lead time and repeat count
  use the existing `Select`; toggles are native checkboxes (accessible, no new
  component).

How to change things:

- **Colour or radius** – edit the token, never a class in a component. Use the
  utilities Tailwind generates from it (`bg-primary`, `rounded-card`,
  `text-body`).
- **New colour** – add `--color-<name>` in `@theme`, then use
  `bg-<name>` / `text-<name>` / `border-<name>`.
- **New size** – add `--text-<name>` and use `text-<name>`. Do not write
  `text-[13px]` in a component.
- **React Bits** – vendored TS-TW copies live in `frontend/src/components/reactbits/`.
  `GradientASCII` is the landing hero, the auth page and the 404 backdrop,
  `DotGrid` the page texture behind the browse screens, `StarBorder` the
  primary CTA, `LineSidebar` the admin rail, `TearTicket` the upcoming ticket,
  `StatusMark`
  event/registration states, `SwipeToast` toasts,
  `LatticeLoader` the boot screen, `CountUp` numbers, and the Micro controls
  (`RubberSegment`, `GlideSelect`, `SpringCheck`, `SquishSwitch`, `JellyRadio`,
  `WarmTooltip`) sit behind wrappers in `components/ui` that own the palette and
  sizes. Radix still owns Select/Dialog focus semantics.
- **Theme** – `.dark` in `index.css` overrides the same tokens; no component
  knows about dark mode. The preference (light default, dark, system) is stored
  per browser in `localStorage["uitivity.theme"]` and applied by an inline script
  in `index.html` before the first paint; `ThemeToggle` in the header cycles it.
- **Fallback cover palette** – `coverTint()` in
  `frontend/src/lib/cover-tint.ts` picks `cover-1..4` from a hash of the
  organizer or club name, so the same name always gets the same colour.

## 2. Shared components

Reuse these before writing new markup.

- `components/ui/*` – Radix-based primitives: `button`, `card`, `badge`,
  `dialog`, `input`, `select`, `skeleton`, `tabs`, `toast`. Variants live in
  each file (`variant`, `size`).
- `components/layout/app-layout.tsx` – header, role-aware navigation
  (`NAV_ITEMS`, with `shortLabel` for the mobile tab bar), auth guards.
- `components/common/` – `page-header` (screen title block), `empty-state`,
  `error-state`, `loaders` (`PageLoader`, `EventListSkeleton`), `pagination`,
  `slow-server-notice`, `text-field` (label + hint + error with ARIA wiring),
  `registration-status-badge`.
- Domain cards: `events/event-card`, `events/event-cover`,
  `events/event-status-badge`, `events/registration-panel`,
  `clubs/club-card`, `tickets/ticket-card`.
- `lib/format.ts` – all date/time output in Asia/Ho_Chi_Minh; do not call
  `toLocaleString` in a component.
- `lib/use-document-title.ts` – sets the browser tab title per screen.

States are uniform: loading = skeleton, empty = `EmptyState` with one action,
error = `ErrorState` with a retry button.

## 3. UIT-specific content

`frontend/src/config/school.ts` holds everything the school may rename: school
and app name, tagline, the `MSSV` / `Khoa` / `Lớp` / `Điểm rèn luyện` labels,
email domain and placeholder, footer line, and `semesterLabel()` which renders
`2026-1` as `Học kỳ 1 năm học 2026–2027`. Edit that file rather than the pages.
This is not an i18n system: only school-specific strings belong there.

## 4. Adding a screen

1. Create `frontend/src/pages/<name>-page.tsx`.
2. Start with `<PageHeader title="…" description="…" />` and call
   `useDocumentTitle("…")`.
3. Model the fetch as a local state union
   (`loading | ready | error`), then render `EventListSkeleton` (or a `Skeleton`
   block), `ErrorState` with `onRetry`, and `EmptyState` with one action.
4. Use `api()` from `lib/api.ts` and `messageForError()` for Vietnamese copy.
5. Register the route in `frontend/src/App.tsx` with `lazy()`; wrap it in
   `RequireAuth` / `RequireManager` when it is not public.
6. Add the entry to `NAV_ITEMS` only if it belongs in the main navigation
   (give it a `shortLabel`), and keep the 375px tab bar in mind.

## 5. Landing page

`frontend/src/pages/landing-page.tsx` is the public page at `/`; the app itself
starts at `/events`. It is a pure static screen: no API call, and its header
reads the stored token directly instead of waiting for `/auth/me`.
All its copy comes from `frontend/src/config/school.ts` (`tagline`, `name`,
`appName`, `labels`, `course`, `footer`) and the Swagger link from
`frontend/src/lib/api-docs.ts`.
