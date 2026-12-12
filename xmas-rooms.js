// Christmas in the rooms. The owner chose the big-tree look for every room (2026-12-09). world.js shows it from 1 December to
// 1 January (?xmas any day, ?noxmas never). The two concepts not chosen stay viewable with ?xmasroom=a or c:
//   a  Lights and wreaths: coloured light strings along the walls, a wreath, a small tree in a corner.
//   b  THE CHOSEN LOOK. The big tree: a wide tree in the form of the map's tree, with presents, green garlands with red bows on the walls.
//   c  Snow day: a small tree and a snowman; paper snowflakes hung indoors, real snowfall and snow mounds outdoors.
// Drawn the way the world draws its own furniture (shaded blocks, ellipses, a soft contact shadow), scaled by the room's pixel
// size, light from the top left. install(H) takes world.js's helpers; H.g() and H.room() are accessors.
(function (root) {
'use strict';
const PAL = { pine: '#2fa866', pineD: '#1f7a4d', pineL: '#6fd08f', red: '#e2485a', redD: '#a8324a', gold: '#ffd27a', goldD: '#e0a040', snow: '#ffffff', snowD: '#dbe4f5', blue: '#6fc3ff', pink: '#ff9fc8', plum: '#3c253d', pot: '#b5763f', orange: '#ff8a2a' };
const BULBS = [PAL.red, PAL.gold, '#7be37b', PAL.blue, PAL.pink];
// where things stand in each room: [small tree], [big tree], [snowman]. Each moves to the nearest free tile if its tile is taken.
const SPOTS = { cafe: [[8, 1], [8, 2], [0, 5]], plaza: [[2, 7], [0, 9], [2, 7.9]], club: [[9, 1], [9, 1], [0, 1]], study: [[0, 0], [9, 0], [9, 5]], spring: [[9, 0], [9, 6], [0, 6]], arcade: [[9, 8], [1, 8], [2, 9]], rooftop: [[8, 1], [9, 0], [1, 3]], home: [[0, 0], [6, 2], [9, 0]], lodge: [[0, 9], [0, 8], [9, 4]], hill: [[9, 9], [9, 9], [8, 9]], hut: [[0, 9], [0, 9], [1, 9]] };
// where the presents sit, when the default (one tile left and forward of the big tree) is wrong. Cafe: right of the tree, clear of the seats (owner, 2026-12-09).
const GIFTS = { cafe: [9, 2] };
// the three rooms the owner saw and approved keep their exact tiles; the others look for a tile with clear floor all round it
const EXACT = { lodge: true, hill: true, hut: true, cafe: true, plaza: true, study: true, rooftop: true };
// Owner, 2026-12-09, after seeing all eight rooms: no tree in the Hot Spring, the Arcade or the Club (their garlands stay). In the
// Study the tree stands where the right bookcase was, and the bottom plant goes; in the Penthouse it replaces the planter right of
// the screen; in the Plaza it stands in the left corner. The pieces listed here are taken out only while the Christmas look is on.
const NO_TREE = { hill: true, spring: true, arcade: true, club: true };
// rooms with their own Christmas tree, so none of these trees go in: the Frozen Pond has one really big tree in its top corner
// (owner, 2026-12-10: "a reallly big christmas tree in the top corner, remove the smaller one")
const SKIP = { pond: true };
const REMOVE = { study: [[9, 0], [9, 9]], rooftop: [[9, 0]] };
// the room's furniture without the pieces the tree replaces (1x1 pieces standing exactly on a listed tile)
const clear = (key, furni) => { const out = REMOVE[key]; return out ? furni.filter((f) => !(f[3] === 1 && f[4] === 1 && out.some(([a, b]) => f[1] === a && f[2] === b))) : furni; };
const OUTDOOR = { plaza: true, rooftop: true };
function install(H) {
  const C = PAL, G = () => H.g(), R = () => H.room(), { blk, onL, onR, onTop, pxs, ell, glow, iso, free } = H;
  const poly = (pts, c) => { const g = G(); g.fillStyle = c; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const star = (x, y, r, c) => { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * .45 : r; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } poly(p, c); };
  const near = ([i, j]) => { const fi = Math.floor(i), fj = Math.floor(j); if (free(fi, fj)) return [i, j]; for (let d = 1; d < 5; d++) for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) if (Math.max(Math.abs(a), Math.abs(b)) === d && free(fi + a, fj + b)) return [fi + a, fj + b]; return [i, j]; };
  // A potted tree on tile (a, b). s: size (1 small, 1.6 big). snowy: white tips.
  function tree(a, b, s, t, snowy) { const { TH, TW, P } = R(), g = G(), [x, y] = iso(a, b), w = TW * .8 * s, h = TH * 4.6 * s, twk = (k) => H.reduced ? 1 : .6 + .4 * Math.sin(t / 420 + k * 2.1);
    ell(x, y + TH * .1, w * .5, w * .2, '#2a103033'); blk(a + .34, b + .34, .32, .32, TH * .42, C.pot); pxs(x - P * 1.5, y - TH * .95, P * 3, TH * .5, '#6f3b31');
    const tiers = [];
    for (let k = 0; k < 3; k++) { const by = y - TH * .8 - k * h * .25, tw = w * (1 - k * .25), th = h * .44, top = [x, by - th]; tiers.push([by, tw, th]);
      ell(x, by, tw / 2, tw * .11, C.pineD); poly([top, [x + tw / 2, by], [x - tw / 2, by]], C.pineD);
      poly([top, [x - tw / 2, by], [x - tw * .28, by + tw * .08], [x + tw * .06, by + tw * .1]], C.pine); poly([top, [x - tw * .34, by - th * .18], [x - tw * .16, by - th * .12]], C.pineL);
      g.strokeStyle = C.gold; g.lineWidth = Math.max(1, P); g.beginPath(); g.moveTo(x - tw * .3, by - th * .38); g.quadraticCurveTo(x, by - th * .12, x + tw * .36, by - th * .3); g.stroke();
      if (snowy) { ell(x - tw * .4, by - P, tw * .12, P * 1.5, C.snow); ell(x + tw * .36, by - P, tw * .1, P * 1.5, C.snowD); ell(x - tw * .05, by + tw * .06, tw * .14, P * 1.5, C.snow); } }
    let n = 0; for (const [by, tw, th] of tiers) for (const [u, v] of [[-.3, .1], [.02, .2], [.3, .12], [-.1, .42]]) { const c = BULBS[n % 5], bx = x + tw * u, byy = by - th * v; if (!H.reduced) glow(bx, byy, P * 5, c, .25 * twk(n)); ell(bx, byy, P * 1.4, P * 1.4, c); pxs(bx - P, byy - P, P, P, '#ffffffcc'); n++; }
    const ty = y - TH * .8 - 2 * h * .25 - h * .44; glow(x, ty, TW * .5 * s, C.gold, .35 * twk(9)); star(x, ty - P, P * 4.5 * Math.max(1, s * .8), C.gold); star(x - P * .5, ty - P * 1.5, P * 2 * Math.max(1, s * .8), '#fff2b8'); }
  // The big tree, in the form of the map's tree (owner, 2026-12-09: "too tall, get closer to the form of the map version"):
  // short and wide, four stacked tiers with soft round skirts, gold garlands, baubles and a big star.
  function bigTree(a, b, t) { const { TH, TW, P } = R(), g = G(), [x, y] = iso(a, b), w = TW * 1.5, h = TH * 4.3, twk = (k) => H.reduced ? 1 : .6 + .4 * Math.sin(t / 420 + k * 2.1);
    ell(x, y + TH * .12, w * .42, w * .16, '#2a103033'); blk(a + .34, b + .34, .32, .32, TH * .36, C.pot); pxs(x - P * 2, y - TH * .8, P * 4, TH * .45, '#6f3b31');
    const tiers = [];
    for (let k = 0; k < 4; k++) { const by = y - TH * .62 - k * h * .19, tw = w * (1 - k * .2), th = h * .34, d = tw * .07, top = [x, by - th]; tiers.push([by, tw, th]);
      // rounded: the sides bow out a little, the tips are soft and the skirt is three round lobes (owner: "too spiky on the sides, round them off")
      const shape = () => { g.beginPath(); g.moveTo(x, by - th); g.quadraticCurveTo(x + tw * .3, by - th * .42, x + tw * .45, by - d * 1.6); g.quadraticCurveTo(x + tw * .52, by + d * .5, x + tw * .38, by + d * .6);
        g.quadraticCurveTo(x + tw * .27, by + d * 1.5, x + tw * .16, by + d * .3); g.quadraticCurveTo(x, by + d * 1.7, x - tw * .16, by + d * .3); g.quadraticCurveTo(x - tw * .27, by + d * 1.5, x - tw * .38, by + d * .6);
        g.quadraticCurveTo(x - tw * .52, by + d * .5, x - tw * .45, by - d * 1.6); g.quadraticCurveTo(x - tw * .3, by - th * .42, x, by - th); g.closePath(); };
      shape(); g.fillStyle = C.pineD; g.fill(); g.save(); shape(); g.clip(); poly([[x + tw * .02, by - th], [x - tw, by - th], [x - tw, by + d * 3], [x + tw * .14, by + d * 3]], C.pine); g.restore();
      poly([top, [x - tw * .36, by - th * .2], [x - tw * .2, by - th * .16]], C.pineL);
      g.strokeStyle = C.gold; g.lineWidth = Math.max(1, P * 1.5); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - tw * .3, by - th * .42); g.quadraticCurveTo(x + tw * .02, by - th * .2, x + tw * .36, by - th * .2); g.stroke(); }
    let n = 0; for (const [by, tw, th] of tiers) for (const [u, v] of [[-.28, .14], [.04, .1], [.3, .34], [-.08, .46]]) { const c = BULBS[n % 5], bx = x + tw * u, byy = by - th * v; if (!H.reduced) glow(bx, byy, P * 6, c, .25 * twk(n)); ell(bx, byy, P * 1.8, P * 1.8, c); pxs(bx - P, byy - P, P, P, '#ffffffcc'); n++; }
    const ty = y - TH * .62 - 3 * h * .19 - h * .34; glow(x, ty, TW * .7, C.gold, .35 * twk(9)); star(x, ty - P, P * 7, C.goldD); star(x, ty - P, P * 5.6, C.gold); star(x - P, ty - P * 2, P * 2.4, '#fff2b8'); }
  function gift(i, j, w, d, h, c, r) { const b = [i, j, w, d, h, 0]; blk(i, j, w, d, h, c); onTop(b, .38, .62, 0, 1, r); onTop(b, 0, 1, .38, .62, r); onL(b, .38, .62, 0, 1, r); onR(b, .38, .62, 0, 1, r); }
  function presents(a, b) { const { TH } = R(); gift(a + .08, b + .3, .4, .4, TH * .55, C.red, C.gold); gift(a + .54, b + .5, .34, .34, TH * .4, C.blue, C.snow); gift(a + .5, b + .08, .3, .3, TH * .34, '#a78bfa', C.gold); }
  function snowman(a, b) { const { TH, TW, P } = R(), [x, y] = iso(a, b), r = TW * .2;
    ell(x, y + TH * .08, r * 1.1, r * .4, '#2a103033'); ell(x + P, y - r * .8, r, r, C.snowD); ell(x - P * .5, y - r * .9, r * .94, r * .94, C.snow);
    ell(x + P, y - r * 2.15, r * .68, r * .68, C.snowD); ell(x - P * .3, y - r * 2.2, r * .64, r * .64, C.snow);
    pxs(x - r * .66, y - r * 1.72, r * 1.34, P * 2, C.red); pxs(x + r * .2, y - r * 1.72, P * 2, P * 5, C.redD);
    pxs(x - r * .3, y - r * 2.4, P, P, C.plum); pxs(x + r * .12, y - r * 2.4, P, P, C.plum); pxs(x - P * .5, y - r * 2.2, P * 3, P, C.orange);
    for (const k of [0, 1]) pxs(x - P * .5, y - r * (1.25 - k * .45), P, P, C.plum);
    pxs(x - r * .6, y - r * 2.86, r * 1.2, P * 1.5, C.plum); pxs(x - r * .4, y - r * 3.5, r * .8, r * .7, C.plum); pxs(x - r * .4, y - r * 3.06, r * .8, P, C.red); }
  function mound(a, b, s) { const { TW, TH, P } = R(), [x, y] = iso(a, b), w = TW * .42 * s; ell(x + P, y, w, w * .36, C.snowD); ell(x - P, y - P * 1.5, w * .9, w * .32, C.snow); }
  function wreath(x, y, r) { const g = G(), P = R().P; g.lineWidth = r * .46; g.strokeStyle = C.pineD; g.beginPath(); g.ellipse(x, y, r * .78, r, 0, 0, 7); g.stroke(); g.strokeStyle = C.pine; g.beginPath(); g.ellipse(x, y, r * .78, r, 0, Math.PI * .8, Math.PI * 1.7); g.stroke();
    for (const a of [.4, 2.2, 3.6, 5.3]) ell(x + Math.cos(a) * r * .78, y + Math.sin(a) * r, P * 1.2, P * 1.2, C.red);
    poly([[x, y + r], [x - r * .6, y + r * .6], [x - r * .6, y + r * 1.4]], C.red); poly([[x, y + r], [x + r * .6, y + r * .6], [x + r * .6, y + r * 1.4]], C.redD); pxs(x - P, y + r - P, P * 2, P * 2, C.gold); }
  // a swag between pins: pt(u) gives the point at fraction u along the run
  const swag = (pt, pins, sag, each) => { for (let k = 0; k + 1 < pins.length; k++) { const A = pt(pins[k]), B = pt(pins[k + 1]), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + sag * 2]; each(A, M, B, k); } };
  const bez = (A, M, B, u) => [(1 - u) * (1 - u) * A[0] + 2 * u * (1 - u) * M[0] + u * u * B[0], (1 - u) * (1 - u) * A[1] + 2 * u * (1 - u) * M[1] + u * u * B[1]];
  function lights(pt, pins, t) { const g = G(), { P, TH, TW } = R(); swag(pt, pins, TH * .45, (A, M, B, k) => { g.strokeStyle = '#3a2a20'; g.lineWidth = P; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(M[0], M[1], B[0], B[1]); g.stroke();
      const n = Math.max(3, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / (TW * .32))); for (let s = 1; s < n; s++) { const [x, y] = bez(A, M, B, s / n), c = BULBS[(s + k * 2) % 5], on = H.reduced || Math.sin(t / 520 + s * 1.9 + k) > -.5; if (on) glow(x, y + P * 2, TW * .22, c, .4); pxs(x - P, y + P, P * 2, P * 3, on ? c : '#8a7a8a'); } }); }
  function garland(pt, pins) { const g = G(), { P, TH } = R(); swag(pt, pins, TH * .5, (A, M, B) => { for (const [c, lw, dy] of [[C.pineD, P * 4, P], [C.pine, P * 2.5, 0]]) { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(A[0], A[1] + dy); g.quadraticCurveTo(M[0], M[1] + dy, B[0], B[1] + dy); g.stroke(); }
      for (const u of [.25, .5, .75]) { const [x, y] = bez(A, M, B, u); ell(x, y + P, P * 1.3, P * 1.3, u === .5 ? C.gold : C.red); } });
    for (const u of pins) { const [x, y] = pt(u); poly([[x, y], [x - P * 4, y - P * 2.5], [x - P * 4, y + P * 3.5]], C.red); poly([[x, y], [x + P * 4, y - P * 2.5], [x + P * 4, y + P * 3.5]], C.redD); pxs(x - P, y - P, P * 2, P * 2, C.gold); } }
  function flakes(pt, us, t) { const g = G(), { P, TH } = R(); us.forEach((u, k) => { const [x, y0] = pt(u), len = TH * (1 + (k % 3) * .55), sway = H.reduced ? 0 : Math.sin(t / 900 + k) * P, y = y0 + len; g.strokeStyle = '#5aa9e6aa'; g.lineWidth = Math.max(1, P * .5); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + sway, y); g.stroke();
      const r = P * (3 + (k % 2)); for (const [col, lw] of [['#5aa9e6', P * 2.4], [C.snow, P]]) { g.strokeStyle = col; g.lineWidth = lw; for (let a = 0; a < 3; a++) { const an = a * Math.PI / 3 + (k % 2) * .5; g.beginPath(); g.moveTo(x + sway - Math.cos(an) * r, y - Math.sin(an) * r); g.lineTo(x + sway + Math.cos(an) * r, y + Math.sin(an) * r); g.stroke(); } } pxs(x + sway - P * .5, y - P * .5, P, P, C.blue); }); }
  function snowfall(t) { const { TW, TH, P } = R(), [x0, y0] = iso(4.5, 4.5), u = H.reduced ? 0 : t; for (let k = 0; k < 70; k++) { const fx = ((k * 73) % 100) / 100, sp = 9000 + (k % 5) * 2300, fy = ((u / sp + k * .137) % 1), x = x0 + (fx - .5) * TW * 13 + Math.sin(u / 1300 + k) * P * 3, y = y0 - TH * 9 + fy * TH * 16; pxs(x, y, P * (k % 3 ? 1 : 2), P * (k % 3 ? 1 : 2), k % 4 ? '#ffffffdd' : '#e6f0ffcc'); } }
  const PINS = [0, .2, .4, .6, .8, 1]; let placed = null;
  // where the big tree and its presents stand in this room, worked out from the free tiles (call before they are blocked)
  const roomy = ([i, j]) => { let best = null; for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) { if (!free(a, b) || (a === 4 && b >= 8)) continue; /* not on the doorway */ let ok = true; for (let da = -1; da <= 1 && ok; da++) for (let db = -1; db <= 1; db++) { const x = a + da, y = b + db; if (x >= 0 && y >= 0 && x < 10 && y < 10 && !free(x, y)) { ok = false; break; } } if (!ok) continue; const d = Math.hypot(a - i, b - j); if (!best || d < best[2]) best = [a, b, d]; } return best ? [best[0], best[1]] : near([i, j]); };
  const beside = ([a, b]) => { for (const [x, y] of [[a + 1, b], [a, b + 1], [a - 1, b + 1], [a + 1, b - 1]]) if (free(x, y) && !(x === 4 && y >= 8)) return [x, y]; return [a, b]; };
  const spots = (key) => { const S = SPOTS[key] || SPOTS.home, tr = (EXACT[key] ? near(S[1]) : roomy(S[1])).map(Math.floor), gf = (GIFTS[key] ? near(GIFTS[key]) : beside(tr)).map(Math.floor); return { key, tree: tr, gifts: gf[0] === tr[0] && gf[1] === tr[1] ? null : gf }; };
  return {
    // the tiles the decorations stand on, so nobody walks through them; world.js calls this each time it works out the blocked tiles
    place(key, kind) { if (kind !== 'b' || NO_TREE[key] || SKIP[key]) { placed = null; return []; } placed = spots(key); return placed.gifts ? [placed.tree, placed.gifts] : [placed.tree]; },
    // floor pieces, added to the room's depth-sorted list
    items(list, t, key, kind) { if (SKIP[key]) return; const S = SPOTS[key] || SPOTS.home, add = (a, b, draw) => list.push({ fp: [a - .25, a + .25, b - .25, b + .25], draw });
      if (kind === 'b') { if (NO_TREE[key]) return; const pl = placed && placed.key === key ? placed : spots(key), [a, b] = pl.tree; add(a, b, () => bigTree(a, b, t)); if (pl.gifts) { const [pa, pb] = pl.gifts; add(pa, pb, () => presents(pa - .5, pb - .5)); } return; }
      const [a, b] = near(S[0]); add(a, b, () => tree(a, b, 1, t, kind === 'c' && OUTDOOR[key]));
      if (kind === 'c') { const [sa, sb] = near(S[2]); add(sa, sb, () => snowman(sa, sb)); if (OUTDOOR[key]) for (const [ma, mb, s] of [[.1, 7.3, 1], [8.9, 4.2, .8], [3.2, 9.2, .9], [9.1, 8.1, 1.1], [3.1, .2, .8]]) if (free(Math.round(ma), Math.round(mb))) add(ma, mb, () => mound(ma, mb, s)); } },
    // the big tree and presents on their own, for rooms that place their own (the Frozen Pond)
    bigTree(a, b, t) { bigTree(a, b, t); }, presents(a, b) { presents(a, b); },
    // wall pieces, drawn straight after the walls so furniture and people stand in front of them
    walls(t, key, kind, wp, lp, wall) { const { TH } = R(), top = (f, h) => (u) => f(.04 + u * .92, h), hi = wall * .97, R1 = top(wp, hi), L1 = top(lp, hi);
      if (kind === 'a') { lights(R1, PINS, t); lights(L1, PINS, t); if (key !== 'club') { const [x2, y2] = lp(.5, wall * .5); wreath(x2, y2, TH * .62); } } /* the Club's walls are all screen */
      if (kind === 'b') { garland(R1, PINS); garland(L1, PINS); }
      if (kind === 'c') { flakes(R1, [.06, .22, .4, .58, .76, .94], t); flakes(L1, [.1, .3, .5, .7, .9], t); } },
    // air pieces, drawn over the room
    over(t, key, kind) { const { TH } = R();
      if (kind === 'a' && key === 'plaza') { const post = (a, b) => { const [x, y] = iso(a, b); return [x, y - TH * 3.5]; }, run = (A, B) => (u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]; lights(run(post(0, 5), post(0, 0)), [0, .5, 1], t); lights(run(post(0, 0), post(5, 0)), [0, .5, 1], t); }
      if (kind === 'c' && OUTDOOR[key]) snowfall(t); } };
}
const api = { PAL, SPOTS, NO_TREE, SKIP, REMOVE, clear, install };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BlipXmasRooms = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
