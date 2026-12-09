# How FieldMind borrows: inspiration rules

The December 2026 redesign is the **floor**. Nothing ships below it, and every later change tries to raise the **ceiling**. This page covers how we use outside work to get there without copying it.

## The 3% rule, made stricter

Virgil Abloh's "3% rule" says you can make something new by changing an existing design about 3%. It's a good way to think about design, but it is **not a legal test**. Copyright protects how something is expressed, and trade dress protects a recognizable overall look. A 3% change to someone's screen is still their screen.

So FieldMind uses the idea the other way around:

1. **Take the principle, never the expression.** "One bright accent per region" is a principle. Their lime pill on their chart is expression. We keep principles and leave every pixel behind.
2. **Change the 97% that makes it ours.** The rep's work loops, our brain mark, our Daylight colors (citron `#DCEF55`, not anyone's lime), Urbanist and Doto, our words, and our icons all have to be our own. What carries over is the remaining 3%: proportion, rhythm and restraint.
3. **Nothing crosses over as a file.** No screenshots, images, icons, fonts, copy or code from a reference goes into the repo. References stay in a scratch folder and get deleted.
4. **No names.** No studio, client or product name appears in the app, the docs or the marketing. We never say or imply "designed by" or "in the style of" a named studio.
5. **Original data only.** Every sample screen uses synthetic businesses ("Synthetic Salon", "Example Bakery").
6. **One test before shipping:** set our screen next to the reference. If someone could mistake one for the other, rework it until they couldn't.

## The Frosted Signal playbook, adapted

The playbook measured a style: frosted glass, dot-matrix hero numbers, near-monochrome UI and one lime accent. Here is what we kept, what we changed and why.

| Playbook | FieldMind | Why |
|---|---|---|
| Lime `#dcfc34` | Citron `#DCEF55` plus pink `#FF3D8C` for urgent | Our brand colors predate the playbook. Pink marks the things a rep must act on today. |
| Helvetica Neue | Urbanist, self-hosted (OFL) | Helvetica Neue is a licensed font we can't ship. Self-hosting means no font requests leave the phone. |
| Doto from Google Fonts | Our own FieldMind Dots (round dots, drawn in `numerals-build.py`; Doto was self-hosted until Dec 2026) | Loading fonts from Google's servers sends each visitor's IP address to Google. A German court fined a site for this in 2022. |
| Never bold | Weight 600 for labels and buttons | Reps read FieldMind in direct sun. Light type washes out outdoors. |
| One dot numeral per card | Dot numerals only for live counts (funnel, tiles, timer) | Same rule: one hero figure, everything else in sans. |
| Glass with a lit top edge | Glass only on the dock, map controls and search | Glass needs color under it. The map gives that; plain pages get solid cards. |
| Every list row ends in a value pill | Rows end in a value or a chevron | A chevron tells a rep a row opens. Values show where a count matters. |
| Staged device shots, grain, photography | Not in the app | Staging is for marketing. Any photo must be licensed or our own. |

## Floor checklist (every screen, light and dark)

- Ink means act, citron means signal, pink means urgent. Each appears at most once per region.
- Corners come from 16, 24, 28 or pill. Cards lift with one soft shadow and have no borders.
- Live numbers use FieldMind Dots (our own round-dot numerals); a digit inside a sentence stays in Urbanist. Everything else uses Urbanist, in sentence case.
- Contrast is at least 4.5:1 for text, with tap targets of at least 44px.
- It works offline, and fonts and icons come from the app itself.
- It's checked in screenshots at 390 and 820 px wide, in light and dark.
- Quiet: one idea per card. A row ends in a value or a chevron; a pill appears only when there's a status. Only the primary button carries an arrow. Sentence case, no all-caps labels.

## Ceiling: what we explore next

- **Motion:** count-up on live numbers, a spring on the dock, and swipe follow-through. All of it respects Reduce Motion.
- **Map as the home surface:** glass sheets that fold to a header (done), and route progress (done: the route card counts "3 of 6" and the next stop sends out one faint beacon ring; worked stops are not re-marked on the map, their own pins already say how it went).
- **Data views:** thin, almost colorless lines with one citron point. These are for week and month trends on You (done: Weeks or Months on You, the current point pulsing like the beacon).
- **Staging** for a public case study: our own device photos, synthetic data and grain. It goes on a separate page, never in the app.
