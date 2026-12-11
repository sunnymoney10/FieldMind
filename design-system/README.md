# FieldMind

**Know the brains of the operation.** FieldMind helps a field rep understand who runs a business and how its decisions get made before they walk in: what it found, how sure it is, and the one thing to find out first.

Belief: *Everything has a story. Every insight has a source.*

Use this system for every FieldMind screen, page, deck and marketing piece. Without it, AI-made work drifts toward a generic look.

## The idea

One line, one point. The line is every source FieldMind reads. The point is where they meet: the one finding that changes the visit.

The **mark** is a brain with a beacon, drawn as one bold, continuous line. The line is **the operation**: all the available data, folded into how the business works. It starts at the stem, runs the lobes, and folds inward to a citron **beacon**: **the brains behind the operation**, the one finding that changes the visit, sending out its signal. See *Logos*.

**Logo files come from one source.** `node design-system/logo-build.cjs` draws the mark once and writes every SVG and PNG (favicon 16 and 32, Home Screen 180, 192, 512 and 1024, maskable 512, the brand marks). Change the line there, never by hand in a single file. The Home Screen icon is the one place with depth: a lit carbon ground, a faint pink-to-pink line, and the beacon lit with a soft glow, so it holds up beside other apps. Rings appear only where they move: the route's next stop. Still marks have none. The favicon and every mark inside the app stay flat.

## Principles

1. **One pink per screen.** `signal-pink` marks the single thing to do (Log visit, Save visit, Research). Selection is shown in `ink`/`carbon`, links are underlined `ink`, and status never uses pink.
2. **Daylight first.** Reps read outdoors. The default theme is Daylight (`paper` = Raw Paper); Night follows the phone's dark mode.
3. **Clarity over effect.** No gradients, glass, glows or blur. Text meets 4.5:1 in both themes; nothing under 13px; every tap target is at least `target-min` (44px).
4. **Say how sure.** Every answer carries one of three certainty levels (see *Certainty*). Never claim more than the sources show.
5. **Leave out what wasn't found.** No rows of "Unknown". An empty section disappears.

## Voice

FieldMind talks like a sharp colleague in the passenger seat.

- **Lead with the answer.** "Owner: Sam Ratto."
- **Say how sure.** "Likely", "may be out of date", "not confirmed".
- **Name the next step.** "Ask who signs for the utility account."
- **Plain field words.** No internal terms, file names, IDs or scores. Sentence case everywhere.

| Instead of | Write |
|---|---|
| Business ownership: Sam Ratto (older information, 2023) | Owner: Sam Ratto (2023, may be out of date) |
| Not found: operations, property, HVAC/facilities | *(leave it out)* |
| Experiment 001 benchmark | Research quality |

## Three voices in type

- **FieldMind** speaks in **Inter** (`sans`) for everything a rep reads, with the `ss04` set on so I, l and 1 are distinct and zeros stay plain (suite numbers and addresses). Titles, business names and the wordmark use **Inter Display** (`display`) at 800, tracked tight (-0.015em; wordmark -0.035em). The mark carries the personality; the text stays clear in sunlight.
- **The source** speaks in IBM Plex Mono (`mono`): only a site name and date, at 14px.
- **The rep** writes in Caveat (`hand`), in `pink-text`: their own notes and marketing annotations only.

Fonts: Inter (Rasmus Andersson), IBM Plex Mono (IBM) and Caveat (Impallari Type), all under the SIL Open Font License, so they can be bundled and shipped freely. **The app serves its own copies** from `vendor/fonts/` (see `vendor/fonts/SOURCE.md`): no request to Google, and the type works offline. Keep it that way; loading fonts from Google's servers sends every visitor's IP address to Google. Only `components/bundle.css`, which design tools load to render the component previews, pulls the same families from Google Fonts: `Inter:opsz,wght@14..32,400..800` (the optical-size axis gives the display cut at large sizes), `IBM Plex Mono:wght@500` and `Caveat:wght@600`. If reps still misread characters in sun, test Atkinson Hyperlegible Next for body text.

## Color jobs

| Token | Job |
|---|---|
| `signal-pink` | The one action, the mark, the Find-out-first shadow |
| `citron` | The point: the dot in the brain, and tags for this stop's open question |
| `iron-oxide` | Conflict, Don't contact, overdue |
| `aluminum` | Plain info tags |
| `carbon` / `raw-paper` | Fixed dark and light for icons and fills |
| `paper`, `surface`, `ink`, `ink-muted`, `line` | The themed ground and text |

