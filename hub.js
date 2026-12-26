{
const $ = (i) => document.getElementById(i), H = window.HUB, items = H.groups.flatMap((g) => g.items);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };

// List and categories
const src = (p) => `img/${p.id}.jpg`;
$('list').innerHTML = H.groups.map((g) => `<section id="s-${g.id}" style="view-transition-name:s-${g.id}"><h2>${g.name}</h2><div class="grid${g.items.length % 3 === 0 ? ' g3' : ''}">${g.items.map((p) => `<a class="p${p.wide ? ' w' : ''}" href="${p.url}" data-id="${p.id}" data-pack="${p.pack || ''}"><span class="pic">${H.offline && p.pack ? `<img class="g" src="${src(p)}" alt="">` : ''}<img class="c" src="${src(p)}" alt=""></span><h3>${p.name}</h3><p>${p.sub}</p></a>`).join('')}</div></section>`).join('');
$('tabs').innerHTML = [{ id: 'all', name: 'All' }, ...H.groups].map((g) => `<button data-g="${g.id}" aria-pressed="false">${g.name}</button>`).join('');
const show = (id) => {
  if (!H.groups.some((g) => g.id === id)) id = 'all';
  for (const b of $('tabs').children) { const on = b.dataset.g === id; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  for (const g of H.groups) $('s-' + g.id).hidden = id !== 'all' && id !== g.id;
};
show(location.hash.slice(1));
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const id = b.dataset.g;
  const go = () => { show(id); history.replaceState(null, '', id === 'all' ? '#all' : '#' + id); const y = $('list').getBoundingClientRect().top + scrollY - 66; if (scrollY > y) scrollTo(0, y); };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.startViewTransition(go); else go();
});
addEventListener('hashchange', () => show(location.hash.slice(1)));

// Last opened
$('list').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) store.set('artifacthub_last', a.dataset.id); });
const last = items.find((p) => p.id === store.get('artifacthub_last'));
if (last) { $('last').textContent = 'Back to ' + last.name; $('last').href = last.url; $('last').hidden = false; }

const say = (t) => { $('say').textContent = t; };
if (!H.offline) {
  say(H.note || `${items.length} projects`);
  if (H.offlineUrl) { $('off').href = H.offlineUrl; $('off').hidden = false; $('last').hidden = true; }
} else offline().catch(() => say('Could not save the projects for offline use. Open the Hub again with internet'));

