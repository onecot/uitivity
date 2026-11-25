# Replacing custom UI with React Bits

Branch `feat/reactbits`. Research date 2026-11-24. Source: reactbits.dev/llms.txt
(~200 free components), live registry and downloaded TS-TW sources.

## What React Bits is (and is not)

Five families: **Text Animations** (32), **Animations** (~31), **Components**
(45), **Micro** (37), **Backgrounds** (~66). Every component is copy-in code with
4 variants; we use `TS-TW`.

It is a **visual and motion library**, not a headless design system. There is no
input, table, pagination, modal primitive or form validation. Many Micro
components *are* accessible controls, checked from source:

| Component | Semantics | Keyboard |
|---|---|---|
| `RubberSegment` | `radiogroup` + `radio` | arrows, roving tabindex |
| `GlideSelect` | `combobox` + `listbox` + `aria-activedescendant` | arrows/enter/esc |
| `SpringCheck` | `checkbox` | space |
| `JellyRadio` | `radiogroup` + `radio` | arrows |
| `SquishSwitch` | `switch` | space |
| `SlideCommit` | `role=slider` | arrows |
| `AnimatedList` | `listbox` + `option` | arrows, selection |
| `WarmTooltip` | `role=tooltip` | focus/hover |
| `PillNav` | nav links | tab + enter |

So form and feedback controls can be replaced; **Radix Select, Tabs and Dialog
must stay underneath** where they own focus, portal or form semantics.

## Mapping: every custom component

| Custom (files) | RB candidate | Verdict |
|---|---|---|
| `ui/button` (21 files) | `StarBorder` (primary CTA), `SpecularButton` (glass secondary), `HoldButton` (destructive hold) | **Wrap**: keep base Button; one StarBorder CTA per screen (landing/auth/manage already use it). |
| `ui/dialog` (8) | none; `BorderGlow` panel | **Keep Radix + BorderGlow** (done). No RB modal exists. |
| `ui/card` (~all pages) | `SpotlightCard`, `PixelCard`, `TiltedCard` | **Wrap** event/club cards with SpotlightCard; keep Card base for panels. |
| `ui/input` (7), `common/text-field` | none useful (`CurvedInput` is an arc gimmick, `PromptBar` is an AI composer) | **Keep native inputs**; add `WarmTooltip` on icon buttons. |
| `ui/select` (5, Radix) | `GlideSelect` | **Split**: GlideSelect for toolbar filters and settings chips (page size, status, reminder hours); keep Radix Select inside event/admin forms. |
| `ui/tabs` (2, Radix) | `RubberSegment` | **Replace filter strips** (list/calendar, timeframe, admin) with RubberSegment; keep Radix where real tab panels are needed. |
| `ui/badge` (16), `registration-status-badge`, `event-status-badge` | `StatusMark` | **Hybrid**: StatusMark glyph + text label for DRAFT/PUBLISHED/CANCELLED/REGISTERED/WAITLISTED/CHECKED-IN. |
| `ui/toast` (14) | `SwipeToast` | **Skin**: keep ToastProvider behaviour, render with SwipeToast visuals + timer. |
| `ui/skeleton`, `loaders`, `slow-server-notice` | `LatticeLoader` | **Keep skeletons** for layout stability; LatticeLoader only as route-boot/"server waking" indicator. |
| `common/empty-state`, `error-state` | none | **Keep**; they are layout, not effects. |
| `common/pagination` | none | **Keep**. |
| `common/text-field` checkboxes / settings | `SpringCheck`, `SquishSwitch`, `JellyRadio`, `WakeSlider`, `ScrubField` | **Replace** the custom checkbox/switch/radio visuals on settings, event form topics and notification prefs. |
| `common/logo`, `page-header`, `site-header` | `PillNav`, `LineSidebar` | **Header nav → PillNav** (desktop), admin rail → LineSidebar; logo and page header stay. |
| `event-card`, `club-card` | `SpotlightCard` / `GlareHover` | **Wrap**, content untouched. |
| `events/registration-panel` | `StarBorder`, `SlideCommit`, `HoldButton` | **CTA → StarBorder**; keep dialogs and API flow; optional SlideCommit experiment behind a flag. |
| `events/add-to-calendar`, `event-cover`, `calendar/*` | `AnimatedContent` (month change) | **Keep layout**; optional entrance animation only. |
| `tickets/ticket-card`, tickets page stub | `TearTicket` | **Adopt** for the upcoming ticket, QR stays inside; add keyboard/tap fallback for tearing. |
| `layout/notification-bell` | `WarmTooltip`, `SwipeToast` | **Keep panel**; WarmTooltip on the bell, SwipeToast for "marked read". |
| `layout/theme-toggle` | `SquishSwitch` / `JellyRadio` | **Keep 3-state button** (RB controls are 2-state); optionally JellyRadio in a small popover. |
| `layout/app-layout`, bottom nav | none | **Keep**. |
| Points progress | `SloshGauge` | **Experiment**: liquid gauge instead of the bar; fallback bar if reduced motion. |
| Scan outcome | `StatusMark` | **Replace** the plain icon; keep camera logic. |
| Admin rows | `SwipeRow` (mobile) | **Optional** destructive swipe; keep the dialog path. |
| Hero/auth | `GradientASCII`, `StarBorder` | **Done**. |

