// Keeps the app's own files on the phone, so it opens at once and without a signal.
// The sheet's data never goes through here. Change VERSION with every release.
const VERSION = 'fitness-1.6.1';
const FILES = ['./', 'app.css', 'manifest.webmanifest', 'js/theme.js', 'js/text.js', 'js/calc.js', 'js/gym.js', 'js/how.js', 'js/core.js', 'js/ui.js', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: VERSION }).then((hit) => hit || fetch(e.request)));
});
