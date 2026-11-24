# Site-wide UI redesign (branch `feat/reactbits`)

Direction chosen: **A — campus editorial**. The landing already follows it. This
plan brings every screen to the same language and redesigns layouts, not just
component styles.

## Language

- **Type**: Be Vietnam Pro. Eyebrow (11px uppercase, primary), large title
  (2xl/3xl, tight), body 15px, meta 13px.
- **Surface**: page `bg-background`; panels `bg-card` + `border-border` +
  `rounded-card`; one accent (primary), gradient only on the landing/auth hero.
- **Rhythm**: page shell `mx-auto w-full max-w-6xl px-4 sm:px-6`; sections
  separated by `border-t border-border py-8`; lists as **index rows** (number or
  date on the left, content in the middle, action on the right) rather than
  boxed cards everywhere.
- **Motion**: `StarBorder` for the one primary CTA per screen, `BorderGlow` for
  floating panels (dialogs, ticket, sticky registration), `GradientASCII` only
  behind landing/auth hero. Everything else is instant.
- **States**: every fetch has skeleton, empty (with action) and error (retry);
  mobile 375 first, light and dark.

## Shared components (owner: lead, frozen before agents start)

`Button`, `Dialog` (BorderGlow), `PageHeader` (+eyebrow), `EventCard`
(date chip + editorial body), `ClubCard` (logo + description + footer),
`Badge`, `Tabs`, `Input`, `EmptyState`, `ErrorState`, loaders, `SiteHeader`.

Agents may compose them but **do not edit** them; ask the lead for additions.

## Screens

### Discovery (agent A)
- **/events**: toolbar = view tabs + timeframe tabs + search + page size in one
  panel; topic chips below; grid 1/2/3; result count and pagination centred;
  calendar view keeps data logic, restyled as a framed month with agenda column.
- **/events/:id**: two-column editorial page. Left: cover, title, organiser,
  fact grid (time, place, deadline, points, seats), description. Right: sticky
  registration panel (BorderGlow) with primary `StarBorder` CTA, calendar links,
  organiser card; change banner stays above the grid. Mobile: CTA bar at bottom.

### Community (agent B)
- **/clubs**: short hero strip, search + "CLB của tôi" segmented control, grid of
  `ClubCard`; my pending request shown as a notice.
- **/clubs/:id**: banner with logo/name/status; two columns: about + upcoming
  events (index rows) + members; sticky join/manage panel.
- **/topics**: three panels (chủ đề / câu lạc bộ / khoa) as check rows with
  logos, count and follow toggle; header explains the notification bell.
- **/settings/notifications**: single settings panel with two grouped fieldsets,
  inline help text and sticky save bar on mobile.

### Student (agent C)
- **/tickets**: up to three groups (sắp diễn ra, danh sách chờ, đã huỷ/đã dùng).
  Upcoming ticket is a ticket stub: left event info, perforation line, right QR
  button; QR opens the dialog. No fake data.
- **/points**: summary panel (semester total, progress to next milestone),
  semester pills, ledger rows with date/event/points; empty state explains
  check-in.
- **/scan**: camera stage (dark, rounded), status chip, outcome panel with large
  success/error icon and attendee details, recent scans list. Camera logic
  untouched.

### Organizer (agent D)
- **/manage/events**: status tabs with counts, actions in a header row; rows
  grouped by stage (nháp, đã công bố, đã huỷ) as index rows with event date,
  registrations/waitlist/check-in numbers and compact actions; reschedule/cancel
  dialogs unchanged.
- **/manage/events/new|edit**: two-column form: left sections (thông tin, thời
  gian, chỗ ngồi, chủ đề), right sticky summary card (organiser, dates, capacity)
  + submit; validation and payload untouched.
- **/admin**: desktop two-column with a left section rail (sticky) and content
  panels; mobile segmented tabs. Clubs, departments, events, tags, users keep
  their actions; tables become rows with logos/avatars and clear status badges.

### Auth & misc (agent E)
- **/login**, **/register**: split layout — left panel with GradientASCII /
  editorial copy (hidden below 768), right form in a clean panel; links between
  the two; field errors inline.
- **404**, **/access-denied**: centred editorial page with one clear action.

## Rules for agents

- No backend, schema, API, Swagger or dependency changes.
- No git commits; the lead reviews and commits.
- Keep every fetch, handler, validation and route guard; this is a layout and
  presentation change. Text stays Vietnamese, files/comments English.
- Reuse tokens and shared components; add local subcomponents inside the page
  file. Do not edit shared components or another agent's files.
- Gate: `npx tsc -b --noEmit`; screenshots at 375 and 1280 in both themes;
  keyboard focus visible; no horizontal overflow.

## Events refresh after Luma research (2026-11-24)

`/events` drops the boxed filter toolbar and card grid: timeframe and view are
underline tabs, search and page size share one open row, topic filters are text
chips, and the list is a Luma-style timeline (sticky day heading, time gutter,
one row per event) with a 260px mini-month sidebar. The mini-month marks days
with events and opens the full month view. The calendar view keeps its grid but
loses card borders and tinted event blocks.