## Components we will not adopt

Cursor trails (`BlobCursor`, `SwarmCursor`, `SplashCursor`), glitch/matrix text,
3D galleries (`CircularGallery`, `InfiniteMenu`), `Sound*` (201 sounds; one
optional notification chime later), Decay/Sticker/Holo cards for data panels.
They cost frames, confuse data reading, or fight the editorial direction.

## Dependencies

| Package | Needed by | Note |
|---|---|---|
| `motion` ^14 | RubberSegment, SpringCheck, JellyRadio, SquishSwitch, SlideCommit, CountUp, StatusMark, WarmTooltip, SwipeToast, TearTicket | one install |
| `@hugeicons/react` + `@hugeicons/core-free-icons` | GlideSelect, SpringCheck (tick), SwipeToast, SwipeRow, AnimatedList, BellToggle | approved by owner |
| `gsap` | none required for this plan | do not add |
| `ogl` / `three` | none required | do not add |

Vendored files: `frontend/src/components/reactbits/<Name>/<Name>.tsx`, imported
per route so Vite keeps them in the page chunk. Budget: +90 KB gzip total.

## Phases

**0 — Foundation.** Install `motion` + `@hugeicons/*`. Add a theme bridge
(`useDarkMode` → hex props), a `prefers-reduced-motion` guard and a
`components/reactbits/README` listing vendored files. Gate: build, 174 tests.

**1 — Controls.** Vendor `RubberSegment`, `GlideSelect`, `SpringCheck`,
`SquishSwitch`, `JellyRadio`, `WarmTooltip`. Replace filter strips on
`/events`, `/admin`, semester picker; replace checkboxes/toggles in settings,
event form topics and admin forms; add WarmTooltip to icon-only buttons. Keep
Radix Select inside validated forms. Gate: keyboard walk-through of each control,
aria roles checked, 375/1280.

**2 — Navigation and lists.** `PillNav` for desktop header, `LineSidebar` for
the admin rail; `AnimatedList` only for the admin suggestion list if it fits;
`SwipeRow` optional on mobile admin rows. Gate: active route, focus order,
bottom bar untouched.

**3 — Cards, tickets, feedback.** `SpotlightCard` around EventCard/ClubCard,
`TearTicket` for `/tickets`, `StatusMark` for event/registration states,
`SwipeToast` renderer, `LatticeLoader` on route boot, `SloshGauge` experiment on
points. Gate: QR scan still works, reduced-motion fallbacks, no CLS.

**4 — Cleanup.** Delete unused custom files (`ui/tabs` if fully replaced),
retire superseded classes, update `docs/ui-guide.md`, bundle report, screenshot
set light/dark at 375 and 1280.

## Risks

