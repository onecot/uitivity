# UITivity UI spec (current)

The single reference for building a new screen or feature without drifting from
the product. Tokens come from `frontend/src/index.css`; controls from
`frontend/src/components/ui`; the decision history is in
`docs/plans/control-system.md` and `docs/plans/site-redesign.md`.

If a rule here and the code disagree, the code wins — and this file is wrong and
should be fixed in the same pull request.

## 1. Principles

1. **One surface per screen.** Sections are open and separated by a hairline
   (`border-t border-border`) or whitespace. Boxes are for objects you click
   (event, club, ticket) or things that float (dialog, dropdown, toast).
2. **Borders, not shadows.** Only floating surfaces carry a shadow.
3. **Type and space do the work**, not containers. No nested cards, no bento
   grids of tinted panels.
4. **One primary action per screen.** Everything else is secondary or ghost.
5. **Quiet motion.** Only the primary CTA animates; the OS reduced-motion
   preference disables all decoration.
6. **Vietnamese copy, sentence case.** Labels are English only inside code.

## 2. Tokens (`index.css`)

### Colour

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `background` | `#f7f8fa` | `#0b0f17` | page |
| `card` | `#ffffff` | `#121826` | object cards, dialogs, dropdowns, toasts, inputs |
| `foreground` | `#101828` | `#e6e9ef` | body text, headings |
| `muted-foreground` | `#667085` | `#9aa4b2` | meta, labels |
| `muted` | `#f2f4f7` | `#1a2030` | hover fill, segmented track |
| `border` | `#eaecf0` | `#232a3a` | hairlines, card edges |
| `input` / `strong` | `#d0d5dd` / `#98a2b3` | `#2c3446` / `#667085` | field border / field hover |
| `primary` / `primary-hover` | `#155eef` / `#0f4ac4` | `#6f9bff` / `#8bb0ff` | links, CTA, active tab |
| `primary-soft` | `#eff4ff` | `#1b2a4a` | active chip, active nav, soft icon tile |
| `destructive` / `-hover` / `-soft` | `#d92d20` / `#b42318` / `#fef3f2` | `#f97066` / `#ff8f87` / `#3b1c1c` | cancel, errors |
| `success` / `-soft` | `#067647` / `#ecfdf3` | `#47cd89` / `#10301f` | registered, seats left |
| `warning` / `-soft` | `#b54708` / `#fffaeb` | `#fdb022` / `#33260f` | waitlist, draft |
| `cover-1..4` | tint pairs | tint pairs | fallback event covers |
| `qr-ink` / `qr-paper` | always black / white | same | QR ticket only |

Never write a hex value in a component. Add a token if a new colour is needed.

### Radius

| Token | Value | Use |
| --- | --- | --- |
| `rounded-full` | pill | chips, badges, status marks, icon buttons, search, avatars |
| `rounded-card` | 12px | cards, dialogs, dropdown panels, toasts, camera viewport |
| `rounded-control` | 8px | buttons, inputs, selects, list hit areas |
| `rounded-chip` | 6px | dropdown items, kbd, inline micro-tags |

### Type

| Role | Class |
| --- | --- |
| Page title | `text-2xl sm:text-3xl font-semibold tracking-tight` (h1 is Inter bold globally) |
| Landing hero | `text-[2.6rem] sm:text-6xl font-semibold leading-[1.05]` |
| Section heading | `text-base font-semibold tracking-tight` or the caption label below |
| Caption label / eyebrow | `text-caption font-semibold uppercase tracking-[0.18em]` (+ `text-primary` or `text-muted-foreground`) |
| Body | `text-body` (15px) or `text-sm` (14px) for UI text |
| Meta | `text-meta` (13px) |
| Caption | `text-caption` (11px) |

Body copy uses SF Pro; `h1–h3` use Inter bold through the global rule. Do not
set a heading weight utility that fights it.

## 3. Spacing and rhythm

- Page shell: `mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 sm:pt-8 md:pb-16`.
- Reading pages narrow themselves: `max-w-4xl` (points) or `max-w-2xl`
  (settings, auth card).
