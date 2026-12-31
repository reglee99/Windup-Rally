/* Lets the game open without a connection. Online, the newest files always win. */
const CACHE = 'windup-rally-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'js/world.js', 'js/karts.js', 'js/audio.js', 'js/race.js', 'js/game.js', 'vendor/three.min.js', 'fonts/fonts.css', 'fonts/shrikhand-latin-400-normal.woff2', 'fonts/outfit-latin-400-normal.woff2', 'fonts/outfit-latin-600-normal.woff2', 'fonts/outfit-latin-800-normal.woff2', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('windup-rally-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(s => s.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
