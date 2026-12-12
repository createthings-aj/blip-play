// The sign-up hatch, "Shooting star" (owner 2026-12-10: chose B from the storyboards, refined twice, "Build it";
// Design/hatch/b3-storyboard.png, b3-compare.png, b3-banners.png). Straight after sign-up:
//   1 the world map at night; a falling star crosses the sky. Its tails are the rarity: 1 Common .. 5 and a ring Mythic.
//   2 tap to catch it (or it falls by itself after 3 s); it dives into the Plaza.
//   3 a beam, one ring of light per tail rolls over the map, and each building lights up as a ring reaches it.
//   4 the real Plaza, dimmed: the capsule floats over the fountain. Hold to open (pointer anywhere, or Space): a ring
//     fills, one thread of light per tail pours down from the sky, the capsule cracks. Let go and it settles back.
//   5 the burst (bigger every tier), your Blip, and the tier banner: each tier adds a shape (plate, ribbon tails, wings,
//     a crown, a ringed star with rays) so it reads without colour (owner is colourblind), stars on a dark plate.
//   6 your variant drawn in the sky as a constellation (one shape each: scoop, cloud, gem, ingot, pearl, cat ears,
//     ringed star) and your card; "Let's go!" hands over to the world.
// Effects are drawn in art pixels on a small canvas scaled up without smoothing, like the rest of the game.
// BlipStarHatch.run({look, hooks}) where hooks = {fountain() -> {x, y, w} in CSS px or null until the Plaza is ready,
// sprite(look) -> canvas 30 x 25, dataUrl(look), sfx(name), reveal(look), done()}. Reduced motion shortens every step.
(function (root) {
'use strict';
const K = {ink: '#180c3a', plum: '#33216a', plum2: '#4d3496', lav: '#b9a4ee', pink: '#fd69be', pinkd: '#c42988', pinkdd: '#951669', pinkl: '#fdb5e7',
  cream: '#fde4cf', creamd: '#d9ae78', white: '#fcfbf8', gold: '#fdd94a', goldl: '#fdf0a0', goldd: '#d8922a', leaf: '#66b455', leafd: '#3f8f4a', sky: '#62cafd'};
const TIERS = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];
// the map's layer pixels (travel-map.js PX): the Plaza and each building, for the landing and its lights
const MAP_W = 2400, MAP_H = 1480, PLAZA = [1176, 772];
const BUILDINGS = [[104, 60, 600, 416], [952, 58, 496, 416], [1688, 36, 448, 424], [44, 558, 512, 336], [1668, 488, 536, 320], [354, 944, 544, 400], [1608, 968, 576, 408]];
// constellations, one shape per variant (the same shapes as the card emblems)
const circ = (r, n, cy = 0) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; p.push([Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; };
const CONST = {
  Sorbet: [[[-7, 2], [0, 16], [7, 2]], circ(7, 7, -5)],
  Pastel: [[[-13, 5], [-14, -1], [-9, -6], [-4, -5], [0, -11], [6, -9], [9, -4], [14, -2], [13, 5], [-13, 5]]],
  Diamond: [[[-11, -3], [-5, -10], [5, -10], [11, -3], [0, 11], [-11, -3], [11, -3]]],
  'Chrome Gold': [[[-13, 7], [-7, -6], [7, -6], [13, 7], [-13, 7]], [[-4, -1], [4, -1]]],
  'White Gold': [circ(10, 8)],
  Kitty: [[[-13, 7], [-9, -9], [-2, 7]], [[2, 7], [9, -9], [13, 7]]],
  Mythic: [Array.from({length: 11}, (_, i) => { const r = i % 2 ? 5.4 : 12, a = -Math.PI / 2 + i * Math.PI / 5; return [Math.cos(a) * r, Math.sin(a) * r]; })],
};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => 1 - Math.pow(1 - clamp(t), 3), lerp = (a, b, t) => a + (b - a) * t;
function hash(n) { n = (n * 374761393) >>> 0; n = ((n ^ (n >>> 13)) * 1274126177) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

// What a look id says about the moment: tier 0..4, stars, the variant the sky shows, its name
function about(look) {
  const H = root.BlipHatch, L = root.BlipLooks, r = H ? H.fromLook(look) : {tier: 'Common', stars: 1, mythic: false, kitty: false};
  const d = L && L.describe ? L.describe(look) : {title: 'Blip', style: '', kitty: false};
  const tier = Math.max(0, TIERS.indexOf(r.tier));
  const kind = r.mythic ? 'Mythic' : d.style && CONST[d.style] ? d.style : r.kitty ? 'Kitty' : '';
  return {look, tier, tails: tier + 1, stars: r.stars, kind, title: r.mythic ? 'Pulsar' : d.title || 'Blip', style: d.style || '', kitty: !!r.kitty};
}

// ---- pixel drawing on the small canvas
function Pix(g) {
  const P = {g};
  P.px = (x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  P.line = (ax, ay, bx, by, c, w = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)))); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(ax + (bx - ax) * i / n), Math.round(ay + (by - ay) * i / n), w, w); };
  P.disc = (cx, cy, r, c) => { g.fillStyle = c; for (let y = Math.floor(cy - r); y <= cy + r; y++) { const h = Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy))); g.fillRect(Math.round(cx - h), y, Math.max(1, Math.round(h * 2)), 1); } };
  P.ring = (cx, cy, r, c, dash = 0, ry = r) => { const n = Math.max(12, Math.round((r + ry) * 3.2)); g.fillStyle = c; for (let i = 0; i < n; i++) { if (dash && Math.floor(i / dash) % 2) continue; const a = i / n * Math.PI * 2; g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * ry), 1, 1); } };
  P.spark = (cx, cy, k, c, core) => { g.fillStyle = c; g.fillRect(Math.round(cx - k), Math.round(cy), k * 2 + 1, 1); g.fillRect(Math.round(cx), Math.round(cy - k), 1, k * 2 + 1); if (core) P.px(cx, cy, core); };
  P.star = (cx, cy, R, c, edge) => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? R * .45 : R, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.fillStyle = c; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 1; g.stroke(); } };
  P.poly = (pts, c, edge) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); g.fillStyle = c; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 1; g.stroke(); } };
  P.rect = (x0, y0, x1, y1, c) => { g.fillStyle = c; g.fillRect(Math.round(x0), Math.round(y0), Math.round(x1 - x0), Math.round(y1 - y0)); };
  // the hatch capsule: pink dome over cream, a white belt, a gold clasp, a sprout; cracks glow from inside
  P.capsule = (cx, cy, R, cracks = 0, glow = 0) => {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let y = Math.floor(cy - R - 1); y <= cy + R + 1; y++) for (let x = Math.floor(cx - R - 1); x <= cx + R + 1; x++) {
      const d = Math.hypot(x - cx + .5, y - cy + .5); if (d > R + .5) continue; const up = y < cy; let c;
      if (d > R - .7) c = K.ink; else if (Math.abs(y - cy + .5) < 1.6) c = Math.abs(y - cy + .5) < .9 ? K.white : K.ink;
      else if (up) { const hl = Math.hypot(x - (cx - R * .38), y - (cy - R * .48)); c = hl < R * .13 ? K.white : hl < R * .36 ? K.pinkl : (x - cx) - (cy - y) * .2 > R * .42 || (d > R * .82 && x > cx) ? K.pinkd : K.pink; }
      else c = (x - cx) > R * .3 || (d > R * .8 && y > cy + R * .5) ? K.creamd : K.cream;
      P.px(x, y, c);
    }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) P.px(cx + x, cy + y, Math.abs(x) === 2 || Math.abs(y) === 2 ? K.ink : K.gold);
    const sx = cx, sy = cy - R; for (let i = 0; i < 4; i++) P.px(sx, sy - 1 - i, K.leafd);
    for (const [a, b] of [[-1, 0], [-2, -1], [-3, -1], [-4, -2], [-2, -2], [-3, -2]]) { P.px(sx + a, sy - 4 + b, K.leaf); P.px(sx - a, sy - 5 + b, K.leaf); }
    const paths = [[[-.15, -.05], [-.05, -.3], [-.2, -.45], [-.05, -.62], [-.18, -.8]], [[.2, -.06], [.32, -.28], [.22, -.42], [.42, -.55]], [[-.38, -.07], [-.55, -.25], [-.48, -.4], [-.68, -.5]], [[.05, -.06], [.12, -.2], [.02, -.35], [.1, -.5], [.02, -.7]]];
    for (const p of paths.slice(0, cracks)) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1];
      P.line(cx + a[0] * R + 1, cy + a[1] * R, cx + b[0] * R + 1, cy + b[1] * R, glow ? K.goldl : K.pinkl); P.line(cx + a[0] * R, cy + a[1] * R, cx + b[0] * R, cy + b[1] * R, K.ink);
      if (glow >= 2) P.line(cx + a[0] * R - 1, cy + a[1] * R, cx + b[0] * R - 1, cy + b[1] * R, K.white); }
  };
  // a falling star: tapered tails fanned behind the head; the number of tails is the rarity
  P.comet = (hx, hy, ang, L, tails, R = 4, tw = 0) => {
    const dx = Math.cos(ang), dy = Math.sin(ang), qx = -dy, qy = dx;
    for (let r = R + 8; r > R + 3; r--) for (let a = 0; a < 360; a += 8) if ((a / 8 + r) % 2) P.px(hx + Math.cos(a * Math.PI / 180) * r, hy + Math.sin(a * Math.PI / 180) * r, r < R + 6 ? K.gold : K.lav);
    for (let k = 0; k < tails; k++) { const s = tails === 1 ? 0 : k - (tails - 1) / 2, Lk = L * (1 - Math.abs(s) * .1);
      for (let i = 0; i < Lk; i++) { const t = i / Lk, w = Math.max(.6, 2.2 * (1 - t)), off = s * (2 + t * 7.5), x = hx - dx * (i + R) + qx * off, y = hy - dy * (i + R) + qy * off;
        if (t > .75 && i % 2) continue; const c = t < .2 ? K.white : t < .5 ? K.goldl : t < .75 ? K.gold : K.lav;
        for (let j = -Math.floor(w * 2); j <= Math.floor(w * 2); j++) P.px(x + qx * j * .5, y + qy * j * .5, c); } }
    P.disc(hx, hy, R + 1, K.goldl); P.star(hx, hy, R + 3, K.white, K.gold); P.disc(hx, hy, 1.5, K.white); P.spark(hx, hy, R + 6 + (tw ? 1 : 0), K.white);
    if (tails >= 5) { P.ring(hx, hy, R + 11, K.goldl, 2); P.ring(hx, hy, R + 15, K.white, 3); }
  };
  P.burst = (cx, cy, tier, u, seed = 1) => {
    const nr = tier + 1, rn = [0, 8, 12, 16, 24][tier], rl = [0, 20, 30, 44, 90][tier] * u;
    for (let i = 0; i < rn; i++) { const a = .12 + i * Math.PI * 2 / rn, r = i % 2 ? rl * .62 : rl, c = i % 2 ? K.gold : K.goldl;
      P.line(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, cx + Math.cos(a) * (14 + r), cy + Math.sin(a) * (14 + r), c, tier >= 2 ? 2 : 1); }
    for (let i = 0; i < nr; i++) P.ring(cx, cy, (16 + i * 7) * (.4 + .6 * u), i % 2 ? K.goldl : K.white, i ? 3 : 0);
    P.disc(cx, cy, 13 * u, K.goldl); P.disc(cx, cy, 10 * u, K.white);
    if (tier >= 3) for (let i = 0; i < 6 + tier * 2; i++) P.star(cx - 60 + hash(seed * 31 + i) * 120, cy - 50 + hash(seed * 77 + i) * 80 - (1 - u) * 20, 3, K.gold, K.ink);
  };
  // Mythic only: thin aurora curtains drifting across the top of the sky, in patches
  P.aurora = (y0, now) => { const LW = g.canvas.width;
    for (let x = 0; x < LW; x += 2) { const ph = x / 17 + now / 2400; if (Math.sin(ph) + .5 * Math.sin(x / 5.3) < -.2) continue;
      const yc = y0 + 4 + 4 * Math.sin(x / 23 + now / 1800) + 2 * Math.sin(x / 9), n = Math.floor(5 + 6 * (1 + Math.sin(x / 13 + 1 + now / 3000)));
      for (let j = 0; j < n; j++) { if (j > 2 && (x / 2 + j) % 2) continue; P.px(x, yc + j, j < 2 ? K.white : j < n * .45 ? K.sky : K.lav); } } };
  P.constellation = (cx, cy, kind, k, draw) => {
    for (const path of CONST[kind] || []) { const pts = path.map(([x, y]) => [cx + x * k, cy + y * k]), segs = pts.length - 1, m = Math.max(0, Math.min(segs, Math.ceil(segs * draw)));
      for (let s = 0; s < m; s++) { const [a, b] = [pts[s], pts[s + 1]], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))); for (let i = 0; i <= n; i += 2) P.px(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, K.lav); }
      for (const p of pts.slice(0, m + 1)) P.spark(p[0], p[1], 2, K.white, K.goldl); }
    if (kind === 'Mythic' && draw >= 1) P.ring(cx, cy, 17 * k, K.goldl, 3);
  };
  // the tier banner: bigger every tier, and each tier adds a shape. Text goes on top as page text.
  P.banner = (cx, cy, tier, stars, u) => {
    const w = [92, 118, 132, 146, 160][tier] * (.6 + .4 * u), h = 10 + tier, x0 = cx - w / 2, x1 = cx + w / 2;
    if (tier === 4) for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14, r = i % 2 ? 68 : 110; P.line(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, cx + Math.cos(a) * r * u, cy + Math.sin(a) * r * u, i % 2 ? K.lav : K.goldl); }
    if (tier >= 2) for (const s of [-1, 1]) { const x = s < 0 ? x0 - 10 : x1 + 10; for (let i = 0; i < tier; i++) { const yy = cy - 8 + i * 6, L = 16 - i * 4; P.poly([[x, yy], [x + s * L, yy - 4 + i], [x + s * (L - 3), yy + 3], [x, yy + 4]], K.white, K.ink); } }
    if (tier >= 1) for (const s of [-1, 1]) { const xe = s < 0 ? x0 + 4 : x1 - 4; P.poly([[xe, cy - h + 4], [xe + s * 16, cy - h + 4], [xe + s * 10, cy + 2], [xe + s * 16, cy + h + 2], [xe, cy + h + 2]], K.pinkdd, K.ink); }
    const face = tier === 4 ? K.gold : tier ? K.pink : K.plum2, edge = tier >= 3 ? K.goldl : tier ? K.pinkl : K.lav;
    P.rect(x0 - 1, cy - h - 1, x1 + 1, cy + h + 1, K.ink); P.rect(x0, cy - h, x1, cy + h, edge); P.rect(x0 + 2, cy - h + 2, x1 - 2, cy + h - 2, face);
    P.rect(x0 + 3, cy + h - 5, x1 - 3, cy + h - 3, tier === 4 ? K.goldd : tier ? K.pinkd : K.plum);
    if (tier === 3) { const y = cy - h - 1; P.poly([[cx - 12, y], [cx - 12, y - 9], [cx - 6, y - 4], [cx, y - 12], [cx + 6, y - 4], [cx + 12, y - 9], [cx + 12, y]], K.gold, K.ink); P.rect(cx - 12, y - 2, cx + 12, y, K.goldd); }
    if (tier === 4) { P.star(cx, cy - h - 8, 9, K.white, K.ink); P.ring(cx, cy - h - 8, 12, K.goldl, 2); }
    const py = cy + h + 11, pw = stars * 13 + 8; P.rect(cx - pw / 2, py - 8, cx + pw / 2, py + 8, K.ink);
    for (let i = 0; i < stars; i++) { const p = clamp(u * (stars + 2) - i - 1); if (p > 0) P.star(cx + (i - (stars - 1) / 2) * 13, py, 6 * ease(p), K.gold, K.goldd); }
  };
  return P;
}

