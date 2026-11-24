# Luma (lu.ma → luma.com) UI research

Public pages only, read-only: no login, no registration, no form submitted.
Method: real Chrome at 375 and 1280, DOM + `getComputedStyle` measurements,
clipped screenshots. 2026-11-24.

Tags: **[V]** verified in the DOM at the URL · **[R]** stated as page text ·
**[U]** unverified / not reachable signed out.

## 1. Anatomy

### 1.1 Discover — `https://luma.com/discover` [V]
53px static header (wordmark · live clock `5:06 PM GMT+7` · Discover Events ·
30px pill Sign In). Content column **788px** at x=246. h1 28/600 + one muted
description line. Sections: `h2` 20/600 with a right-aligned "View All →" pill;
the city name sits muted under the heading.

- Event list is a **2-column list, not a card grid**: row 398×104, radius 8,
  padding 12/8, 16px gap, **80×80** thumb left, then date 14/400 at 50% white →
  title 16/500 (1.2 lh, ellipsis) → venue 14 at 50%.
- Category tiles: 3 columns × 66px, radius 24, surface `rgba(255,255,255,.04)`,
  "Family" 16/500 + "543 Events" 13/400. Featured calendars: 48px logo rows +
  Follow. Local events: region pills, then a 4-column city grid.
- Mobile 375: event covers become a horizontal scroller with a "peek" at the
  right edge, categories 3-up scroll, cities 2-column.

### 1.2 City timeline (the events list) — `https://luma.com/ho-chi-minh-city` [V]
Photo hero: "What's Happening in" 20 + city **44/600**, live local time, 4-line
blurb, subscribe input + pill. Body = **740px timeline** (cards 608) + **260px
sidebar** at x=844, 40px gutter.

- Date headers are **sticky** (26px): rail dot, "Tomorrow **Wednesday**" (bold
  day word, muted weekday).
- Card ~608×110, radius 16, surface white 4%: time 14 muted → title 16/600 →
  host row (3 stacked 16px avatars) → pin + venue → attendee stack "+85" →
  status pill `Waitlist` (12/500, `rgb(118,173,255)`).
- Mobile: sticky 52px compact header (logo, city, Subscribe), 343px cards,
  thumb 80 right, date header inside a rounded pill.

### 1.3 Category page — `https://luma.com/tech` [V]
Split hero: h1 **44/600**, "3K Events · 89K Subscribers", blurb, email+Subscribe;
right 380px cover card radius 24. "Upcoming Major Events" = one container whose
group headers are **month chips** (colour dot + "November"), then rows of
48×48 thumb, title 16/600, "79 Events · 682 Subscribers" 14, right-aligned city
+ date range + arrow. "Popular Calendars": 3×298.66 grid, **16px gap**, radius
24, surface white 4%, padding 14.

### 1.4 Calendar page — `https://luma.com/calendar/cal-W0nfcIRFx5at6Ar` [V]
Luma's calendar is a timeline **plus a month picker**, not a full-month grid:
logo 96 radius 24, name 32/600, `Times in GMT+7 — 5:19 PM`, "Events" 20/600 with
three 30px icon buttons (calendar view, list view with the selected one filled
at radius 8, search), timeline 628 at left, 260 sidebar at right.

- Month card: `November` 20/600, `‹ ● ›` (both chevrons + today), weekday
  header 14 at 50%, **day cells 32.3×32.3**, numbers 14/500 mono, out-of-month
  at 50%, today in salmon, days with events carry a 2px dot under the number.
- `Upcoming | Past` segmented control: 33px tall, two 119px halves, 14/500,
  active on white 8%.
