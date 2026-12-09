/* FieldMind offline shell.
   Caches this site's own files (the app, vendored Leaflet, MapLibre and fonts) so FieldMind opens with no signal.
   The map you've already looked at also stays available with no signal: OpenFreeMap's vector map (style, tiles,
   fonts, icons) and the public-domain USGS and NC OneMap aerial photos are kept in a separate, capped cache.
   Everything else cross-origin (geocoding, research, account sync, and tile.openstreetmap.org, whose policy
   doesn't allow offline use) passes straight through and is never stored. */
const CACHE = "fieldmind-shell-v30";
const MAP_CACHE = "fieldmind-map-v1";
// Which cross-origin map requests may be kept, and how many of each (oldest go first).
const MAP_RULES = [
  {test: u => u.host === "tiles.openfreemap.org", max: 4000},
  {test: u => u.host === "basemap.nationalmap.gov" && /\/USGSImageryOnly\/MapServer\/tile\//.test(u.pathname), max: 800},
  {test: u => u.host === "services.nconemap.gov" && /\/Orthoimagery_Latest_cached\/ImageServer\/tile\//.test(u.pathname), max: 800},
];
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest", "./terms.html", "./privacy.html",
  "./legal.css", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/favicon.svg",
  "./vendor/leaflet/leaflet.js", "./vendor/leaflet/leaflet.css",
  "./vendor/maplibre/maplibre-gl.js", "./vendor/maplibre/maplibre-gl.css", "./vendor/maplibre/leaflet-maplibre-gl.js",
  "./vendor/leaflet/images/marker-icon.png", "./vendor/leaflet/images/marker-icon-2x.png",
  "./vendor/leaflet/images/marker-shadow.png", "./vendor/leaflet/images/layers.png", "./vendor/leaflet/images/layers-2x.png",
  "./vendor/fonts/inter-latin.woff", "./vendor/fonts/ibm-plex-mono-500-latin1.woff2", "./vendor/fonts/caveat-600-latin.woff", "./vendor/fonts/urbanist-latin-var.woff2", "./vendor/fonts/doto-latin-var.woff2"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("fieldmind-shell-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    const rule = MAP_RULES.find(r => r.test(url));
    if (rule) e.respondWith(mapTile(req, rule));
    return; // geocoder, research, account sync, OpenStreetMap tiles: network only
  }
  // Network first so a deploy shows up right away; fall back to the cached copy offline.
  // "no-cache" asks the server every time instead of trusting the browser's 10-minute copy (GitHub Pages sends max-age=600).
  e.respondWith(
    fetch(req, {cache: "no-cache"}).then(res => {
      if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())))
  );
});

// Map pieces: show the kept copy at once and refresh it in the background; with no signal, the kept copy is it.
async function mapTile(req, rule) {
  const cache = await caches.open(MAP_CACHE), hit = await cache.match(req);
  const fresh = fetch(req).then(async res => {
    if (res.ok || res.type === "opaque") { try { await cache.put(req, res.clone()); trim(cache, rule); } catch (e) {} }
    return res;
  });
  if (hit) { fresh.catch(() => null); return hit; }
  return fresh.catch(() => Response.error());
}
let trimming = false;
async function trim(cache, rule) {
  if (trimming) return; trimming = true;
  try { const keys = (await cache.keys()).filter(r => rule.test(new URL(r.url)));
    for (const k of keys.slice(0, Math.max(0, keys.length - rule.max))) await cache.delete(k); }
  finally { trimming = false; }
}
