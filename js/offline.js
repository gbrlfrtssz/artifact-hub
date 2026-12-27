// Offline copy. The page downloads each project into the cache, file by file, and sw.js serves it.
// Files are kept by their hash, so an update only downloads what changed and a stopped download continues.
import { $, items, say, store } from './hub.js';

const base = new URL('..', import.meta.url);
const OWN = ['legends', 'crumbs']; // keep their own offline copy, at /<id>/, so the Hub only has to start it
const LEGENDS = 'legends'; // the only one of them that reports its progress
const BIG = 3e6; // bytes: files from this size on are downloaded one by one, easier on a phone's memory
const STUCK = 20000; // ms without news before a download starts again

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const mark = (id) => new URL('__saved/' + id, base).href;
const address = (file, hash) => new URL(`${file}?h=${hash}`, base).href;
const time = (t) =>
  new Date(t).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// Shared by the steps below
const kept = items.filter((p) => p.pack); // the projects that are saved; the others are only links
const ids = [...new Set(kept.map((p) => p.pack))];
const ready = {}; // id: opens offline
const live = new Set(); // downloads under way
let cache;
let busy = false;
let moved = Date.now(); // last time something arrived

const allReady = () => ids.every((id) => ready[id]);
const version = () => {
  const built = store.get('artifacthub_built');
  return built ? `. Version from ${time(built)}` : '';
};
const paint = (id, part) => {
  for (const a of document.querySelectorAll(`[data-pack="${id}"]`)) {
    a.style.setProperty('--p', Math.round(part * 100) + '%');
  }
};
const saved = async (id) => {
  const r = await cache.match(mark(id));
  return r ? r.json() : null;
};

export async function offline() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) {
    say('This browser cannot save the projects offline');
    return;
  }
  cache = await caches.open('artifacthub');
  await look();
  watch();

  const packs = await list();
  if (!packs) return;
  const work = ids.filter((id) => packs[id]);
  const had = allReady();
  const progress = meter(packs, work, had);
  await clean(packs);

  busy = true;
  awake();
  if (!had) $('hold').hidden = false;
  let changed = false;
  const failed = [];
  const run = async (id) => {
    try {
      const news = OWN.includes(id) ? await start(id, progress) : await save(id, packs[id], progress);
      if (news) changed = true;
    } catch (e) {
      console.warn(id, e);
      failed.push(e);
    }
  };
  const projects = async () => {
    const order = work.filter((id) => id !== LEGENDS).sort((a, b) => packs[a].size - packs[b].size);
    for (const id of order) await run(id);
  };
  await Promise.all([work.includes(LEGENDS) && run(LEGENDS), projects()]);
  busy = false;
  $('hold').hidden = true;

  if (failed.length) {
    stopped(failed);
    return;
  }
  $('line').classList.add('done');
  if (packs._built) store.set('artifacthub_built', packs._built);
  say(`${had && changed ? 'Updated. ' : ''}${kept.length} projects open offline${version()}`);
}

// What this device already has
async function look() {
  for (const id of ids) {
    const scope = new URL(`../${id}/`, base).href;
    if (OWN.includes(id)) ready[id] = !!(await navigator.serviceWorker.getRegistration(scope))?.active;
    else ready[id] = !!(await saved(id));
    paint(id, ready[id] ? 1 : 0);
  }
}

// New versions of the Hub itself, and coming back from the background
function watch() {
  const sw = navigator.serviceWorker;
  // A new version shows at once, not only the next time the Hub opens. Saved files are not downloaded again.
  if (sw.controller) sw.addEventListener('controllerchange', () => location.reload(), { once: true });
  sw.register(new URL('sw.js', base), { updateViaCache: 'none' }).catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

  let hidden = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hidden = Date.now();
    } else if (busy) {
      // A download that died while the app was in the background starts again.
      awake();
      if (Date.now() - moved > 5000) for (const c of live) c.abort();
    } else if (Date.now() - hidden > 60000 && navigator.onLine) {
      location.reload();
    }
  });
}

// Keeps the screen on while downloading
function awake() {
  if (busy) navigator.wakeLock?.request('screen').catch(() => {});
}

// packs.json: what there is to download, written by tools/build.py
async function list() {
  try {
    const signal = AbortSignal.timeout?.(15000);
    return await (await fetch(new URL('packs.json', base), { cache: 'no-store', signal })).json();
  } catch {
    if (!allReady()) say('Offline. Projects in colour open, the grey ones need internet first');
    else if (kept.length < items.length)
      say('Offline. Everything opens except the links to Claude' + version());
    else say('Offline. Everything here still opens' + version());
    return null;
  }
}

// Projects that left the Hub free their space.
async function clean(packs) {
  for (const r of await cache.keys()) {
    const id = r.url.slice(base.href.length).match(/^(?:apps|__saved)\/([^/?]+)/)?.[1];
    if (id && !packs[id]) await cache.delete(r);
  }
}