- Stack gaps: `space-y-6` between page blocks, `space-y-8` for looser pages,
  `space-y-10` between big sections.
- Section separation: `border-t border-border pt-5` (or `pt-6`).
- Row rhythm: `py-3` dense lists, `py-4` event rows, `py-5` grouped objects.
- List shell: `divide-y divide-border border-y border-border`.

## 4. Page archetypes

**Browse page (events, clubs, tickets, points, topics).** PageHeader →
toolbar (tabs left, icons right, `border-b pb-3`) → hairline list or card grid →
optional 280px rail (`lg:grid-cols-[minmax(0,1fr)_280px]`). A `PageBackdrop
variant="dots"` sits behind the page.

**Detail page (event, club).** Back link → cover/hero → title + chips → two
columns `lg:grid-cols-[minmax(0,1fr)_320-340px]`, article left (hairline fact
grid, description, sections) and a sticky aside (`top-24 space-y-8`) with the
single CTA, calendar and organiser. Mobile repeats the CTA in a fixed bar above
the tab bar.

**Auth (login, register).** `AuthShell`: fixed full-viewport ASCII field, copy
left on desktop, one plain `bg-card` card (max-w-md) with the form. Content
starts near the top, never vertically centred.

**Landing.** Hero grid `lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]` with
the headline, lede, primary CTA, stats and the "Gần nhất" aside; then hairline
programme list; then faculties/topics.

**Admin.** Numbered rail (`LineSidebar` + a focusable link list for keyboard)
and open content: heading, underline filter tabs, hairline tables, inline
actions. No card wrapping the content.

**Error / empty page.** `PageBackdrop variant="ascii"` on 404; centred copy,
one action.

## 5. Components

### Button (`ui/button.tsx`)

| Variant | Rest | Hover |
| --- | --- | --- |
| `default` | `bg-primary text-primary-foreground` | `bg-primary-hover` |
| `secondary` | `border border-border bg-card` | `border-strong bg-muted` |
| `ghost` | `text-muted-foreground` | `bg-muted text-foreground` |
| `destructive` | `bg-destructive text-white` | `bg-destructive-hover` |
| `destructive-ghost` | `text-destructive` | `bg-destructive-soft` |

Sizes: default `h-9 px-3`; `sm` `h-8 px-2.5` (table rows only); `lg` `h-11 px-4`
(one full-width mobile submit); `icon` `size-9 rounded-full`.
Never add shadows, lifts or `active:scale`. One primary per screen.

The **primary CTA** is React Bits `StarBorder` with the theme palette,
`radius 8`, `thickness 1`, `glow 0.35`, `hover="brighten"`; it is the only
animated element and keeps its ~42px height.

### Fields

`Input` and `SelectTrigger`: `h-9 rounded-control border border-input bg-card
px-3 text-sm`, hover `border-strong`, focus `border-primary ring-2
ring-primary/20`. Labels: `text-sm font-medium`, hint `text-xs`, error
`text-xs text-destructive` (`common/text-field.tsx` wires ARIA). Dropdown
panels: `rounded-card border bg-card p-1 shadow-lg`, items `h-9 rounded-chip`.

`GlideSelect` (React Bits) mirrors the same 36px control for filters.

### Chips, tabs, search

- Chip: `inline-flex min-h-8 items-center rounded-full border px-2.5 text-meta`;
  active `border-primary/40 bg-primary-soft font-medium text-primary`.
- Tabs: `ui/text-tabs` — underline, `min-h-11`, active `border-primary
  text-foreground`. One tab group per toolbar.
- Search: `common/search-toggle` — 36px circle that grows into a pill with the
  icon inside; Escape/click clears and folds it.

### Badges and status

`Badge` variants `neutral | primary | success | warning | destructive |
outline`, pill, 12px text. Registration/check-in states use React Bits
`StatusMark`. Status colours: registered = success, waitlist = warning,
cancelled/ended = neutral, destructive only for real errors.

### Surfaces

