/* Service worker — Suite BTP (mode PWA facultatif, quand index.html est servi en HTTPS)
   - Tout est embarqué dans index.html (polices, pdf.js) : aucune ressource externe à mettre en cache.
   - Cœur pré-caché à l'installation : fonctionne hors ligne dès la 1re visite.
   - Cache d'abord, mise à jour en arrière-plan (active au prochain lancement). */
const VERSION = 'suite-btp-v4.3.1';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(CORE);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // Cache Storage est partagé par toute l'origine (hnirt-byte.github.io) : ne supprimer que nos anciens caches.
    await Promise.all(keys.filter(k => k.startsWith('suite-btp-') && k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

const cacheable = r => r && r.ok;

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
      const network = fetch(req).then(r => { if (cacheable(r)) cache.put(req, r.clone()); return r; }).catch(() => null);
      if (cached) { event.waitUntil(network); return cached; }
      const r = await network;
      return r || new Response('Hors ligne', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
  }
});
