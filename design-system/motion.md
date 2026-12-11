# Feel: haptics, motion and gestures

A living doc. How FieldMind responds to touch and movement, and why. The code is the "Feel" block in `index.html`
(`HAPTIC`, `Haptics`, `Motion`, `flingTracker`, `pullAway`, `goBack`) and the "Motion" CSS block. Guarded by
`tests/feel.browser.test.cjs`.

## Haptics speak by meaning

Call `haptic("kind")`, never a number of milliseconds. Each kind has a strength:

| Kind | When | Android pattern | iPhone taps |
|---|---|---|---|
| `detent` | A drag crosses the line where letting go will act | 4 ms | 1 |
| `select` | A choice in a picker or filter | 6 ms | 1 |
| `tap` | A card or sheet opens | 9 ms | 1 |
| `confirm` | A setting or a saved value lands | 14 ms | 1 |
| `arm` | A destructive swipe is armed (let go to remove) | 16 ms | 1 |
| `success` | A visit is logged, something is submitted | 10-70-16 | 2 |
| `warn` | Something is missing before you can go on | 16-90-16 | 2 |
| `error` | Something failed | 18-60-18-60-18 | 3 |
| `alert` | FieldMind noticed you started driving | 30-100-30 | 2 |

Older calls with a number still work: they map to the nearest kind.

**The engine decides whether a tap is worth playing:**
- A weaker or equal tap within 90 ms of a stronger one is dropped. A success is not followed by a stray tap.
- Detents are throttled to one per 45 ms, so dragging back and forth across a line never buzzes.
- At most 10 pulses in 2 seconds, so a burst never becomes a buzz.
- Nothing plays while the app is hidden.
- **While the rep is driving, only `warn`, `error` and `alert` get through.** A phone in a dash mount shouldn't buzz for every tap.
- Settings → Workday tracker → Haptics turns them all off.

**iPhone:** Safari has no Vibration API. Safari 18 and later play a system tap when a switch control flips, so the engine flips a hidden switch, once per tap. It stops that click from reaching the app. Where a future Safari ignores it, nothing happens, so it is safe to leave in.

## Motion knows what the rep is doing

`Motion.now()` returns `still`, `walking` or `driving`:

- **Driving** when the Driving activity is running.
- Otherwise it uses the latest GPS speed. That speed is watched only while Field, Meeting or Break runs, as before, so the app adds no new tracking:
  - 8 mph or more: driving
  - 1.2 mph or more: walking
  - below that: still
- A speed reading goes stale after three minutes.

The root element carries `data-motion="…"`, so the layout can respond too. Haptics read it today.

## Motion on screen: one spring

- `--spring` is sampled from a real damped spring (stiffness 380, damping 30). It overshoots by 2% and settles, so things arrive with weight instead of easing to a stop.
- `--spring-pop` is bouncier, for presses.
- Durations are `--dur-quick` (0.24 s) and `--dur-move` (0.42 s).

| What moves | How |
|---|---|
| Tab change | Slides in about 14 px from the side its tab sits on in the dock. The map tab never animates. |
| Sheet opens | Rises 28 px on the spring. |
| Pressed round buttons, chips, map buttons | Scale to 0.92 and pop back. |
| Header | Lifts with a shadow only once the page has scrolled under it. This is scroll-driven, where the browser supports it. |
| A dragged sheet or card let go short of the line | Springs back from where the finger left it. |

Motion explains a change the rep caused; nothing moves on a still screen. Reduced Motion turns all of it off. Nothing waits on an animation: every gesture can be interrupted.

## Gestures read a flick as surely as a long pull

Velocity comes from the last 100 ms of a drag (`flingTracker`). Pulling against the allowed direction rubber-bands instead of hitting a wall.

| Gesture | Where | What it does |
|---|---|---|
| Pull down on the header | Any sheet | Steps back, like Back. Long pull (110 px) or a flick (over 0.55 px/ms). |
| Swipe in from the left edge | Any sheet | Steps back. The system's back gesture is missing in a Home Screen app, so FieldMind provides it. |
| Pull down | Knock card | Puts it away (90 px or a flick). |
| Swipe right | Stop card | Saves for today. A quick flick counts. |
| Swipe left | Stop card | Shows Log and Remove. Full swipe arms Remove with a firmer tap. Remove stays a deliberate long swipe, never a flick (two-step destructive gestures, lesson 14). |
| Long-press | Business category chips, map | Unchanged. |

A detent tap tells the rep the moment letting go will act.

## Where this came from (December 2026)

- Motion as function, not decoration. Spring physics over fixed durations. Never make people wait for an animation. Respect reduced motion. Sources: [Lollypop, design trends 2027](https://lollypop.design/blog/2026/december/design-trends-2027/), [Originux, mobile app UI trends 2027](https://www.originux.com/resources/blog/mobile-app-ui-trends-2027-what-designers-and-product-teams-should-know/), [Envato, UX/UI trends](https://elements.envato.com/learn/ux-ui-design-trends).
- Haptics as confirmation, used sparingly. Source: [Wavespace, UI trends 2027](https://www.wavespace.agency/blog/ui-design-trends).
- The iPhone switch technique: [WebKit, an HTML switch control](https://webkit.org/blog/15054/an-html-switch-control/), [WebKit bug 285120](https://bugs.webkit.org/show_bug.cgi?id=285120), [ios-haptics notes](https://npmjs.com/package/ios-haptics).
- Scroll-driven animation with feature detection: [Chrome, scroll-driven animations](https://developer.chrome.com/articles/scroll-driven-animations).
