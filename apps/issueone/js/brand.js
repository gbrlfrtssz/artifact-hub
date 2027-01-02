/* Issue One: every trip is an issue. The mark, the issue number and a barcode with one bar for each day of the trip. */
(() => {
const T = TV, e = T.esc;
T.NAME = 'Issue One';
T.VERSION = '1.1';
/* the mark: a barcode whose tallest bar is the figure 1 */
T.mark = (one = '#ef4a23', bars = 'currentColor', cls = '') => `<svg class="mk ${cls}" viewBox="0 0 64 64" preserveAspectRatio="${cls === 'fit' ? 'none' : 'xMidYMid'}" aria-hidden="true"><g fill="${bars}"><rect x="2" y="16" width="4" height="42"/><rect x="9" y="16" width="7" height="42"/><rect x="19" y="16" width="2.5" height="42"/><rect x="44" y="16" width="2.5" height="42"/><rect x="49.5" y="16" width="6" height="42"/><rect x="59" y="16" width="3" height="42"/></g><path fill="${one}" d="M30 5H40V58H30V18L25 22V11Z"/></svg>`;
T.issue = t => t.example ? 'Sample issue' : 'Issue ' + String(t.issue || 1).padStart(2, '0');
T.issueNum = t => t.example ? '00' : String(t.issue || 1).padStart(2, '0');
T.nextIssue = trips => Math.max(0, ...Object.values(trips).map(t => t.example ? 0 : +t.issue || 0)) + 1;
/* one bar for each day; the tall ones are the days on the move */
T.barDays = (t, i = 0) => { const r = t.routes[i] || t.routes[0], N = T.dayNo, move = new Set(), all = []; r.blocks.forEach(b => { if (b.gone || !b.start) return; const a = N(b.start), z = N(b.end) ?? a; if (a == null) return; all.push(a, z); if (b.type === 'flight' || b.type === 'transfer') move.add(a); if (b.type === 'tour' && z > a) { move.add(a); move.add(z); } }); if (!all.length) return r.blocks.slice(0, 40).map(b => b.type === 'flight' || b.type === 'transfer'); const a = Math.min(...all), z = Math.max(...all), y = z < a ? 0 : Math.min(90, z - a); return Array.from({length: y + 1}, (_, k) => move.has(a + k)); };
T.barcode = (t, i, bar = 'currentColor', tall = '#ef4a23') => { const D = T.barDays(t, i); let x = 0, s = ''; D.forEach((m, k) => { const w = m ? 7 : [3, 5, 2, 4][(k * 7 + D.length) % 4]; s += `<rect x="${x}" y="${m ? 0 : 9}" width="${w}" height="${m ? 60 : 51}" fill="${m ? tall : bar}"/>`; x += w + 3; }); return `<svg class="bc" viewBox="0 0 ${Math.max(1, x - 3)} 60" preserveAspectRatio="none" style="aspect-ratio:${Math.max(1, x - 3)}/60" aria-hidden="true">${s}</svg>`; };
/* the strip at the top of a cover */
T.masthead = (t, i, c) => t.style.brand === false ? '' : `<div class="mast"><span class="mb">${T.mark(c.one, c.bar)}<b>${T.NAME}</b></span><span class="mi">${T.barcode(t, i, c.bar, c.one)}<b>${T.issue(t)}</b></span></div>`;
/* the back cover: the number, large, and the barcode with its key */
T.backCover = (t, i, c, when) => t.style.brand === false ? '' : `<div class="bk"><p class="bn" aria-hidden="true">${T.issueNum(t)}</p><div class="bb">${T.barcode(t, i, c.ink, t.style.accent)}<p>One bar for each day. The tall ones are the days you move.</p></div><div class="bt2"><p><b>${T.issue(t)}</b>${e(t.title)}${when ? `<br>${e(when)}` : ''}</p><span class="mb">${T.mark(c.bone, c.bbar)}<b>${T.NAME}</b></span></div></div>`;
})();
