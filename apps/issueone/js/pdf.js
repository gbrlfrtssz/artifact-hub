/* PDF export: walks the laid-out A4 pages and writes real text, boxes, links and photos with jsPDF. */
(() => {
const T = TV, K = .75; // css px to pt
const FONTS = {'BarlowTV600':'barlow-600','BarlowTV800':'barlow-800','NewsTV400':'newsreader-400','NewsTV400i':'newsreader-400i','NewsTV600':'newsreader-600','AntonTV400':'anton-400','InterTV400':'inter-400','InterTV600':'inter-600','CormTV400':'cormorant-400','CormTV600':'cormorant-600'};
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const cx1 = cv(1, 1).getContext('2d', {willReadFrequently: true}), cc = {};
const col = s => cc[s] ||= (() => { cx1.clearRect(0, 0, 1, 1); cx1.fillStyle = '#000'; cx1.fillStyle = s; cx1.fillRect(0, 0, 1, 1); const d = cx1.getImageData(0, 0, 1, 1).data; return {r: d[0], g: d[1], b: d[2], a: d[3] / 255}; })();
const blobImg = async src => { const u = src.startsWith('data:') || src.startsWith('blob:') ? src : URL.createObjectURL(await (await fetch(src)).blob()); const i = new Image(); i.src = u; await i.decode(); return i; };
const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
T.exportPdf = async (trip, which, onStep = () => {}) => {
  onStep('Preparing'); await T.loadScript('lib/jspdf.umd.min.js');
  const host = document.getElementById('print'); const mag = document.createElement('div'); mag.className = T.magClass(trip.style); mag.style.cssText = T.vars(trip.style); host.replaceChildren(mag);
  try {
    await Promise.all(['600 20px BarlowTV','800 20px BarlowTV','400 20px NewsTV','italic 400 20px NewsTV','600 20px NewsTV','400 20px AntonTV','400 20px InterTV','600 20px InterTV','400 20px CormTV','600 20px CormTV'].map(f => document.fonts.load(f, 'Aạ')));
    const pages = T.print(trip, which, mag);
    mag.querySelectorAll('img').forEach(i => i.loading = 'eager');
    const {jsPDF} = window.jspdf, doc = new jsPDF({unit: 'pt', format: [794 * K, 1123 * K], compress: true}); doc.setProperties({title: trip.title, subject: T.issue(trip), creator: T.NAME});
    const used = new Set([...mag.querySelectorAll('*')].map(n => getComputedStyle(n).fontFamily.split(',')[0].replace(/["']/g, '').trim())); for (const k in FONTS) { if (![...used].some(f => k.startsWith(f))) continue; const r = await fetch(`fonts/${FONTS[k]}.ttf`); if (!r.ok) throw Error('Font file missing'); doc.addFileToVFS(k + '.ttf', b64(await r.arrayBuffer())); doc.addFont(k + '.ttf', k, 'normal'); }
    const images = {}; let n = 0;
    for (const pg of pages) { onStep(`Page ${++n} of ${pages.length}`); await new Promise(r => setTimeout(r)); if (n > 1) doc.addPage([794 * K, 1123 * K]); await draw(doc, pg, pg.getBoundingClientRect(), images); }
    const a = new Uint8Array(doc.output('arraybuffer')), k = [...'(Identity-H)'].map(c => c.charCodeAt(0)); // jsPDF writes a wrong registry name some readers warn about
    for (let i = a.indexOf(40); i >= 0; i = a.indexOf(40, i + 1)) if (k.every((c, q) => a[i + q] === c)) { a[i + 9] = 41; a[i + 10] = 32; a[i + 11] = 32; }
    return new Blob([a], {type: 'application/pdf'});
  } finally { host.replaceChildren(); }
};
const fill = (doc, c, x, y, w, h) => { if (w <= 0 || h <= 0 || c.a < .01) return; doc.setGState(new doc.GState({opacity: c.a})); doc.setFillColor(c.r, c.g, c.b); doc.rect(x * K, y * K, w * K, h * K, 'F'); doc.setGState(new doc.GState({opacity: 1})); };
async function draw(doc, el, O, images) {
  const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden') return;
  const R = el.getBoundingClientRect(), x = R.left - O.left, y = R.top - O.top, w = R.width, h = R.height, tag = el.tagName.toLowerCase();
  if (tag === 'img') { const i = images[el.src] ||= await blobImg(el.getAttribute('src')); const s = Math.max(w / i.width, h / i.height), sw = w / s, sh = h / s, pos = st.objectPosition.split(' ').map(v => parseFloat(v) / 100), q = Math.min(2.2, Math.max(1, 1 / s)), c = cv(w * q, h * q), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, (i.width - sw) * pos[0], (i.height - sh) * pos[1], sw, sh, 0, 0, c.width, c.height); doc.addImage(c.toDataURL('image/jpeg', .86), 'JPEG', x * K, y * K, w * K, h * K, undefined, 'FAST'); return; }
  if (tag === 'svg') { const s = el.cloneNode(true); s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('width', w); s.setAttribute('height', h); const i = await blobImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s))); const c = cv(w * 2, h * 2); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); doc.addImage(c.toDataURL('image/png'), 'PNG', x * K, y * K, w * K, h * K, undefined, 'FAST'); return; }
  if (el.classList.contains('shade')) { const c = cv(4, 256), g = c.getContext('2d'), l = g.createLinearGradient(0, 256, 0, 0); l.addColorStop(0, 'rgba(6,16,14,.82)'); l.addColorStop(.38, 'rgba(6,16,14,.32)'); l.addColorStop(.68, 'rgba(6,16,14,0)'); g.fillStyle = l; g.fillRect(0, 0, 4, 256); doc.addImage(c.toDataURL('image/png'), 'PNG', x * K, y * K, w * K, h * K, undefined, 'FAST'); return; }
  const bg = col(st.backgroundColor); if (bg.a > .01) fill(doc, bg, x, y, w, h);
  for (const [s, a] of [['Top', [x, y, w, 0]], ['Bottom', [x, y + h, w, -1]], ['Left', [x, y, 0, h]], ['Right', [x + w, y, 0, h]]]) { const bw = parseFloat(st[`border${s}Width`]); if (!bw || /none|hidden/.test(st[`border${s}Style`])) continue; const c = col(st[`border${s}Color`]); if (st[`border${s}Style`] === 'dashed') { for (let q = 0; q < w; q += 9) fill(doc, c, x + q, y, Math.min(5, w - q), bw); continue; } s === 'Left' ? fill(doc, c, x, y, bw, h) : s === 'Right' ? fill(doc, c, x + w - bw, y, bw, h) : fill(doc, c, x, s === 'Top' ? y : y + h - bw, w, bw); }
  for (const n of el.childNodes) { if (n.nodeType === 1) await draw(doc, n, O, images); else if (n.nodeType === 3 && n.data.trim()) text(doc, n, st, O); }
  if (tag === 'a' && el.href) for (const r of el.getClientRects()) doc.link((r.left - O.left) * K, (r.top - O.top) * K, r.width * K, r.height * K, {url: el.href});
}
const met = {};
function text(doc, node, st, O) {
  const fam = st.fontFamily.split(',')[0].replace(/["']/g, '').trim(), wt = fam === 'BarlowTV' ? (+st.fontWeight > 700 ? 800 : 600) : fam === 'AntonTV' ? 400 : +st.fontWeight > 500 ? 600 : 400, key = fam + wt + (st.fontStyle === 'italic' && fam === 'NewsTV' && wt === 400 ? 'i' : ''), size = parseFloat(st.fontSize), c = col(st.color);
  if (!FONTS[key]) return; const m = met[key] ||= (() => { const g = cv(1, 1).getContext('2d'); g.font = `${key.endsWith('i') ? 'italic ' : ''}${wt} 100px ${fam}`; const t = g.measureText('Hg'); return t.fontBoundingBoxAscent / (t.fontBoundingBoxAscent + t.fontBoundingBoxDescent); })();
  const lines = [], rg = document.createRange(), add = (s, r) => { const l = lines[lines.length - 1]; if (l && Math.abs(l.top - r.top) < 2 && r.left >= l.right - 2) { l.s += (r.left - l.right > size * .08 ? ' ' : '') + s; l.right = r.right; } else lines.push({s, left: r.left, right: r.right, top: r.top, h: r.height}); };
  for (const w of node.data.matchAll(/\S+/g)) { rg.setStart(node, w.index); rg.setEnd(node, w.index + w[0].length); const r = rg.getClientRects(); if (r.length === 1) add(w[0], r[0]); else for (let i = 0; i < w[0].length; i++) { rg.setStart(node, w.index + i); rg.setEnd(node, w.index + i + 1); const q = rg.getClientRects()[0]; if (q) { const l = lines[lines.length - 1]; if (i && l && Math.abs(l.top - q.top) < 2) { l.s += w[0][i]; l.right = q.right; } else add(w[0][i], q); } } }
  doc.setFont(key, 'normal'); doc.setFontSize(size * K); doc.setTextColor(c.r, c.g, c.b);
  for (const l of lines) { const s = st.textTransform === 'uppercase' ? l.s.toUpperCase() : l.s, target = (l.right - l.left) * K, own = doc.getTextWidth(s), n = [...s].length; doc.text(s, (l.left - O.left) * K, (l.top - O.top + l.h * m) * K, {charSpace: n > 1 ? (target - own) / n : 0, baseline: 'alphabetic'}); if (/underline/.test(st.textDecorationLine)) fill(doc, col(st.textDecorationColor), l.left - O.left, l.top - O.top + l.h * m + 3, l.right - l.left, 1.6); }
}
})();
