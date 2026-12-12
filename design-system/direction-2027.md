# Where the design is heading (2027)

A living doc. The December 2026 redesign is the floor (see `case-study-2026-12.md`); this page says which way
the ceiling moves, and why. Principles only: we borrow ideas, never expression (`inspiration-rules.md`).

## What changed in the field

- **Frosted glass everywhere is over.** The 2025 wave of translucent, blurred layers is being toned down
  across platforms: glass stays for things that float (a dock, a map button, a search pill) and reading
  surfaces go back to solid. Text over moving blur was the complaint: it costs contrast, battery and focus.
- **Accessibility settings are honored, not just tolerated.** Reduce Transparency, Increase Contrast and
  Reduce Motion are first-class: the app turns solid, outlines its controls and stops moving when asked.
- **Color carries meaning.** Bold, saturated color is back, but as information (a kind, a state, a warning),
  not decoration. Neutral surfaces, colored signal.
- **Calm by default, expressive at the moment of action.** Quiet screens, then a spring, a haptic or a burst
  of color exactly when the rep does something. Motion explains a change; it never decorates a still screen.
- **Systems readable by people and agents.** Tokens, rules and tests are written so another agent can follow
  them without guessing. That is how the design stays put when several agents edit the same app.

## What that means for FieldMind

| Rule | In the app | Guarded by |
|---|---|---|
| Solid reading surfaces | Header, sheet header and footer, toasts are solid `--surface` / ink. No blur behind text. | `tests/surfaces-2027.browser.test.cjs` |
| Glass only on floating controls | The dock, round map buttons, the map toolbar, search pill and chips keep a light glass over the map. | same |
| Honor Reduce Transparency and Increase Contrast | Every floating control turns solid; more contrast adds an ink outline. | same |
| Color as information | Business pins keep their kind's color and icon (food orange, retail blue, beauty pink…). Ink and citron for state. | `tests/biz-pins.browser.test.cjs` |
| Numbers you can read at a glance | FieldMind Dots only for numbers standing alone at 20 px or more; smaller numbers and counts over the map are solid Urbanist. | `tests/surfaces-2027.browser.test.cjs`, `tests/map-feel.browser.test.cjs` |
| The map is a photo, not a pattern | Sharpest aerial on top, no seams at in-between zooms, smooth pinch with no snap. | `tests/map-feel.browser.test.cjs` |
| Calm, then expressive | Motion only on a change the rep caused; `prefers-reduced-motion` turns it off. | existing motion rules in `index.html` |
| Haptics by meaning, motion awareness, fling gestures, one spring | See `motion.md`. | `tests/feel.browser.test.cjs` |

## Next steps (not yet built)

- Check every color pair against WCAG AA in both themes in a test, not by eye.
- Use `data-motion="walking"` to grow tap targets on the map while the rep is on foot.

## Reading list (December 2026)

- Graphic design trends 2027, SVGator: https://www.svgator.com/blog/graphic-design-trends-2027/
- UI design trends, Wavespace: https://www.wavespace.agency/blog/ui-design-trends
- UI/UX trends that will shape 2027, Orizon: https://www.orizon.co/blog/10-ui-ux-trends-that-will-shape-2027
- UI design trends 2027, Smartters: https://smartters.in/blog/ui-design-trends-2027
- Top UI/UX trends 2027, TechRev: https://www.techrev.us/blog/top-ui-ux-trends-2027-passkeys-generative-ui-and-more/
- Liquid Glass in practice, Gamery: https://gamery.app/blog/liquid-glass/
- Mobile UI patterns that matter, Muzli: https://muz.li/blog/whats-changing-in-mobile-app-design-ui-patterns-that-matter-in-2026/
- UI design trends 2026, daisyUI: https://trends.daisyui.com/ui-design-trends-2026/
