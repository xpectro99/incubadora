/* Sin conexión: primero intenta la red (para tener siempre la última versión) y, si no hay, usa lo guardado. */
const CACHE = 'incubadora-v6';
const FILES = ['./', 'index.html', 'css/app.css?v=6', 'js/data.js?v=6', 'js/razas.js?v=6', 'js/app.js?v=6', 'js/egg3d.js?v=6',
  'models/embryo.glb', 'img/pollito-sedosa.webp', 'img/pollito-ponedora.webp', 'manifest.webmanifest',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('incubadora-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.url.endsWith('.ics')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch(req, { cache: 'no-cache' });
      if (r.ok) c.put(req, r.clone());
      return r;
    } catch (err) {
      return (await c.match(req, { ignoreSearch: req.mode === 'navigate' })) || (await c.match('./')) || Response.error();
    }
  })());
});