- Object card: `rounded-card border border-border bg-card p-4` (events), no
  shadow, hover changes border/colour only.
- Soft surface (grid of clubs): `Card` = `rounded-card bg-card p-5`.
- Empty/error: open block `border-t border-border py-12/14`, icon in a 44px
  soft circle, title 16, description 14 muted, one action.
- Dialog: `max-w-md rounded-card border bg-card p-6 shadow-xl`, close 36 circle.
- Toast: card surface, 12px radius, top-right below the header.
- Tooltip: 8px radius, theme surface, icons only.
- Skeleton: `bg-muted` blocks; mirror the final layout.

Never nest a card inside a card. A card inside a dialog is not a card — use a
hairline block (`border-t pt-3`).

### Backdrops

`layout/page-backdrop.tsx`: `dots` (two-pixel DotGrid, muted, 22% opacity, no
click shock) on browse pages; `ascii` (GradientASCII, low opacity) on auth and
404. Always `pointer-events-none fixed inset-0 -z-10`. Admin, manage, scan,
detail and forms stay plain.

## 6. ReactBits components (priority)

React Bits is vendored TS-TW source under `components/reactbits/`, not an npm
package. Every vendored component has one job; use it before writing a new
interaction, and never import a new one casually.

### Decision order

1. **Project wrapper** in `components/ui` (`Button`, `Input`, `Badge`,
   `TextTabs`, `Check`, `Switch`, `Tooltip`, `Toast`, `Dialog`…) — palette and
   size already correct.
2. **Vendored React Bits**, through its wrapper when one exists, for the
   interactions listed below.
3. **Radix primitive** (`Select`, `Dialog`) where focus and form semantics
   matter more than the effect.
4. **Native markup with tokens** only when none of the above fits.
5. A **new React Bits component** needs: vendoring the TS-TW build, a wrapper in
   `components/ui` that owns palette/size via `useControlTheme`, a row in the
   table below, and a note in the PR.

Never use React Bits Pro source (licence) and never import a component listed as
removed. AI Canvas components are available through a global MCP but are **not**
part of this product's design system; adding them needs a team decision, not an
agent decision.

### Inventory and when to use it

| Component | Wrapper / entry | Use it for | Priority | Rules |
| --- | --- | --- | --- | --- |
| `StarBorder` | direct | the one primary CTA per screen | **must** | `radius 8`, `thickness 1`, `glow 0.35`, `hover="brighten"`; the only animated element |
| `TearTicket` | direct | QR ticket in `/tickets` and the ticket dialog | **must** | 560×320 desktop / 343×392 mobile with 108px stub |
| `StatusMark` | `ui/status-mark` | registration/check-in status | **must** | pairs with `Badge`; never invent a new status dot |
| `SwipeToast` | `ui/toast` | every toast | **must** | 12px surface, top-right under the header |
| `LatticeLoader` | `ui/lattice` | boot/session loader only | **must** | not for content loading; use skeletons there |
| `WarmTooltip` | `ui/tooltip` | icon-only controls | high | never for text that can be visible |
| `CountUp` | `ui/counter` | headline numbers (landing stats, points total) | high | not for table cells or every list number |
| `GlideSelect` | `ui/glide-select` | filter selects in a toolbar/rail | high | forms keep Radix `Select` for semantics |
| `GradientASCII` | direct | landing hero, auth backdrop, 404 | high | never behind dense content or tables |
| `DotGrid` | `layout/page-backdrop` | `dots` texture on browse pages | high | 22% opacity, no click shock, `pointer-events-none` |
| `SpringCheck` | `ui/check` | checkbox rows in forms | medium | not for filters; filters are chips |
| `SquishSwitch` | `ui/switch` | on/off settings | medium | one per setting row |
| `JellyRadio` | `ui/radio-chips` | small value pickers (semester) | medium | not for navigation or list filters |
| `LineSidebar` | direct | admin rail only | medium | keep the focusable link list beside it |
| `RubberSegment` | none | the `/labs/ui` component lab only | **low / lab** | list filters use `TextTabs`; do not use for navigation |