`/events/:id` loses the boxed facts grid and sidebar cards: facts are a hairline
two-column list with a GMT+7 line, the registration block is a heading, one line
and one full-width action, and calendar/organiser sections are separated by
rules instead of cards.

## Events page follows Luma (2026-11-24, second pass)

- No full calendar view any more; the calendar components are removed. The page
  is list-only with a 280px rail: mini-month, timeframe tabs, category check
  boxes (multi-select, OR), and a follow link.
- Empty search is an icon; pressing it expands the field and focuses it, Escape
  closes it. Card/list mode is a pair of icon buttons beside it, matching Luma.
- List mode is the narrow timeline (time gutter, no cover); card mode is a wide
  row with the cover on the right. Both keep the sticky day heading.
- Selecting a day in the mini-month filters the list; selecting a second day is
  not needed because one day at a time, and "Bỏ lọc ngày" clears it. Categories
  accept several values at once and show the union.

## Events toolbar polish (2026-11-24, third pass)

- Card, list and search moved out of the title block into the filter row, on the
  right where the event count used to be.
- Search is one control: the round icon box widens into an input with the icon
  inside it; the same icon closes it and clears the query. Escape does the same.
- Timeframe is only "Sắp diễn ra" / "Đã diễn ra"; no "Tất cả".
- Topics are inline text chips (multi-select, union) in the rail, with an
  "Xoá bộ lọc" that clears the topics only.
- All event counts are gone, including the per-day count in the timeline head.
- Picking a day in the mini-month overrides the timeframe, so that day shows
  every event; clearing the day returns to the active timeframe.

### Batched list (2026-11-24)

The timeline renders five day groups at first, then appends five more each time
the "Tải thêm sự kiện" sentinel reaches the viewport (IntersectionObserver, the
button is the keyboard path). Changing timeframe, date, topics or search resets
to the first batch. The data is still fetched once and sliced in memory.

## Header and topic chips (2026-11-24, fourth pass)

- The desktop header nav is plain links split by thin vertical rules: no pill
  surface, no hover fill, no glide animation. The current page is semibold
  foreground; the rest are muted. Links tighten to `px-2` between 768 and
  1024px so seven items still fit one row, and the account name hides until
  `lg` to keep that row from wrapping. The header uses `min-h-16` so a wrap
  can never overlap the page. `PillNav` and its wrapper are deleted.
- Topic chips carry a hairline border in both states, with `primary-soft` and
  a primary border when on, and no transition. The event detail page shows the
  same bordered chips and links each to `/events?tag=<slug>`, which now seeds
  that page's selected topics.

### System typeface and card default (2026-11-24)

The app font is now the OS UI face (`-apple-system` / `SF Pro Display` /
`SF Pro Text`, then Segoe UI, Roboto, `system-ui`). SF Pro cannot be
self-hosted, so Apple devices render it and other platforms use their own UI
font. The Google Fonts link and the Be Vietnam Pro request are gone, which also
removes the external font fetch. `/events` opens in card view.

## Consistent surfaces across the app (2026-11-24, fifth pass)

Rules now shared by every page and component:

- **One surface per screen.** Sections separate with a hairline (`border-t` /
  `border-b`) or whitespace. A card is only for an object you click (event,
  club, ticket) or a surface that floats (dialog, toast, dropdown, camera
  viewport, mobile action bar). No nested boxes, no dashed placeholders.
- **Nav**: no dividers, no pill background. Only the current page is
  semibold in the accent colour; everything else is muted.
- **Tabs**: `ui/text-tabs` underline control on `/events`, `/clubs`, `/admin`
  and `/manage`. `Segment` is deleted; `RadioChips` stays for the semester
  picker on `/points` and `Check` for the tag picker in the event form.
- **Search**: `common/search-toggle`, one icon that grows into its own input,
  used on `/events` and `/clubs`, with Enter to commit on server-paged lists.
- **States**: `EmptyState` and `ErrorState` are open blocks with a top rule, a
  soft icon tile, plain text and at most one action.
- **Cards**: `Card` has no frame; `event-card`, `club-card` and `ticket-card`
  lost their shadows and hover lift, keeping a hairline border only.
- **Auth**: login/register are two open columns; the art panel keeps its soft
  tint, the form has no outer card.
- **Club page**: the header keeps the tinted panel; "Tham gia" is an open
  section with a rule, not a glow box.
- **Admin**: rail + open content; status filters use the underline tabs.

## Admin tables, floating surfaces, camera, headings (2026-11-24, sixth pass)

- **Admin**: every "add" form is an open block under a small label instead of a
  tinted box. The topic table reads as text (name, `/slug · n sự kiện`, Sửa,
  Xoá) and only becomes an input while a row is being edited, with Lưu/Huỷ.
  Lists stay hairline-separated with the name left and the action right.
