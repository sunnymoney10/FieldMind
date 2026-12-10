# FieldMind icons

**One bold line, one point**, the same idea as the brain mark at the size of a button. Every icon in the app comes from this set (`FMI` in `index.html`); these SVG files are the same paths for design tools and marketing.

![Contact sheet](contact-sheet.png)

## Rules

- 24 × 24 grid, 2.2 stroke, round caps and joins, no fills except the point.
- **The point** is a filled dot (r ≈ 2) that marks what matters: where you are on the map, today on the calendar, the head of the Street View walker, the stop at each end of a route, the end of a record. Use at most one or two per icon.
- Color is `currentColor`: ink on paper, paper on carbon, white inside a map pin's colored dot. The point never gets its own color (citron belongs to the brain mark).
- Sizes: 20–24 in controls, 16–18 inline with text, 14 inside map pins. Nothing smaller than 14.
- No sparkles, glows or AI swirls (see the brand don'ts). Insight is the point in a ring.
- No literal storefront doors in the mark; storefronts are fine as icons for listings and "closed".

## The set

| Group | Icons |
|---|---|
| Navigation | map, today, you, search, layers, locate, route, back, chev, close, more, add, check, save, tap, hold |
| At the door | directions, call, street, owner (who owns it: a key), record, web, insight, pin, copy, mail, calendar, base (installer's home base), ext, info |
| Outcomes | dm-absent (person, come back), followup (clock with return), not-interested, optin (thermostat with check), closed (shuttered store), not-eligible |
| Facts and sources | store, building, doc, person, clock, bolt, device (thermostat dial) |
| Workday | fuel (pump, for a gas stop inside a drive) |
| Business kinds on the map | b-food, b-retail, b-office, b-auto, b-beauty, b-health, b-fitness, b-faith, b-lodging, b-care, b-other |

To add one: draw it on the 24 grid with the rules above, add it to `FMI` in `index.html`, add the SVG here, run `npm test` (a test keeps the two in step), then `node scripts/icon-sheet.cjs` to redraw the contact sheet.