### Removed — do not reintroduce without an ADR

- `PillNav` — header uses plain links split by nothing, active in primary.
- `BorderGlow` — dialogs use the standard `bg-card` + border surface.
- `GlassSurface` — auth uses a plain card; the ASCII field stays behind it.
- `ui/segment` (RubberSegment wrapper) — every filter uses `TextTabs`.

### Priority ladder for a new feature

Ask in this order: *does a wrapper already do this? → does a vendored component
do this? → does Radix do this with correct focus? → can tokens plus native
markup do this?* If the answer needs a visually new interaction, prefer adapting
parameters of an existing component over adding another one.


## 7. States and interaction

| State | Rule |
| --- | --- |
| Hover | colour or border change only; no transform, no shadow |
| Focus | 2px `primary/40` ring + primary border; never remove |
| Disabled | `opacity-50`, `pointer-events-none`, cursor `not-allowed` |
| Loading | skeleton matching the final layout, not a spinner in content |
| Empty | title + one sentence explaining what to do + one action |
| Error | `ErrorState` with the Vietnamese message and a retry |
| Active nav | primary colour text, semibold; no pill background on desktop |
| Selected chip/tab | as defined above; one selected value per group |

Cursor: pointer for every enabled button, `[role=button]`, `summary` and
`label[for]`.

## 8. Content rules

- Sentence case. Only eyebrows and table labels are uppercase.
- Dates `dd/mm/yyyy · HH:mm`; time ranges `HH:mm – HH:mm`; always add
  "Giờ Việt Nam (GMT+7)" on a detail page.
- Seats: "Còn 12 chỗ", "Hết chỗ", "12/40 đã đăng ký · 5 người chờ". Never show a
  seat state for an event that has ended.
- Empty-state copy names the cause and the next step, not "Không có dữ liệu".
- Links to external sources say where they go: "Xem trên forum.uit.edu.vn".

## 9. New feature checklist

Copy this into the pull request:

- [ ] Reuses `PageHeader`, `Button`, `Input`, `Badge`, `TextTabs`,
      `SearchToggle`, `EmptyState`, `ErrorState` before writing a new element.
- [ ] No new hex value, radius or font size outside the tokens.
- [ ] Sections separated by a hairline, not a new card.
- [ ] One primary CTA; every other action is secondary/ghost.
- [ ] Loading, empty and error states written, in Vietnamese.
- [ ] Works at 375px and 1280px, light and dark, keyboard focus visible.
- [ ] Amount of motion respects `prefers-reduced-motion` (no new animation
      besides the primary CTA).
- [ ] If the feature needs a motion or visual pattern, section 6 was checked
      before writing CSS, and any new vendored component got a row there.
- [ ] Lists truncate or clamp titles so a long string cannot widen a column
      (`min-w-0` on grid/flex children).
- [ ] If it adds a data field: Swagger, `types/api.ts`, and the docs updated.
- [ ] Screenshot taken in both themes before handing over.

## 10. File map

| Need | File |
| --- | --- |
| Tokens, fonts, focus, motion | `frontend/src/index.css` |
| Button / field / badge / card / dialog / toast | `frontend/src/components/ui/*` |
| Page title, empty, error, skeleton, pagination | `frontend/src/components/common/*` |
| Header, mobile bar, page backdrop, auth shell | `frontend/src/components/layout/*`, `components/auth/*` |
| Event/ticket/club pieces | `components/events/*`, `components/tickets/*`, `components/clubs/*` |
| Page shell width/padding | `components/layout/app-layout.tsx` |
| Theme palette for React Bits | `lib/use-control-theme.ts` |
| Dates, points, seats copy | `lib/format.ts` |

## 11. Known exceptions (accepted, do not copy blindly)

- Admin/manage row actions use `size="sm"` (32px) inside dense tables.
- `StarBorder` is ~42px tall; it is the one emphasised action.
- The QR ticket keeps pure black/white (`qr-ink`/`qr-paper`) regardless of theme.
- The visual component lab at `/labs/ui` is developer-only and may use raw
  examples of vendored components.
