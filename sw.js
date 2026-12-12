/* FieldMind offline shell.
   Caches this site's own files (the app, vendored Leaflet, MapLibre and fonts) so FieldMind opens with no signal.
   The map you've already looked at also stays available with no signal: OpenFreeMap's vector map (style, tiles,
   fonts, icons) and the public-domain USGS and NC OneMap aerial photos are kept in a separate, capped cache.
   Everything else cross-origin (geocoding, research, account sync, and tile.openstreetmap.org, whose policy
   doesn't allow offline use) passes straight through and is never stored. */
// The deploy writes the commit here (.github/workflows/deploy.yml), so every release gets a fresh shell cache and no
// change ever needs to bump a number by hand: hand bumps were the line every parallel branch collided on.
const CACHE = "fieldmind-shell-dev";
const MAP_CACHE = "fieldmind-map-v2"; // v2: v1 could grow slow; start it fresh
// Which cross-origin map requests may be kept, and how many of each (oldest go first).
const MAP_RULES = [
  // Only the map tiles count toward the cap. The style, letter shapes and icons are few and needed for every tile:
  // trimming them first (they are the oldest entries) left a phone with no signal unable to draw any street names.
  {test: u => u.host === "tiles.openfreemap.org" && /\/\d+\/\d+\/\d+\.pbf$/.test(u.pathname), max: 4000},
  {test: u => u.host === "tiles.openfreemap.org", max: Infinity},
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
  "./vendor/fonts/inter-latin.woff", "./vendor/fonts/ibm-plex-mono-500-latin1.woff2", "./vendor/fonts/caveat-600-latin.woff", "./vendor/fonts/urbanist-latin-var.woff2", "./vendor/fonts/fieldmind-dots.woff2"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith("fieldmind-shell-") && k !== CACHE) || (k.startsWith("fieldmind-map-") && k !== MAP_CACHE)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    const rule = MAP_RULES.find(r => r.test(url));
    if (rule) e.respondWith(mapPiece(e, req, url));
    return; // geocoder, research, account sync, OpenStreetMap tiles: network only
  }
  e.respondWith(shellFile(e, req));
});

// Network first so a deploy shows up right away; fall back to the cached copy offline.
// "no-cache" asks the server every time instead of trusting the browser's 10-minute copy (GitHub Pages sends max-age=600).
// One bar of signal is worse than none: the request neither answers nor fails. So when a kept copy exists, wait at most
// WEAK_SIGNAL_MS for the network, then open the kept copy; the download carries on and the next launch gets it.
const WEAK_SIGNAL_MS = 3000;
async function shellFile(e, req) {
  const net = fetch(req, {cache: "no-cache"}).then(res => {
    if (res.ok && res.type === "basic") { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy))); }
    return res;
  });
  e.waitUntil(net.catch(() => null));
  const kept = await caches.match(req) || (req.mode === "navigate" ? await caches.match("./index.html") : undefined);
  if (!kept) return net.catch(() => Response.error());
  let timer;
  const slow = new Promise(resolve => { timer = setTimeout(() => resolve(kept), WEAK_SIGNAL_MS); });
  return Promise.race([net.catch(() => kept), slow]).finally(() => clearTimeout(timer));
}

// Map pieces. A tile at a given address never changes (OpenFreeMap puts its build date in the tile address, and the
// aerials are years-old photos), so a kept tile is shown at once with no second download. Only the style and sprite
// files, which can change under the same address, are refreshed in the background.
// The tile goes to the map first and is kept afterwards, so keeping never slows the map down; trimming the cache to
// its caps walks every kept entry, so it runs once every 200 new tiles, not on every tile.
const STABLE = /\/tile\/|\.(pbf|png|jpe?g|webp)$/;
let added = 0, trimming = false;
async function mapPiece(e, req, url) {
  const cache = await caches.open(MAP_CACHE), hit = await cache.match(req);
  // Trim on the first new tile of each worker start too: the phone stops this worker often, so a count of 200
  // alone could be reset before it was ever reached and the cache would grow without limit.
  const keep = res => { if (res.ok || res.type === "opaque") e.waitUntil(cache.put(req, res.clone()).then(() => { if (++added % 200 === 1) return trim(cache); }).catch(() => null)); return res; };
  if (hit) { if (!STABLE.test(url.pathname)) e.waitUntil(get(req).then(keep).catch(() => null)); return hit; }
  return get(req).then(keep).catch(() => Response.error());
}
// The aerial photos come from plain <img> requests, which the browser stores as "opaque" answers and counts as
// megabytes each against the phone's storage, enough to crowd out FieldMind itself. Ask for a readable copy first;
// only a server that won't give one gets the plain request.
function get(req) {
  if (req.mode !== "no-cors") return fetch(req);
  return fetch(req.url, {mode: "cors", credentials: "omit"}).then(r => r.ok ? r : fetch(req)).catch(() => fetch(req));
}
async function trim(cache) {
  if (trimming) return; trimming = true;
  try {
    const keys = await cache.keys();
    for (const rule of MAP_RULES) {
      const mine = keys.filter(r => rule.test(new URL(r.url)));
      for (const k of mine.slice(0, Math.max(0, mine.length - rule.max))) await cache.delete(k);
    }
  } finally { trimming = false; }
}
