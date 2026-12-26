// Written by tools/build.py: do not edit sw.js by hand.
// The page (js/offline.js) downloads the projects; this file only serves them.
const SHELL = 'artifacthub-shell-__VERSION__',
  FILES = __FILES__,
  SEEN = 'artifacthub-seen',
  MAX = 400;
const scope = self.registration.scope;
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(SHELL);
      await Promise.all(
        Object.entries(FILES).map(async ([f, h]) => {
          const r = await fetch(new URL(f + '?h=' + h, scope), { cache: 'no-cache' });
          if (!r.ok) throw new Error(f);
          await c.put(new URL(f, scope).href, r);
        }),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith('artifacthub-shell-') && k !== SHELL) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
const project = async (u) => {
  const path = u.href.slice(scope.length),
    id = path.split('/')[1],
    c = await caches.open('artifacthub'),
    m = await c.match(new URL('__saved/' + id, scope).href);
  const h = m && (await m.json())[path];
  return h ? c.match(new URL(path + '?h=' + h, scope).href) : null;
};
// Gllry's photos: what was seen once stays, up to MAX pictures.
const photo = async (req) => {
  const c = await caches.open(SEEN),
    old = await c.match(req.url);
  if (old) return old;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') {
    await c.put(req.url, r.clone()).catch(() => {});
    const k = await c.keys();
    for (const x of k.slice(0, Math.max(0, k.length - MAX))) await c.delete(x);
  }
  return r;
};
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'images.unsplash.com' && e.request.destination === 'image') {
    e.respondWith(photo(e.request));
    return;
  }
  if (!u.href.startsWith(scope) || u.pathname.endsWith('/packs.json') || u.search.startsWith('?h=')) return;
  u.search = u.hash = '';
  if (u.pathname.endsWith('/')) u.pathname += 'index.html';
  e.respondWith(
    (async () =>
      (u.href.startsWith(scope + 'apps/')
        ? await project(u)
        : await (await caches.open(SHELL)).match(u.href)) || fetch(e.request))(),
  );
});