// Offline copy. The page downloads each project into the cache, file by file, and sw.js serves it.
// Files are kept by their hash, so an update only downloads what changed and a stopped download continues.
async function offline() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) { say('This browser cannot save the projects offline'); return; }
  const base = new URL('.', location.href), cache = await caches.open('artifacthub'), mark = (id) => new URL('__saved/' + id, base).href, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const paint = (id, f) => { for (const a of document.querySelectorAll(`[data-pack="${id}"]`)) a.style.setProperty('--p', Math.round(f * 100) + '%'); };
  const saved = async (id) => { const r = await cache.match(mark(id)); return r ? r.json() : null; };
  const kept = items.filter((p) => p.pack), ids = [...new Set(kept.map((p) => p.pack))], ready = {};
  for (const id of ids) { ready[id] = id === 'legends' ? !!(await navigator.serviceWorker.getRegistration(new URL('../legends/', base).href))?.active : !!(await saved(id)); paint(id, ready[id] ? 1 : 0); }
  const allReady = () => ids.every((id) => ready[id]), when = (t) => new Date(t).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const version = () => { const t = store.get('artifacthub_built'); return t ? `. Version from ${when(t)}` : ''; };
  let busy = false, moved = Date.now(), hidden = 0; const live = new Set();

  // A new version of the Hub itself shows at once, not only the next time it opens. Saved files are not downloaded again.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  // Keeps the screen on while downloading. A download that died while the app was in the background starts again.
  const awake = () => { if (busy) navigator.wakeLock?.request('screen').catch(() => {}); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hidden = Date.now(); return; }
    if (busy) { awake(); if (Date.now() - moved > 5000) for (const c of live) c.abort(); } else if (Date.now() - hidden > 60000 && navigator.onLine) location.reload();
  });

  let packs; try { packs = await (await fetch('packs.json', { cache: 'no-store', signal: AbortSignal.timeout?.(15000) })).json(); } catch { say(allReady() ? (kept.length < items.length ? 'Offline. Everything opens except the links to Claude' : 'Offline. Everything here still opens') + version() : 'Offline. Projects in colour open, the grey ones need internet first'); return; }
  const list = ids.filter((id) => packs[id]), had = allReady(), size = Object.fromEntries(list.map((id) => [id, packs[id].size])), total = list.reduce((n, id) => n + size[id], 0), got = {};
  let paused = false, wake = null;
  const step = (id, f) => {
    moved = Date.now(); got[id] = f * size[id]; if (!ready[id]) paint(id, f);
    const n = list.reduce((s, i) => s + (got[i] || 0), 0); $('line').style.transform = `scaleX(${n / total})`;
    if (!paused) say(`${had ? 'Updating' : 'Saving for offline'}: ${Math.round(n / 1e6)} of ${Math.round(total / 1e6)} MB`);
  };
  $('hold').onclick = () => { paused = !paused; $('hold').textContent = paused ? 'Resume' : 'Pause'; if (paused) say('Paused. Projects in colour already work offline'); else if (wake) wake(); };
  const gate = async () => { while (paused) await new Promise((r) => { wake = r; }); };

  // One file, counted as it arrives. With nothing new for 20 seconds it starts again, up to 5 times in a row.
  const download = async (url, count) => {
    for (let tries = 0; ; tries++) {
      const c = new AbortController(); let n = 0, timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => c.abort(), 20000); }; live.add(c);
      try {
        alive(); const r = await fetch(url, { cache: 'no-cache', signal: c.signal }); if (!r.ok) throw new Error(url + ' ' + r.status);
        const parts = [], read = r.body.getReader(); for (let x; !(x = await read.read()).done;) { alive(); parts.push(x.value); n += x.value.length; count(x.value.length); }
        return { blob: new Blob(parts), type: r.headers.get('content-type') || 'application/octet-stream' };
      } catch (e) { count(-n); if (n > 1e6) tries = Math.min(tries, 1); if (tries >= 4) throw e; await wait(document.hidden ? 3000 : 800 * (tries + 1)); } finally { clearTimeout(timer); live.delete(c); }
    }
  };
  const save = async (id) => {
    const want = packs[id].files, old = (await saved(id)) || {}, all = Object.entries(want); let n = 0;
    const same = all.length === Object.keys(old).length && all.every(([f, [h]]) => old[f] === h), count = (b) => { n += b; step(id, Math.min(1, n / size[id])); };
    if (!same) {
      const one = async (queue) => {
        for (let x; (x = queue.shift());) {
          await gate(); const [f, [h, bytes]] = x, url = new URL(f, base); url.search = 'h=' + h;
          if (await cache.match(url.href)) { count(bytes); continue; }
          const { blob, type } = await download(url.href, count), sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('');
          if (!sum.startsWith(h)) throw new Error('late'); // GitHub still sends the previous file
          await cache.put(url.href, new Response(blob, { headers: { 'content-type': type } }));
        }
      };
      const small = all.filter((x) => x[1][1] < 3e6); await Promise.all([one(small), one(small), one(small)]); await one(all.filter((x) => x[1][1] >= 3e6)); // big files one by one: easier on a phone's memory
      await cache.put(mark(id), new Response(JSON.stringify(Object.fromEntries(all.map(([f, [h]]) => [f, h]))), { headers: { 'content-type': 'application/json' } }));
      for (const [f, h] of Object.entries(old)) if (want[f]?.[0] !== h) { const u = new URL(f, base); u.search = 'h=' + h; await cache.delete(u.href); }
    }
    ready[id] = true; paint(id, 1); step(id, 1); return !same;
  };
  // The Legends games keep their own offline copy at /legends/, so the Hub only has to start it.
  const legends = async () => {
    const id = 'legends', url = new URL('../legends/', base).href; let beat = Date.now();
    navigator.serviceWorker.addEventListener('message', (e) => { const m = e.data || {}; if (m.of && busy) { beat = Date.now(); step(id, m.n / m.of); } }); navigator.serviceWorker.startMessages?.();
    const reg = await navigator.serviceWorker.register(url + 'sw.js', { scope: url, updateViaCache: 'none' });
    if (reg.active) await Promise.race([reg.update().catch(() => {}), wait(15000)]);
    const w = reg.installing || reg.waiting;
    if (w) await new Promise((ok, no) => { const t = setInterval(() => { if (Date.now() - beat > 60000) { clearInterval(t); no(new Error('legends stopped')); } }, 5000), c = () => { if (w.state === 'activated') { clearInterval(t); ok(); } if (w.state === 'redundant') { clearInterval(t); no(new Error('legends')); } }; w.addEventListener('statechange', c); c(); });
    ready[id] = true; paint(id, 1); step(id, 1); return !!w;
  };

  // Projects that left the Hub free their space.
  for (const r of await cache.keys()) { const m = r.url.slice(base.href.length).match(/^(?:apps|__saved)\/([^/?]+)/); if (m && !packs[m[1]]) await cache.delete(r); }
  let changed = false; const failed = []; busy = true; awake(); if (!had) $('hold').hidden = false;
  const run = async (id) => { try { if (await (id === 'legends' ? legends() : save(id))) changed = true; } catch (e) { console.warn(id, e); failed.push(e); } };
  await Promise.all([list.includes('legends') && run('legends'), (async () => { for (const id of list.filter((x) => x !== 'legends').sort((a, b) => size[a] - size[b])) await run(id); })()]);
  busy = false; $('hold').hidden = true;
  if (failed.length) {
    const text = failed.map((e) => e.name + e.message).join(' ');
    say(/quota/i.test(text) ? 'This device is out of space. Projects in colour work offline' : /late/.test(text) ? 'The new version is still arriving. Try again in a few minutes' : 'The download stopped. What was saved is kept, so it continues from there');
    $('hold').textContent = 'Try again'; $('hold').onclick = () => location.reload(); $('hold').hidden = false; return;
  }
  $('line').classList.add('done'); if (packs._built) store.set('artifacthub_built', packs._built);
  say(`${had && changed ? 'Updated. ' : ''}${kept.length} projects open offline${version()}`);
}
}