// The status text, the line under the header and the Pause button
function meter(packs, work, had) {
  const mb = (n) => Math.round(n / 1e6);
  const total = work.reduce((n, id) => n + packs[id].size, 0);
  const got = {};
  let paused = false;
  let wake = null;
  $('hold').onclick = () => {
    paused = !paused;
    $('hold').textContent = paused ? 'Resume' : 'Pause';
    if (paused) say('Paused. Projects in colour already work offline');
    else if (wake) wake();
  };
  return {
    // part: 0 to 1 of the project
    step(id, part) {
      moved = Date.now();
      got[id] = part * packs[id].size;
      if (!ready[id]) paint(id, part);
      const n = work.reduce((sum, i) => sum + (got[i] || 0), 0);
      $('line').style.transform = `scaleX(${n / total})`;
      if (!paused) say(`${had ? 'Updating' : 'Saving for offline'}: ${mb(n)} of ${mb(total)} MB`);
    },
    done(id) {
      ready[id] = true;
      paint(id, 1);
      this.step(id, 1);
    },
    async gate() {
      while (paused) {
        await new Promise((go) => {
          wake = go;
        });
      }
    },
  };
}

// One project. Returns true when something was downloaded.
async function save(id, pack, progress) {
  const old = (await saved(id)) || {};
  const files = Object.entries(pack.files).map(([name, [hash, bytes]]) => ({ name, hash, bytes }));
  const same = files.length === Object.keys(old).length && files.every((f) => old[f.name] === f.hash);
  if (!same) {
    let n = 0;
    const count = (bytes) => {
      n += bytes;
      progress.step(id, Math.min(1, n / pack.size));
    };
    const work = async (queue) => {
      for (let f; (f = queue.shift());) {
        await progress.gate();
        if (await cache.match(address(f.name, f.hash))) count(f.bytes);
        else await keep(f, count);
      }
    };
    const small = files.filter((f) => f.bytes < BIG);
    await Promise.all([work(small), work(small), work(small)]);
    await work(files.filter((f) => f.bytes >= BIG));

    // The project changes to the new version here, all at once.
    const map = JSON.stringify(Object.fromEntries(files.map((f) => [f.name, f.hash])));
    await cache.put(mark(id), new Response(map, { headers: { 'content-type': 'application/json' } }));
    for (const [name, hash] of Object.entries(old)) {
      if (pack.files[name]?.[0] !== hash) await cache.delete(address(name, hash));
    }
  }
  progress.done(id);
  return !same;
}

// Downloads one file and keeps it only if it is the right one
async function keep(file, count) {
  const url = address(file.name, file.hash);
  const { blob, type } = await download(url, count);
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
  const hex = [...sum].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!hex.startsWith(file.hash)) throw new Error('late'); // GitHub still sends the previous file
  await cache.put(url, new Response(blob, { headers: { 'content-type': type } }));
}

// One file, counted as it arrives. With nothing new for a while it starts again, up to 5 times in a row.
async function download(url, count) {
  for (let tries = 0; ; tries++) {
    const c = new AbortController();
    let n = 0;
    let timer;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => c.abort(), STUCK);
    };
    live.add(c);
    try {
      alive();
      const r = await fetch(url, { cache: 'no-cache', signal: c.signal });
      if (!r.ok) throw new Error(url + ' ' + r.status);
      const parts = [];
      const reader = r.body.getReader();
      for (let x; !(x = await reader.read()).done;) {
        alive();
        parts.push(x.value);
        n += x.value.length;
        count(x.value.length);
      }
      return { blob: new Blob(parts), type: r.headers.get('content-type') || 'application/octet-stream' };
    } catch (e) {
      count(-n);
      if (n > 1e6) tries = Math.min(tries, 1); // it was moving: more chances
      if (tries >= 4) throw e;
      await wait(document.hidden ? 3000 : 800 * (tries + 1));
    } finally {
      clearTimeout(timer);
      live.delete(c);
    }
  }
}

// Starts or updates a project that keeps its own offline copy. Returns true when there was a new version.
async function start(id, progress) {
  const sw = navigator.serviceWorker;
  const scope = new URL(`../${id}/`, base).href;
  const quiet = id === LEGENDS ? 60000 : 300000; // ms without news before giving up; the others send none
  let beat = Date.now();
  sw.addEventListener('message', (e) => {
    const m = e.data || {};
    if (id !== LEGENDS || !m.of || !busy) return;
    beat = Date.now();
    progress.step(LEGENDS, m.n / m.of);
  });
  sw.startMessages?.();
  const reg = await sw.register(scope + 'sw.js', { scope, updateViaCache: 'none' });
  if (reg.active) await Promise.race([reg.update().catch(() => {}), wait(15000)]);
  const next = reg.installing || reg.waiting;
  if (next) {
    await new Promise((ok, no) => {
      const timer = setInterval(() => {
        if (Date.now() - beat > quiet) end(no, new Error(id + ' stopped'));
      }, 5000);
      const end = (result, value) => {
        clearInterval(timer);
        result(value);
      };
      const look = () => {
        // Crumbs keeps a new version waiting until its own "update" button is used: saved is enough here.
        const waits = next.state === 'installed' && reg.active && id !== LEGENDS;
        if (next.state === 'activated' || waits) end(ok);
        if (next.state === 'redundant') end(no, new Error(id));
      };
      next.addEventListener('statechange', look);
      look();
    });
  }
  progress.done(id);
  return !!next;
}

// Something could not be downloaded
function stopped(failed) {
  const text = failed.map((e) => e.name + e.message).join(' ');
  if (/quota/i.test(text)) say('This device is out of space. Projects in colour work offline');
  else if (/late/.test(text)) say('The new version is still arriving. Try again in a few minutes');
  else say('The download stopped. What was saved is kept, so it continues from there');
  $('hold').textContent = 'Try again';
  $('hold').onclick = () => location.reload();
  $('hold').hidden = false;
}