- RB controls are vendored, not a package: upgrades are manual.
- Some accept only hex colours; theme bridge must pass resolved values.
- Motion and icon packages add ~90 KB if adopted wholesale; keep imports per route.
- Replacing Radix Select in forms would lose validation-friendly semantics; we
  deliberately do not.
- React Bits is MIT + Commons Clause (no resale); fine for this project.

## Open questions

1. Replace **all** text badges with StatusMark glyph + label, or only event and
   registration statuses?
2. Is `SlideCommit` acceptable as the register action, or does a normal
   StarBorder button stay the only way (safer for keyboard and repeat use)?
3. `PillNav` replaces the current header links on desktop — keep the logo/brand
   block, or only the centre links?
4. `SloshGauge` for points: playful or out of place next to the ledger?
5. Mobile admin destructive actions via `SwipeRow` (with dialog fallback) — yes
   or no?

## Coverage check (what was read and what was not)

Read in full:
- `reactbits.dev/llms.txt` for all free families (Text 32, Animations 31,
  Components 45, Micro 37, Backgrounds 66) and the Pro summary.
- Dependency list + byte size for the 23 components this plan touches.
- Source and a11y roles/keyboard for the 10 controls we intend to replace
  (RubberSegment, GlideSelect, SpringCheck, JellyRadio, SquishSwitch,
  SlideCommit, AnimatedList, PillNav, WarmTooltip, StatusMark).
- Full source of the three already shipped (GradientASCII, StarBorder,
  BorderGlow) and of TearTicket.

Not read line by line (deliberately, not used):
- Backgrounds and text animations beyond GradientASCII.
- 3D/gallery/carousel family (`CircularGallery`, `InfiniteMenu`, `DomeGallery`,
  `FlyingPosters`, `FluidGlass`) and `Sound*` (201 entries).
- React Bits Pro (paid, 255 components + app UI blocks). It needs a separate
  licence and is not installable from this registry; no plan item depends on it.

Still unverified until a spike:
- Focus-return and Escape behaviour of GlideSelect/WarmTooltip inside our
  header/dialog stack.
- Reduced-motion handling per component (only LogoLoop/TearTicket/StatusMark
  were confirmed to respect it).
- Touch behaviour of TearTicket/SwipeRow on iOS (drag vs page scroll).
- Real bundle delta after `motion` + `@hugeicons/*`; target +90 KB gzip.
- Hard-coded colours in dark mode for each vendored component.

## Pre-flight additions (recommended before Phase 1)

1. **/lab/ui control gallery** (dev-only, deleted before release): vendor the six
   controls, render every state, test keyboard, 375 px, dark, reduced motion.
2. **Motion policy**: `MotionConfig reducedMotion="user"` at the root, canvas
   components paused when hidden, documented durations (150–300 ms feedback).
3. **Small extras to fold in**: `CountUp` for points/stat numbers, `GlareHover`
   on club cards (lighter than SpotlightCard), `GradualBlur` under the sticky
   header if it does not hurt contrast.
4. **Licence note** in the README: free library is MIT + Commons Clause; Pro is
   not needed and must not be suggested without a licence.

## Defaults for the open questions (unless the owner says otherwise)

1. StatusMark only for event and registration statuses; text badges elsewhere.
2. No SlideCommit for registration: one StarBorder CTA, no hold/drag gate.
3. PillNav replaces the desktop centre links; brand block and account controls stay.
4. SloshGauge stays an experiment behind the existing progress bar fallback.
5. SwipeRow is optional for admin mobile rows; the dialog remains the primary path.

## Spike results (/lab/ui, 2026-11-24)

Vendored and exercised: `RubberSegment`, `GlideSelect`, `SpringCheck`,
`SquishSwitch`, `JellyRadio`, `WarmTooltip`. Dev-only route; production build
contains no lab chunk.

