# React Bits UI plan (branch `feat/reactbits`)

Research date 2026-11-24.

> **Decision (2026-11-24): direction A chosen.** The B (dark bento/FluxLines) and
> C (Aurora glass) prototypes were deleted after review. A is now the real
> landing page, using the standard header, a theme-aware GradientASCII hero and
> StarBorder for the primary CTA; BorderGlow now frames every dialog. Next
> phase is the ticket (`TearTicket` + `StatusMark`). Registry live: **420 components × 4 variants** (JS/TS ×
CSS/TW). The bundled offline catalog covers 172; the rest is newer.

## 1. What the library actually is now

- Classic four families (172): Text Animations 32 · Animations 38 · Components 45 · Backgrounds 57.
- **201 of the 420 are `Sound*`** — one-shot UI sounds (hover, click, notification, success…),
  each a tiny component. Not visual.
- ~47 new visual components not in the catalog: `TearTicket`, `HoloCard`, `FlipCard`,
  `SwipeRow`, `Stepper`, `BranchedMenu`, `GlideSelect`, `SquishSwitch`, `BellToggle`,
  `LatticeLoader`, `SwipeToast`, `WarmTooltip`, `TechText`, `GradientASCII`, `DitherVeil`,
  `FluxLines`, `ScrollExpand`, `StatusMark`, `FuseButton`, `RefineFrame`, `PeekRating`, …
- Dependency reality (checked from the registry): most components are **self-contained**
  (`DotField`, `LogoLoop`, `SpotlightCard`, `TiltedCard`, `HoloCard`, `TearTicket` needs only
  `motion`). Heavy things are concentrated in WebGL backgrounds (`ogl`, `three`) and a group of
  new cards/menus that pull `@hugeicons/*`.
- Quality notes: `TearTicket`, `StatusMark`, `LogoLoop` handle `prefers-reduced-motion`
  themselves; canvas backgrounds and several new components do not. Components accept colour
  props but default to fixed hex values, so dark mode needs a per-component theme pass.
  New components are large single files (8–44 KB) that we vendor and own.

## 2. Direction

**A. “Campus print, restrained physicality” — recommended.**
The app already reads like a bulletin (paper cards, ticket, logo tiles). React Bits adds
*tactility*, not spectacle: a ticket you can tear, a status glyph that morphs, a logo rail
that drifts, a dot field that reacts to the pointer. Three signature moments; everything else
stays quiet. Fits Be Vietnam Pro, the white logo tiles and the light/dark tokens.

Alternatives considered:
**B. Arcade/tech** (`GlitchText`, `LetterGlitch`, `FaultyTerminal`, sound on every action) —
fun for a demo video, tiring for a semester tool, hurts Vietnamese text legibility.
**C. Glass/3D** (`FluidGlass`, `GlassSurface`, `ModelViewer`) — beautiful, but `three` weight
and per-frame GPU cost for little functional gain.

## 3. Motion rules

1. Motion explains state or space (opened, registered, checked-in, moved); it never decorates
   a data table.
2. One canvas per page, hero only, lazy-loaded, paused when off-screen, disabled on
   `prefers-reduced-motion`, coarse pointers and viewports < 768 px (static gradient instead).
3. Durations 150–300 ms for UI feedback; 400–700 ms for entrance; nothing loops over 5 s
   except the logo rail (which pauses on hover/focus).
4. `MotionConfig reducedMotion="user"` at the root plus a `useMotionPreference` hook for
   canvas components; every adopted component gets a static fallback.
5. Text stays real text (no canvas-only headings) so it remains searchable, translatable and
   screen-reader friendly.

## 4. Screen map

| Screen | Component | Deps | Role |
|---|---|---|---|
| Landing hero | `DotField` **or** `FluxLines` **or** `DitherVeil` (pick one after A/B) | none / none / `ogl` | background behind headline, desktop only |
| Landing headline | `GradientText` on one phrase only | none | accent, dark/light aware |
| Landing stats | `CountUp` | `motion` | 11 sự kiện · 6 CLB · 8 chủ đề |
| Landing next event | `SpotlightCard` + `StatusMark` for seat state | none + `motion` | pointer light on the hero card |
| Landing units | `LogoLoop` | none | faculty/club logo rail, replaces static grid (reduced-motion ready) |
| Landing sections | `AnimatedContent` **or** CSS stagger | `gsap` (avoidable) | entrance once per section |
| Events list | `AnimatedList` (stagger) — **skip if hugeicons not approved**; CSS stagger fallback | `motion`, `@hugeicons/*` | card entrance |
| Event cards (desktop) | `TiltedCard` or `SpotlightCard` | none | subtle depth on hover |
| Event detail | `ScrollExpand` on the cover, `CountUp` on seats, `StatusMark` on registration state | none / `motion` / `motion` | one spatial move per page |
| Tickets | **`TearTicket`** with the QR inside the body, stub = event meta | `motion` | signature interaction; tear to reveal the code at the door |
| Check-in | `StatusMark` success/fail + `SwipeToast` (optional) | `motion` (+ hugeicons) | instant, readable feedback |
| Clubs | `HoloCard` only for the featured club; normal grid stays `ClubCard` | none | one collectible moment |
| Admin | `StatusMark` for row states, `SquishSwitch` for toggles; no backgrounds or entrance motion | `motion` | status clarity, not delight |
| Notifications | `SoundChime` **off by default**, opt-in toggle in settings | none | optional bell sound |
| Loaders/empty | `LatticeLoader` for route-level fallback only | none | replaces skeleton where a wait is expected |

