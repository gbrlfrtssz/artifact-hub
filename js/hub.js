// The page: tiles, category tabs, last opened project and the status line.
// The list comes from js/projects.js. The downloads are in js/offline.js, loaded only on the offline version.
export const $ = (id) => document.getElementById(id);
const HUB = window.HUB;
export const items = HUB.groups.flatMap((g) => g.items);

export const say = (text) => {
  $('say').textContent = text;
};

// Small notes kept in this browser. A private window may refuse them.
export const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private window */
    }
  },
};

// On a phone, a link to claude.ai jumps to the Claude app. Two ways keep it in this window (tested on an iPhone):
// inside Claude a link with target _top, outside Claude a real form whose own button is tapped. Changing the
// address or sending the form by script opens the app. Widgets stay as normal links: they need the app.
const phone = matchMedia('(pointer:coarse)').matches;
const widgets = HUB.groups.find((g) => g.id === 'widgets')?.items || [];
const here = (p) => phone && p.url.startsWith('https://claude.ai/') && !widgets.includes(p);
const keepHere = (a, p) => {
  if (!here(p)) return;
  if (!HUB.offline) {
    a.target = '_top';
    return;
  }
  const form = document.createElement('form');
  form.className = 'here';
  form.action = p.url;
  const button = document.createElement('button');
  for (const { name, value } of a.attributes) if (name !== 'href') button.setAttribute(name, value);
  button.append(...a.childNodes);
  a.replaceWith(form);
  form.append(button);
};

// Tiles. On the offline version a grey copy of the cover lies under the coloured one, which grows with the download.
const cover = (p, kind) => `<img class="${kind}" src="img/${p.id}.jpg" alt="">`;
const tile = (p) => `
  <a class="p${p.wide ? ' w' : ''}" href="${p.url}" data-id="${p.id}" data-pack="${p.pack || ''}">
    <span class="pic">${HUB.offline && p.pack ? cover(p, 'g') : ''}${cover(p, 'c')}</span>
    <h3>${p.name}</h3>
    <p>${p.sub}</p>
  </a>`;
const section = (g) => `
  <section id="s-${g.id}" style="view-transition-name:s-${g.id}">
    <h2>${g.name}</h2>
    <div class="grid${g.items.length % 3 === 0 ? ' g3' : ''}">${g.items.map(tile).join('')}</div>
  </section>`;
const tab = (g) => `<button class="hub-tab" data-g="${g.id}" aria-pressed="false">${g.name}</button>`;
$('list').innerHTML = HUB.groups.map(section).join('');
for (const p of items) keepHere($('list').querySelector(`[data-id="${p.id}"]`), p);
$('ver').textContent = 'v' + HUB.version;
$('tabs').innerHTML = [{ id: 'all', name: 'All' }, ...HUB.groups].map(tab).join('');

// Categories. The address keeps the open one: #games
const show = (id) => {
  if (!HUB.groups.some((g) => g.id === id)) id = 'all';
  for (const b of $('tabs').children) {
    const on = b.dataset.g === id;
    b.setAttribute('aria-pressed', on);
    if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  for (const g of HUB.groups) $('s-' + g.id).hidden = id !== 'all' && id !== g.id;
};
show(location.hash.slice(1));
addEventListener('hashchange', () => show(location.hash.slice(1)));
$('tabs').addEventListener('click', (e) => {
  const id = e.target.closest('button')?.dataset.g;
  if (!id) return;
  const change = () => {
    show(id);
    history.replaceState(null, '', '#' + id);
    const top = $('list').getBoundingClientRect().top + scrollY - 66;
    if (scrollY > top) scrollTo(0, top);
  };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (document.startViewTransition && !still) document.startViewTransition(change);
  else change();
});

// Last opened
$('list').addEventListener('click', (e) => {
  const a = e.target.closest('[data-id]');
  if (a) store.set('artifacthub_last', a.dataset.id);
});
const last = items.find((p) => p.id === store.get('artifacthub_last'));
if (last) {
  $('last').textContent = 'Back to ' + last.name;
  $('last').href = last.url;
  keepHere($('last'), last);
  $('last').hidden = false;
}

if (HUB.offline) {
  import('./offline.js')
    .then((m) => m.offline())
    .catch((e) => {
      console.warn(e);
      say('Could not save the projects for offline use. Open the Hub again with internet');
    });
} else {
  say(`${items.length} projects`);
  if (HUB.offlineUrl) {
    $('off').href = HUB.offlineUrl;
    $('off').hidden = false;
    $('last').hidden = true;
  }
}
