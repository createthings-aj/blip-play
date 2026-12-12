// Couches as pixel sprites built from 3D boxes (owner, 2026-11-03: the couch "looks good, make sure other couchs have the
// same form"). The couch is legs, a base, a backrest, two seat cushions, two identical armrests and pillows, projected to
// the room's 2:1 view with a depth test, so every couch has the same form and both arms always match. Each colourway is
// just a palette; extras are a second cushion colour (Patchwork), gold buttons on the back (Velvet), more pillows and a
// folded blanket (Sofa Bed). Design source: Design/audit/couch-sprite/build-couch.py.
// Canvas 61 x 49 game pixels; the 2x1 floor diamond's top corner is pixel (20,18). A turned couch is the same picture
// mirrored. Exposes globalThis.BlipCouch = {W, H, PINK, render, palette}.
(function (root) {
'use strict';
const W = 61, H = 49, T = .35;  // the arms sit exactly 1.6 tiles apart (32 x 16 px), so they draw pixel-identical
// o outline, l light top, b body, m mid front, s dark side, d deep shadow, p/q pillow, k legs, h highlight
const PINK = {o: '#5a1f45', l: '#ffc6e6', b: '#f29ad0', m: '#e07ab8', s: '#c4569a', d: '#9b3f7a', p: '#fff0f8', q: '#f5cfe4', k: '#4a2238', h: '#ffe4f4'};
const hex = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, u) => toHex(hex(a).map((v, k) => v + (hex(b)[k] - v) * u));
// a full couch palette from one fabric colour (and optional pillow / second colours)
function palette(main, {pillow = null, second = null, legs = null} = {}) {
  const p = {o: mix(main, '#1a0820', .72), l: mix(main, '#ffffff', .42), b: mix(main, '#ffffff', .18), m: main, s: mix(main, '#1a0820', .16),
    d: mix(main, '#1a0820', .34), h: mix(main, '#ffffff', .62), k: legs || mix(main, '#1a0820', .7)};
  p.p = pillow || mix(main, '#ffffff', .8); p.q = mix(p.p, '#1a0820', .1);
  if (second) { p.L = mix(second, '#ffffff', .42); p.B = mix(second, '#ffffff', .18); p.S = mix(second, '#1a0820', .16); }
  return p;
}
// The L-shaped lounge (the rooms' sectionals, owner 2026-11-03: "do the lounges too"): seats along the back row (j 0..1)
// and down the left column (i 0..1) of a w x d footprint, a backrest round both outer sides, rolled arms at the two open
// ends, a cushion and a pillow per seat.
function lounge(w, d) {
  const P = [], leg = (a, b) => P.push(['leg', a, a + .12, b, b + .12, 0, 4, 'k', 'k', 'k']);
  leg(.06, .06); leg(w - .18, .06); leg(w - .18, .82); leg(.06, d - .18); leg(.82, d - .18);
  P.push(['base', .04, w - .04, .04, .96, 3, 8, 'b', 'm', 'd'], ['base2', .04, .96, .96, d - .04, 3, 8, 'b', 'm', 'd'],
    ['back', .04, w - .04, .02, .3, 6, 19, 'l', 'm', 's'], ['back2', .02, .3, .3, d - .04, 6, 19, 'l', 'm', 's'],
    ['armR', w - T, w - .05, .02, .98, 3, 15, 'l', 'm', 'd'], ['armF', .02, .98, d - T, d - .05, 3, 15, 'l', 'm', 's'],
    ['cush0', .3, 1, .3, 1, 7, 11, 'l', 'b', 's']);
  for (let a = 1; a < w; a++) P.push(['cush' + a, a, a === w - 1 ? w - T : a + 1, .3, .94, 7, 11, 'l', 'b', 's'], ['pillow' + a, a + .25, a + .6, .3, .4, 11, 18, 'p', 'q', 'q']);
  for (let b = 1; b < d; b++) P.push(['cushL' + b, .3, .94, b, b === d - 1 ? d - T : b + 1, 7, 11, 'l', 'b', 's'], ['pillowL' + b, .3, .4, b + .25, b + .6, 11, 18, 'p', 'q', 'q']);
  P.push(['pillow0', .4, .75, .3, .4, 11, 18, 'p', 'q', 'q']);
  return P;
}
// [name, i0,i1, j0,j1, z0,z1, top, front (+j face), side (+i face)]
function parts(o) {
  if (o.shape === 'L') return lounge(o.w || 3, o.d || 3);
  const c2 = o.patch ? ['L', 'B', 'S'] : ['l', 'b', 's'];
  const P = [['leg', .06, .18, .82, .94, 0, 4, 'k', 'k', 'k'], ['leg', 1.82, 1.94, .82, .94, 0, 4, 'k', 'k', 'k'], ['leg', .06, .18, .06, .18, 0, 4, 'k', 'k', 'k'], ['leg', 1.82, 1.94, .06, .18, 0, 4, 'k', 'k', 'k'],
    ['base', .04, 1.96, .04, .96, 3, 8, 'b', 'm', 'd'],
    ['back', .04, 1.96, .02, .3, 6, 19, 'l', 'm', 's'],
    ['cush1', T, 1.0, .3, .94, 7, 11, ...c2], ['cush2', 1.0, 2 - T, .3, .94, 7, 11, 'l', 'b', 's'],
    ['armL', .05, T, .02, .98, 3, 15, 'l', 'm', 's'], ['armR', 2 - T, 1.95, .02, .98, 3, 15, 'l', 'm', 'd']];
  if (o.pillows !== 0) P.push(['pillow', T + .08, T + .42, .3, .4, 11, 18, 'p', 'q', 'q']);
  if (o.pillows === 2) P.push(['pillow2', 2 - T - .42, 2 - T - .08, .3, .4, 11, 18, 'p', 'q', 'q']);
  if (o.blanket) P.push(['blanket', .78, 1.3, .32, .94, 11, 12, 'x', 'y', 'y']);
  if (o.view === 'back') return P.filter(p => !/^pillow|^blanket/.test(p[0])).map(([n, i0, i1, j0, j1, z0, z1, t, f, s]) => [n, 2 - i1, 2 - i0, 1 - j1, 1 - j0, z0, z1, t, f, s]);
  return P;
}
// rows of palette keys ('.' transparent); deterministic
// size of the canvas for a w x d footprint, and where its floor diamond's top corner sits
const frame = o => { const w = o.w || 2, d = o.d || 1; return {W: (w + d) * 20 + 1, H: (w + d) * 10 + 19, ox: d * 20, oy: 18}; };
function render(o = {}) {
  const {W, H, ox, oy} = frame(o);
  const buf = Array.from({length: H}, () => Array(W).fill(null));
  for (const [n, i0, i1, j0, j1, z0, z1, ct, cf, cs] of parts(o)) {
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const x = px + .5, y = py + .5, a = (x - ox) / 20, hits = [];
      { const s = (y - oy + z1) / 10, i = (s + a) / 2, j = (s - a) / 2; if (i0 <= i && i <= i1 && j0 <= j && j <= j1) hits.push([i + j + z1 / 20, 't', i, j, z1]); }
      { const i = a + j1, z = 10 * (i + j1) - (y - oy); if (i0 <= i && i <= i1 && z0 <= z && z <= z1) hits.push([i + j1 + z / 20, 'f', i, j1, z]); }
      { const j = i1 - a, z = 10 * (i1 + j) - (y - oy); if (j0 <= j && j <= j1 && z0 <= z && z <= z1) hits.push([i1 + j + z / 20, 's', i1, j, z]); }
      for (const [d, face, i, j, z] of hits) {
        const cur = buf[py][px]; if (cur && d <= cur[0] + 1e-9) continue;
        let c = face === 't' ? ct : face === 'f' ? cf : cs;
        // soft rounding: the rows just under a top edge are lighter, and the arms' and backrest's tops get a highlight
        if (/^(back|arm|cush)/.test(n) && face !== 't' && z > z1 - 1.6) c = face === 'f' ? (c === c.toUpperCase() && c !== c.toLowerCase() ? 'B' : 'b') : (c === 's' || c === 'd' ? 'm' : c);
        if (/^arm/.test(n) && face === 't' && (n === 'armF' ? i - i0 < .12 : j - j0 < .12)) c = 'h';
        if (n === 'back' && face === 't' && Math.abs(j - j0) < .1) c = 'h';
        if (n === 'back2' && face === 't' && Math.abs(i - i0) < .1) c = 'h';
        // Velvet: gold buttons on the backrest's cushioned face; blanket: a pale stripe
        if (o.tuft && n === 'back' && face === (o.view === 'back' ? 'f' : 'f') && z > 9 && z < 17 && Math.abs(((i * 5) % 1) - .5) < .09 && Math.abs(z - 13) < .9) c = 'g';
        if (n === 'blanket' && face === 't' && Math.abs(i - 1.04) < .05) c = 'y';
        buf[py][px] = [d, c, n, face];
      }
    }
  }
  if (o.parts) return buf.map(r => r.map(c => c ? c[2] + ':' + c[3] : ''));  // which part and face each pixel shows (for tests)
  const out = buf.map(r => r.map(c => c ? c[1] : '.'));
  const n4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], n8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = buf[y][x];
    if (!c) { if (n8.some(([dx, dy]) => buf[y + dy]?.[x + dx])) out[y][x] = 'o'; continue; }
    for (const [dx, dy] of n4) { const q = buf[y + dy]?.[x + dx]; if (q && q[2] !== c[2] && c[0] < q[0] - .05 && c[2] !== 'leg' && !(c[2] === 'base' && q[2] === 'leg')) { out[y][x] = 'o'; break; } }
  }
  // tidy: an inner outline pixel with fewer than 2 outline neighbours is a stray dot; it takes its neighbours' colour
  for (let pass = 0; pass < 2; pass++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (out[y][x] !== 'o' || !buf[y][x]) continue;
    const near = n8.map(([dx, dy]) => out[y + dy][x + dx]);
    if (near.filter(c => c === 'o').length < 2) { const fill = near.filter(c => c !== 'o' && c !== '.'); if (fill.length) { const count = {}; for (const c of fill) count[c] = (count[c] || 0) + 1; out[y][x] = Object.keys(count).sort((a, b) => count[b] - count[a] || (a < b ? -1 : 1))[0]; } }
  }
  return out.map(r => r.join(''));
}
root.BlipCouch = {W, H, PINK, palette, render, frame};
if (typeof module !== 'undefined') module.exports = root.BlipCouch;
})(typeof globalThis !== 'undefined' ? globalThis : this);
