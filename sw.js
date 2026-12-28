// Keeps the app itself on the phone. City maps are saved separately by store.js.
const VERSION = '8ec22950ad';
const PRE = self.registration.scope.includes('/test/') ? 'trailtest-' : 'app-', CACHE = PRE + VERSION;
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  const r = await fetch('shell.json', { cache: 'reload' });
  const list = await r.clone().json();
  await c.addAll(list.files.map(f => new Request(f.path, { cache: 'reload' })));
  await c.put('shell.json', r);
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/maps/')) return;
  if (PRE === 'app-' && u.pathname.includes('/test/')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
