// Written by tools/build.py: do not edit sw.js by hand.
// The page (js/offline.js) downloads the projects; this file only serves them.
const SHELL = 'artifacthub-shell-bce6353d1a4e',
  FILES = {
 "index.html": "788d8fb333c99143",
 "back.js": "e38b809382349473",
 "standalone.js": "9ff2f02ac53c5474",
 "manifest.webmanifest": "977551b58a421504",
 "icon.png": "9eecccb3b773511f",
 "icon-app.png": "3c796115d318c045",
 "css/base.css": "70b7cafa5b0d63e4",
 "css/buttons.css": "ec23c6c98f7ae2b5",
 "css/hub.css": "e3be879a630ce266",
 "js/hub.js": "7cff1d818009fb15",
 "js/offline.js": "3e1fda0e2e83241e",
 "js/projects.js": "0d8daa51a8758427",
 "img/barrington.jpg": "12e05023d3414433",
 "img/bus.jpg": "0b069ebae6e71767",
 "img/chassi.jpg": "ef7c7ea69f505fb6",
 "img/chess.jpg": "85aa7a85a98e2455",
 "img/crumbs.jpg": "bfbb3ad3cc6c9f59",
 "img/footy.jpg": "e84f1067fea44ddb",
 "img/gllry.jpg": "1a457c9955c5ca9f",
 "img/hoop.jpg": "7be85602d58fae7b",
 "img/issueone.jpg": "73f6ae403cfd58da",
 "img/newsletter.jpg": "f17d3aa07e5f5575",
 "img/payslip.jpg": "0bf417c070920029",
 "img/payslipwidget.jpg": "0f4be7ea839edbf4",
 "img/photoeditor.jpg": "0804c4685bc8c0c5",
 "img/pole.jpg": "602f45efe5fd44bd",
 "img/shark.jpg": "92f77269ffc5e7ae",
 "img/shiftboard.jpg": "444ec0d3f8513bf3",
 "img/speccy.jpg": "d2989266856f9347",
 "img/spike.jpg": "4a40e4cab6c4273b",
 "fonts/archivo-latin-ext-standard-normal.woff2": "8847eb8511c31f4c",
 "fonts/archivo-latin-standard-normal.woff2": "6c58bb2f5c83b740",
 "fonts/chess.css": "4e745aefd9e9d62c",
 "fonts/cormorant-garamond-latin-500-italic.woff2": "113f4a4b95d58cc7",
 "fonts/cormorant-garamond-latin-500-normal.woff2": "27a5deff170b7eba",
 "fonts/cormorant-garamond-latin-600-normal.woff2": "3065ddd1f0f1efb6",
 "fonts/cormorant-garamond-latin-ext-500-italic.woff2": "dbdb9330dedc06cb",
 "fonts/cormorant-garamond-latin-ext-500-normal.woff2": "709bf43da76d04e8",
 "fonts/cormorant-garamond-latin-ext-600-normal.woff2": "91a81cbd2409be3a",
 "fonts/gllry.css": "1d81afc7f31dd333",
 "fonts/hub.css": "c84c905ac4a5dcb8",
 "fonts/inter-latin-ext-wght-normal.woff2": "94a98d06adb9dec2",
 "fonts/inter-latin-wght-normal.woff2": "a2e46a1e7f9840d0",
 "fonts/manrope-latin-ext-wght-normal.woff2": "e6764cc24e3edebb",
 "fonts/manrope-latin-wght-normal.woff2": "8f0d4877beac82c6",
 "fonts/newsletter.css": "520043afb02b381f",
 "fonts/open-sans-latin-ext-wght-italic.woff2": "51b55db6b349db17",
 "fonts/open-sans-latin-ext-wght-normal.woff2": "08a454cf7f7c1748",
 "fonts/open-sans-latin-wght-italic.woff2": "a3cd805e9463c833",
 "fonts/open-sans-latin-wght-normal.woff2": "2f1177e60743f90e",
 "fonts/public-sans-latin-ext-wght-italic.woff2": "e5589593fbd26be2",
 "fonts/public-sans-latin-ext-wght-normal.woff2": "a2094cf8a1613b5b",
 "fonts/public-sans-latin-wght-italic.woff2": "ec8d1bb294424a39",
 "fonts/public-sans-latin-wght-normal.woff2": "389caa1e1e2a1da2",
 "fonts/schibsted-grotesk-latin-ext-wght-normal.woff2": "d723c38d7a6bb50c",
 "fonts/schibsted-grotesk-latin-wght-normal.woff2": "c3d28e415a65f011",
 "fonts/shiftboard.css": "0102bf64e3b2ace8",
 "lib/html2canvas.min.js": "e87e550794322e57",
 "lib/jspdf.umd.min.js": "ad6f488d08db2b2a"
},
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
