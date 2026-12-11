# Design lessons

What building FieldMind with field reps has taught us. Read this before changing a screen. Each lesson comes from a real moment where the app got in a rep's way. The floor is in `case-study-2026-12.md`; the borrowing rules are in `inspiration-rules.md`.

FieldMind is the working app reps use every day. It is not a demo. Nothing on a screen exists to show off a feature.

## Layout and reach

1. **Read top-down, act bottom-up.** Status goes where the eye lands first, at the top. The next move goes where the thumb rests, low on the screen. On Today, the workday status sits at the top and Next up sits lowest, with Go under the thumb.
2. **One screen, no expected scroll.** Assume the rep never scrolls. What they need now fits on the first screen at 390 px; anything below the fold is extra.
3. **No filler cards.** A card with nothing to say ("Nothing booked yet") is removed, not styled. Empty space is better than an empty promise.
4. **Compact once in use.** A card that helps start something shrinks once it is running. The running workday is a header, a line and totals; switching, End day and Something happened? live in the dock clock.
5. **History goes one tap in, never onto the live screen.** Today shows today. Past days are a rail of day cards in Days, and the card that settles in the middle shows its entries.

## Restraint

6. **Redundancy only when it saves backtracking.** Show a number twice only if the rep would otherwise have to go back for it mid-task. Never repeat something "just because": the Stats row doesn't repeat the funnel above it, and the workday card doesn't repeat the dock clock.
7. **No showcase copy.** Never explain what a feature does or how clever it is. Empty states say what is true ("No customers yet."). Hints are for the one thing a rep needs to know in the moment.
8. **Filters get organized, not removed.** Use one quick row: Filters (with a count), what is applied (shown once, tap to remove), the most-used toggle, and the types. Everything else sits one tap in, grouped by the question it answers (When, Business, Place, Order). Actions such as Save area and sort controls are not filters.
9. **If the request is simple, keep the solution simple.** Say so when a plan is overbuilding.

## Color is information

10. **Color that reps read by is intelligence, not decoration.** Business pins keep a color and icon per kind of business (food, retail, beauty, auto…) with the name beside them: reps scan the map by it. A restraint pass removes color that says nothing; it never removes color the field already uses. (Dec 2026: pins were cut to ink/grey and had to be put back.)
11. **Quiet until it matters, then alive.** A deadline row (payroll) is neutral two days out. In the last hours it gets a citron beat, and once late it turns pink. Motion and color appear when they mean something and leave when they don't.
12. **Citron means go or live; pink means needs you now.** Don't spend either on decoration. Grey is the resting state.
13. **Check contrast in both themes.** Run the contrast scan in light and dark. Glass over a light map needs enough opacity to stay readable.

## Touch and feedback

14. **Destructive gestures take two steps.** A partial swipe reveals a red Remove. The rep either keeps sliding past the arm point or taps Remove. Every removal toasts with Undo. A short or accidental swipe snaps back.
15. **Every press answers.** Things you press scale down slightly on press, with a spring on release. Things that settle (the day rail, a panel opening) ease in. Every animation respects Reduce Motion.
16. **Required answers are enforced kindly.** Save waits until the one question that matters is answered. The question is marked, and the hint says "Answer the marked question to save." Optional detail folds away and keeps its open state.
16a. **Haptics mean something, and hush on the road.** A tap per tap is noise. Haptics are named by meaning (select, success, warn), a weaker one never follows a stronger one, a drag gets one tick at the line, and while the rep is driving only warnings come through. iPhone gets real taps too. See `motion.md`.
16b. **A flick is a gesture.** Reps act one-handed, walking. A quick flick down a sheet or across a card counts as much as a long pull; a slow short pull springs back. Destructive actions never fire on a flick.

## Field reality

17. **Weak signal is normal, and free servers have limits.** A business search is one request per area, remembered for the session, with the last good list as a fallback. Splitting an area into many requests looked faster but tripped OpenStreetMap's limits and left reps with "No answer" (Dec 2026, reverted).
18. **Missing data never hides a stop.** Missing hours don't set a stop aside; the business type fills in a likely pattern, labelled as such.
19. **Offline first.** Every core flow works with no signal and catches up when signal returns.
19a. **The map moves like a phone map.** Pinch stops where the fingers let go, with no snap and redraw. Pins and photos keep coming in under the finger, not after it lifts. `tests/map-feel.browser.test.cjs` holds this line; a change that breaks it doesn't ship.
19b. **The sharpest photo goes on top.** A fix for holes in one aerial layer once stacked it over the sharper NC aerial, and the map on every phone turned to blocks. Layer order is now tested, bottom to top.
19c. **Text sits on solid ground.** Frosted glass behind words cost contrast in sun and on a moving map. Reading surfaces (headers, sheets, toasts) are solid; glass is kept for controls floating over the map, and turns solid when the phone asks for less transparency or more contrast. Dot numerals only at 20 px and up. See `direction-2027.md`.

## Checking

20. **Look at it, don't just test it.** Every visible change is screenshotted in light and dark at 390 and 820 px before it ships. Tests prove behavior; screenshots prove it looks right.
21. **Test like a new rep.** Walk each flow as someone who has never seen the app, one-handed, in a hurry. Wherever they would get stuck, the design is wrong.

## Not slipping

22. **Improve, never subtract quietly.** A change that removes or replaces something reps already use (a pin color, a label, a filter, a step) says so in the PR and waits for the owner's yes. The must-keep list is `tests/keep-features.test.cjs`; the rules are in `docs/release-guardrails.md`.
23. **Ask only what applies.** A business already in the program taking a BYOK bump gets no tech, install or thermostat questions. Every input must matter for this stop.
