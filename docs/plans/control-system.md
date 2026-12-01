# Control system — one rule per element

Every interactive element is one of five shapes. If a screen needs a control
that is not on this page, add a variant here instead of a one-off class.

## Radius

| Radius | Token | Used by |
| --- | --- | --- |
| `9999px` (pill) | `rounded-full` | chips, badges, status marks, search control, icon buttons, avatars |
| `12px` | `rounded-card` | cards, dialogs, dropdown panels, toasts, camera viewport |
| `8px` | `rounded-control` | buttons, inputs, selects, list-row hit areas |
| `6px` | `rounded-chip` | dropdown items, kbd, inline micro-tags |

Rule of thumb: **text that sits alone in a row is a pill; a box you type in or
press is 8px; a surface that holds content is 12px.** Nothing is square.

## Sizes and padding (narrow)

| Size | Height | Padding | Type |
| --- | --- | --- | --- |
| `sm` | 32px | `px-2.5` | 13px (`text-meta`) |
| default | 36px | `px-3` | 14px (`text-sm`) |
| `lg` | 44px | `px-4` | 14px, for the one mobile CTA |
| `icon` | 36px | — | 16px glyph, circular |

Forms use the default height; a full-width submit on mobile may use `lg`.
44px remains the minimum for anything a thumb must hit on a phone; desktop
density uses 36px.

## Colour and state

| Role | Rest | Hover | Border |
| --- | --- | --- | --- |
| Primary | `bg-primary text-primary-foreground` | `bg-primary-hover` | none |
| Secondary | `bg-card text-foreground` | `bg-muted` | `border-border` |
| Ghost | `text-muted-foreground` | `bg-muted text-foreground` | none |
| Destructive | `bg-destructive text-white` | `bg-destructive-hover` | none |
| Destructive ghost | `text-destructive` | `bg-destructive-soft` | none |
| Field | `bg-card text-foreground` | border `border-strong` | `border-input` |
| Chip | `text-muted-foreground` | `text-foreground` | `border-border` |
| Chip active | `bg-primary-soft text-primary` | same | `border-primary/40` |

Focus is always a 2px `primary/20` ring plus the border turning primary; the
ring is never removed. Disabled is `opacity-60` and no pointer events.

Rules:

- **Borders, not shadows.** Only surfaces that float above the page (dialog,
  dropdown, toast, tooltip) keep a soft shadow; controls never do.
- No lift, scale or translate on hover. Colour and border only.
- One accent per screen: the primary CTA. Everything else is secondary or ghost.
- The primary CTA is `StarBorder` (ReactBits) with the palette from the theme,
  `radius 8`, `thickness 1`, `glow 0.35`, `hover brighten`. It keeps its own
  ~42px height because it is the one emphasised action, and it is the only
  element allowed to animate.

## Component map

| Element | Component | Notes |
| --- | --- | --- |
| Button | `ui/button.tsx` | variants above, `icon` is circular |
| Field | `ui/input.tsx`, `common/text-field.tsx` | label 14px medium |
| Select | `ui/select.tsx` (Radix) for forms, `ui/glide-select.tsx` (ReactBits) for filters | same height/radius |
| Chip / filter | inline buttons | pill, border, multi-select |
| Tabs | `ui/text-tabs.tsx` | underline, no background |
| Search | `common/search-toggle.tsx` | circular collapsed, pill when open |
| Toggle / check | `ui/switch.tsx`, `ui/check.tsx` | ReactBits, unchanged shape |
| Primary CTA | `StarBorder` via call sites | one per screen |
| Surface | `ui/card.tsx`, `ui/dialog.tsx` | 12px, border |
| Toast / tooltip | `ui/toast.tsx`, `ui/tooltip.tsx` | 12px / 8px, border |
