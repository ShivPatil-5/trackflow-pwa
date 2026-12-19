/* TrackFlow PWA service worker — About layout fix */
const CACHE_VERSION = 'trackflow-pwa-v12-backup-labels-20261219';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css?v=trackflow-about-refresh-20261218',
  './app.js?v=trackflow-backup-labels-20261219',
  './manifest.webmanifest',
  './icons/icon-152.png?v=20261218',
  './icons/icon-180.png?v=20261218',
  './icons/icon-192.png?v=20261218',
  './icons/icon-512.png?v=20261218'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_VERSION).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isAppShellFile = request.mode === 'navigate' ||
    /\/(index\.html|styles\.css|app\.js|manifest\.webmanifest)$/.test(url.pathname);

  if (isAppShellFile) {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Other same-origin assets: cache first, then refresh the cache from network.
  event.respondWith(
    caches.match(request).then(cached => {
      const update = fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      });
      return cached || update;
    })
  );
});