- Also: "+ Submit Event", RSS, "Add iCal Subscription" menu ("Add the event feed
  to your calendar app") [R], and "You have 0 events pending approval by the
  calendar admin" [R].

### 1.5 Event page — `https://luma.com/ddg8fwg9` [V]
928px content: left rail 330 (cover 330×330 radius 24, presented-by card,
Hosted By with 24px avatars, "90 Going" + avatar stack, Contact the Host /
Report Event text links, tag pills) and right column 566.

Right column order: "Featured in <city>" chip → **h1 48/600, 1.15 lh** → date
row with a **38×38 calendar badge** (`NOV` over `25`) + weekday 16/600 + time 14
muted → venue row (pin, name, city, external-link arrow) → **Registration card**
→ About → Location + 327px map. The cover is also a blurred page background on
desktop.

Registration card: radius 24, glass border, header strip "Registration" (14,
pad 7/15, radius 22 22 0 0, white 8%), body 14, then a **full-width 532×38**
primary button, radius 16, white bg, dark navy label, 16/500.

No sticky CTA and no fixed header at 375 [V] — the panel is simply placed above
the description, so it stays near the fold.

### 1.6 Registration states
- **Open** (`/ogynry50`) [V]: "Welcome! To join the event, please register
  below." + `Register`.
- **Full** (`/5gziy00e`) [V]: bold `Event Full` 16/500, one sentence "If you'd
  like, you can join the waitlist.", a paragraph of detail, then the same
  full-width button relabelled `Join Waitlist`. Panel tints with the event
  accent (measured warm brown here).
- **Register dialog** (clicked, not submitted) [V]: centred 380px `Your Info`
  22/600 over a dimmed page; `Name *` and `Email *` (label 14/500 at 79% white;
  input **38px, radius 8**, white 8%, 16px text); full-width 38px submit tinted
  by the accent. Two fields, no account needed.
- **Sold out / approval required / almost full / ended** [U]: not reachable.

### 1.7 Search — city page → Search [V]
Full-screen overlay: dim scrim, one centred `Search for events…` input (~700px
wide, ~40px tall, no border, ~22px text), page behind dimmed to ~40%, confirm
button at the bottom. Result and filter state [U].

## 2. Measured tokens (1280 unless noted) [V]

| Thing | Value |
| --- | --- |
| Content width | Discover 788 · event, calendar, category **928** (x=176–1104) · timeline 740 + 260 sidebar, 40 gutter |
| Header | 53px static, transparent, no shadow; 52px sticky on the city page mobile |
| Type | h1 28 (discover, mobile event) · 32 (calendar) · 44 (category) · 48 (event, 1.15) · h2 20/600 · card title 16/500–600 · body 16 · meta 14 · pill 12 |
| Text colours | `#fff` · `rgba(255,255,255,.79)` body · `.5` meta |
| Surfaces | cards `rgba(255,255,255,.04)`, controls and active `,.08` |
| Radii | 8 rows/inputs · 16 buttons and medium cards · 22–24 panels, covers, tiles · 15–19 pills |
| Buttons | small 30 (pad 7/10, 14/500) · medium 38 (pad 10/14, 16/500, full-width in panels) |
| Inputs | 38px, radius 8 (form) / 19 (subscribe), white 8%, 16px |
| Grids | category 3×298.66 +16 · discover rows 2×398 +24 column gap · day cell 32.3 |
| Motion | hovering a timeline row/card changed **nothing** measurable (bg, transform, shadow, border identical); only the inner text link recolours |
| Focus | visible ring `2px auto rgb(224,238,255)`, offset .5px |
| Theme | always `html.theme-root.dark` signed out; `.theme-root.light` rules exist in CSS but no anonymous switch → dark-first [V], light theme [U] |
| Mobile 375 | 16px margins · list card 343 · covers 343×343 (event) / 80×80 (list) · h1 28 (event) / 22 (discover) · day 32 |

## 3. Patterns worth adopting

| # | Pattern | Priority | Where |
| --- | --- | --- | --- |
| 1 | Timeline with **sticky date headers** ("Tomorrow Wednesday", "Nov 29 Sunday") on a dot rail — no empty weeks | P0 | `components/calendar/calendar-view.tsx` list mode |
| 2 | **Mini-month sidebar**: 32px cells, muted out-of-month days, dot under days with events, tinted today, synced to the list | P0 | new `components/calendar/mini-month.tsx` beside `/events` |
| 3 | **38×38 date badge** (`NOV` / `25`) above the date block | P0 | `event-detail-page.tsx` meta |
| 4 | Registration panel as **headline + one sentence + one full-width action** | P0 | `events/registration-panel.tsx` (Hết chỗ / Vào danh sách chờ) |
| 5 | Status pill on the list card (`Waitlist` 12/500) | P1 | `events/event-card.tsx` |
| 6 | Segmented `Upcoming / Past` and 30–33px `list / calendar` icon toggle, active = white 8% | P1 | `events-page.tsx` view switch |
| 7 | Explicit timezone line `Times in GMT+7 — 5:19 PM` | P1 | `/events` and event header, via `lib/format.ts` |
| 8 | Month **chip** group headers inside one container | P2 | `manage-events-page.tsx` |
| 9 | 2-field guest dialog (`Name *`, `Email *`) layout for quick registration | P2 | `register-page.tsx` / registration dialog |
| 10 | Thumbnail-led 2-column list rows (80px cover, 3 lines) | P2 | `/events` list mode |

Keep our tokens (12/8/6 radii, Be Vietnam Pro, brand blue, 17/15/13/11 type).
Luma's 24px pill radii and 48px titles are its brand, not a requirement.

## 4. Patterns to avoid

- Copying the near-black glass look + per-event accent tinting; our `.dark`
  tokens already define the surfaces.
- Tinting the primary button with the event accent (the measured `#5b675b`
  submit is a real contrast risk). Keep `--color-primary`.
- Hover-less rows, blurred-cover page backgrounds (an extra full-page decode),
  and a full-screen search that hides filters until you type.
- 24px radius everywhere — fine at Luma's density, muddy for admin tables.
- Their bundle size and infinite-scroll months; our `?view=calendar&month=`
  URL is already more shareable.

## 5. What we can build this week

1. Sticky date headers + month chips on the `/events` list (1, 8) — CSS only.
2. Mini-month sidebar wired to the existing `month` param (2), reusing
   `lib/calendar.ts`.
3. Date badge in the event hero, status pill on `event-card` (3, 5).
4. `registration-panel.tsx` → headline + sentence + one button, with a disabled
   "Đã kết thúc" variant (4).
5. One-line timezone note from `lib/format.ts` (7).

## 6. Screenshots (`docs/research/luma-shots/`)

| File | Shows |
| --- | --- |
| `discover-1280.jpg` | 2-column list rows, category tiles, 788px column |
| `discover-375.jpg` | region pills, 3-up category scroller, city grid |
| `city-1280.jpg` | sticky date headers, 608px cards, 260px sidebar |
| `city-375.jpg` | mobile timeline, sticky city header, Waitlist pill |
| `category-1280.jpg` | hero, month-chip rows, 3-column grid |
| `calendar-1280.jpg` | calendar page: list + mini month + Upcoming/Past |
| `calendar-monthview-1280.jpg` | mini month close-up: dots, today, toggles |
| `event-1280.jpg` | 330 cover rail, 566 content, registration card |
| `event-375.jpg` | full-bleed cover, register card above the fold |
| `event-375-scrolled.jpg` | scrolled: no sticky CTA, static header |
| `event-waitlist-1280.jpg` | "Event Full" + "Join Waitlist" |
| `register-flow-1280.jpg` | Name/Email dialog, 380px |
| `search-1280.jpg` | single centred search input over a dimmed page |

## 7. Not determined

- Sold out, approval-required, almost-full and ended states.
- Light theme appearance (CSS exists, no anonymous switch).
- Mini-month chevron behaviour and whether results/search filters match this
  layout — the automation tab was closed mid-run.
