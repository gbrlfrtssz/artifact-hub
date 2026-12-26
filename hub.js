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
  const base = new URL('.', location.href), cache = await caches.open('artifacthub'), mark = (id) => new URL('__saved/' + id, base).href;
  const paint = (id, f) => { for (const a of document.querySelectorAll(`[data-pack="${id}"]`)) a.style.setProperty('--p', Math.round(f * 100) + '%'); };
  const saved = async (id) => { const r = await cache.match(mark(id)); return r ? r.json() : null; };
  const kept = items.filter((p) => p.pack), ids = [...new Set(kept.map((p) => p.pack))], ready = {};
  for (const id of ids) { ready[id] = id === 'legends' ? !!(await navigator.serviceWorker.getRegistration(new URL('../legends/', base).href))?.active : !!(await saved(id)); paint(id, ready[id] ? 1 : 0); }
  const allReady = () => ids.every((id) => ready[id]);
  await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

  let packs; try { packs = await (await fetch('packs.json', { cache: 'no-store' })).json(); } catch { say(allReady() ? kept.length < items.length ? 'Offline. Everything opens except the links to Claude' : 'Offline. Everything here still opens' : 'Offline. Projects in colour open, the grey ones need internet first'); return; }
  const had = allReady(), size = Object.fromEntries(ids.map((id) => [id, packs[id]?.size || 0])), total = ids.reduce((n, id) => n + size[id], 0), got = {};
  const mb = (n) => Math.max(1, Math.round(n / 1e6)); let paused = false, wake = null;
  const step = (id, f) => {
    got[id] = f * size[id]; if (!ready[id]) paint(id, f);
    const n = ids.reduce((s, i) => s + (got[i] || 0), 0); $('line').style.transform = `scaleX(${n / total})`;
    if (!paused) say(`${had ? 'Updating' : 'Saving for offline'}: ${mb(n)} of ${mb(total)} MB`);
  };
  $('hold').onclick = () => { paused = !paused; $('hold').textContent = paused ? 'Resume' : 'Pause'; if (paused) say('Paused. Projects in colour already work offline'); else if (wake) wake(); };
  const gate = async () => { while (paused) await new Promise((r) => { wake = r; }); };

  const save = async (id) => {
    const want = packs[id].files, old = (await saved(id)) || {}, list = Object.entries(want); let n = 0;
    const same = list.length === Object.keys(old).length && list.every(([f, [h]]) => old[f] === h);
    if (!same) {
      const queue = [...list], one = async () => {
        for (let x; (x = queue.shift());) {
          await gate(); const [f, [h, bytes]] = x, url = new URL(f, base); url.search = 'h=' + h;
          if (!(await cache.match(url.href))) {
            let r; for (let t = 0; ; t++) { try { r = await fetch(url.href, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); break; } catch (e) { if (t > 1) throw e; await new Promise((k) => setTimeout(k, 1500 * (t + 1))); } }
            const body = await r.arrayBuffer(), sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map((b) => b.toString(16).padStart(2, '0')).join('');
            if (!sum.startsWith(h)) throw new Error('old copy of ' + f);
            await cache.put(url.href, new Response(body, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
          }
          n += bytes; step(id, n / packs[id].size);
        }
      };
      await Promise.all([one(), one(), one()]);
      await cache.put(mark(id), new Response(JSON.stringify(Object.fromEntries(list.map(([f, [h]]) => [f, h]))), { headers: { 'content-type': 'application/json' } }));
      for (const [f, h] of Object.entries(old)) if (want[f]?.[0] !== h) { const u = new URL(f, base); u.search = 'h=' + h; await cache.delete(u.href); }
    }
    ready[id] = true; paint(id, 1); step(id, 1); return !same;
  };
  // The Legends games keep their own offline copy at /legends/, so the Hub only has to start it.
  const legends = async () => {
    const hear = (e) => { const m = e.data || {}; if (m.of && !ready.legends) step('legends', m.n / m.of); };
    navigator.serviceWorker.addEventListener('message', hear); navigator.serviceWorker.startMessages?.();
    const url = new URL('../legends/', base).href, reg = await navigator.serviceWorker.register(url + 'sw.js', { scope: url, updateViaCache: 'none' });
    if (reg.active) await reg.update().catch(() => {});
    const w = reg.installing || reg.waiting;
    if (w) await new Promise((ok, no) => { const c = () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(new Error('legends')); }; w.addEventListener('statechange', c); c(); });
    ready.legends = true; paint('legends', 1); step('legends', 1); return !!w;
  };

  // Projects that left the Hub free their space.
  for (const r of await cache.keys()) { const m = r.url.slice(base.href.length).match(/^(?:apps|__saved)\/([^/?]+)/); if (m && !packs[m[1]]) await cache.delete(r); }
  let changed = false, failed = 0; if (!had) $('hold').hidden = false;
  for (const id of ids.sort((a, b) => size[a] - size[b])) { try { if (await (id === 'legends' ? legends() : save(id))) changed = true; } catch (e) { console.warn(e); failed++; if (/quota/i.test(e.name + e.message)) { say('This device is out of space. Projects in colour work offline'); $('hold').hidden = true; return; } } }
  $('hold').hidden = true; if (!failed) $('line').classList.add('done');
  say(failed ? (allReady() ? 'Saved projects open offline. Part of the update will come next time' : 'Some projects could not be saved. Open the Hub again with internet') : had && changed ? `Updated. ${kept.length} projects open offline` : `${kept.length === items.length ? 'All ' : ''}${kept.length} projects open offline`);
}
}