function run({look, hooks = {}} = {}) {
  const doc = root.document, reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches, spd = reduced ? 3 : 1;
  const A = about(look), sfx = n => { try { hooks.sfx && hooks.sfx(n); } catch {} };
  const box = doc.createElement('div'); box.id = 'star-hatch'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Your Blip is arriving');
  const bg = doc.createElement('canvas'), fx = doc.createElement('canvas'); bg.className = 'sh-bg'; fx.className = 'sh-fx';
  const live = doc.createElement('p'); live.className = 'sh-live'; live.setAttribute('aria-live', 'polite');
  const btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'sh-btn'; btn.hidden = true;
  const tag = doc.createElement('div'); tag.className = 'sh-tier sh-t' + A.tier; tag.hidden = true; tag.textContent = TIERS[A.tier].toUpperCase() + (A.tier >= 2 ? '!' : '');
  const sky = doc.createElement('div'); sky.className = 'sh-sky'; sky.hidden = true; sky.textContent = A.kind;
  const card = doc.createElement('div'); card.className = 'sh-card'; card.hidden = true;
  box.append(bg, fx, tag, sky, card, btn, live); doc.body.append(box); doc.body.classList.add('star-hatching');
  const say = t => { live.textContent = t; };
  const map = doc.createElement('canvas'); let mapAt = 0;
  const renderMap = () => { try { root.BlipTravel && root.BlipTravel.render(map, {time: 'night', still: true}); } catch {} };
  renderMap();
  let W = 0, H = 0, S = 4, LW = 0, LH = 0, gb, gf, P;
  function size() { const w = root.innerWidth, h = root.innerHeight; if (w === W && h === H) return; W = w; H = h; const dpr = root.devicePixelRatio || 1;
    S = Math.max(2, Math.min(6, Math.floor(Math.min(W / 300, H / 200)))); LW = Math.ceil(W / S); LH = Math.ceil(H / S);
    bg.width = Math.round(W * dpr); bg.height = Math.round(H * dpr); gb = bg.getContext('2d'); gb.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.width = LW; fx.height = LH; gf = fx.getContext('2d'); P = Pix(gf); }
  // the map, covering the screen; p() turns a map point into art pixels
  const cover = () => { const k = Math.max(W / MAP_W, H / MAP_H); return {k, ox: (W - MAP_W * k) / 2, oy: (H - MAP_H * k) / 2}; };
  const mp = (x, y) => { const c = cover(); return [(c.ox + x * c.k) / S, (c.oy + y * c.k) / S]; };
  // state
  let phase = 'sky', t0 = performance.now(), holdP = 0, holding = false, caught = false, F = null, raf = 0, last = performance.now(), cracked = 0, conf = [];
  const go = p => { phase = p; t0 = performance.now(); };
  const show = (b, text) => { btn.textContent = text; btn.hidden = !b; };
  say('Night falls over the Blip world. A shooting star appears.'); sfx('ding');
  btn.onclick = () => { if (phase === 'sky') catchIt(); else if (phase === 'card') finish(); };
  function catchIt() { if (caught) return; caught = true; show(false); sfx('ding'); say('You caught it! It dives toward the Plaza.'); go('dive'); }
  const down = e => { if (phase !== 'hold') return; if (e.target === btn || e.type === 'keydown' || e.pointerType) { holding = true; e.preventDefault && e.preventDefault(); } };
  const up = () => { holding = false; };
  box.addEventListener('pointerdown', e => { if (phase === 'sky' && e.target !== btn) catchIt(); down(e); });
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  const key = e => { if (e.key !== ' ' && e.key !== 'Enter') return; if (phase === 'hold') { e.preventDefault(); holding = e.type === 'keydown'; } };
  root.addEventListener('keydown', key, true); root.addEventListener('keyup', key, true);
  function finish() { if (phase === 'out') return; go('out'); show(false); }
  function tick(now) {
    raf = root.requestAnimationFrame(tick); size(); const dt = Math.min(100, now - last); last = now; const t = (now - t0) / 1000 * spd;
    if (now - mapAt > 900 && phase !== 'hold') { mapAt = now; if (!map.width || map.width < 10 || phase === 'sky') renderMap(); }
    gf.clearRect(0, 0, LW, LH); gb.clearRect(0, 0, W, H);
    const onMap = phase === 'sky' || phase === 'dive' || phase === 'land' || phase === 'swoop';
    const [px, py] = mp(PLAZA[0], PLAZA[1]);
    if (onMap) {
      const c = cover(); if (map.width > 10) { gb.imageSmoothingEnabled = false; gb.drawImage(map, c.ox, c.oy, MAP_W * c.k, MAP_H * c.k); }
      gb.fillStyle = 'rgba(10,8,44,.42)'; gb.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) { const x = hash(i * 3 + 1) * LW, y = hash(i * 7 + 2) * LH; if ((Math.floor(now / 400) + i) % 9) P.px(x, y, i % 3 ? K.lav : K.white); }
      if (A.tier === 4) P.aurora(2, now);
    }
    const H0 = [LW * .36, LH * .24], start = [-20, -10];
    if (phase === 'sky') {
      const u = ease(t / 1.6), x = lerp(start[0], H0[0], u), y = lerp(start[1], H0[1], u) + (u >= 1 ? Math.sin(now / 300) * 1.5 : 0), ang = Math.atan2(py - start[1], px - start[0]);
      P.comet(x, y, ang, 34 + 26 * u, A.tails, 4, Math.floor(now / 200) % 2);
      if (u >= 1 && btn.hidden && !caught) { show(true, 'Tap to catch it'); btn.focus({preventScroll: true}); say(`A shooting star with ${A.tails} tail${A.tails > 1 ? 's' : ''}. Tap to catch it.`); }
      if (u >= 1) placeBtn(x * S, y * S + 34 * S);
      if (t > 1.6 + 3) catchIt();
    } else if (phase === 'dive') {
      const u = clamp(t / .8), e = u * u, x = lerp(H0[0], px, e), y = lerp(H0[1], py - 4, e);
      P.comet(x, y, Math.atan2(py - H0[1], px - H0[0]), 60, A.tails, 4); if (u >= 1) { sfx('bump'); say('It lands in the Plaza. The whole world lights up.'); go('land'); }
    } else if (phase === 'land' || phase === 'swoop') {
      const tl = phase === 'land' ? t : 3, reach = Math.max(0, (tl - .1) * 120);
      // light pools: a building switches on once a ring reaches it
      gb.save(); gb.globalCompositeOperation = 'lighter';
      for (const [x, y, w, h] of BUILDINGS) { const [bx, by] = mp(x + w / 2, y + h * .55), d = Math.hypot(bx - px, (by - py) * 2), on = clamp((reach - d) / 30);
        if (on <= 0) continue; const r = Math.max(w, h) * cover().k * .62, gr = gb.createRadialGradient(bx * S, by * S, 0, bx * S, by * S, r);
        gr.addColorStop(0, `rgba(255,214,140,${.7 * on})`); gr.addColorStop(.55, `rgba(255,190,110,${.32 * on})`); gr.addColorStop(1, 'rgba(255,190,110,0)'); gb.fillStyle = gr; gb.fillRect(bx * S - r, by * S - r, r * 2, r * 2); }
      gb.restore();
      const bw = 2 + A.tails * 1.3, fade = clamp(1 - (tl - 1.2) / 1.2);
      if (fade > 0) for (let y = 0; y < py - 4; y++) { const w = bw * (.5 + .5 * y / py); for (let x = Math.floor(px - w - 2); x <= px + w + 2; x++) { const e = Math.abs(x - px) / w;
        if (e < .35) P.px(x, y, K.white); else if (e < .8) P.px(x, y, K.goldl); else if (e < 1.25 && (x + y) % 2 === 0 && fade > .5) P.px(x, y, K.gold); } }
      for (let i = 0; i < A.tails; i++) { const r = (tl - i * .35) * 120; if (r > 4 && r < LW * 1.2) P.ring(px, py + 3, r, [K.white, K.goldl, K.lav][i % 3], 3 + i, r * .46); }
      P.capsule(px, py, 7, 0, 1);
      if (phase === 'land' && t > 2.6) go('swoop');
      if (phase === 'swoop') { gb.fillStyle = `rgba(8,4,30,${clamp(t / .6)})`; gb.fillRect(0, 0, W, H); F = hooks.fountain && hooks.fountain();
        if (t > .6 && F) { go('hold'); say('Your capsule is in the Plaza. Press and hold to open it.'); show(true, 'Hold to open'); btn.focus({preventScroll: true}); } }
    }
    if (phase === 'hold' || phase === 'burst' || phase === 'card' || phase === 'out') {
      F = (hooks.fountain && hooks.fountain()) || F; const fx0 = F.x / S, fy0 = F.y / S - 18, out = phase === 'out' ? clamp(t / .5) : 0;
      // the real Plaza, dimmed, with a soft light over the fountain
      gb.fillStyle = `rgba(8,4,30,${.62 * (1 - out)})`; gb.fillRect(0, 0, W, H);
      gb.save(); gb.globalCompositeOperation = 'destination-out'; const r = Math.max(120, F.w * 1.6), gr = gb.createRadialGradient(F.x, F.y - 30, r * .3, F.x, F.y - 30, r);
      gr.addColorStop(0, `rgba(0,0,0,${.75 * (1 - out)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); gb.fillStyle = gr; gb.fillRect(F.x - r, F.y - 30 - r, r * 2, r * 2); gb.restore();
      if (phase === 'out') gf.globalAlpha = 1 - out;
      for (let i = 0; i < 50; i++) P.px(hash(i * 5 + 3) * LW, hash(i * 9 + 4) * LH * .35, i % 3 ? K.lav : K.white);
      if (A.tier === 4) P.aurora(0, now);
      if (phase === 'hold') {
        holdP = clamp(holdP + (holding ? dt / 1700 : -dt / 2600) * spd); const n = holdP > .7 ? 3 : holdP > .45 ? 2 : holdP > .2 ? 1 : 0;
        if (n > cracked) { cracked = n; sfx('crack'); } if (n < cracked) cracked = n;
        for (let k = 0; k < A.tails; k++) { const sx = fx0 + (k - (A.tails - 1) / 2) * 46; for (let i = 0; i <= 100; i++) { const f = i / 100; if (f > .2 + holdP * .8 && i % 3) continue;
          const x = sx + (fx0 - sx) * Math.pow(f, 1.6), y = (fy0 - 20) * f; P.px(x, y, f < .3 ? K.lav : f < .85 ? K.goldl : K.white); } }
        const shake = reduced ? 0 : Math.sin(now / 30) * holdP * 2.2, bob = reduced ? 0 : Math.sin(now / 500) * 2;
        for (let a = 0; a < 3; a++) { const ang = now / (700 - holdP * 450) + a * 2.1; P.star(fx0 + Math.cos(ang) * 34, fy0 + Math.sin(ang) * 10 + 6, 3, K.goldl, K.ink); }
        P.capsule(fx0 + shake, fy0 + bob, 16, cracked, cracked ? 1 : 0);
        for (let i = 0; i < 240 * holdP; i++) { const a = i / 240 * Math.PI * 2 - Math.PI / 2; P.px(fx0 + Math.cos(a) * 24, fy0 + bob + Math.sin(a) * 24, K.gold); P.px(fx0 + Math.cos(a) * 25, fy0 + bob + Math.sin(a) * 25, K.goldl); }
        P.ring(fx0, fy0 + bob, 23, K.ink); P.ring(fx0, fy0 + bob, 26.5, K.ink);
        placeBtn(F.x, Math.min(H - 40, F.y + 70));
        if (holdP >= 1) { show(false); sfx('shatter'); go('burst'); say(`It's open! A ${TIERS[A.tier]} Blip.`);
          for (let i = 0; i < 40 + A.tier * 40; i++) conf.push({x: fx0 + (hash(i) - .5) * 30, y: fy0, vx: (hash(i + 99) - .5) * 160, vy: -60 - hash(i + 7) * 140, c: [K.pink, K.gold, K.sky, K.leaf, K.white, K.lav][i % 6]}); }
      }
      if (phase === 'burst' || phase === 'card' || phase === 'out') {
        const tb = phase === 'burst' ? t : 9, u = ease(tb / .6);
        if (phase === 'burst' && t < .35) { gb.fillStyle = `rgba(255,255,255,${1 - t / .35})`; gb.fillRect(0, 0, W, H); }
        if (A.tier === 4) for (let y = 0; y < LH; y += 2) for (let x = y % 4; x < LW; x += 4) P.px(x, y, 'rgba(252,251,248,.22)');
        P.burst(fx0, fy0, A.tier, u);
        for (let k = 0; k < A.tails; k++) { const a = -Math.PI / 2 + (k - (A.tails - 1) / 2) * .42, L = Math.min(90, tb * 160); for (let i = 14; i < L; i++) if (i % 2 || i < 50) P.px(fx0 + Math.cos(a) * i, fy0 + Math.sin(a) * i, i < 30 ? K.white : i < 60 ? K.goldl : K.lav); }
        for (const p of conf) { p.vy += 140 * dt / 1000; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; if (p.y < LH) P.px(p.x, p.y, p.c), P.px(p.x, p.y + 1, p.c); }
        const sp = hooks.sprite && hooks.sprite(look); if (sp) { const k = 2 * (u < 1 ? .4 + .6 * u + Math.sin(u * Math.PI) * .25 : 1), w = sp.width * k, h = sp.height * k; gf.imageSmoothingEnabled = false; gf.drawImage(sp, Math.round(fx0 - w / 2), Math.round(fy0 + 12 - h), Math.round(w), Math.round(h)); }
        const by = Math.min(fy0 + 58, (H - (W <= 640 ? 250 : 0)) / S - 34), bu  /* on a phone the card sits along the bottom: keep the banner and its stars above it */ = ease((tb - .7) / .5);
        if (tb > .7) { P.banner(fx0, by, A.tier, A.stars, bu); placeTag(fx0 * S, by * S, bu); if (phase === 'burst' && tb > .7 && !placeTag.sounded) { placeTag.sounded = true; sfx('ding'); } }
        const cu = clamp((tb - 2) / 1.2);
        if (A.kind && cu > 0) { const cx = LW * .2, cy = LH * .2; P.constellation(cx, cy, A.kind, 2.2, cu); if (cu >= 1) { sky.hidden = false; sky.style.left = cx * S + 'px'; sky.style.top = (cy + 26) * S + 'px'; } }
        if (phase === 'burst' && tb > 2.6) { go('card'); openCard(); }
      }
      gf.globalAlpha = 1;
      if (phase === 'out' && t > .55) close();
    }
  }
  function placeBtn(x, y) { btn.style.left = Math.round(x) + 'px'; btn.style.top = Math.round(y) + 'px'; }
  function placeTag(x, y, u) { tag.hidden = false; tag.style.left = Math.round(x) + 'px'; tag.style.top = Math.round(y) + 'px'; tag.style.transform = `translate(-50%,-50%) scale(${(.6 + .4 * u) * S / 4})`; }
  function openCard() {
    const img = doc.createElement('img'); img.alt = ''; try { img.src = hooks.dataUrl ? hooks.dataUrl(look) : ''; } catch {}
    const h = doc.createElement('b'); h.textContent = 'Your Blip';
    const n = doc.createElement('p'); n.className = 'sh-name'; n.textContent = A.title;
    const s = doc.createElement('p'); s.className = 'sh-stars'; s.textContent = '★'.repeat(A.stars) + '  ' + TIERS[A.tier];
    const v = doc.createElement('p'); v.className = 'sh-var'; v.textContent = A.kind ? `${A.kind === 'Mythic' ? 'Mythic Pulsar' : A.kind} · look up: it's in the sky` : 'Classic colours';
    const ok = doc.createElement('button'); ok.type = 'button'; ok.className = 'sh-go'; ok.textContent = 'Let’s go!'; ok.onclick = finish;
    card.replaceChildren(h, img, n, s, v, ok); card.hidden = false; say(`You hatched ${A.title}, ${TIERS[A.tier]}, ${A.stars} star${A.stars > 1 ? 's' : ''}.`); ok.focus({preventScroll: true});
    try { hooks.reveal && hooks.reveal(look); } catch {}
  }
  function close() { root.cancelAnimationFrame(raf); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); root.removeEventListener('keydown', key, true); root.removeEventListener('keyup', key, true);
    box.remove(); doc.body.classList.remove('star-hatching'); try { hooks.done && hooks.done(look); } catch {} }
  size(); raf = root.requestAnimationFrame(tick);
  return {about: A, skip: () => { if (phase === 'sky') catchIt(); }, close};
}

root.BlipStarHatch = {run, about, TIERS};
})(typeof globalThis !== 'undefined' ? globalThis : this);
