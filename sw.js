// Keeps the app working with no server: the newest files while install.command runs, the saved copy otherwise.
const CACHE = 'webmeter', FILES = ['./', 'manifest.webmanifest', 'icon-192-v2.png', 'icon-512-v2.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) await c.put(e.request, r.clone());
      return r;
    } catch (err) { return await c.match(e.request, { ignoreSearch: true }) || Promise.reject(err); }
  })());
});