- **Dialog**: one floating surface — `bg-card`, `border`, `rounded-card`,
  `shadow-xl`; the rainbow `BorderGlow` frame is gone and the vendor copy with
  it. Close target is 44px.
- **Toast**: card surface with a hairline and the same 12px radius.
- **Tooltip**: hairline plus a light shadow so it separates from both themes.
- **Camera**: the scan viewport is a rounded dark surface with a hairline ring,
  four corner brackets instead of a dashed square, and the hint text sits under
  it rather than inside a bordered footer.
- **Type**: headings (`h1`–`h3`) use Inter bold through `--font-heading`; body
  copy stays SF Pro. The rule sits outside `@layer` so per-component
  `font-semibold` cannot soften a heading. Inter is fetched from Google Fonts
  and falls back to the system face offline.
- **Cursor**: every enabled button, `[role="button"]`, `summary` and `label[for]`
  shows `cursor: pointer`; disabled controls show `not-allowed`.

### Control system applied (2026-11-24, seventh pass)

`docs/plans/control-system.md` now owns the radius, size, colour and state
rules. Applied in code:

- `Button`: 36px default (`h-9 px-3`), `sm` 32px, `lg` 44px, `icon` 36px
  **circular**; primary uses a new `primary-hover` token; secondary is border +
  `bg-card` with a `strong` border on hover; `destructive-ghost` replaces the
  ad-hoc red text classes; no shadow, no press transform.
- `Input` and `Select`: 36px, radius 8, border `input`, hover border `strong`,
  focus ring unchanged. Dropdown panels are 12px surfaces.
- `GlideSelect`: forced to the 36px control height with the 8px inner radius,
  so filters line up with fields.
- Dialog close is a 36px circle.
- The square frames around the header icons were the `WarmTooltip` trigger
  carrying a border and shadow; the tooltip wrapper no longer styles the
  trigger, so the theme and bell buttons render as plain circles.
- Admin/manage row actions dropped their 40px overrides and use the standard
  32px `sm` size.

## Events are all managed (2026-11-24, eighth pass)

The LISTED concept is retired in the product surface: every event is created and
run inside UITivity, so the page no longer branches on `listing_type`, and the
"Bài đăng gốc" badges, the link-out registration panel and the source-only facts
are gone. The original announcement stays as a "Thông tin chi tiết" fact that
links to the page the data was taken from, the description section is called
"Nội dung sự kiện", and the organiser card labels the external-partner unit as
"Đối tác".

Data was converted first, so registration, QR tickets, check-in, capacity and
waitlists apply to every row. The importer and the column remain for provenance,
but no screen treats an event as a link-out any more.

`/events` gained an "Đơn vị tổ chức" select under the topic chips; picking a day
in the mini-month unpresses both timeframe tabs, and pressing a timeframe tab
clears the picked day.

## Auth screens: full-bleed ASCII and a glass panel (2026-11-24, ninth pass)

`/login` and `/register` share `components/auth/auth-shell.tsx`: the
`GradientASCII` field now fills the whole main area (the page cancels the layout
padding), the copy sits directly on it, and the form lives in one panel.

The panel is the free ReactBits **GlassSurface** (vendored TS-TW build) behind
`ui/glass-panel`, which owns the parameters: radius 20, edge refraction, 42%
tint. A `background/70` scrim inside the panel keeps labels and muted text
readable in both themes, because refraction alone was too transparent in dark
mode. Chrome renders the SVG displacement path; Safari and Firefox fall back to
the component's frosted CSS path.

Desktop keeps the two-column split (copy left, panel right, 430px); mobile shows
the panel alone over the background.

## Full-page auth backdrop and page textures (2026-11-24, tenth pass)

The auth ASCII layer is `fixed inset-0`, so it covers the whole viewport —
behind the translucent header and the footer — instead of stopping at the main
column. The shell no longer needs negative margins.

`components/layout/page-backdrop.tsx` adds texture to the browsing screens:

- `dots` (ReactBits **DotGrid**, vendored TS-TW build): two-pixel dots at 22px,
  muted colour, 0.22–0.28 opacity, radial mask towards the bottom, no click
  shock. The layer is `pointer-events-none`, so the springy reaction comes from
  the component's window listener and never blocks a control. Used on `/events`,
  `/clubs`, `/tickets`, `/points` and `/topics`.
- `ascii` (GradientASCII): a soft field behind `/not-found`, at lower speed and
  glyph opacity than the landing so the copy stays readable.

Admin, manage, scan, event detail and forms stay plain: dense tables and inputs
do not need movement behind them. `DotField` exists on ReactBits but is a second
WebGL shader; it is not vendored until a screen needs that lens effect.

### Auth card back to plain (2026-11-24)

The glass panel was removed after review: the auth field is lighter (glyph
opacity 0.10–0.16, glow 0.12–0.22, a 75–95% background wash), the copy and the
form start near the top instead of being vertically centred, and the form sits
in the standard `bg-card` + hairline card. `ui/glass-panel` and the vendored
`GlassSurface` are deleted accordingly.