| Check | Result |
|---|---|
| Roles | 2 radiogroups, 5 radios, 1 combobox, 1 checkbox, 1 switch present |
| RubberSegment | ArrowRight moves selection (`list → calendar`) |
| GlideSelect | Enter opens (5 options), ArrowDown moves the active option, Enter commits and closes, Escape closes and returns focus to the combobox |
| SpringCheck / SquishSwitch | Space toggles `aria-checked` |
| JellyRadio | ArrowRight moves the checked chip |
| WarmTooltip | appears on keyboard focus, Escape hides it |
| 375 px | no horizontal overflow, dark mode fine |
| Reduced motion | not verified yet (needs OS toggle); gate for Phase 1 |

Sizes: the six vendored files are 79.6 KB of source. `motion` is 1.1 MB
unpacked; `@hugeicons/core-free-icons` is a 148 MB icon package on disk but the
components import named icons only (`ArrowDown01Icon`, `Tick02Icon`), so the
bundled cost is a few KB and will be measured when Phase 1 lands in real pages.

### SpringCheck vs SquishSwitch (clarified)

- **SpringCheck** is a *checkbox row*: spring-filled box, drawn tick and a
  strike-through label. It means "this item is done", so it fits task lists and
  multi-select where crossing out reads correctly. Set `strike="none"` when the
  row is a preference, not a completion.
- **SquishSwitch** is an *on/off switch*: the thumb stretches with speed and
  squashes at the end. Use it for settings that apply immediately (turn a
  notification type on or off). It announces as `switch`, not `checkbox`.

Sizes: SquishSwitch at 52 × 30 (radius 15) with its built-in `after:-inset-2`
extending the touch area to 46 px; JellyRadio at `size="sm"` with
`swell={0.12}`, `barge={4}` and a 44 px minimum on each button.

Decision: notification and admin settings use **SquishSwitch**; SpringCheck is
reserved for checklist-style rows, or for topic multi-select with
`strike="none"`. The lab page previously passed the border colour as the label
colour (invisible label) and stacked two inline-flex controls on one line; both
are fixed.


## Phase 1 applied (2026-11-24)

Wrappers now own the palette and sizes so pages cannot drift:
`ui/segment` (44px, radius 8), `ui/glide-select` (lg 44px, ring border),
`ui/switch` (52×30), `ui/check` (20px box, 44px row, `strike="none"` default),
`ui/radio-chips` (sm, 12% swell, 44px hit), `ui/tooltip`.

Screens using them: `/events` (view + timeframe Segment, page-size GlideSelect),
`/clubs` (scope Segment), `/settings/notifications` (two GlideSelect fields and
two Switches), `/points` (semester RadioChips), event form (topic Check rows,
max three still enforced), header bell and theme button (Tooltip).

Removed: `ui/tabs.tsx` and `@radix-ui/react-tabs` (the two tab strips were the
only users). Radix Select stays in the event form; Dialog stays on Radix +
BorderGlow.

Verified: typecheck, build, 174 tests; keyboard arrows on segments and chips,
Space on check/switch, GlideSelect open/commit/Escape with focus return, 375px
without overflow, dark mode on events/settings.

## Phase 2/3 applied (2026-11-24)

- Header desktop links use `PillNav`; mobile header/bottom bar unchanged. `PageLoader` uses `Lattice`.
- Tickets: upcoming ticket is `TearTicket` (560×320 desktop, 343×392 with 108px stub on mobile). QR dialog and payload unchanged and verified.
- Toasts render with `SwipeToast`; provider API, duration and variants unchanged.
- Event and registration badges render `StatusMark`; `/scan` outcome uses a 44px mark.
- Admin rail uses `LineSidebar`; because it is pointer-only, a focusable link list sits behind it and appears on keyboard focus, hiding the decorative rail. `/manage/events` uses event status marks.
- `/points` uses `Counter` and keeps the hairline progress bar; `SloshGauge` was tried and rejected (a 6% fill reads as an empty box). `/landing` stats use `Counter`.
- Vendor cleanup: removed unused `GradualBlur`, `GlareHover`, `SpotlightCard`, `SwipeRow`, `SloshGauge`.

Research companions: `docs/research/reactbits-pro.md` (Pro catalogue, licence risk, free gaps) and `docs/research/luma-ui.md` (Luma patterns and measured tokens).
