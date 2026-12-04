# Leaflet 1.9.4 (vendored)

- Source: official release asset https://github.com/Leaflet/Leaflet/releases/download/v1.9.4/leaflet.zip
- License: BSD 2-Clause (see LICENSE)
- Build header: "Leaflet 1.9.4+v1.d15112c"
- Verified 2026-12-04: all 79 files embedded in leaflet-src.js.map match the source at commit d15112c9 (tag 1.9.4) after line-ending normalization; leaflet.css matches the published SRI sha512-Zcn6bjR/8RZbLEpLIeOwNtzREBAJnUKESxces60Mpoj+2okopSAcSUIUOseddDm0cxnGQzxIR7vJgsLZbdLE3w==.
- The only URLs in leaflet.js are the SVG namespace and leafletjs.com (attribution link).

| File | sha256 |
|---|---|
| leaflet.js | `85d455b4522415f6badc42a0e7d17c919d100347d6b8958bd0dc738fdecd6d50` |
| leaflet.css | `a7837102824184820dfa198d1ebcd109ff6d0ff9a2672a074b9a1b4d147d04c6` |

Why vendored: AGENTS.md requires the app to work without a CDN. index.html loads this copy first and falls back to unpkg only if it's missing.
