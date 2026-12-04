# Map (zero run cost)

Everything on the Explore map runs in the browser on free, open components. No API keys, no paid services.

| Piece | What we use | Rules we follow |
|---|---|---|
| Map library | Leaflet 1.9.4, vendored in `vendor/leaflet/` (BSD-2). Loaded locally first; unpkg only as a fallback. | Provenance and hashes in `vendor/leaflet/SOURCE.md`. |
| Base map | OpenStreetMap raster tiles | Viewed tiles only. Never prefetched, never cached by our service worker (the OSM tile policy forbids offline use of tile.openstreetmap.org). Attribution stays visible. |
| Geocoding | Nominatim, one request per second, result stored on the stop (`note.geo`) so each address is looked up once. Misses are marked (`note.geoMiss`) and not retried. | Address only, never names or account data. |
| Routing | On-device: nearest neighbour + 2-opt on straight-line distance (`planRoute`). Turn-by-turn is a hand-off to Apple Maps or Google Maps. | We don't use the public OSRM demo server; it isn't meant for production use. |
| Clustering | On-device screen-grid clusters below zoom 15 when more than 30 pins are visible (`gridClusters`). Ring shows share worked; badge shows enrollments. | |
| Areas | Rep draws a polygon; stored in `S.meta.territories`; progress = stops worked inside. Route planning respects the focused area and the status filter. | Outline only; deleting an area never touches stops or visits. |
| Offline shell | `sw.js` caches this site's own files (app + Leaflet). Cross-origin requests pass through untouched. | Registered only on https and never inside Claude artifacts. |

Pure helpers (`geoDist`, `planRoute`, `pointInPolygon`, `gridClusters`, `territoryProgress`, `routeCandidate`) are covered by `tests/map.test.cjs`.

## Not built, and why
- **Offline base map:** needs self-hosted tiles (for example a Protomaps PMTiles extract of the service area). Free to host on GitHub Pages only if the extract stays under the 100 MB file limit; worth doing once the service area is fixed.
- **Road-network routing:** needs our own OSRM or Valhalla server, which has a run cost.
- **Bulk geocoding:** the US Census batch geocoder is free and built for this, but it has no browser access; it belongs in the research engine (`research/`), not the app.
