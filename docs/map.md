# Map (zero run cost)

Everything on the Map tab runs in the browser on free, open components. No API keys, no paid services.

| Piece | What we use | Rules we follow |
|---|---|---|
| Map library | Leaflet 1.9.4, vendored in `vendor/leaflet/` (BSD-2). Loaded locally first; unpkg only as a fallback. | Provenance and hashes in `vendor/leaflet/SOURCE.md`. |
| Base map | OpenStreetMap raster tiles | Viewed tiles only. Never prefetched, never cached by our service worker (the OSM tile policy forbids offline use of tile.openstreetmap.org). Attribution stays visible. |
| Geocoding | Automatic: every stop with a street address is placed on import, on add, on address change and when the app opens (no prompt). Nominatim, one request per second, result stored on the stop (`note.geo`) so each address is looked up once. Misses are marked (`note.geoMiss`) and not retried. | Address only, never names or account data. |
| Routing | On-device: nearest neighbour + 2-opt on straight-line distance (`planRoute`). Turn-by-turn is a hand-off to Apple Maps or Google Maps. | We don't use the public OSRM demo server; it isn't meant for production use. |
| Clustering | On-device screen-grid clusters below zoom 15 when more than 30 pins are visible (`gridClusters`). Ring shows share worked; badge shows enrollments. | |
| Areas | Rep draws a polygon; stored in `S.meta.territories`; progress = stops worked inside. Route planning respects the focused area and the status filter. | Outline only; deleting an area never touches stops or visits. |
| Search | The search icon opens a field with Cancel and category chips. Typing filters your own stops instantly (on device). Pressing Search asks Nominatim once, biased to the area on screen; never per keystroke (Nominatim's policy forbids autocomplete). The result drops a pin: add a business there (address and map location prefilled), get directions, or open the stop already on your list within ~200 ft. | Sends only the typed text. |
| Satellite | Layers → Satellite. In North Carolina from zoom 13: NC OneMap's 6-inch statewide aerials (`Orthoimagery_Latest_cached`, pre-cut web-map tiles to zoom 20). On sharp phone screens the app asks for the next zoom's tiles (`detectRetina`) so the photo isn't stretched. On phones a one-zoom-coarser NC layer sits underneath and lands first. Elsewhere, and below zoom 13: USGS The National Map imagery (1-meter NAIP, cached to zoom 16), always at the bottom. See *Satellite layers* below. | Viewed tiles kept offline, capped (`sw.js`). |
| Street View | A link on every pin, search result and business screen that opens Google Maps Street View at that spot (official Maps URL, no key). | Sends only coordinates, and only when the rep taps it. |
| Understanding a search | `parseMapQuery` reads what was typed: a 5-digit ZIP shows the ZIP outline (U.S. Census TIGERweb ZCTA, falling back to Nominatim); a town, county or place shows its outline (Nominatim `polygon_geojson`); words like "small business", "restaurants in Raleigh", "salons open now", "coffee near me" become a business search. "Small / local / independent" turns on Local only. | Sends only the typed text. |
| Businesses on the map | Zoomed in to town level (13+), every named business OpenStreetMap knows shows as a small dot colored by type; from 15 as an icon pin (fork, cart, scissors…), and from 16 with its name beside it, like any map app. Overlapping names are skipped. The card shows Open · Closes 9:30 PM when hours are listed, and links to reviews on Google. Tap one for hours, directions, Street View and **+ Add to my list** (added with its pin). Businesses already on your list show only as your own stop. Layers → Businesses turns it off. The view is snapped to a 0.02° grid so small pans reuse one answer. | Sends only a bounding box. |
| Last knock and Outcome | Two chips on the map bar. Last knock: Today, last 30 days, 30/60/90 days or a year ago, never knocked. Outcome: what happened at the last knock (DM not in, Revisit, Declined, Vacant / closed, Not eligible, Enrolled), each with a count of the stops the other filters leave. Together they show the day's knocks of one kind ("Today" + "DM not in"). Show all stops clears every filter. | On the phone only. |
| Open now | Chip on the map bar, always there. Your stops: only those open now by confirmed or posted hours. Businesses: closed ones hide, unknown hours stay as small faded icons without names. | On the phone only. |
| Satellite labels | Road names, shields and town names from the same vector map, over the photo: white text with a dark halo, each name drawn once (no tile-edge repeats). Layers → Roads and town names. | Viewed tiles only. |
| Updates | When the rep returns to the app, it compares its own code with the live site and reloads into a new release (or offers Update if a card or form is open). | Same-origin request only. |
| Business search | Overpass API (OpenStreetMap) for named shops, offices, restaurants, services, churches and similar inside the outline or the screen (max ~1.2° across). | Sends only a bounding box. OSM can miss businesses, especially in rural areas, so every list links to the same search on Google Maps. |
| Filters Google Maps doesn't have | Local only (no brand tag), Open now (from OSM `opening_hours`), Skip rush (an estimate from business type and the clock, labelled as one), In DEP (inside the utility service area), LMI area (HUD low-to-moderate income tract, 51%+), Not on my list, type, nearest or A–Z. | Rush, service area and LMI are area context. LMI describes the census tract, never the business or owner, and isn't stored on a record. |
| Add from results | One tap adds the business with name, address, type, map location and its published phone (marked public), discovery = independent. Parsed hours are saved as posted hours with the OSM page as the source, so they feed the hours filters. Undo in the toast. | Same boundary as any added business: no account numbers. |
| Outlines to areas | Any ZIP, town or county outline can be saved as an area (simplified to ≤400 points). | |
| Utility service area | Layers → "Duke Energy Progress service area" (name in `S.meta.utilityName`): federal Electric Retail Service Territories via PNNL's public ArcGIS service. Towns and co-ops the utility doesn't serve are holes, so they count as outside. Cached on the phone 30 days. | Approximate. Confirm eligibility with the utility. |
| More AC units | Results filter and tag for small commercial types likely to have several central AC or heat-pump units (churches, clinics, childcare, gyms, restaurants, offices, showrooms), because summer credits are per thermostat. Lodging (room units) and big stores (building controls) are left out because Duke lists those setups as ineligible (`energyHeavy`). | Type-based guess, labelled by reason. |
| Property owner | Business screen → Property owner: the parcel under the pin from NC OneMap statewide parcels (county tax data): owner of record, owner type, use, building and land value, acres. Copy owner, then search the NC business registry by hand. | Sends only the pin's coordinates. Shown on screen, never saved. Owner mailing address isn't shown (often a home). The registry forbids automated searches, so FieldMind only links to it. |
| Live location | If the phone already allows it, the dot turns on by itself; otherwise a "Turn on" prompt. If blocked, the prompt opens step-by-step fixes for iPhone and Android. "Me" follows you until you drag the map. Used only on the phone; never saved or sent. | Needs https (GitHub Pages is). The Claude app may not pass location through. |
| Installer and install runs | You → Tools → Installer: a name and the town they work from (stored in the rep's data, never in code; this repo is public). Enrollments waiting for install are grouped by install date and ordered out from the base and back. Send shares name, address, kW and level plus Google Maps links (≤3 waypoints each, the phone-browser limit). Never account numbers or contacts. | |
| Offline shell | `sw.js` caches this site's own files (app + Leaflet). Cross-origin requests pass through untouched. | Registered only on https and never inside Claude artifacts. |

Pure helpers (`parseMapQuery`, `parseOsmHours`, `hoursStatusAt`, `likelyRush`, `inUtility`, `simplifyRing`, `geoDist`, `planRoute`, `planTimedRoute`, `hoursFit`, `openStatusLine`, `pointInPolygon`, `gridClusters`, `territoryProgress`, `routeCandidate`) are covered by `tests/map.test.cjs` and `tests/pull-list.test.cjs`; the pull-a-list flow by `tests/pull-list.browser.test.cjs`.

## Pull a list and route it

Search the map the way you'd say it: "locally owned nail salons", "barbershops open at 1", "local businesses that close by 3 in 27601", "smoke shops near me", "nail salons open tomorrow". `parseMapQuery` reads:

- **Kind**: a category (`BIZ_CATS`) and, when named, a narrower kind (`BIZ_SUBTYPES`: nail salons, barbershops, smoke and vape shops, pizza and so on). "Barbershops" is a salon, not retail.
- **Local**: "local", "locally owned or operated", "independent", "family owned", "non-chain". Chains are places OpenStreetMap tags with a brand.
- **When**: "open at 1" (1–6 with no AM or PM reads as afternoon), "closes by 3", "tomorrow", a weekday. The results panel has the same three controls (Day · Open at · Closes by). Places with no posted hours are left out of an hours filter; "+ N with no posted hours" adds them back.

From the results:

- **Route these** adds every result to your list (up to 60, nearest first; one already on the list is matched, never duplicated, and keeps its holds) and makes the route. For today it's on the map now. For another day it's saved (`meta.planned[date]`) and becomes that morning's route. Today's glance shows it.
- **Add all to my list** adds them without a route. Both have Undo.
- Routes respect hours (`planTimedRoute`): about 20 mph plus 10 minutes a door, places closing soonest come first, one that would be closed when you'd arrive is skipped ahead to, and ones you can't reach in time go last. With no hours it's the plain nearest route.

On a business's card (a map pin, or a stop on your list):

- The hours line says when it next opens: "Closed today · Open tomorrow 10 AM–6 PM". **Hours this week** shows the week.
- **Add to today's route**, or when it's closed today, **Plan for tomorrow** (the next day it opens). A stop already on a route says so.
- Numbers and links: **your number** first (from their card or the owner, added with **+ Add a number**), then the listed number, email and website, each with Call, Email or Open. The Call button in the bottom row uses your number when there is one.

**New this year** (or "new nail salons" in search) keeps places that list an opening date in the last year, or that first appeared on OpenStreetMap in the last year and have barely been edited since. It's a hint from the map's edit history, not a record of when a business opened.

**Who owns the business and the building** (on every card) looks up the county property record for the spot and compares the owner of record with the business name: "The business likely owns the building" when they share a name, otherwise "The business likely rents" with the building owner's name. Who runs the business comes from public registries, opened as links with the business name: OpenCorporates and the NC Secretary of State (registered agent and officers). Managers aren't in any public record; ask at the door and save the name as the contact.

**Building details: A/C, heat, year** (on the property sheet, Sampson County so far) opens the county's own property card for the parcel, where Comm Bldg Summary shows Air (central or not) and the heat system. See `docs/counties/sampson.md`.

Hours, phone, email and website come from OpenStreetMap, which is free and can be missing or out of date. Google's own listing data needs a paid Google Places API key, and Google's terms don't allow keeping it; the card links to the business on Google Maps to compare.

## Base map

The street map is a vector map: OpenFreeMap's free "liberty" style (OpenStreetMap data, no key, no view limits), drawn by vendored MapLibre GL inside Leaflet (`vendor/maplibre/`). Roads and text are drawn on the phone at its real sharpness and each name appears once, so it reads like a phone map app instead of enlarged picture tiles. The map's own shop icons and 3D buildings are left out; FieldMind draws businesses. If the phone has no WebGL or OpenFreeMap can't be reached, the old OpenStreetMap picture tiles are used instead.

## Satellite layers: order, history and the December 11 regression

**Bottom to top:** USGS (1-meter, every zoom it has, stops at 16) → NC OneMap quick layer (phones only, one zoom coarser, a quarter of the download) → NC OneMap sharp layer (6-inch, next zoom on sharp screens) → street names (vector, `fmLabels` pane). The sharpest photo is always on top; a coarser one only shows where a sharper one has no tile yet. `tests/map-feel.browser.test.cjs` checks this order, the smoothing, and the zooms each layer asks for.

**How it was built.** First map: plain OpenStreetMap tiles (`b81e03c`, Dec 4). Satellite button with USGS imagery and roads (`61b6ef7`). USGS photo only plus an NC OneMap layer (`e3cd87f`, Dec 5). NC OneMap 6-inch tiles at phone sharpness (`37b542d`). Vector street map and names over satellite (`11b585a`). Offline keeping (`4939ac6`). Faster offline cache (`34e0512`, Dec 9). Routes on roads (`098e48c`, Dec 10).

**The hidden dependency.** From `e3cd87f` on, `setBaseLayer` stacked layers by calling `bringToBack()` on each in list order. That leaves the *last* layer at the bottom, so the NC aerial was always **under** USGS. It still looked sharp on phones because `11b585a` gave USGS `detectRetina`: at street zoom it asked for zoom-17 tiles, which USGS doesn't have, and the NC aerial showed through the holes.

**The regression.** "Satellite: no beige holes on phones" (`5aae2f9`, shipped Dec 11) capped USGS so it stopped asking for missing tiles. The holes closed, USGS covered the NC aerial everywhere, and every phone saw a blocky 1-meter photo. Leaflet's Safari rule (`image-rendering: -webkit-optimize-contrast`) made the stretched photo look like hard blocks.

**The fix.** Layers stack first to last on purpose (`ls.slice().reverse()` before `bringToBack`), the quick NC layer covers the wait for the sharp one, and stretched tiles are smoothed. A colour-coded check (USGS red, NC green, USGS answering nothing past 16 like the real server) showed: before Dec 11 green at zoom 15.5, 17 and 18.4; the Dec 11 build red at all three; the fix green at all three.

**Rule for later changes:** never rely on one layer's missing tiles to reveal another. If a layer should win, put it on top and test the order.

## Not built, and why
- **Offline base map:** needs self-hosted tiles (for example a Protomaps PMTiles extract of the service area). Free to host on GitHub Pages only if the extract stays under the 100 MB file limit; worth doing once the service area is fixed.
- **Road-network routing:** needs our own OSRM or Valhalla server, which has a run cost.
- **Bulk geocoding:** the US Census batch geocoder is free and built for this, but it has no browser access; it belongs in the research engine (`research/`), not the app.
- **Live busyness ("popular times"):** no free or licensed source exists. Skip rush is an estimate and says so.
- **Owner names and direct contacts:** paid tools (Apollo, Openmart and similar) cost money and often hold personal data. The free public source for NC is the Secretary of State business registry (registered agent and company officials); look it up by hand from the business name.

## Screens

Three tabs: **Map · Today · You**. There is no top bar.

- **Map** fills the screen. At the top: one search field (stops, addresses, businesses, towns) with **+** beside it to add a business, then three quick filters (Open now · Come back · New). On the right: three buttons (Layers · Route · Me). Areas and install runs live inside Layers. Pinch to zoom; there are no zoom buttons. The summary at the bottom ("12 to knock · 3 today · 1 enrolled") opens the list.
- **Today**: three numbers (visits today, due back, kW this month), one Next up card with Go and Open, the Workday timer, then three sections: Come back · Saved · Customers.
- **You**: sync status, three progress tiles, your list (Import · Paste · Add), tools (Research · Installer · Hours and miles), then settings, backup and credits.

## Taps and gestures

| Gesture | On a stop | On a business (not on your list) | On the map |
|---|---|---|---|
| Tap | Knock card: hours, one line of what matters now (follow-up due, last try, research), four big outcomes, Directions, Call, Street View, Full record | Business card: type, hours, Add to my list (then straight to the knock card), Directions, Call, Website, reviews on Google | Closes the card |
| Press and hold | Quick-log ring: four outcomes around the pin. Slide to one and let go, or tap one. Logs with the smart default and shows Undo and the next stop | (same as tap) | Dropped pin: the address there, businesses within ~300 ft, Add a business here (address and pin prefilled), Owner, Directions, Street View |
| Double tap | Zoom | Zoom | Zoom |
| Swipe the card down | Puts it away | | |

**Knock flow:** outcome → one question with a preselected answer → save → check mark, "Back Tue 2:00 PM", and **Next up** (nearest open, unworked stop, with distance and Go). No answer and Come back suggest return times from the business's hours, and prefer mornings when the last miss was in the afternoon. Not interested asks the reason and when to try again (default 6 months). Enrolled opens the full enrollment form. Each visit records how far the rep was from the door (feet, when location is on) as `distFt` and `atDoor`; never a location. Suppressed and locked-out stops show no outcomes and the ring won't open.
