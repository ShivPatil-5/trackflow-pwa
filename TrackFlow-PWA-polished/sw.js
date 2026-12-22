/*
 * TrackFlow service worker: network-first with a full offline fallback.
 * When online, every file is fetched fresh, so a new deploy is used immediately. When offline, the cached copies are served.
 * The cache is named after the release (?v=APP_VERSION in the registration URL); older caches are deleted on activation.
 */

const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE_NAME = `trackflow-${VERSION}`;

/** Everything the app needs to start offline. Add new files here. */
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/config.js',
  './js/icons.js',
  './js/storage.js',
  './js/backup.js',
  './js/utils.js',
  './js/glass.js',
  './js/ui.js',
  './js/screens.js',
  './js/composer.js',
  './js/accounts.js',
  './js/settings.js',
  './js/summary.js',
  './js/navigation.js',
  './js/main.js',
  './icons/icon-152.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((path) => new Request(path, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(new Request(request.url, { cache: 'no-store', credentials: 'same-origin' }))
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches
          .match(request, { ignoreSearch: true })
          .then((cached) => cached || (request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
      )
  );
});
