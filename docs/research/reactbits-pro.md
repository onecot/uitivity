# React Bits Pro: what is left beyond the free set, and what UITivity can use

Research date: 2026-11-24 · branch `feat/reactbits` · read-only, no installs, no logins.
Confidence tags: **verified** (I fetched it and it says so) · **reported** (vendor claim only) · **unverified**.

## 1. Free vs Pro, as the sources state it

| | Free (`reactbits.dev`) | Pro (`pro.reactbits.dev`) |
|---|---|---|
| Content | 217 items: Text 33, Animations 38, Components 48, Micro 34, Backgrounds 64 (counted from the bullet lists in <https://www.reactbits.dev/llms.txt>) — **verified** | 255 components · 400 blocks / 31 categories · 300 app-UI / 38 categories · 18 templates · 35 agent-kit items (`manifest.counts`, `generatedAt 2026-11-13`) — **verified** |
| Licence | "MIT + Commons Clause v1.0": use in any app, may not sell/redistribute the components themselves; keep the notice (<https://raw.githubusercontent.com/DavidHDev/react-bits/main/LICENSE.md>) — **verified** | Single-developer, non-transferable; unlimited own/client projects, modify freely, keep using what you downloaded; may not put the Product or "any substantial part" in a public repo, gist, pastebin or starter kit, may not resell or train on it (§2.1–2.5, <https://pro.reactbits.dev/license>) — **verified** |
| Install | `npx shadcn add https://reactbits.dev/r/<Name>-TS-TW.json` — **verified** (used by us already) | Licence-keyed registry, e.g. `@reactbits-pro/<slug>` or `@reactbits-starter/<slug>-tw`; docs disagree on the prefix, both need a key — **verified** |
| Without a key | — | `GET https://pro.reactbits.dev/api/r/pro/data-table-1.json` → **401** `"License key required…"`; free registry with a Pro name → **404**. No source, no install. — **verified** |
| Price | free | Starter $129, Pro $249, Ultimate $349 lifetime; $79 / $149 / $199 per year. Pro adds blocks+app UI+Agent Kit; Ultimate adds the 18 templates (`manifest.tiers`, <https://pro.reactbits.dev/llms.txt>) — **verified** |

Pro is **not** a superset: "These are in addition to the free components" (<https://www.reactbits.dev/llms.txt>) — **verified**.
Minor inconsistencies to ignore, not trust: agent kit is 35 by count but 34 entries in the manifest; docs disagree on the registry prefix (**verified**).

## 2. Where Pro actually overlaps UITivity

Blocks: Hero 59, Bento 42, Stats 24, Features 22, Social proof 20, Pricing 18, Nav 17, CTA 17, About 15, Ecommerce 15, Contact 14, Footer 14, Blog 13, FAQ 12, How-it-works 11, Showcase 10, Comparison 9, 404 8, Download 8, Gallery 8, Profile 6, Waitlist 6, Auth 6, Team 4, Logos 4, Timeline 3, Careers 3, Banner 3, Newsletter 3, Integrations 3, Changelog 3 (**verified**, manifest).

App UI: AI 49, Data 89 (Cards 11, Table 8, Dashboard 14, Analytics 16, List 12, Filtering 9, File manager 4, Monitoring 10, Empty state 5), Navigation 41 (Shell 9, Sidebar 7, Command 6, Navbar 14, Mobile 5), Forms 18, Auth/Onboarding 28, Workflows 55 (Kanban 6, Wizard 7, Comments 6, Scheduling 7, Integrations 6, Editor 5, Feedback 6, Support 5, Billing 8, Chat 6), Overlays 13 (**verified**).

Mapping to our ten screens — event listing → Cards/List/Filtering + Ecommerce catalogue; event detail → Banner 2 + Ecommerce product page; calendar → Scheduling 7; registration → Forms 3/6 + Wizard 7; admin tables → Data Table 8 + List 12; settings → Settings Form 6 + Notifications 3; auth → Authentication 14 + Blocks Auth 6; empty states → Empty State 5; filters → Filtering 9; waitlist → Blocks Waitlist 6 (**verified** mapping, judgement on fit).
**Pro has no QR/ticket, no check-in and no points/leaderboard category** — the three things our demo is graded on are ours to build either way (**verified**, full manifest read).

### Twelve Pro items worth studying (previews are public; source is not)

1. <https://pro.reactbits.dev/docs/blocks/banner/banner-2> — literally an event card: date anchor "Dec 3 / Thursday", title, one-line blurb, venue + time, `Register →`, "Free, 120 seats left", venue photo. Closest thing in the catalogue to our `event-card.tsx`.
2. <https://pro.reactbits.dev/docs/app-ui/card/card-4> — RSVP agenda rows: date block, title, time · location · attendee count, then a Going / Decline pair. Nearly our registration panel.
3. <https://pro.reactbits.dev/docs/app-ui/scheduling/scheduling-1> — month grid + day agenda, event dots per day, status pills, "6 events · 3 need a reply". Reference for our events calendar.
4. <https://pro.reactbits.dev/docs/app-ui/scheduling/scheduling-7> — booking page with a time-slot grid; model for capacity-aware slots.
5. <https://pro.reactbits.dev/docs/app-ui/data-table/data-table-1> — search + filter chips + Columns + Export + status dots + "Showing 10 of 10"; admin events/accounts.
6. <https://pro.reactbits.dev/docs/app-ui/filtering/filtering-2> — filter drawer with a live result count; the mobile half of discovery.
7. <https://pro.reactbits.dev/docs/app-ui/empty-state/empty-state-2> — no-results with the active filter count, "Removing one usually brings results back", suggested queries with counts.
8. <https://pro.reactbits.dev/docs/app-ui/command-menu/command-menu-1> — ⌘K palette with Recent/Navigation groups, keycaps, "↑↓ navigate · ↵ open · esc close".
9. <https://pro.reactbits.dev/docs/app-ui/settings-form/settings-form-1> — settings page with a sticky save bar (our notification-settings page has no dirty-state story).
10. <https://pro.reactbits.dev/docs/app-ui/authentication/authentication-7> — sign-up with a password-strength meter; our `register-page` validates but does not show strength.
11. <https://pro.reactbits.dev/docs/app-ui/mobile/mobile-1> — five-tab bottom bar with badges; our mobile nav is still the desktop header.
12. <https://pro.reactbits.dev/docs/blocks/waitlist/waitlist-4> — waitlist with a live queue count; we have a real queue position to show.

## 3. Free library: gaps we may have missed

We currently vendor 21 free items (StarBorder, BorderGlow, GradientASCII, LineSidebar, SpotlightCard, GlareHover, PillNav, CountUp, SloshGauge, TearTicket, SwipeRow, SwipeToast, LatticeLoader, StatusMark, GlideSelect, JellyRadio, RubberSegment, SpringCheck, SquishSwitch, WarmTooltip, GradualBlur). Dependency check: `@hugeicons/*` and `motion` are already in `frontend/package.json`; `gsap` is not, so any gsap item needs the approval AGENTS.md requires (**verified**).

Keyword scan of the free catalogue: **no** modal/dialog, **no** calendar or date picker, **no** table, **no** command/search menu, **no** empty-state, **no** pagination primitive (**verified**: free section lines only).

| Item | What it gives | Deps | A11y in source | Verdict |
|---|---|---|---|---|
| [Stepper](https://www.reactbits.dev/components/stepper) | gliding multi-step flow, horizontal/vertical | hugeicons (have) | `aria-current`, `aria-live="polite"`, no roles | **adopt** — event-form is one long page; this is the missing shape |
| [Animated List](https://www.reactbits.dev/components/animated-list) | rows spring in, gliding selection, arrow keys | hugeicons (have) | `role=listbox/option`, `aria-activedescendant`, `aria-selected`; no `useReducedMotion` | **adopt** — admin/manage-events lists; add reduced-motion ourselves |
| [Carousel](https://www.reactbits.dev/components/carousel) | swipeable cards, 5 transitions, autoplay | hugeicons (have) | `role=region`, `aria-roledescription=carousel/slide`, `aria-live`, labelled prev/next, 3 key handlers | **adopt** for club/event galleries |
| [Glass Surface](https://www.reactbits.dev/components/glass-surface) | Apple-style glass panel, any shape | none | decorative, `aria-hidden` | **study** — landing surfaces only |
| [Specular Button](https://www.reactbits.dev/components/specular-button) | glass CTA whose edge catches light | none | none | **study** — landing CTA, needs focus ring from us |
| [Option Wheel](https://www.reactbits.dev/components/option-wheel) | curved picker, scroll/drag/arrow keys | none | n/a | **skip** — a wheel for time input hurts more than it helps |
| [Elastic Slider](https://www.reactbits.dev/components/elastic-slider) | rubber-band range slider | hugeicons (have) | native range presumably | **skip** — we filter by club/date/status, no numeric range |
| [Code Slots](https://www.reactbits.dev/micro/code-slots) | OTP input with paste/autofill | motion, hugeicons | n/a | **skip** — no OTP in a single-token auth |
| [Masonry](https://www.reactbits.dev/components/masonry) / [Accordion Gallery](https://www.reactbits.dev/components/accordion-gallery) | gallery/lightbox, parallax panels | gsap (**not installed**) | none visible | **skip** — new dependency for a decorative screen |
| [Dock](https://www.reactbits.dev/components/dock) / [CardNav](https://www.reactbits.dev/components/card-nav) | macOS dock, expanding card nav | hugeicons (have) | none | **skip** — PillNav + Radix already cover navigation |

## 4. Experiments: what a Pro page actually is

Pro docs pages are client-rendered shells. `GET .../docs/app-ui/data-table/data-table-1`, `.../scheduling/scheduling-1`, `.../blocks/banner/banner-2`, `.../app-ui/empty-state/empty-state-2` all return **200** (~220 KB) but the body is only nav + footer: no section markup, no props, no source. **Failure recorded**: item content is not in the HTML and only appears after client JS; the public artefacts are the preview stills at `https://reactbits.dev/rbp/showcase/<group>/<slug>.webp` (**verified**).

Observed from those stills (1280×720, dark only — manifest metadata says blocks/app-UI are stills, components animated; **no mobile capture exists**, so responsive behaviour is **unverified**):

- **Banner 2** (shot: `reactbits-pro-shots/banner-2.webp`): one 1200 px panel, 4 columns — date block / copy+meta / CTA+seat count / photo. ~6 elements, no icons beyond location and clock. The free library already has every motion primitive this needs; the value is the layout decision, not the code.
- **Data Table 1** (`data-table-1.webp`): title row, search, 3 filter chips, Columns and Export buttons, 6-column table with hairline dividers, status dots, footer count. Zero animation. Our admin page is a card grid; this is a denser pattern we can copy in Tailwind in an afternoon.
- **Scheduling 1** (`scheduling-1.webp`): 2-pane, month grid left (year+month selects, dots per day), agenda right with status pills and avatar stacks. Our `month-grid.tsx` already emits the same dots; the difference is the agenda pane and the "N events · N need a reply" summary.
- **Card 4** (`card-4.webp`): stacked RSVP rows, full-width Going/Decline pair per row.
- **Empty State 2** (`empty-state-2.webp`): query field, 4 removable filter chips, "Clear all", centred card, 3 suggested queries with hit counts, footnote on search scope.
- **Command Menu 1** (`command-menu-1.webp`): centred palette, Recent + Navigation groups, keyboard legend, result count.

Approximation verdict: **yes, the free library plus what we already have can approximate all six** — they are Tailwind composition over Radix behaviour, and the free set supplies the motion. What we cannot copy is their polish pass (spacing rhythm, type scale, status colour system). That is a design exercise, not a purchase.

## 5. Recommendation

**Do not buy Pro for this course project.** Reasons, in order: (1) one licence = one developer, so a team repo needs a seat per member, and §2.4 forbids committing the source to a public repo or sharing it in a course submission that later goes public — the repo is on GitHub (`onecot/uitivity`, currently 404 = private, **verified**), so today it is legal and tomorrow's "make it public for grading" is not; (2) the parts that would help us most (event card, RSVP rows, calendar, table, empty state) are layout, and we already own the hard part (Radix + Tailwind + 21 free React Bits items); (3) Pro has nothing for QR tickets, check-in or points, which is what the demo is graded on.

**Build instead, from the free library:** a 3-step `Stepper` around `event-form-page`; `AnimatedList` for the admin/manage-events lists (add `useReducedMotion`, it is missing); `Carousel` for club/event galleries; a ⌘K palette and a denser admin table as plain Tailwind, using Command Menu 1 / Data Table 1 only as layout references. Copy the patterns above from the public stills, never the source.

**Must not copy:** any Pro source file, registry output, template, Agent Kit skill text or prompt. Reading a preview image and re-implementing the layout is fine; reproducing the code, text or full-page composition is not (§2.4). Never write a Pro install command in our docs without a key. Free items: keep the MIT + Commons Clause notice.

Skipped / not checked: no live browser session on pro.reactbits.dev (docs are JS-rendered, so only stills were inspected), mobile and light-mode behaviour of every Pro item, and whether the free `Carousel`/`Stepper` actually typecheck in our Vite build — all unverified until someone installs one.
