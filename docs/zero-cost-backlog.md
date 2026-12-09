# Zero-run-cost backlog · December 5, 2026

Everything here can be built with free public data or on the phone, with no paid service or server. Ordered by field value. Sources: the December 3 master handoff (sections 07-24), the December 4-5 end-to-end audit, and the field research the rep sent (PropStream-style property scouting, EnergyWise Business terms, owner lookups).

| # | Item | Status |
|---|---|---|
| 1 | One search: the Search tab hands off to the map; names with a category word look the name up first | Done (Dec 5) |
| 2 | Enrollment lifecycle: agreed, submitted, confirmed, install scheduled, installed, first credit verified; Pipeline shows customers and next step | Done (Dec 5) |
| 3 | Thermostats per enrollment with the summer credit estimate | Done (Dec 5) |
| 4 | Property scout (PropStream-style, free): owner of record, owner mail here or elsewhere (landlord signal, address never shown), same owner's parcel count in the county, use, year built, buildings, last sale, values, source | Done (Dec 5) |
| 5 | Customer recap by text or email, and the install as a calendar file | Done (Dec 5) |
| 6 | Parcel scout from the map: tap and hold any building to see its property record before adding it; Add business here prefills the site address | Done (Dec 5) |
| 7a | Install dates on the calendar: install time, Add to calendar on save, upcoming installs on Today and Pipeline, Add all to calendar | Done (Dec 5) |
| 7 | First bill credit: expected amount (thermostats × level), where it shows on the bill, the bill date, amount and how it was confirmed; "Not yet" keeps the step open and reminds again 30 days later | Done (Dec 5) |
| 8 | Already has Duke's thermostat: level (30/50/75/unsure), thermostats, credit awareness, winter option; saved as an existing-participation outcome, never a new enrollment; shows upgrade, winter and credit-education paths with current amounts | Done (Dec 5) |
| 9 | Calendar files for follow-ups and firm appointments (timed, with a 30-minute reminder); the next follow-up now shows on the business overview | Done (Dec 5) |
| 10 | When to go on the business screen: open now, likely busy time and best window by business type (labelled estimates), who to ask for and when, and what is still unknown | Done (Dec 5) |
| 11 | Event-weather heads-up on Today from the National Weather Service (free API): heat or cold advisories, afternoons 92°F+ and nights 25°F or colder, labelled a rule of thumb | Done (Dec 5) |
| 12 | Today at a glance: next timed follow-up, installs today and tomorrow, follow-ups due and overdue, enrollments to submit, customers needing a step, planned stops, field time left | Done (Dec 5) |
| 13 | Print label (3 x 2 in) for an install or a follow-up through the phone's print sheet, with the rep's name and phone from Settings | Done (Dec 5) |
| 14 | GPS miles while "Driving" is on: live total on the Workday card, prefilled when the drive ends, editable; only the total is kept; off switch in More → Settings | Done (Dec 5) |
| 15 | Shopping-center sheet: tenants with hours, status, visits and commitments in one place, plus the parcel owner | Done: counts, tenant status, Property owner, Other tenants here |
| 16 | Results by area report (income, LMI, and demographics after the fact, never as a targeting filter) | Waiting on the rep's yes |

Not zero-cost or not allowed, so not on the list: live busyness, Google Places data, paid owner lookups (PropStream, Reonomy, Apollo, Openmart), automated NC Secretary of State searches, road-network routing (needs a server), offline base map tiles (needs hosting a large extract).

## Added Dec 2026 from links the user sent

| # | Item | Status |
|---|---|---|
| 17 | Power outages now: Duke's public outage feed (ArcGIS "Duke Energy Distribution Outages for public use") as a map layer, a warning on a stop's overview, and a line on the property card | Done |
| 18 | Who supplies power: NC Commerce map of city utilities and co-ops. Inside one, the business is not a Duke customer | Done (property card) |
| — | Census business counts by ZIP (the Mango "businesses by ZIP" idea) | Skipped: the Census API now needs a key. The map finder already counts businesses inside a ZIP outline |
| — | AccessNC community reports, poweroutage.us | Links only: county economic reports and a paid outage API; no field use beyond the Duke feed |
| 19 | Paste a public business directory (chamber, town, downtown listings): name, address, published phone, category; duplicates skipped; pins placed only if you say so | Done |
| 20 | Data sources and credits in Settings; OpenStreetMap credit kept on satellite view (ODbL) | Done |
| — | SBA HUBZone map, Census Business Builder, MapBusinessOnline, plat maps, town profile sites, EDC property listings, NCDOT county maps | Not added: no field decision depends on them, or the data is already in FieldMind (parcels via NC OneMap) |

## Added Dec 9, 2026: fill in what FieldMind already knows

| # | Item | Status |
|---|---|---|
| 21 | Names fill themselves in: in Log visit (decision-maker) and Edit business (public contact), names already known for the stop are offered before you type; 3 letters in, the only match is finished for you, and its role (Owner, Manager, Building owner) comes with it. Sources: your notes, the research brief, the public contact, and the county property record (looked up quietly by map spot; LAST FIRST names shown first-last; companies skipped). A role you typed is never overwritten | Done |
| 22 | Add business fills itself in from the name: typed names are matched against public listings (OpenStreetMap) around the tapped spot, the map or your location, fetched once per area and kept on the phone, so each letter costs nothing. A tap fills address, ZIP, phone, email, website, map spot, type and posted hours | Done |
| 23 | Paste from Google Maps or Apple Maps (Share → Copy): name, address, phone, website and map spot are read from the shared text and link on the phone, nothing sent. A short link with only the name is completed from nearby listings or the shared spot's address. Map search "No match" now offers Add it here | Done |

Google's own listing data (phone, hours from Google) still needs Google's paid Places API and a key, and reading Google pages directly isn't allowed, so FieldMind takes Google data only through what the rep pastes. Pulling a phone or email off a business's own website needs a server (browsers block reading other sites); it's a candidate for the research engine, not the app.
