// Precaches every built file so the installed game plays offline. The build
// replaces the placeholders below; a new build means new bytes here, so the
// browser installs the new version and this worker drops the old cache.
const CACHE = 'dragon-__BUILD_HASH__';
const FILES = __BUILD_FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dragon-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  // Pages ignore their query (?debug, ?x=…) so every launch finds the cached game.
  const lookup = request.mode === 'navigate' ? caches.match('./', { ignoreSearch: true }) : caches.match(request);
  event.respondWith(lookup.then((hit) => hit ?? fetch(request)));
});
