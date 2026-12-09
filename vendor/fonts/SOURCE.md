# Fonts (vendored, SIL Open Font License 1.1)

Served from this repo so the app makes no request to Google Fonts and works offline.

| File | From | Processing |
|---|---|---|
| inter-latin.woff | rsms/inter release v4.1 (Inter-4.1.zip, InterVariable.ttf) | Latin subset, all OpenType features kept (ss04 for distinct I/l/1). Variable axes opsz 14–32, wght 100–900. |
| caveat-600-latin.woff | googlefonts/caveat (fonts/variable/Caveat[wght].ttf) | Latin subset, pinned to weight 600 (the only weight the app uses). |
| ibm-plex-mono-500-latin1.woff2 | IBM/plex release @ibm/plex-mono@1.1.0 (IBMPlexMono-Medium-Latin1.woff2) | Unchanged. |

Subset ranges: Basic Latin, Latin-1, common punctuation and arrows, ✓ ✕ ↩ ↗ (used in the map popup).
Licenses: LICENSE-Inter.txt, LICENSE-Caveat.txt, LICENSE-IBM-Plex.txt.

| File | sha256 |
|---|---|
| caveat-600-latin.woff | `f4f7cd4a07a0a6244b58b73ec642c110f9e480480086f3d6b138b928c615fed2` |
| inter-latin.woff | `0e33ac7c8f48543202083e1b3d968d9096ce6e5743766132e95d7b4cfd966c33` |
| ibm-plex-mono-500-latin1.woff2 | `5a04b514a778c1ae60bf8a8cfd512597f298f4e51eeecbbb4d87bf21c7b932ba` |
| `urbanist-latin-var.woff2` | npm `@fontsource-variable/urbanist` 5.3.1 (Urbanist Project Authors) | none; variable weight 100–900, Latin subset |
| `fieldmind-dots.woff2` | Drawn for FieldMind by `design-system/numerals-build.py` (no outside font data) | round-dot numerals: digits and . , : / % + - only; everything else falls back to Urbanist |
