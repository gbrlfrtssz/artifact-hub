/* Gllry
   Photographs come from Unsplash collections. Each visitor's browser keeps a copy
   for a few hours (localStorage), so repeat visits don't spend API requests, and an
   older copy is used if Unsplash is down. With nothing cached and no API, a small
   hand-picked selection (fallback-photos.js) is shown instead. */

{
  const CFG = window.GLLRY_CONFIG || {};
  const FALLBACK = window.GLLRY_FALLBACK || { photos: [], collections: {} };
  const API = "https://api.unsplash.com";
  const UTM = "utm_source=gllry&utm_medium=referral";
  const PER_PAGE = CFG.perPage || 30;
  const TTL = (CFG.cacheHours || 6) * 3600 * 1000;
  const DETAIL_TTL = 7 * 24 * 3600 * 1000;
  const CACHE_PREFIX = "gllry:v2:";
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

  const $ = (sel) => document.querySelector(sel);

  // Small helper to build elements without innerHTML, so text from Unsplash is never read as markup.
  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (key === "class") el.className = value;
      else if (key === "style") {
        for (const [prop, v] of Object.entries(value)) {
          if (prop.startsWith("--")) el.style.setProperty(prop, v);
          else el.style[prop] = v;
        }
      }
      else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat()) {
      if (child == null || child === false) continue;
      el.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return el;
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion.matches ? 0 : ms));
  const withUtm = (url) => `${url}${url.includes("?") ? "&" : "?"}${UTM}`;

  function sentence(text) {
    if (!text) return "";
    const clean = String(text).trim();
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }

  function formatDate(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
  }

  // ---------- Image sizes ----------
  // Unsplash resizes on the fly: ask for the width the layout actually needs.
  const WIDTHS = [320, 480, 640, 960, 1280, 1600, 2000];

  function imageUrl(raw, width, quality = 75) {
    return `${raw}${raw.includes("?") ? "&" : "?"}w=${width}&q=${quality}&auto=format&fit=max`;
  }

  function srcset(raw) {
    return WIDTHS.map((w) => `${imageUrl(raw, w)} ${w}w`).join(", ");
  }

  // ---------- Cache ----------
  const cache = {
    get(key) {
      try {
        const entry = JSON.parse(localStorage.getItem(CACHE_PREFIX + key));
        return entry && typeof entry === "object" ? entry : null;
      } catch {
        return null;
      }
    },
    set(key, data) {
      try {
        localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ t: Date.now(), data }));
      } catch {
        // Storage full or blocked: the site still works, it just asks Unsplash again next time.
      }
    },
  };

  class ApiError extends Error {}

  async function apiGet(path, params = {}) {
    const url = new URL(API + path);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const response = await fetch(url, {
      headers: { Authorization: `Client-ID ${CFG.accessKey}`, "Accept-Version": "v1" },
    });
    if (!response.ok) throw new ApiError(`Unsplash answered ${response.status} for ${path}`);
    return { body: await response.json(), total: Number(response.headers.get("X-Total")) || null };
  }

  // Fresh cache first, then the API, then any older cached copy.
  async function cached(key, ttl, load) {
    const entry = cache.get(key);
    if (entry && Date.now() - entry.t < ttl) return entry.data;
    try {
      const data = await load();
      cache.set(key, data);
      return data;
    } catch (error) {
      if (entry) return entry.data;
      throw error;
    }
  }

  // ---------- Data ----------
  const collections = (CFG.collections || []).map((c) => ({
    id: c.id,
    label: c.label,
    total: FALLBACK.collections?.[c.id] ?? null,
    cover: null,
    ids: [],
    page: 0,
    done: false,
  }));
  const collectionById = (id) => collections.find((c) => c.id === id);
  const photos = new Map();

  function slimPhoto(p) {
    return {
      id: p.id,
      w: p.width,
      h: p.height,
      tone: p.color,
      raw: p.urls?.raw,
      alt: p.alt_description || "",
      desc: p.description || "",
      created: p.created_at,
      link: p.links?.html,
      user: p.user ? { name: p.user.name, link: p.user.links?.html } : null,
    };
  }

  function addPhoto(data, collectionId) {
    let photo = photos.get(data.id);
    if (!photo) {
      photo = { ...data, cols: new Set(), r: Math.random() };
      photos.set(data.id, photo);
    }
    photo.cols.add(collectionId);
    return photo;
  }

  async function loadCollectionsMeta() {
    const list = await cached(`collections:${CFG.username}`, TTL, async () => {
      const { body } = await apiGet(`/users/${CFG.username}/collections`, { per_page: 30 });
      return body.map((c) => ({
        id: c.id,
        title: c.title,
        total: c.total_photos,
        privateCol: c.private,
        userTotal: c.user?.total_photos,
        cover: c.cover_photo ? { raw: c.cover_photo.urls?.raw, tone: c.cover_photo.color, alt: c.cover_photo.alt_description } : null,
      }));
    });
    for (const item of list) {
      if (item.privateCol) continue;
      let col = collectionById(item.id);
      if (!col) {
        // A collection made on Unsplash that isn't in the config: show it after the others.
        col = { id: item.id, label: item.title, ids: [], page: 0, done: false };
        collections.push(col);
      }
      col.total = item.total;
      col.cover = item.cover;
    }
    state.totalPhotos = list.find((c) => c.userTotal)?.userTotal ?? state.totalPhotos;
  }

  async function loadNextPage(col) {
    if (col.done || col.loading) return;
    col.loading = true;
    const page = col.page + 1;
    try {
      const result = await cached(`col:${col.id}:${page}:${PER_PAGE}`, TTL, async () => {
        const { body, total } = await apiGet(`/collections/${col.id}/photos`, { page, per_page: PER_PAGE });
        return { items: body.filter((p) => p.urls?.raw).map(slimPhoto), total };
      });
      for (const item of result.items) {
        const photo = addPhoto(item, col.id);
        if (!col.ids.includes(photo.id)) col.ids.push(photo.id);
      }
      if (result.total) col.total = result.total;
      col.page = page;
      col.done = result.items.length < PER_PAGE || (col.total != null && col.ids.length >= col.total);
    } finally {
      col.loading = false;
    }
  }

  function useFallback() {
    state.fallback = true;
    for (const [id, slug, colId, alt, w, h] of FALLBACK.photos) {
      const col = collectionById(colId);
      if (!col) continue;
      const photo = addPhoto(
        { id, w: w || null, h: h || null, tone: null, raw: `https://images.unsplash.com/${slug}?ixlib=rb-4.1.0`, alt, desc: "", created: null, link: `https://unsplash.com/photos/${id}`, user: { name: "Gabriel Freitas", link: `https://unsplash.com/@${CFG.username}` } },
        colId,
      );
      if (!col.ids.includes(photo.id)) col.ids.push(photo.id);
      col.done = true;
    }
    state.totalPhotos = FALLBACK.totalPhotos;
  }

  // Exif and location only come with a single photo, so they're fetched when a print is turned over.
  function loadDetails(photo) {
    if (photo.details) return Promise.resolve(photo.details);
    if (state.fallback && !navigator.onLine) return Promise.resolve(null);
    photo.detailsPromise ||= cached(`photo:${photo.id}`, DETAIL_TTL, async () => {
      const { body } = await apiGet(`/photos/${photo.id}`);
      return {
        desc: body.description || "",
        exif: body.exif || {},
        location: body.location || {},
        created: body.created_at,
        user: body.user ? { name: body.user.name, link: body.user.links?.html } : null,
      };
    })
      .then((details) => (photo.details = details))
      .catch(() => (photo.details = null));
    return photo.detailsPromise;
  }

  // ---------- State ----------
  const state = {
    view: "all",
    sort: "random",
    list: [],
    totalPhotos: FALLBACK.totalPhotos || null,
    fallback: false,
    busy: false,
  };

  function currentPhotos() {
    let list;
    if (state.view === "all") {
      list = [...photos.values()];
    } else {
      const col = collectionById(state.view);
      list = col ? col.ids.map((id) => photos.get(id)) : [];
    }
    const time = (p) => (p.created ? Date.parse(p.created) : 0);
    if (state.sort === "newest") return list.sort((a, b) => time(b) - time(a));
    if (state.sort === "oldest") return list.sort((a, b) => time(a) - time(b));
    return list.sort((a, b) => a.r - b.r);
  }

  const hasMore = () =>
    !state.fallback && (state.view === "all" ? collections.some((c) => !c.done) : !collectionById(state.view)?.done);

  async function loadMoreForView() {
    const targets = state.view === "all" ? collections.filter((c) => !c.done) : [collectionById(state.view)].filter(Boolean);
    const results = await Promise.allSettled(targets.map(loadNextPage));
    return results.some((r) => r.status === "fulfilled");
  }

  // ---------- Elements ----------
  const grid = $("#grid");
  const tabs = $("#tabs");
  const tabsInk = $("#tabsInk");
  const statusEl = $("#galleryStatus");
  const moreButton = $("#moreButton");
  const sortSelect = $("#sortSelect");

  // ---------- Tabs ----------
  function renderTabs() {
    const items = [{ id: "all", label: "All", total: state.totalPhotos }, ...collections];
    const buttons = items.map((item) =>
      h(
        "button",
        {
          class: "tab",
          type: "button",
          role: "tab",
          id: `tab-${item.id}`,
          "aria-selected": String(state.view === item.id),
          tabindex: state.view === item.id ? "0" : "-1",
          "data-view": item.id,
          onclick: () => setView(item.id),
        },
        item.label,
        item.total ? h("small", {}, item.total) : null,
      ),
    );
    tabs.replaceChildren(tabsInk, ...buttons);
    requestAnimationFrame(moveInk);
  }

  function moveInk() {
    const active = tabs.querySelector('[aria-selected="true"]');
    if (!active) return;
    tabsInk.style.width = `${active.offsetWidth}px`;
    tabsInk.style.transform = `translateX(${active.offsetLeft}px)`;
  }

  tabs.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const all = [...tabs.querySelectorAll(".tab")];
    const index = all.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % all.length;
    if (event.key === "ArrowLeft") next = (index - 1 + all.length) % all.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = all.length - 1;
    all[next].focus();
    all[next].click();
  });

  // ---------- Grid ----------
  const cards = new Map();
  let lastWidth = 0;

  function ratio(photo) {
    return photo.w && photo.h ? photo.w / photo.h : photo.measured || 0.8;
  }

  function cardFor(photo) {
    let card = cards.get(photo.id);
    if (card) return card;
    const label = sentence(photo.alt) || "Photograph";
    const img = h("img", { alt: label, loading: "lazy", decoding: "async", srcset: srcset(photo.raw), sizes: "400px", src: imageUrl(photo.raw, 640) });
    img.addEventListener("load", () => {
      img.classList.add("is-loaded");
      // Fallback photos come without dimensions: learn them from the image itself.
      if (!photo.w && img.naturalWidth) {
        photo.measured = img.naturalWidth / img.naturalHeight;
        scheduleLayout(true);
      }
    }, { once: true });
    if (img.complete && img.naturalWidth) img.classList.add("is-loaded");
    card = h(
      "button",
      { class: "card", type: "button", "aria-label": `Open photograph: ${label}`, style: { "--tone": photo.tone || "" }, onclick: () => openViewer(photo.id, card) },
      img,
      label !== "Photograph" ? h("span", { class: "card__caption" }, label) : null,
    );
    cards.set(photo.id, card);
    return card;
  }

  // Justified rows: pick the row breaks that keep every row closest to the target height.
  function layout() {
    const list = state.list;
    const width = grid.clientWidth - parseFloat(getComputedStyle(grid).paddingLeft) * 2;
    const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--gap")) || 6;
    const target = width < 700 ? 200 : width < 1100 ? 270 : 330;
    lastWidth = grid.clientWidth;
    const n = list.length;
    if (!n) return;
    const ars = list.map(ratio);
    const prefix = [0];
    for (const a of ars) prefix.push(prefix[prefix.length - 1] + a);
    const maxPerRow = width < 700 ? 3 : 7;
    const best = new Array(n + 1).fill(Infinity);
    const from = new Array(n + 1).fill(0);
    best[0] = 0;
    for (let i = 1; i <= n; i += 1) {
      for (let j = Math.max(0, i - maxPerRow); j < i; j += 1) {
        const rowHeight = (width - gap * (i - j - 1)) / (prefix[i] - prefix[j]);
        // The last row may stay shorter than full width rather than blowing up a single photo.
        let cost = (rowHeight - target) ** 2;
        if (i === n && rowHeight > target) cost = 0;
        const value = best[j] + cost;
        if (value < best[i]) {
          best[i] = value;
          from[i] = j;
        }
      }
    }
    const rows = [];
    for (let i = n; i > 0; i = from[i]) rows.unshift([from[i], i]);
    const fragment = document.createDocumentFragment();
    rows.forEach(([a, b], rowIndex) => {
      let rowHeight = (width - gap * (b - a - 1)) / (prefix[b] - prefix[a]);
      const isLast = rowIndex === rows.length - 1 && rowHeight > target;
      if (isLast) rowHeight = target;
      const row = h("div", { class: "row", style: { height: `${rowHeight}px` } });
      for (let i = a; i < b; i += 1) {
        const card = cardFor(list[i]);
        const cardWidth = ars[i] * rowHeight;
        card.style.flex = isLast ? `0 0 ${cardWidth}px` : `${ars[i]} 1 0`;
        card.querySelector("img").sizes = `${Math.ceil(cardWidth)}px`;
        row.append(card);
      }
      fragment.append(row);
    });
    grid.replaceChildren(fragment);
  }

  let layoutTimer = 0;
  function scheduleLayout(soon) {
    clearTimeout(layoutTimer);
    layoutTimer = setTimeout(layout, soon ? 60 : 180);
  }

  window.addEventListener("resize", () => {
    if (Math.abs(grid.clientWidth - lastWidth) > 30) scheduleLayout();
    moveInk();
    if (viewer.open) fitPrint();
  });

  function showMessage(text, actionLabel, action) {
    grid.replaceChildren(
      h("div", { class: "grid__message" }, h("p", {}, text), actionLabel ? h("button", { class: "btn", type: "button", onclick: action }, actionLabel) : null),
    );
  }

  function showSkeleton() {
    const widths = [1.2, 0.7, 1.5, 0.8, 1, 0.66, 1.4, 0.9];
    const rows = [0, 1].map((r) =>
      h("div", { class: "row", style: { height: "280px" } }, widths.slice(r * 4, r * 4 + 4).map((w) => h("div", { class: "skeleton", style: { flex: `${w} 1 0` } }))),
    );
    grid.replaceChildren(...rows);
  }

  function updateStatus() {
    const shown = state.list.length;
    const col = state.view === "all" ? null : collectionById(state.view);
    const total = col ? col.total : state.totalPhotos;
    let text = total && total > shown ? `Showing ${shown} of ${total} photographs` : `${shown} photographs`;
    if (col) text += ` in ${col.label}`;
    if (state.fallback) text = `Unsplash can't be reached right now, so this is a small selection of ${shown} photographs. Try again later for the full gallery.`;
    statusEl.textContent = text;
    moreButton.hidden = !hasMore();
  }

  function render() {
    state.list = currentPhotos();
    if (!state.list.length) {
      showMessage(
        state.view === "all" ? "No photographs could be loaded." : "This collection has no photographs yet.",
        state.view === "all" ? "Try again" : null,
        () => boot(),
      );
    } else {
      layout();
    }
    updateStatus();
  }

  async function transition(work) {
    grid.classList.add("is-leaving");
    await wait(220);
    await work();
    grid.classList.remove("is-leaving");
  }

  async function setView(view) {
    if (view === state.view || state.busy) return;
    state.view = view;
    renderTabs();
    state.busy = true;
    await transition(async () => {
      const col = collectionById(view);
      if (col && col.page === 0 && !col.done) {
        showSkeleton();
        try {
          await loadNextPage(col);
        } catch {
          // Shown below as an empty collection with the status line.
        }
      }
      render();
    });
    state.busy = false;
  }

  sortSelect.addEventListener("change", async () => {
    state.sort = sortSelect.value;
    if (state.sort === "random") photos.forEach((p) => (p.r = Math.random()));
    await transition(async () => render());
  });

  moreButton.addEventListener("click", async () => {
    moreButton.disabled = true;
    moreButton.textContent = "Loading...";
    const ok = await loadMoreForView();
    moreButton.disabled = false;
    moreButton.textContent = "Show more photographs";
    if (!ok) {
      statusEl.textContent = "Couldn't load more from Unsplash. Try again in a moment.";
      return;
    }
    const before = state.list.length;
    render();
    // Keep focus somewhere sensible for keyboard users: the first new photograph.
    const firstNew = state.list[before];
    if (firstNew && document.activeElement === moreButton) cards.get(firstNew.id)?.focus({ preventScroll: true });
  });

  // ---------- Hero ----------
  function renderHero() {
    const dated = [...photos.values()].filter((p) => p.created);
    const pool = dated.length ? dated : [...photos.values()];
    if (!pool.length) return;
    const latest = pool.sort((a, b) => Date.parse(b.created || 0) - Date.parse(a.created || 0))[0];
    const img = $("#heroImage");
    const frame = $("#heroFrame");
    frame.style.background = latest.tone || "";
    img.alt = sentence(latest.alt);
    img.sizes = "(max-width: 960px) 100vw, 42vw";
    img.srcset = srcset(latest.raw);
    img.src = imageUrl(latest.raw, 1280);
    img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
    frame.disabled = false;
    frame.onclick = () => openViewer(latest.id, frame, [latest]);
    const col = collectionById([...latest.cols][0]);
    $("#heroCaption").replaceChildren(h("span", {}, latest.created ? `Latest upload, ${formatDate(latest.created)}` : "From the gallery"), col ? h("span", {}, col.label) : h("span"));
    const count = collections.filter((c) => c.total).length;
    if (state.totalPhotos) {
      $("#heroStats").textContent = `${state.totalPhotos} photographs across ${count} collections, mostly shot on a Fujifilm X-T30 II around the Gold Coast.`;
    }
  }

  // ---------- Collections shelf ----------
  function renderShelf() {
    const shelf = $("#shelf");
    const items = collections.map((col) => {
      const cover = col.cover || (col.ids[0] && photos.get(col.ids[0]));
      const img = cover?.raw
        ? h("img", { alt: "", loading: "lazy", decoding: "async", srcset: srcset(cover.raw), sizes: "(max-width: 760px) 70vw, 340px", src: imageUrl(cover.raw, 640) })
        : null;
      img?.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
      return h(
        "button",
        {
          class: "shelf__item",
          type: "button",
          onclick: async () => {
            document.querySelector("#gallery").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth" });
            await setView(col.id);
          },
        },
        h("div", { class: "shelf__cover", style: { "--tone": cover?.tone || "" } }, img),
        h("div", { class: "shelf__name" }, h("strong", {}, col.label), col.total ? h("span", {}, `${col.total} photographs`) : null),
      );
    });
    shelf.replaceChildren(...items);
  }

  // ---------- Presets ----------
  const presets = [
    {
      title: "Kodak Tri-X 400",
      description: "Because everything looks good with a black & white filter.",
      specs: { "Film simulation": "ACROS+G FILTER", "Dynamic range": "DR200", Highlight: "0", Shadow: "+3", Color: "0", "Noise reduction": "-4", Sharpening: "+1", Clarity: "-4", "Grain effect": "Strong / Large", "Color chrome effect": "Strong", "Color chrome FX blue": "Off", "White balance": "Daylight, R:+9 B:-9" },
    },
    {
      title: "Blue Marine",
      description: "Summer vibes, hot days and drinks.",
      specs: { "Film simulation": "CLASSIC Neg", "Dynamic range": "DR400", Highlight: "+1", Shadow: "0", Color: "+3", "Noise reduction": "-4", Sharpening: "-4", Clarity: "-3", "Grain effect": "Strong / Weak", "Color chrome effect": "Weak", "Color chrome FX blue": "Weak", "White balance": "Auto, R:+4 B:-4" },
    },
    {
      title: "Pastel Colours",
      description: "Chill and peaceful colours.",
      specs: { "Film simulation": "CLASSIC Neg", "Dynamic range": "DR200", Highlight: "-2", Shadow: "-1", Color: "+3", "Noise reduction": "-4", Sharpening: "+1", Clarity: "+2", "Grain effect": "Off", "Color chrome effect": "Weak", "Color chrome FX blue": "Weak", "White balance": "Daylight, R:0 B:0" },
    },
    {
      title: "Cinematic",
      description: "What is that? A photo or a movie?",
      specs: { "Film simulation": "Eterna / Cinema", "Dynamic range": "DR200", Highlight: "-2", Shadow: "0", Color: "-1", "Noise reduction": "-4", Sharpening: "-2", Clarity: "-2", "Grain effect": "Weak / Small", "Color chrome effect": "Strong", "Color chrome FX blue": "Weak", "White balance": "Daylight, R:-2 B:-4" },
    },
  ];

  function renderPresets() {
    const items = presets.map((preset, index) => {
      const panelId = `preset-panel-${index}`;
      const panel = h(
        "div",
        { class: "recipe__panel", id: panelId, role: "region", "aria-label": `${preset.title} settings` },
        h("div", {}, h("dl", { class: "specs" }, Object.entries(preset.specs).map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))))),
      );
      const toggle = h(
        "button",
        {
          class: "recipe__toggle",
          type: "button",
          "aria-expanded": "false",
          "aria-controls": panelId,
          onclick: () => {
            const open = toggle.getAttribute("aria-expanded") !== "true";
            toggle.setAttribute("aria-expanded", String(open));
            panel.classList.toggle("is-open", open);
            panel.inert = !open;
          },
        },
        h("h3", {}, preset.title),
        h("p", {}, h("span", { class: "recipe__sim" }, preset.specs["Film simulation"]), preset.description),
        h("span", { class: "recipe__icon", "aria-hidden": "true" }),
      );
      panel.inert = true;
      return h("li", { class: "recipe" }, toggle, panel);
    });
    $("#recipes").replaceChildren(...items);
  }

  // ---------- Viewer ----------
  const viewerEl = $("#viewer");
  const stage = $("#viewerStage");
  const print = $("#print");
  const front = $("#printFront");
  const backEl = $("#backContent");
  const lowImg = $("#viewerLow");
  const highImg = $("#viewerHigh");
  const flipButton = $("#flipButton");
  const prevButton = $("#prevPhoto");
  const nextButton = $("#nextPhoto");
  const countEl = $("#viewerCount");
  const creditEl = $("#viewerCredit");

  const viewer = { open: false, list: [], index: 0, origin: null, idleTimer: 0, flipped: false };
  const currentPhoto = () => viewer.list[viewer.index];

  function fitPrint() {
    const photo = currentPhoto();
    if (!photo) return;
    const navSpace = window.innerWidth > 760 ? 150 : 0;
    const maxW = stage.clientWidth - navSpace;
    const maxH = stage.clientHeight - 8;
    const r = ratio(photo);
    let w = maxW;
    let hgt = w / r;
    if (hgt > maxH) {
      hgt = maxH;
      w = hgt * r;
    }
    print.style.setProperty("--pw", `${Math.round(w)}px`);
    print.style.setProperty("--ph", `${Math.round(hgt)}px`);
    return { w, h: hgt };
  }

  function credit(photo) {
    const user = photo.details?.user || photo.user || { name: "Gabriel Freitas", link: `https://unsplash.com/@${CFG.username}` };
    return [
      "Photo by ",
      h("a", { href: withUtm(user.link), target: "_blank", rel: "noreferrer" }, user.name),
      " on ",
      h("a", { href: withUtm(photo.link || "https://unsplash.com"), target: "_blank", rel: "noreferrer" }, "Unsplash"),
    ];
  }

  function renderBack(photo) {
    const d = photo.details;
    const pending = photo.details === undefined;
    const exif = d?.exif || {};
    const loc = d?.location || {};
    const place = loc.name || [loc.city, loc.country].filter(Boolean).join(", ");
    const camera = [exif.make, exif.model].filter(Boolean).join(" ").replace(/^FUJIFILM FUJIFILM/i, "FUJIFILM");
    const notes = d?.desc || photo.desc;
    const created = d?.created || photo.created;
    const labels = [...photo.cols].map((id) => collectionById(id)?.label).filter(Boolean);

    const facts = [
      ["Location", place],
      ["Published", formatDate(created)],
      ["Camera", camera],
      ["Lens", exif.lens_name || exif.lens || ""],
      ["Focal length", exif.focal_length ? `${parseFloat(exif.focal_length)}mm` : ""],
      ["Aperture", exif.aperture ? `f/${exif.aperture}` : ""],
      ["Shutter", exif.exposure_time ? `${exif.exposure_time}s` : ""],
      ["ISO", exif.iso ? String(exif.iso) : ""],
      ["Collection", labels.join(", ")],
    ];
    const always = new Set(["Location", "Camera", "Published", "Collection"]);
    const shown = facts.filter(([label, value]) => value || (pending && always.has(label)));

    const parts = [
      h("div", { class: "back__print-line", "aria-hidden": "true" }, h("span", {}, "Gllry"), h("span", {}, labels.join(" / "))),
      h("h3", { class: "back__title" }, sentence(photo.alt) || "Untitled"),
      notes && notes !== photo.alt ? h("p", { class: "back__notes" }, notes) : null,
      h(
        "dl",
        { class: "back__facts" },
        shown.map(([label, value]) => h("div", {}, h("dt", {}, label), h("dd", {}, value || (pending ? h("span", { class: "is-loading", "aria-label": "Loading" }) : "")))),
      ),
      h(
        "div",
        { class: "back__foot" },
        h("span", {}, ...credit(photo)),
        created ? h("span", { class: "back__stamp" }, formatDate(created)) : null,
      ),
      h("span", { class: "back__hint" }, finePointer.matches ? "Click the print or press I to turn it back" : "Tap the print to turn it back"),
    ];
    backEl.replaceChildren(...parts.filter(Boolean));
  }

  function setFlipped(flipped) {
    viewer.flipped = flipped;
    print.classList.toggle("is-flipped", flipped);
    flipButton.setAttribute("aria-pressed", String(flipped));
    flipButton.textContent = flipped ? "The photograph" : "The story";
    front.setAttribute("aria-hidden", String(flipped));
    $("#printBack").setAttribute("aria-hidden", String(!flipped));
    print.classList.add("is-turning");
    setTimeout(() => print.classList.remove("is-turning"), 850);
    if (flipped) {
      const photo = currentPhoto();
      renderBack(photo);
      loadDetails(photo).then(() => {
        if (currentPhoto() === photo) renderBack(photo);
      });
      $("#printBack").scrollTop = 0;
    }
  }

  function showPhoto(index) {
    viewer.index = (index + viewer.list.length) % viewer.list.length;
    const photo = currentPhoto();
    fitPrint();
    if (viewer.flipped) setFlipped(false);
    front.style.setProperty("--tone", photo.tone || "#222");
    const label = sentence(photo.alt) || "Photograph";
    front.setAttribute("aria-label", `${label}. Turn the photograph over to read about it.`);

    // Show the size already in the browser at once, then swap in a sharper one.
    const card = cards.get(photo.id);
    const cardImg = card?.querySelector("img");
    lowImg.src = cardImg?.currentSrc || imageUrl(photo.raw, 640);
    lowImg.alt = "";
    highImg.classList.remove("is-loaded");
    highImg.removeAttribute("src");
    const need = Math.min(2400, Math.ceil(((parseFloat(print.style.getPropertyValue("--pw")) || 1200) * (devicePixelRatio || 1)) / 200) * 200);
    highImg.alt = label;
    highImg.onload = () => highImg.classList.add("is-loaded");
    highImg.src = imageUrl(photo.raw, need, 82);

    countEl.textContent = viewer.list.length > 1 ? `${viewer.index + 1} / ${viewer.list.length}` : "";
    creditEl.replaceChildren(...credit(photo));
    prevButton.hidden = nextButton.hidden = viewer.list.length < 2;
    renderBack(photo);

    // Warm up the neighbours so next and previous feel instant.
    for (const step of [1, -1]) {
      const next = viewer.list[(viewer.index + step + viewer.list.length) % viewer.list.length];
      if (next && next !== photo) new Image().src = imageUrl(next.raw, need, 82);
    }
  }

  async function step(direction) {
    if (viewer.list.length < 2) return;
    print.getAnimations().forEach((a) => a.cancel());
    if (!reduceMotion.matches) {
      await print.animate(
        [{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: `translateX(${direction * -24}px)` }],
        { duration: 140, easing: "ease-in", fill: "forwards" },
      ).finished;
    }
    showPhoto(viewer.index + direction);
    print.getAnimations().forEach((a) => a.cancel());
    if (!reduceMotion.matches) {
      print.animate(
        [{ opacity: 0, transform: `translateX(${direction * 24}px)` }, { opacity: 1, transform: "translateX(0)" }],
        { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" },
      );
    }
    pokeIdle();
  }

  // Grow the print out of the card that was clicked.
  function morphFrom(el, reverse = false) {
    if (reduceMotion.matches || !el) return null;
    const from = el.getBoundingClientRect();
    if (from.bottom < 0 || from.top > innerHeight || !from.width) return null;
    const to = print.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const s = Math.max(from.width / to.width, from.height / to.height);
    const frames = [{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: "none" }];
    return print.animate(reverse ? frames.reverse() : frames, {
      duration: reverse ? 380 : 520,
      easing: "cubic-bezier(.2,.7,.2,1)",
      fill: "forwards",
    });
  }

  function openViewer(id, origin, list) {
    viewer.list = list || state.list;
    const index = viewer.list.findIndex((p) => p.id === id);
    if (index < 0) return;
    viewer.origin = origin;
    viewer.open = true;
    viewer.flipped = false;
    print.classList.remove("is-flipped");
    flipButton.setAttribute("aria-pressed", "false");
    flipButton.textContent = "The story";
    viewerEl.hidden = false;
    document.body.classList.add("is-locked");
    showPhoto(index);
    requestAnimationFrame(() => {
      viewerEl.classList.add("is-open");
      morphFrom(origin);
    });
    front.focus({ preventScroll: true });
    pokeIdle();
  }

  async function closeViewer() {
    if (!viewer.open) return;
    viewer.open = false;
    const photo = currentPhoto();
    const target = cards.get(photo?.id) && document.body.contains(cards.get(photo.id)) ? cards.get(photo.id) : viewer.origin;
    viewerEl.classList.remove("is-open");
    if (viewer.flipped) setFlipped(false);
    const animation = morphFrom(target, true);
    await (animation ? animation.finished : wait(300));
    print.getAnimations().forEach((a) => a.cancel());
    viewerEl.hidden = true;
    viewerEl.classList.remove("is-idle");
    document.body.classList.remove("is-locked");
    target?.focus({ preventScroll: true });
  }

  function pokeIdle() {
    viewerEl.classList.remove("is-idle");
    clearTimeout(viewer.idleTimer);
    if (!finePointer.matches) return;
    viewer.idleTimer = setTimeout(() => {
      if (viewer.open && !viewer.flipped) viewerEl.classList.add("is-idle");
    }, 2600);
  }

  front.addEventListener("click", () => setFlipped(true));
  front.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setFlipped(true);
    }
  });
  $("#printBack").addEventListener("click", (event) => {
    if (event.target.closest("a")) return;
    setFlipped(false);
  });
  flipButton.addEventListener("click", () => setFlipped(!viewer.flipped));
  $("#closeViewer").addEventListener("click", closeViewer);
  prevButton.addEventListener("click", () => step(-1));
  nextButton.addEventListener("click", () => step(1));
  viewerEl.addEventListener("mousemove", pokeIdle);
  stage.addEventListener("click", (event) => {
    if (event.target === stage) closeViewer();
  });

  document.addEventListener("keydown", (event) => {
    if (!viewer.open) return;
    if (event.key === "Escape") closeViewer();
    else if (event.key === "ArrowRight") step(1);
    else if (event.key === "ArrowLeft") step(-1);
    else if (event.key.toLowerCase() === "i" && !event.metaKey && !event.ctrlKey) setFlipped(!viewer.flipped);
    else if (event.key === "Tab") {
      // Keep keyboard focus inside the viewer while it's open.
      const focusable = [...viewerEl.querySelectorAll("button, a[href], [tabindex='0']")].filter(
        (el) => !el.hidden && el.offsetParent !== null && el.getAttribute("aria-hidden") !== "true" && !el.closest("[aria-hidden='true']"),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    pokeIdle();
  });

  // Swipe sideways to move, swipe down to close.
  let touchStart = null;
  stage.addEventListener("touchstart", (event) => {
    const t = event.touches[0];
    touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
  }, { passive: true });
  stage.addEventListener("touchend", (event) => {
    if (!touchStart) return;
    const t = event.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    touchStart = null;
    if (viewer.flipped && Math.abs(dy) > Math.abs(dx)) return; // scrolling the back
    if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.3) closeViewer();
    else if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  // ---------- Page chrome ----------
  const top = $(".top");
  const progress = $("#progress");
  let lastScroll = 0;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight || 1;
    progress.style.transform = `scaleX(${Math.min(1, y / max)})`;
    top.classList.toggle("is-scrolled", y > 20);
    top.classList.toggle("is-hidden", y > innerHeight * 0.8 && y > lastScroll + 4 && !menuOpen());
    if (y < lastScroll - 4) top.classList.remove("is-hidden");
    lastScroll = y;
  }, { passive: true });

  const navLinks = [...document.querySelectorAll(".top__nav a")];
  const sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      navLinks.forEach((a) => a.classList.toggle("is-current", a.getAttribute("href") === `#${entry.target.id}`));
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["gallery", "collections", "presets", "about"].forEach((id) => sectionObserver.observe(document.getElementById(id)));

  // Theme
  const themeToggle = $("#themeToggle");
  function syncThemeLabel() {
    const dark = document.documentElement.dataset.theme === "dark";
    themeToggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }
  themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("gllry-theme", next);
    } catch {}
    syncThemeLabel();
  });
  syncThemeLabel();

  // Mobile menu
  const menuButton = $("#menuButton");
  const menuPanel = $("#menuPanel");
  const menuOpen = () => !menuPanel.hidden;
  function toggleMenu(open = !menuOpen()) {
    menuPanel.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.textContent = open ? "Close" : "Menu";
    document.body.classList.toggle("is-locked", open);
    if (open) top.classList.remove("is-hidden");
  }
  menuButton.addEventListener("click", () => toggleMenu());
  menuPanel.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => toggleMenu(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuOpen()) toggleMenu(false);
  });

  const aboutFrame = $("#aboutPhotoFrame");
  aboutFrame.querySelector("img").addEventListener("error", () => aboutFrame.classList.add("is-empty"));

  // ---------- Start ----------
  async function boot() {
    statusEl.textContent = "Loading photographs from Unsplash...";
    showSkeleton();
    try {
      await loadCollectionsMeta();
    } catch (error) {
      console.warn("Gllry: collection list unavailable, using the configured collections.", error);
    }
    renderTabs();
    renderShelf();
    const results = await Promise.allSettled(collections.filter((c) => c.page === 0).map(loadNextPage));
    if (!photos.size) {
      console.warn("Gllry: Unsplash unavailable, showing the fallback selection.", results.find((r) => r.status === "rejected")?.reason);
      useFallback();
    }
    renderTabs();
    renderShelf();
    renderHero();
    render();
  }

  renderPresets();
  renderTabs();
  boot();
}
