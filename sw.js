// Offline cache. tools/stamp.js rewrites VERSION and FILES before each release;
// a new VERSION makes phones download the update and switch to it.
const VERSION = "34da0a112751";
const FILES = ["./","index.html","manifest.webmanifest","stockfish.js","stockfish.wasm","js/app.js","js/board.js","js/coach.js","js/config.js","js/engine.js","js/pieces.js","data/lessons.js","data/openings.js","data/puzzles.json","data/themes.js","vendor/chess.js","vendor/supabase.js","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png"];
const CACHE = "pcc-" + VERSION;
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("pcc-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // Supabase etc. go straight to the network
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  })).catch(() => caches.match("./")));
});
