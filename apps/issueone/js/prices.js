/* Prices: currencies, today's prices from Expedia, and what a trip really costs beyond its documents. */
(() => {
const T = TV, DAY = 864e5, stamp = T.dayNo;
T.CUR = {AUD: ['A$', 'Australian dollar'], USD: ['US$', 'US dollar'], EUR: ['€', 'Euro'], GBP: ['£', 'British pound'], NZD: ['NZ$', 'New Zealand dollar'], BRL: ['R$', 'Brazilian real'], JPY: ['¥', 'Japanese yen'], CAD: ['C$', 'Canadian dollar'], SGD: ['S$', 'Singapore dollar'], CHF: ['CHF ', 'Swiss franc'], CNY: ['CN¥', 'Chinese yuan'], HKD: ['HK$', 'Hong Kong dollar']};
T.view = ''; // '' shows each price as it was quoted
T.rates = {date: '', source: '', aud: {AUD: 1}};
T.loadRates = async () => { T.rates = await (await fetch('data/rates.json')).json(); T.rates0 = T.rates; try { const s = JSON.parse(localStorage.getItem('tve-rates') || 'null'); if (s?.date > T.rates.date && s.aud?.USD) T.rates = s; const v = localStorage.getItem('tve-cur'); if (T.CUR[v]) T.view = v; } catch {} };
T.setView = v => { T.view = T.CUR[v] ? v : ''; try { localStorage.setItem('tve-cur', T.view); } catch {} };
const HOME = {AU: 'AUD', NZ: 'NZD', US: 'USD', GB: 'GBP', BR: 'BRL', CA: 'CAD', SG: 'SGD', JP: 'JPY', CH: 'CHF', CN: 'CNY', HK: 'HKD', FR: 'EUR', IT: 'EUR', ES: 'EUR', PT: 'EUR', DE: 'EUR', IE: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', GR: 'EUR', FI: 'EUR'};
/* a bare "$" means whatever the agent says it means; until then, the dollar of the country the trip leaves from */
T.baseOf = trip => trip?.base || (() => { const h = trip?.routes?.[0]?.blocks.find(b => b.from)?.from, c = h && HOME[T.city(h)?.[1]]; return c || 'AUD'; })();
T.codeOf = (c, trip) => { const s = String(c || '').toUpperCase().replace(/\s/g, ''), m = s.match(/AUD|USD|NZD|EUR|GBP|BRL|JPY|CAD|SGD|CHF|CNY|HKD/); if (m) return m[0]; const k = {'A$': 'AUD', 'US$': 'USD', 'NZ$': 'NZD', '€': 'EUR', '£': 'GBP', 'R$': 'BRL', '¥': 'JPY', 'C$': 'CAD', 'S$': 'SGD', 'CN¥': 'CNY', 'HK$': 'HKD'}[s]; if (k) return k; const b = T.baseOf(trip); return b; };
T.conv = (n, a, b) => a === b ? n : n / (T.rates.aud[a] || 1) * (T.rates.aud[b] || 1);
T.toAud = (n, c, trip) => T.conv(n, T.codeOf(c, trip), 'AUD');
T.cash = (n, c = 'A$', trip) => { if (!T.view) return (c || '$') + T.money(n); const from = T.codeOf(c, trip), x = T.conv(+n, from, T.view); return T.CUR[T.view][0] + T.money(from === T.view ? x : Math.abs(x) >= 20 || T.view === 'JPY' ? Math.round(x) : x); };
T.aud = n => T.cash(n, 'A$');
T.day = s => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? T.fmt({d: +m[3], m: +m[2]}) + ' ' + m[1] : ''; };
T.fxNote = () => T.view ? `Shown in ${T.CUR[T.view][1]} (${T.view}), converted at rates from ${T.day(T.rates.date)} (${T.rates.source}).` : '';
T.curSelect = (cls = '') => `<select class="cur ${cls}" data-cur aria-label="Currency"><option value="">Original</option>${Object.entries(T.CUR).map(([k, v]) => `<option value="${k}" ${k === T.view ? 'selected' : ''}>${k}</option>`).join('')}</select>`;
T.updateRates = async sample => {
  if (!(await sample.limits?.())?.webSearch) throw Error('Claude cannot search the web here, so the rates stay as they are.');
  const want = Object.keys(T.CUR).filter(k => k !== 'AUD'), j = await sample.json(`Search the web for the latest exchange rates of the Australian dollar, best from the Reserve Bank of Australia or the European Central Bank. How many units of each currency does 1 AUD buy? Currencies: ${want.join(', ')}. Never answer from memory: use null for any you did not find.\nReturn JSON only: {"date":"YYYY-MM-DD","source":"name of the source","rates":{${want.map(k => `"${k}":0`).join(',')}}}`, {cache: false, webSearch: true});
  const aud = {AUD: 1}, base = T.rates0.aud; let ok = 0; for (const k of want) { const v = +j?.rates?.[k]; if (v > 0 && v / base[k] > .6 && v / base[k] < 1.6) { aud[k] = v; ok++; } else aud[k] = T.rates.aud[k]; }
  if (ok < 6 || !/^\d{4}-\d\d-\d\d$/.test(j.date || '')) throw Error('The search did not return usable rates. The old ones stay.');
  T.rates = {date: j.date, source: String(j.source || 'web search').slice(0, 80), aud}; try { localStorage.setItem('tve-rates', JSON.stringify(T.rates)); } catch {}
};

/* ---------- today's prices ---------- */
const OFF = ['server_not_connected', 'needs_reauth', 'not_in_manifest', 'blocked_by_policy', 'approval_required', 'selection_required', 'server_not_found'];
const today = () => Math.floor(Date.now() / DAY), isoOf = n => new Date(n * DAY).toISOString().slice(0, 10);
const real = (x, after) => { const y0 = new Date().getUTCFullYear(); let n = Date.UTC(x.y || y0, x.m - 1, x.d) / DAY; if (!x.y) while (n <= (after ?? today())) n = Date.UTC(new Date(n * DAY).getUTCFullYear() + 1, x.m - 1, x.d) / DAY; return n; }; // documents often leave the year out: take the next time that date comes
const bare = s => { const n = String(s || '').replace(/\(.*?\)/g, '').trim(), c = T.city(n); return c && T.norm(c[0]) !== T.norm(n) ? c[0] : n; };
const full = (s, trip) => { const c = bare(s), k = trip.routes[0].geo?.[T.norm(c)]?.[4] || T.countryOf(c); return k && k !== c ? `${c}, ${k}` : c; };
const near = (n, old) => old && Math.abs(n - old) / old < .015 ? old : n; // rate movements alone are not a new price
const usd = () => T.conv(1, 'USD', 'AUD');
const words = s => T.norm(s).split(/[^a-z]+/).filter(w => w.length > 3 && !/^(airlines?|airways|with|from)$/.test(w));
T.refresh = async (trip, route, mcp, onStep = () => {}) => {
  if (!mcp) throw Error('Expedia is not connected, so today’s prices cannot be checked. Connect Expedia in your Claude settings.');
  const F = trip.plan || {adults: 1, kids: [], level: ''}, r = trip.routes[route], rows = [], fx = usd(), fl = r.blocks.filter(b => b.type === 'flight' && !b.gone && b.from && b.to), st = trip.plan ? trip.stays.filter(s => !s.gone && s.pid) : [], N = fl.length + st.length; let n = 0, why = '';
  const fail = x => { if (OFF.includes(x.code)) throw Error(x.code === 'server_not_connected' || x.code === 'server_not_found' ? 'Expedia is not connected. Connect it in your Claude settings, then try again.' : `Expedia could not be used (${x.code}).`); why = 'Expedia did not answer'; };
  for (const b of fl) { onStep(`Checking ${++n} of ${N}`); const p = trip.pool?.[b.pid], old = b.price == null ? null : Math.round(T.toAud(b.price, b.cur, trip)), row = {key: 'block:' + b.id, kind: 'flight', title: `${trip.plan ? b.from : bare(b.from)} to ${trip.plan ? b.to : bare(b.to)}`, when: b.dateText, old, now: null}; rows.push(row);
    if (!b.start) { row.note = 'No date in the document, so it was not checked.'; continue; }
    const d = real(b.start), leg = {id: b.leg || b.id, from: bare(b.from), to: bare(b.to), fromFull: full(b.from, trip), toFull: full(b.to, trip)}; if (d <= today()) { row.note = 'This date has passed.'; continue; } row.date = isoOf(d); why = '';
    try { let o = await T.expediaFlights(mcp, F, leg, d, fx, {number_of_stops: 0, sort_type: 'PRICE'}); const w = words(b.carrier), like = x => w.length && words(x.carrier).some(y => w.includes(y)); if (!o.length || (w.length && !p && !o.some(like))) o = o.concat(await T.expediaFlights(mcp, F, leg, d, fx, {number_of_stops: 2, sort_type: 'PRICE'}));
      const same = p ? o.find(x => x.number === p.number && x.depart === p.depart) : o.filter(like).sort((a, z) => a.price - z.price)[0], best = same || [...o].sort((a, z) => a.price - z.price)[0]; if (!best) { row.note = `Expedia had no flight on ${T.day(row.date)}.`; continue; }
      Object.assign(row, {now: near(best.price, old), name: best.carrier, same: !!same, stops: best.stops, url: best.url, opt: best}); } catch (x) { fail(x); row.note = why + '.'; } }
  const first = trip.plan && r.blocks[0]?.start ? real(r.blocks[0].start) - 1 : null;
  for (const s of st) { onStep(`Checking ${++n} of ${N}`); const p = trip.pool[s.pid], a = T.parseDate(s.checkIn)?.start, row = {key: 'stay:' + s.id, kind: 'hotel', title: s.name, when: s.checkIn, old: p.price, now: null}; rows.push(row); if (!a || !s.nights) { row.note = 'No dates, so it was not checked.'; continue; }
    const d = real({d: a.d, m: a.m}, Math.max(today(), first)); try { const h = await T.expediaHotels(mcp, F, {city: s.city, country: full(s.city, trip).split(', ')[1] || ''}, d, d + s.nights, fx, {limit: 20}), same = h.find(x => T.norm(x.name) === T.norm(p.name)); if (same) Object.assign(row, {now: near(same.price, p.price), name: same.name, same: true, url: same.url, opt: same}); else row.note = 'Not in today’s list, so its price was not checked.'; } catch (x) { fail(x); row.note = 'Expedia did not answer.'; } }
  return {made: isoOf(today()), route, per: trip.plan ? '' : 'one adult', rows};
};
T.useFresh = (trip, key) => { const f = trip.fresh?.rows.find(x => x.key === key); if (!f || f.now == null) return; f.used = true;
  if (trip.plan) { const tg = T.target(trip, key); if (f.same && tg.item) Object.assign(tg.item, {price: f.now, est: false, usd: f.opt.usd}); const it = f.same && tg.item ? tg.item : T.addPool(trip, [{...f.opt, city: tg.city || undefined}])[0]; tg.set(it); return; }
  const r = trip.routes.find(r => r.blocks.some(b => 'block:' + b.id === key)), b = r.blocks.find(b => 'block:' + b.id === key), x = Math.round(T.conv(f.now, 'AUD', T.codeOf(b.cur, trip))); if (r.total && b.price != null) { r.total = Math.round(r.total + x - b.price); r.totalText = 'approx ' + r.total; } b.was ??= b.price; b.price = x; b.approx = false; if (!f.same) { if (b.carrier) b.text = b.text.replace(b.carrier, f.name); b.carrier = f.name; }
  trip.flags.unshift({id: T.uid(), level: 'check', text: `“${b.title}” now shows Expedia’s price from ${T.day(trip.fresh.made)}${f.same ? '' : `, with ${f.name}`}. The document said ${b.cur || '$'}${T.money(b.was ?? 0)}.`, done: false}); };

/* ---------- what the documents leave out ---------- */
T.gaps = (trip, i) => { const out = []; let city = '', label = '', at = null; const push = (a, z, x = {}) => { const l = out[out.length - 1]; if (z <= a) return; if (l && !x.tour && !l.tour && l.label === label && l.z === a) { l.z = z; return; } out.push({city, label, a, z, ...x}); };
  const B = trip.routes[i].blocks.filter(b => !b.gone); B.forEach((b, k) => { const s = stamp(b.start), z = stamp(b.end) ?? s, c = T.citiesIn(b.title + ' ' + b.text).map(x => x), to = b.to && T.city(bare(b.to))?.[0], free = b.type === 'free' || b.type === 'stay';
    if (s != null && at != null && s > at && label) push(at, s);
    if (free && c.length && !b.to) { city = c[0]; label = T.list(c.slice(0, 3)); }
    if (s != null) { if (z > s && (label || b.type === 'tour')) push(s, z, b.type === 'tour' ? {tour: true, name: b.title} : {}); at = Math.max(at ?? s, z); }
    if (to) { city = to; label = to; const n = B[k + 1]; if (n && !n.start && n.type === 'free') { const m = T.citiesIn(n.title + ' ' + n.text); if (m.length > 1) label = T.list(m.slice(0, 3)); } } });
  const st = trip.stays.filter(s => (s.route || 0) === i).map(s => [stamp(T.parseDate(s.checkIn)?.start), stamp(T.parseDate(s.checkOut)?.start)]);
  return out.map(g => ({...g, nights: g.z - g.a, slept: st.some(([a, z]) => a != null && z != null && a <= g.a && z >= g.z)})); };
const ymdOf = n => { const d = new Date(n * DAY); return {d: d.getUTCDate(), m: d.getUTCMonth() + 1}; };
T.realCost = async (trip, i, {sample, mcp, level, share, onStep = () => {}}) => {
  const G = T.gaps(trip, i).filter(g => !g.tour); if (!G.length) throw Error('The documents have no dated days outside the tours, so there is nothing to add.');
  const web = !!(await sample.limits?.())?.webSearch, lv = level ? T.LEVELS[level] : 'Mid-range'; onStep('Looking up what each place costs');
  const j = await sample.json(`${web ? 'Search the web for this; do not answer from memory. ' : ''}A travel agent needs typical daily costs for one traveller. Places, in order: ${JSON.stringify(G.map(g => ({place: g.label, nights: g.nights, month: T.fmt(ymdOf(g.a)).split(' ')[1]})))}.
Hotel level: ${lv}. Everything in Australian dollars. Use null when you do not know. Plain numbers, not ranges.
- "room": usual price of one double room for one night at that hotel level.
- "food": what one person usually spends on three meals in a day, eating at the same level.
- "sights": what one person usually spends on entry tickets and local transport in a day.
- "low" and "high": the same three numbers for a traveller on a tight budget and for one who wants luxury.
- "url": the page where you found it, or "".
Return JSON only, one entry per place in the same order: {"places":[{"room":0,"food":0,"sights":0,"low":{"room":0,"food":0,"sights":0},"high":{"room":0,"food":0,"sights":0},"url":""}]}`, {cache: false, ...(web ? {webSearch: true} : {})});
  const num = v => typeof v === 'number' && isFinite(v) && v >= 0 && v < 5000 ? v : null, rows = []; let live = !!mcp, n = 0;
  for (const [k, g] of G.entries()) { const x = j.places?.[k] || {}, u = web ? T.safeUrl(typeof x.url === 'string' ? x.url : '') : ''; const half = kind => kind === 'hotel' && share ? .5 : 1, side = (o, kind) => { const v = num(o?.[{hotel: 'room', food: 'food', sight: 'sights'}[kind]]); return v == null ? null : Math.round(v * half(kind)); }; const add = (kind, unit, src, url) => rows.push({lo: side(x.low, kind), hi: side(x.high, kind), k: kind, city: g.label, nights: g.nights, unit: unit == null ? null : Math.round(unit), src: src || (u ? new URL(u).hostname.replace(/^www\./, '') : 'estimate'), url: url || u});
    if (!g.slept) { let unit = num(x.room), src = ''; if (live) { onStep(`Hotel prices: ${++n} of ${G.length}`); try { const d = real(ymdOf(g.a)), h = (await T.expediaHotels(mcp, {adults: 2, kids: [], level: level || 'mid'}, {city: g.city, country: full(g.city, trip).split(', ')[1] || g.city}, d, d + g.nights, usd())).map(h => h.price / g.nights).sort((a, b) => a - b); if (h.length > 2) { unit = h[h.length >> 1]; src = 'Expedia, middle of ' + h.length; } } catch (e) { if (OFF.includes(e.code)) live = false; } } add('hotel', unit == null ? null : share ? unit / 2 : unit, src, src ? ' ' : ''); }
    add('food', num(x.food)); add('sight', num(x.sights)); }
  rows.forEach(r => { r.url = r.url.trim(); }); if (rows.every(r => r.unit == null)) throw Error('No prices came back. Try again.');
  return {level: level || 'mid', share: !!share, made: isoOf(today()), rows, off: false};
};
T.realOf = (trip, i) => { const x = trip.real?.[trip.routes[i].id]; if (!x) return null; const c = {hotel: 0, food: 0, sight: 0}, n = {hotel: 0, food: 0, sight: 0}; let miss = 0; for (const r of x.rows) { if (r.unit == null) { miss++; continue; } c[r.k] += r.unit * r.nights; n[r.k] += r.nights; } const r = trip.routes[i], priced = r.blocks.filter(b => b.price != null && !b.gone), doc = r.total ? T.toAud(r.total, r.cur, trip) : priced.reduce((a, b) => a + T.toAud(b.price, b.cur, trip), 0); return {...x, c, n, miss, doc, all: doc + c.hotel + c.food + c.sight}; };

/* ---------- the budget slide: what each part takes and what is left, in several scenarios ---------- */
T.PARTS = {hotel: 'Accommodation', food: 'Food', sight: 'Tours & experiences'};
T.scen = (trip, i) => { const r = trip.routes[i], m = trip.money?.[r.id] || {}, v = {hotel: 0, food: 0, sight: 0}, n = {hotel: 0, food: 0, sight: 0}; let flight, budget, save = null, more = null, flightIn = true, ready = true, heads = 1;
  if (trip.plan) { const t = T.tally(trip), P = Object.values(trip.pool || {}).filter(p => p.price != null), slots = {}; Object.assign(v, {hotel: t.c.hotel, food: t.c.food, sight: t.c.sight}); flight = t.c.flight; budget = t.limit; flightIn = trip.plan.budgetMode !== 'nofly'; heads = t.heads; const put = (k, kind, by, val) => { if (trip.pool[val]?.price != null) (slots[kind + '|' + by] ||= {k, kind, by, n: 0}).n++; };
    trip.stays.forEach(s => { if (!s.gone && s.pid) { put('hotel', 'hotel', s.city, s.pid); n.hotel += s.nights || 0; } }); r.blocks.forEach(b => { if (b.type === 'day') b.slots.forEach(s => { const p = trip.pool[s.pid]; if (p) { put(s.kind, s.kind, p.city, s.pid); n[s.kind]++; } }); else if (b.type === 'tour' && !b.gone && b.pid) { put('sight', 'trip', b.leg, b.pid); n.sight++; } });
    save = {hotel: 0, food: 0, sight: 0}; more = {hotel: 0, food: 0, sight: 0}; for (const s of Object.values(slots)) { const a = P.filter(p => p.kind === s.kind && (s.kind === 'trip' ? p.leg : p.city) === s.by).map(p => p.price).sort((x, y) => x - y), sum = l => l.reduce((x, y) => x + y, 0); save[s.k] += sum(a.slice(0, s.n)); more[s.k] += sum(a.slice(-s.n)); } }
  else { const B = r.blocks.filter(b => b.price != null && !b.gone); if (!B.length && !r.total) return null; const sum = f => B.filter(f).reduce((a, b) => a + T.toAud(b.price, b.cur, trip), 0), tours = sum(b => b.type === 'tour'), rows = trip.real?.[r.id]?.rows; flight = B.length ? sum(b => b.type !== 'tour') : T.toAud(r.total, r.cur, trip); budget = m.budget ?? null; v.sight = tours; ready = !!rows; n.sight = 0;
    if (rows) { const has = rows.some(x => x.lo != null || x.hi != null); if (has) { save = {hotel: 0, food: 0, sight: tours}; more = {hotel: 0, food: 0, sight: tours}; } for (const x of rows) { const u = x.unit || 0; v[x.k] += u * x.nights; if (x.k !== 'sight') n[x.k] += x.nights; if (has) { save[x.k] += Math.min(u, x.lo ?? u) * x.nights; more[x.k] += Math.max(u, x.hi ?? u) * x.nights; } } } else T.gaps(trip, i).forEach(g => { if (!g.tour) { n.food += g.nights; if (!g.slept) n.hotel += g.nights; } }); }
  const tot = o => o.hotel + o.food + o.sight, base = tot(v), sets = [...(save && tot(save) < base * .98 ? [{id: 'save', name: 'Lower cost', v: save}] : []), {id: 'plan', name: trip.plan ? 'This trip' : ready ? 'As estimated' : 'From the document', v}, ...(more && tot(more) > base * 1.02 ? [{id: 'more', name: 'Higher end', v: more}] : []), ...(m.sets || []).map((s, j) => ({...s, own: j}))];
  return {id: r.id, sets, cur: sets.find(s => s.id === m.pick) || sets.find(s => s.id === 'plan'), flight, flightIn, budget, n, ready, heads, plan: !!trip.plan}; };
T.scenSum = (d, v, budget = d.budget) => { const all = (d.flightIn ? d.flight : 0) + v.hotel + v.food + v.sight; return {all, left: budget == null ? null : budget - all}; };
T.scenSet = (trip, i, key, val) => { const d = T.scen(trip, i), m = (trip.money ||= {})[d.id] ||= {}; m.sets ||= []; if (key === 'budget') { if (trip.plan) { const p = trip.plan; p.noBudget = false; p.budget = Math.round(p.budgetMode === 'group' ? val : val / d.heads); } else m.budget = val; return; }
  if (key === 'pick') { m.pick = val; return; } if (key === 'cut') { m.sets = m.sets.filter(s => s.id !== val); m.pick = 'plan'; return; }
  if (key === 'new' || d.cur.own == null) { m.n = (m.n || 0) + 1; const s = {id: 's' + T.uid(), name: 'Scenario ' + m.n, v: {...d.cur.v}}; m.sets.push(s); m.pick = s.id; if (key !== 'new') s.v[key] = val; return; } m.sets[d.cur.own].v[key] = val; };
})();
