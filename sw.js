/* FieldMind offline shell.
   Caches only this site's own files (the app, vendored Leaflet and fonts) so FieldMind opens with no signal.
   Map tiles, geocoding and every other cross-origin request pass straight through and are never stored:
   the OpenStreetMap tile policy does not allow offline use of tile.openstreetmap.org. */
const CACHE = "fieldmind-shell-v9";
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest", "./terms.html", "./privacy.html",
  "./legal.css", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/favicon.svg",
  "./vendor/leaflet/leaflet.js", "./vendor/leaflet/leaflet.css",
  "./vendor/maplibre/maplibre-gl.js", "./vendor/maplibre/maplibre-gl.css", "./vendor/maplibre/leaflet-maplibre-gl.js",
  "./vendor/leaflet/images/marker-icon.png", "./vendor/leaflet/images/marker-icon-2x.png",
  "./vendor/leaflet/images/marker-shadow.png", "./vendor/leaflet/images/layers.png", "./vendor/leaflet/images/layers-2x.png",
  "./vendor/fonts/inter-latin.woff", "./vendor/fonts/ibm-plex-mono-500-latin1.woff2", "./vendor/fonts/caveat-600-latin.woff"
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
  if (url.origin !== self.location.origin) return; // tiles, geocoder, research, account sync: network only
  // Network first so a deploy shows up right away; fall back to the cached copy offline.
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())))
  );
});
