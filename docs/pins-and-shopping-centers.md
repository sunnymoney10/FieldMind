# Map pins and shopping-center membership · December 4

Built on WiseGuy PR #12 at 99e5275. Explore → Online street map → Drop business pin opens an unsaved business form at the selected coordinates. Use map center supports keyboard placement. The rep confirms the business and its acquisition source before saving. An active MIMO stop can be selected as the geographic anchor. Cancelling leaves the workspace untouched. The last street-map center and zoom are restored when the rep reopens the same route scope in the same browser session.

A business can be explicitly linked to a shopping center using a directory, on-site signage or a business representative, with a dated evidence note. The route directory lists only confirmed tenants in the selected route. Colocated pins, similar names and identical addresses do not assign tenants automatically. Corrections retain the per-business history and contact restrictions.

## Files and validation

index.html implements placement, viewport restoration and membership review. package.json and package-lock.json pin Leaflet 1.9.4 as a development dependency. tests/pin-centers.browser.test.cjs runs the actual Leaflet code with synthetic records and intercepted network requests. No provider data was fetched during validation.

154 synthetic Node and Chromium checks passed. Coverage includes cancelling placement, anchoring a dropped pin, save and reload, viewport recovery, evidence validation, failed save and retry, inspecting a center and removing one tenant without modifying its neighbors. At 4× CPU throttling and a 390 × 844 viewport, rendering the directory through layout took 18.7 ms median and 35.7 ms p95 for 2,000 synthetic tenants across 100 centers, over 30 warm samples after five warmups. This measures the local directory; street-tile latency and device GPS were outside the run.

Remaining field work includes evidence-backed open-now and closing-soon filters, broader search and field validation. Actual center coverage and membership accuracy require authorized observations. Offline coordinate entry and the local stop map remain available.
