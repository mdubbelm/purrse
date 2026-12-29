/**
 * Purrse - Service Worker
 * Zorgt dat de hele app offline werkt, ook in een winkel zonder bereik.
 *
 * De twee plekken hieronder worden bij `npm run build` ingevuld (vite.config.js).
 */

const CACHE_NAME = 'purrse-__PURRSE_BUILD__';
const BUILD_ASSETS = [/* __PURRSE_ASSETS__ */];
const ASSETS_TO_CACHE = [
  './',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  ...BUILD_ASSETS
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // 'reload' slaat de gewone browsercache over, anders kan er een oude index.html tussen komen
    await cache.addAll(ASSETS_TO_CACHE.map(url => new Request(url, { cache: 'reload' })));

    // Versie 1.1.0 (purrse-v3) kan nieuwe HTML bewaren zonder de bijbehorende scripts.
    // Daarom die versie meteen vervangen; latere updates wachten op de gebruiker.
    if (await caches.has('purrse-v3')) await self.skipWaiting();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // Alleen eigen caches: andere apps op hetzelfde domein delen deze lijst
    await Promise.all(names
      .filter(name => name.startsWith('purrse-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request.mode === 'navigate' ? './' : request);
    return cached || fetch(request);
  })());
});
