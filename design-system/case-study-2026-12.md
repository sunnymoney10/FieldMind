# FieldMind, a case-study redesign (Dec 2026)

Studied: published agency case studies for CRM, telemetry and notes apps, plus a measured style playbook (frosted glass, dot-matrix numerals, one bright accent). We took principles, not screens: no assets, layouts, icons, copy, colors or brand names came across. Every layout, icon and word here is FieldMind's own, built around the rep's work loops. See `design-system/inspiration-rules.md` for how we borrow.

## What we learned from them
- **One signal system, not decoration.** A few colors that each mean one thing; a single accent does the signaling.
- **Two type voices.** A clean sans for the interface, a dot-matrix face for numbers and timestamps.
- **Layered, soft surfaces.** Large radii, frosted panels over a gentle gradient. Shadows are soft and deep, never boxy.
- **Round affordances.** Icon chips in circles; a dark round ↗ on anything that opens; ink pills for the active filter, outlined pills for the rest; a floating icon dock.
- **Distill for the field.** Never copy the desktop onto a phone; distill it for speed.

## FieldMind's system
| Token | Light | Dark | Means |
|---|---|---|---|
| Ink (act) | `#121416` | `#F3F1EC` | You can do something here |
| Citron (signal) | `#DCEF55` | `#DCEF55` | The one thing that matters right now |
| Pink (urgent) | `#FF3D8C` | `#FF3D8C` | Overdue, due today, don't contact |
| Background | `#ECEAE5` + daylight bloom | `#0B0C0D` + faint bloom | Calm base |
| Surface | `#FFFFFF` | `#17191B` | Cards |

- **Type:** Urbanist (interface; headings 44px/500, tight tracking), FieldMind Dots (live numbers: today's counts, timers; our own round-dot numerals since Dec 2026, replacing Doto). Both OFL, served from `vendor/fonts/`.
- **Radii:** cards 24–28px, pills and chips fully round.
- **Dock:** icons only; the active tab grows into an ink pill with its label. It steps aside while the knock card is open.
- **Stop cards:** a round icon chip for the kind of business (guessed from the public name), a small status dot, name over a soft status pill, and a round chevron.
- **Record:** contact-card action row (Directions in ink, the rest white chips); outcome tiles with tinted icon circles.

## Rules kept
- Offline: no font or asset requests leave the app.
- Color only where there's action or signal.
- Test every screen in light and dark, at phone (390–440px) and foldable-open (≈820px) widths.
