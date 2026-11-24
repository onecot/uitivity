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