### Activity colors (workday line and totals)

Each activity on the workday tracker has its own color, so a day reads at a glance. The first two are brand colors, Break and Stopped reuse aluminum and iron oxide, and three new hues sit between them. Day / night values; tokens `--act-*` in `index.html`.

| Activity | Day | Night | From |
|---|---|---|---|
| Field | #FF3D8C | #FF5C9F | signal pink |
| Driving | #A9C21A | #DCEF55 | citron (deepened by day to read on paper) |
| Gas stop | #F08A24 | #FFA94D | amber, between citron and iron oxide |
| Meeting | #2EA8D8 | #5CC8EE | lagoon, the cool counterweight to pink |
| Break | #9AA5A8 | #BAC3C5 | aluminum |
| Admin | #8C7BEF | #A99BFF | violet |
| Stopped (incident) | #B94F3D | #F29482 | iron oxide |

The line is one thin frosted track. Each color holds through its stretch and fades into the next, it fades in at the start, a soft glow sits under it, and a bead marks what's running now. Colors label activities only; they're never a status, a button or text.

`signal-pink-print` (#E72D7D) is for print only: carbon text on it is 3.96:1, below the 4.5:1 minimum.

## Icons

One bold line, one point: the brain mark's idea at button size. 24 grid, 2.2 round stroke, `currentColor`, a filled point where it matters. Every app icon comes from this set; see `assets/Icons/README.md`.

## Layout

- Phone first: 390px wide, `space-4` side margins, cards at `radius-lg` on `paper`.
- Primary actions sit at the bottom (footer buttons, the center Research button), within thumb reach.
- Brief order: name, address, one tag → Find out first → Overview / Business / Energy / Notes → footer Research · Sources · **Log visit**.

## Touch system

A surface means you can touch it; bare text never moves. Every card, sheet foot and knock-card step has one obvious next action. `tests/button-hierarchy.browser.test.cjs` holds the line.

| Kind | Looks like | Use for |
|---|---|---|
| **Next** | ink pill (`.btn.primary`, `.kc-save`) | the one thing to do next: Done, Save, Add a drive. One per card, sheet foot or step. |
| **Choice** | soft pill (`.btn`) | the other real option: Change, Reschedule, Back |
| **Quiet** | small tonal pill (`.linkbtn`, `.wd-link`, `.wd-off`, `.kc-link`) | sometimes-actions: Add to calendar, Edit hours, Something happened? A pill that leaves the app ends in ↗. |
| **Harm** | quiet pill in red (`.linkbtn.danger`, `.kc-danger`, `.wd-end`), last in its group | Delete, Remove this number, End day |
| **Opens** | a row with a trailing › | anything that opens an editor or another sheet |
| **Status** | a dot and a word, no surface (`span.chip`) | Not visited, Decision-maker not yet established |

- Every tappable has the same press: it shrinks a little and darkens.
- Underlined text only for a name inside a sentence that opens that record. No pink text, and no grey text you can tap.
- **Back** names where it goes: "‹ Settings" when it returns to the sheet you came from, X when it closes.

## Don'ts

- No second pink element on a screen.
- No citron text on paper; no pink status tags.
- Don't redraw, fill or break the brain line, add a second dot, or turn the mark into a glowing AI swirl. No literal buildings, doors or storefronts in the mark: it is about the operation, not the property.
- No uppercase or mono labels in the app (print only).
- No glowing AI swirls, gradients or sparkle icons.

## Spacing: center on what it belongs to

Most spacing mistakes in FieldMind were one mistake: something centered on the wrong reference. These rules come from a measured pass over every screen (December 2026).

- **Center in the space that's left, not the screen.** The opening mark centers between the top of the screen and the tagline. A mark's box hugs its drawn line, so the box center is the visual center.
- **Trailing controls center on the title line.** Page headers (the round buttons on Stops, the month picker on You) and card headers (Add time on Workday) align to the title, never to title plus subtitle.
- **Labels sit with what they name.** A section label has more space above it than below. "How did it go?" opens a new section: 24px above, 10px to its tiles.
- **Give the name the width.** On the knock card the status pill sits under the address, so a business name never wraps for a pill's sake.
- **One gutter.** 18px from the screen edge on a phone, for tabs and sheets alike.
- **Content clears the dock.** The last item on a scrolled page ends above the floating dock.