Not adopting (deliberately): cursor trails/swarms, glitch/matrix text, 3D model viewers,
`Sound*` beyond one chime, `WarmTooltip` (tooltips stay native/title), anything that hides
content behind hover on touch.

## 5. Dependencies

| Package | Needed by | Decision |
|---|---|---|
| `motion` ^12 | TearTicket, StatusMark, CountUp, FlipCard, SquishSwitch | install once; already the modern React animation lib |
| `gsap` ^3.13 | FadeContent, AnimatedContent, SplitText | only if CSS/motion cannot do it; likely skip |
| `ogl` | DotField? (no), DitherVeil, Aurora, FluxLines (no) | only the chosen hero effect |
| `three` | Dither, Beams, heavy backgrounds | avoid in v1 |
| `@hugeicons/react` + `@hugeicons/core-free-icons` | SwipeRow, Stepper, BranchedMenu, FuseButton | only if mobile swipe actions are approved; otherwise replace icons with ours |

Vendored files live in `frontend/src/components/reactbits/<Name>/<Name>.tsx`
(TS-TW variant), imported per route so Vite keeps them in the page chunk. Budget: landing
stays under +120 KB gzip, ticket page under +60 KB.

## 6. Phases

**Phase 0 — foundation (1 slice).** Add `motion`; `MotionConfig` root; `useMotionPreference`;
`packages` decision for gsap; theme bridge (map `--color-*` tokens to component props);
lazy `CanvasBackground` wrapper with visibility pause; document motion durations.
Gate: build + 174 tests + no visual change yet.

**Phase 1 — the ticket (identity).** `TearTicket` on `/tickets` with QR inside, waitlist and
cancelled states, `StatusMark` for check-in result. Re-test QR end to end (scan page),
375 px, dark mode, reduced motion.
Gate: scanner still reads the code; tear has keyboard alternative.

**Phase 2 — landing.** Hero background A/B (DotField vs FluxLines), `CountUp` stats,
`GradientText` on one phrase, `LogoLoop` for units, `SpotlightCard` for the next event.
Gate: hero chunk size measured, mobile uses the static gradient, no CLS.

**Phase 3 — lists and detail.** Event card entrance (CSS or AnimatedList), seats `CountUp`,
`StatusMark` on registration panel, optional `ScrollExpand` cover (measure first).
Gate: 30-event list stays smooth on a mid phone; no motion on tab change beyond 200 ms.

**Phase 4 — admin/feedback.** `StatusMark` in admin rows, `SquishSwitch` for toggles,
`LatticeLoader` for route fallback, optional chime. Keep admin motionless otherwise.
Gate: admin tasks still pass keyboard-only; no sound by default.

**Phase 5 — polish.** Dark-mode contrast audit of every adopted component, `SoundChime`
setting, README screenshots, bundle report, delete unused vendored files.

## 7. Risks

- **Vendored code ages**: components are copies, not a package; upgrades are manual.
- **Dark mode**: several components default to fixed hex; each needs a prop/token pass.
- **Bundle**: WebGL backgrounds are the only real risk; one per page, lazy, measured.
- **Licensing**: React Bits is MIT + Commons Clause (no resale); fine for this project, note
  it in the README.
- **A11y**: only some components respect reduced motion; our wrapper must enforce it.
- **Distraction**: 201 sound components and dozens of cursor toys invite scope creep; the
  “not adopting” list is part of the plan.

## 8. Open questions

1. Direction **A** (restrained) or **B/C**? A changes the feel least and demos best.
2. Hero background: `DotField` (lens + dots), `FluxLines` (glowing field lines), or
   `DitherVeil` (needs a photo, burns through on hover)? All are one canvas.
3. Sound: notification chime opt-in only, or no sound at all?
4. Are `@hugeicons/*` acceptable (2 packages, ~) for swipe rows/stepper, or do we keep our
   own icons and drop those components?
5. Order: ticket first (Phase 1) or landing first (Phase 2)?
6. `TearTicket` tear animation at the door: automatic on check-in success, or manual reveal
   with a button so the QR never disappears mid-scan?
