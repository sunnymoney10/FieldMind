# Legal precautions

FieldMind can't be lawsuit-proof, and this isn't legal advice. Before inviting reps beyond the pilot, have a lawyer review the Terms, the Privacy Policy and this list. What follows covers the risks common to AI-built apps and what we already do about each.

Status: ✅ in place · 🔜 do before inviting reps · 📈 do when scaling.

## 1. Intellectual property

| Risk | What we do | Status |
|---|---|---|
| Copying a design studio's work | Principles only, no assets or names. See `design-system/inspiration-rules.md`. No reference images in the repo. | ✅ |
| Font licenses | Every font is self-hosted under the SIL Open Font License, with the license files in `vendor/fonts/`. No Helvetica, no paid fonts. A test checks the font list and the licenses. | ✅ |
| Google Fonts privacy cases (German courts, 2022) | No requests to fonts.googleapis.com or gstatic.com. Fonts load from the app. | ✅ |
| Open-source licenses | Leaflet (BSD-2) is bundled with its license. Keep `vendor/*/LICENSE*` with every vendored file. | ✅ |
| AI-written code that copies licensed code | Code is written for this app. Don't paste large blocks from outside sources without checking their license. | ✅ ongoing |
| Trademarks (Duke Energy, EnergyWise, Itron) | Names are used only to describe the program. No logos. The Terms say FieldMind is independent and not endorsed. | ✅ |
| Our own name | Run a trademark search for "FieldMind" in software (USPTO class 9 and 42) before any public launch. | 🔜 |

## 2. Data and privacy

| Risk | What we do | Status |
|---|---|---|
| Utility customer data (contract and NDA exposure) | Identifiers are dropped at import and stripped from anything inbound. A database guard rejects them. Covered by security and policy tests. | ✅ |
| Personal data in public research | Business-level public data only. Research sends a business name and address, nothing else. | ✅ |
| Location tracking | GPS is used only for distance and miles. Only totals are kept, never a location trail. | ✅ |
| Breach-notification laws (NC and other states) | Supabase with row-level security. No secrets in the repo. Write a one-page incident plan: who to tell and by when. | 🔜 |
| State privacy laws (CCPA and others) | Below their size thresholds during the pilot. Export and delete are already in the app. Recheck if you pass 50,000 users or start selling. | 📈 |
| Children | 18+ is required at sign-in. | ✅ |

## 3. Third-party services (terms of use)

| Service | Its rule | What we do | Status |
|---|---|---|---|
| OpenStreetMap data | ODbL: attribution required | Attribution on the map and in the Terms | ✅ |
| Nominatim (address lookup) | At most 1 request a second, no search-as-you-type, bulk geocoding discouraged | One shared queue spaces every request 1.1 s apart and caches repeats. No autocomplete. | ✅ |
| Nominatim for large imports | Bulk use isn't allowed | Before many reps import big lists, move bulk geocoding to the U.S. Census geocoder (public domain) or a paid geocoder | 📈 |
| OpenFreeMap (main map) | No general limits. Automated collection is allowed only as user-started offline downloads: at most 3,000 tiles and 50 MB each, 4 requests at a time, with a User-Agent that names the app (checked Dec 2026) | Keeps only tiles the rep has already looked at, capped at 4,000, plus the style file. No bulk prefetch. A "save this area" download would need OpenFreeMap's OK first, because a browser can't set its own User-Agent | ✅ |
| FOSSGIS routing server (routing.openstreetmap.de) | At most 1 request a second, no heavy use, attribution and a "fix the map" link, valid user agent and referrer | Only when a route is on the map. One queue spaces requests 1.1 s apart; stop-to-stop paths are kept on the device; the leg from the rep is asked again at most every 20 s and only when they leave the path; a failure backs off a minute. Credit and Fix the map link join the map credits. Disclosed in the Privacy Policy, including that the rep's position is sent. | ✅ |
| tile.openstreetmap.org | Light use only, attribution required | Fallback layer only. The main map uses OpenFreeMap. | ✅ |
| Overpass API (business search) | Fair use | Searches are user-initiated, never automatic sweeps | ✅ |
| USGS imagery, Census ZIP outlines, NWS weather | Public domain | Credited | ✅ |
| Google, Apple Maps, Street View | Links only | We open their pages and never scrape them or call their APIs | ✅ |

## 4. Consumer and field-work law

| Risk | What we do | Status |
|---|---|---|
| Texting businesses (TCPA, carrier rules) | Calls and texts open the rep's own phone, one at a time. No autodialer, no bulk texting. The Terms require permission before texting. | ✅ |
| Do-not-contact | Contact holds are respected and can't be removed by imports | ✅ |
| Distracted driving | The Terms say not to use FieldMind while driving. Routes are set before you go. | ✅ |
| Wage and hour disputes | Hours and miles are labeled the rep's own notes, not an official payroll or tax record | ✅ |
| Solicitation permits | The Terms require following local solicitation laws. The app doesn't check permits. | ✅ |

## 5. Accessibility (ADA claims against apps)

Labels on icon buttons, 44 px tap targets, 4.5:1 text contrast, keyboard and screen-reader paths, and Reduce Motion are all supported. 🔜 Before launch, run an automated audit (axe) and a VoiceOver pass, then publish a short accessibility statement with a contact.

## 6. Security basics for an AI-built app

- ✅ No secrets in the repo. The Supabase anon key is public by design and protected by row-level security.
- ✅ All user text is escaped before rendering (`esc`). A test suite covers injection paths.
- ✅ The service worker caches only the app's own files.
- 🔜 Add a Content-Security-Policy that lists the hosts the app really calls (the map, lookups and Supabase). Test it offline and online before shipping.
- 🔜 Turn on GitHub secret scanning and Dependabot alerts.
- 🔜 Sign a Supabase data processing agreement and confirm the region.

## 7. Before inviting reps (checklist)

1. Fill the placeholders in `terms.html` and `privacy.html`: publisher name, contact email, state.
2. Lawyer review of both documents and this list.
3. Trademark search for "FieldMind".
4. A one-page incident plan.
5. An accessibility audit and statement.
6. Confirm with the program administrator that reps may use their own tools, and that FieldMind's data boundary meets their contract.
