// Blip capsules (owner, 2026-10-28: "the capsules should look like actual capsules from the Blip Online world... stylized
// to make it look exciting"; then "remake into image 8 ... the balls in the image 8 will be the new capsule designs").
// A pixel-art capsule machine for the shop's Roll tab, in the world's own pixel style, drawn on a small canvas (160x148
// art pixels, shown at 2x with hard pixels). Still between rolls (no animation loop, for battery); a roll plays once: the
// crank turns, the capsules rattle, one drops into the tray, bounces to the front, wobbles (longer and glowing for Epic
// and Legendary), then pops open with a burst and the prize rises out of it.
// The machine: a round glass globe tinted purple and packed with capsules, under a pink cap with a little Blip face and a
// sprout; a pink collar; a round pink body with a cream band, a big star decal, a gold coin plate, a chute with a tray
// and a crank on the right with a pink ball lever; sparkles and soft clouds behind.
// Capsules: glossy balls in their rarity colour with a dark band, a little latch at the front and an emblem on top (a star
// for Common and Legendary, a Blip for Rare and Epic).
// Also a small 5x7 pixel font (text, textWidth) for the season banner and the world's quest board.
// Exposes globalThis.BlipGacha = {COLORS, draw, roll, capsule, machine, text, textWidth}.
(function (root) {
'use strict';
const AW = 160, AH = 148, S = 2, CX = 80;
const COLORS = {common: '#c3cad8', rare: '#3f9dff', epic: '#a85cf2', legendary: '#ffc23a'};
const O = '#1e1236';
const tint = (h, a) => { const n = parseInt(String(h).slice(1, 7), 16), f = v => Math.max(0, Math.min(255, Math.round(a > 0 ? v + (255 - v) * a : v * (1 + a)))); return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`; };
// capsules packed in the globe, back rows first (fixed, so the machine looks the same every time it's opened)
const DOME = [[70, 40, 'rare'], [92, 39, 'legendary'], [57, 52, 'common'], [80, 53, 'epic'], [103, 51, 'common'],
  [46, 65, 'epic'], [68, 66, 'rare'], [92, 65, 'common'], [114, 64, 'rare'], [57, 78, 'legendary'], [80, 79, 'rare'], [103, 78, 'epic']];
const EMBLEM = {common: 'star', rare: 'blip', epic: 'blip', legendary: 'star'};
const MARKS = {
  star: ['...1...', '..111..', '1111111', '.11111.', '..111..', '.11.11.', '11...11'],
  blip: ['..1.1..', '...1...', '.11111.', '1111111', '1.111.1', '1111111', '.11111.'],
  '?': ['.111.', '1...1', '...1.', '..1..', '.....', '..1..']};

function pen(g, s = S) { return (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x) * s, Math.round(y) * s, Math.max(1, Math.round(w)) * s, Math.max(1, Math.round(h)) * s); }; }
// every art pixel of a disc: fn(x, y, nx, ny, d) returns a colour or null (nx, ny from -1 to 1 across it; d = nx²+ny²)
function disc(p, cx, cy, r, fn) { for (let y = -r; y < r; y++) for (let x = -r; x < r; x++) { const nx = (x + .5) / r, ny = (y + .5) / r, d = nx * nx + ny * ny; if (d > 1) continue; const c = fn(x, y, nx, ny, d); if (c) p(cx + x, cy + y, 1, 1, c); } }

// A capsule. r: radius in art pixels. open: 0 closed .. 1 lid gone (it arcs up and spins away). scale: canvas pixels per art
// pixel (the machine uses 2; other places pass their own). emblem: 'star', 'blip', '?' or 'none' (default from rarity).
function capsule(g, cx, cy, r, color, {open = 0, glow = 0, scale = S, rarity = '', emblem} = {}) {
  const p = pen(g, scale), mark = MARKS[emblem === undefined ? EMBLEM[rarity] : emblem];
  const T = {hi: tint(color, .5), lt: tint(color, .2), mid: color, lo: tint(color, -.22), dk: tint(color, -.42), seam: tint(color, -.58), lip: tint(color, .35)};
  if (glow) { const gr = g.createRadialGradient(cx * scale, cy * scale, 0, cx * scale, cy * scale, r * scale * (2.2 + glow)); gr.addColorStop(0, color + 'cc'); gr.addColorStop(1, color + '00'); g.fillStyle = gr; g.fillRect((cx - r * 4) * scale, (cy - r * 4) * scale, r * 8 * scale, r * 8 * scale); }
  const edge = 1 - 1.15 / r, bw = Math.max(1.05 / r, .085);
  // the band curves a little below the middle at the front, as if seen from slightly above
  const band = nx => .14 * Math.sqrt(Math.max(0, 1 - nx * nx));
  const colour = (nx, ny, d) => { if (d > edge * edge) return O; const yb = band(nx), dy = ny - yb;
    if (Math.abs(dy) < bw) return T.seam; if (dy >= bw && dy < bw + 1.1 / r) return T.lip;
    const z = Math.sqrt(1 - d), sh = -nx * .5 - ny * .62 + z * .6 - (dy > 0 ? .08 : 0);
    if (dy < 0 && (((nx + .34) / .3) ** 2 + ((ny + .5) / .16) ** 2 < 1 || ((nx - .4) / .1) ** 2 + ((ny + .5) / .1) ** 2 < 1)) return '#ffffff';
    if (d > (1 - 2.4 / r) ** 2 && nx + ny > .95) return T.lt;
    return sh > .95 ? T.hi : sh > .72 ? T.lt : sh > .3 ? T.mid : sh > -.1 ? T.lo : T.dk; };
  const lidOnly = (x, y) => (y + .5) / r < band((x + .5) / r) - bw;
  const emblemAt = (ox, oy) => { if (!mark || r < 9) return; const k = r >= 18 ? 2 : 1, w = mark[0].length * k, h = mark.length * k, x0 = Math.round(ox - w / 2), y0 = Math.round(oy - r * .46 - h / 2), ink = emblem === '?' ? '#ffffff' : T.dk;
    mark.forEach((row, j) => [...row].forEach((b, i) => { if (b !== '1') return; if (emblem === '?') for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p(x0 + i * k + ex, y0 + j * k + ey, k, k, O); }));
    mark.forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') p(x0 + i * k, y0 + j * k, k, k, ink); })); };
  const latch = () => { if (r < 8) return; const lw = Math.max(1, Math.round(r * .14)), yb = Math.round(band(0) * r), lh = Math.max(1, Math.round(bw * r));
    p(cx - lw - 1, cy + yb - lh - 1, lw * 2 + 2, lh * 2 + 2, O); p(cx - lw, cy + yb - lh, lw * 2, lh * 2, '#f4eefc'); p(cx - lw, cy + yb + lh - 1, lw * 2, 1, '#c9bedc'); };
  disc(p, cx, cy, r, (x, y, nx, ny, d) => open && lidOnly(x, y) ? null : colour(nx, ny, d));
  if (open) { // the lid arcs up and spins away
    const lift = open * r * 4, sx = open * r * 1.6, tip = open * 2.6;
    g.save(); g.globalAlpha = Math.max(0, 1 - open * .7); g.translate((cx + sx) * scale, (cy - lift + open * open * r * 1.5) * scale); g.rotate(-tip); g.translate(-cx * scale, -cy * scale);
    disc(p, cx, cy, r, (x, y, nx, ny, d) => lidOnly(x, y) ? colour(nx, ny, d) : null); emblemAt(cx, cy); g.restore(); }
  else { emblemAt(cx, cy); latch(); }
}

// 4-point sparkles: size 1 (a dot with arms) to 3
function sparkle(p, x, y, n, c) { p(x, y, 1, 1, '#ffffff'); for (let k = 1; k <= n; k++) { const col = k === n ? c : '#ffffff'; p(x - k, y, 1, 1, col); p(x + k, y, 1, 1, col); p(x, y - k, 1, 1, col); p(x, y + k, 1, 1, col); } if (n >= 3) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p(x + dx, y + dy, 1, 1, c); }
const SPARKLES = [[28, 38, 3, '#ffd84a'], [134, 44, 3, '#ffd84a'], [22, 70, 2, '#ff8fd8'], [140, 74, 2, '#ffd84a'], [124, 22, 1, '#ff8fd8'], [38, 18, 1, '#ffffff'], [138, 104, 1, '#ff8fd8'], [16, 98, 1, '#ffd84a']];
const BIGSTAR = ['....1....', '...111...', '...111...', '111111111', '.1111111.', '..11111..', '..11.11..', '.11...11.', '.1.....1.'];

function machine(g, {crank = 0, shake = 0, lights = 0, missing = -1} = {}) {
  const p = pen(g); g.clearRect(0, 0, AW * S, AH * S);
  // soft clouds behind, and sparkles (they take turns being bright while the crank turns)
  for (const [x, y, r] of [[10, 128, 13], [28, 120, 12], [46, 128, 10], [150, 128, 13], [132, 120, 12], [114, 128, 10], [22, 134, 12], [138, 134, 12]]) disc(p, x, y, r, (xx, yy) => y + yy < 140 ? '#30216a' : null);
  SPARKLES.forEach(([x, y, n, c], k) => sparkle(p, x, y, (lights + k) % 3 === 0 && lights ? Math.max(1, n - 1) : n, c));
  g.fillStyle = '#12082a99'; g.beginPath(); g.ellipse(CX * S, 143 * S, 50 * S, 4 * S, 0, 0, 7); g.fill();
  // feet
  for (const fx of [48, 100]) { p(fx, 136, 12, 6, O); p(fx + 1, 136, 10, 5, '#c94a94'); p(fx + 2, 136, 8, 1, '#e86ab4'); }
  // the round body: pink above a cream band, outlined, lit from the upper left
  const hw = y => y <= 130 ? 38 + 13 * Math.sin(Math.min(1, (y - 92) / 18) * Math.PI / 2) : 51 - [0, 0, 1, 2, 3, 5, 8][y - 130];
  for (let y = 92; y <= 136; y++) { const w = Math.round(hw(y)), x0 = CX - w, x1 = CX + w;
    for (let x = x0; x <= x1; x++) { let c; if (x === x0 || x === x1 || y === 136) c = O;
      else if (y === 117) c = '#c94a94';
      else if (y > 117) c = x < x0 + 4 ? '#fff6f8' : x > x1 - 7 ? '#f1bfd0' : y > 133 ? '#efb8cb' : '#ffe6ee';
      else c = y === 93 ? '#ffc2e6' : x < x0 + 5 ? '#ffa6dc' : x > x1 - 7 ? '#e85aae' : '#ff7ac8';
      p(x, y, 1, 1, c); } }
  p(CX - 40, 118, 2, 1, '#ffffff'); p(CX - 47, 120, 1, 10, '#ffffffaa');
  // star decal and little sparkles on the left
  BIGSTAR.forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') p(38 + i, 101 + j, 1, 1, j < 3 ? '#fff2a8' : j > 6 ? '#e8a820' : '#ffd84a'); }));
  for (const [x, y] of [[34, 98], [56, 112]]) { p(x, y - 1, 1, 3, '#ffffff'); p(x - 1, y, 3, 1, '#ffffff'); }
  // gold coin plate with the slot
  p(70, 96, 20, 17, O); p(71, 97, 18, 15, '#ffd84a'); p(71, 97, 18, 2, '#fff2a8'); p(71, 110, 18, 2, '#d99a1a'); p(71, 97, 1, 15, '#ffe58a'); p(88, 97, 1, 15, '#e0a020');
  p(78, 100, 4, 10, O); p(79, 101, 2, 8, '#3a2410'); p(72, 98, 2, 1, '#ffffff');
  // the chute: a dark mouth with rounded top corners, and a pink tray
  p(65, 115, 30, 14, O); p(64, 116, 32, 13, O); p(66, 116, 28, 12, '#140a26'); p(66, 116, 28, 2, '#241640'); p(66, 125, 28, 3, '#0e0620');
  p(60, 127, 40, 7, O); p(61, 128, 38, 5, '#ff8fd0'); p(61, 128, 38, 1, '#ffc2e6'); p(61, 132, 38, 1, '#d9549c'); p(63, 129, 6, 1, '#ffffffaa');
  // crank: a round pink housing on the right, a gold hub, a chrome lever and a pink ball
  const kx = 124, ky = 112;
  disc(p, kx, ky, 13, (x, y, nx, ny, d) => d > .8 ? O : nx + ny < -.7 ? '#ffb3e0' : nx + ny > .7 ? '#d9549c' : '#ff8fd0');
  disc(p, kx, ky, 8, (x, y, nx, ny, d) => d > .7 ? '#a8701a' : nx + ny < -.5 ? '#fff2a8' : nx + ny > .6 ? '#e0a020' : '#ffd84a');
  const a = -Math.PI * .3 + crank * Math.PI * 2, ex = kx + Math.cos(a) * 23, ey = ky + Math.sin(a) * 23;
  for (let k = 0; k <= 20; k++) { const x = kx + (ex - kx) * k / 20, y = ky + (ey - ky) * k / 20; p(x - 1, y - 1, 3, 3, O); }
  for (let k = 0; k <= 20; k++) { const x = kx + (ex - kx) * k / 20, y = ky + (ey - ky) * k / 20; p(x, y, 2, 1, '#e8eef8'); p(x, y + 1, 2, 1, '#9aa6c0'); }
  disc(p, Math.round(ex), Math.round(ey), 6, (x, y, nx, ny, d) => d > .72 ? O : ((nx + .35) / .3) ** 2 + ((ny + .4) / .22) ** 2 < 1 ? '#ffffff' : nx + ny > .5 ? '#d94a96' : '#ff6fb8');
  disc(p, kx, ky, 3, (x, y, nx, ny, d) => d > .6 ? O : '#c98a1a');
  // collar under the globe
  p(46, 84, 68, 12, O); p(45, 85, 70, 10, O); p(47, 85, 66, 10, '#ff8fd0'); p(47, 85, 66, 2, '#ffc2e6'); p(47, 93, 66, 2, '#d9549c'); p(50, 87, 10, 1, '#ffffffbb');
  // the globe: purple glass, capsules packed inside, then the reflections over them
  const gy = 52, gr = 36, jx = shake ? Math.round(Math.sin(shake * 40)) : 0;
  disc(p, CX, gy, gr, (x, y, nx, ny, d) => d > .945 ? O : ny < -.3 && nx < .1 ? '#7a5ccc' : ny < .25 ? '#6a4ebe' : '#5a3fa8');
  g.save(); g.beginPath(); g.arc(CX * S, gy * S, (gr - 2) * S, 0, Math.PI * 2); g.clip(); /* the capsules stay inside the glass */
  DOME.forEach(([x, y, r], k) => { if (k === missing) return; const by = shake ? Math.round(Math.sin(shake * 30 + k) * 1.5) : 0; capsule(g, x + jx, y + by, 11, COLORS[r], {rarity: r}); });
  g.restore();
  g.globalAlpha = .85; disc(p, CX, gy, gr - 2, (x, y, nx, ny, d) => { const an = Math.atan2(ny, nx); return d > .5 && d < .68 && an > -2.9 && an < -1.75 ? '#ffffff' : d > .62 && d < .76 && an > -1.1 && an < -.7 ? '#ffffffcc' : d > .74 && d < .8 && an > 2.5 && an < 2.9 ? '#ffffff99' : null; });
  g.globalAlpha = .45; disc(p, CX, gy, gr - 2, (x, y, nx, ny, d) => d > .86 && d < .97 && Math.atan2(ny, nx) > 2.1 ? '#e6dcff' : null); g.globalAlpha = 1;
  for (const [x, y] of [[62, 24], [102, 40], [56, 36]]) { p(x, y, 1, 1, '#ffffff'); }
  // the cap: a pink lid, a cream band with a little Blip face, and a sprout
  p(80 - 23, 13, 46, 11, O); p(80 - 24, 14, 48, 9, O); p(80 - 22, 14, 44, 9, '#fff0f4'); p(80 - 22, 21, 44, 1, '#f1bfd0');
  for (const ex2 of [72, 87]) { p(ex2, 16, 2, 3, O); p(ex2, 16, 1, 1, '#ffffff'); }
  p(67, 19, 3, 1, '#ff9ac8'); p(91, 19, 3, 1, '#ff9ac8'); p(79, 19, 3, 1, O);
  p(80 - 18, 6, 36, 8, O); p(80 - 19, 7, 38, 7, O); p(80 - 17, 7, 34, 7, '#ff7ac8'); p(80 - 17, 7, 34, 2, '#ffc2e6'); p(80 - 17, 12, 34, 1, '#e85aae'); p(66, 8, 6, 1, '#ffffff');
  p(76, 3, 8, 4, O); p(77, 4, 6, 3, '#ff8fd0'); p(77, 4, 6, 1, '#ffc2e6');
  p(79, 0, 2, 4, '#2f8f4a'); for (const [x, y, w] of [[73, 0, 5], [72, 1, 6], [82, 0, 5], [82, 1, 6]]) p(x, y, w, 1, '#5fd67a'); p(73, 2, 5, 1, '#3fae5a'); p(82, 2, 5, 1, '#3fae5a');
}
function draw(canvas) { canvas.width = AW * S; canvas.height = AH * S; const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false; machine(g); }
const wait = ms => new Promise(r => setTimeout(r, ms));
// rarity: which capsule comes out. prize: a canvas (the item's picture) shown rising out of the open capsule.
async function roll(canvas, {rarity = 'common', prize = null, reduced = false, sound = {}} = {}) {
  draw(canvas); const g = canvas.getContext('2d'), color = COLORS[rarity] || COLORS.common, big = rarity === 'epic' || rarity === 'legendary';
  const pick = Math.max(0, DOME.findIndex(d => d[2] === rarity)), frame = (dur, fn) => new Promise(res => { if (reduced) { fn(1); res(); return; } const t0 = performance.now(); const step = now => { const u = Math.min(1, (now - t0) / dur); fn(u); if (u < 1) requestAnimationFrame(step); else res(); }; requestAnimationFrame(step); });
  const dim = a => { g.fillStyle = `rgba(18,8,42,${a})`; g.fillRect(0, 0, AW * S, AH * S); };
  // 1. the crank turns twice and the capsules rattle
  await frame(900, u => machine(g, {crank: u * 2, shake: u < 1 ? u * 6 : 0, lights: 1 + Math.floor(u * 12)}));
  // 2. the capsule rolls out of the chute and bounces in the tray
  await frame(700, u => { machine(g, {missing: pick, lights: 3}); const y = 124 - Math.abs(Math.sin(u * Math.PI * 2.5)) * 7 * (1 - u); capsule(g, CX, Math.round(y), 9, color, {rarity}); });
  // 3. (M3, owner-approved 2026-12-09) it comes to the front in three held poses, shakes 1 art pixel left and right three
  // times (6 frames of 83 ms) with the crack sound, then pops up 1 pixel for 2 frames. Epic and Legendary glow. Whole
  // pixels only, no rotation or easing (M1).
  const held = async (n, fn) => { for (let k = 0; k < n; k++) { fn(k); if (!reduced) await wait(83); } };
  const pose = (r, cy, dx = 0, glow = 0) => { machine(g, {missing: pick, lights: 7}); dim(.55); capsule(g, CX + dx, cy, r, color, {glow, rarity}); };
  await held(3, k => pose([12, 18, 24][k], [108, 92, 76][k], 0, big ? (k + 1) * .4 : 0));
  if (!reduced) { sound.crack?.(); await held(6, k => pose(24, 76, k % 2 ? -1 : 1, big ? 1.2 : 0)); await held(2, () => pose(24, 75, 0, big ? 1.2 : 0)); }
  sound.open?.();
  // 4. it pops: a burst of rays and sparkles, the lid flies off, the prize rises out
  await frame(900, u => { machine(g, {missing: pick, lights: 9}); dim(.68);
    g.save(); g.translate(CX * S, 72 * S); for (let k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.fillStyle = color + (k % 2 ? '55' : '33'); g.beginPath(); g.moveTo(0, 0); g.lineTo(-10 * S, -96 * S * Math.min(1, u * 1.6)); g.lineTo(10 * S, -96 * S * Math.min(1, u * 1.6)); g.closePath(); g.fill(); } g.restore();
    capsule(g, CX, 76, 24, color, {open: Math.min(1, u * 1.8), glow: 1.2, rarity});
    if (prize) { const s = 30 + u * 18, y = 72 - u * 28; g.imageSmoothingEnabled = false; g.drawImage(prize, (CX - s / 2) * S, (y - s / 2) * S, s * S, s * S); }
    const p = pen(g); for (let k = 0; k < 16; k++) { const a = k * .4 + u * 2, d = 14 + u * 44 + (k % 3) * 5; p(CX + Math.cos(a) * d, 72 + Math.sin(a) * d * .8, 1, 1, k % 2 ? '#ffffff' : color); } });
  await wait(reduced ? 0 : 200);
}

// A 5x7 pixel font (capitals, digits and the usual punctuation; lower case is drawn as capitals). One font pixel is
// `scale` canvas pixels. text() returns the width drawn. shadow: a colour drawn one font pixel down and right first.
const GLYPHS = {A: '01110,10001,10001,11111,10001,10001,10001', B: '11110,10001,10001,11110,10001,10001,11110', C: '01110,10001,10000,10000,10000,10001,01110',
  D: '11110,10001,10001,10001,10001,10001,11110', E: '11111,10000,10000,11110,10000,10000,11111', F: '11111,10000,10000,11110,10000,10000,10000',
  G: '01110,10001,10000,10111,10001,10001,01111', H: '10001,10001,10001,11111,10001,10001,10001', I: '111,010,010,010,010,010,111',
  J: '00111,00010,00010,00010,00010,10010,01100', K: '10001,10010,10100,11000,10100,10010,10001', L: '10000,10000,10000,10000,10000,10000,11111',
  M: '10001,11011,10101,10101,10001,10001,10001', N: '10001,11001,10101,10011,10001,10001,10001', O: '01110,10001,10001,10001,10001,10001,01110',
  P: '11110,10001,10001,11110,10000,10000,10000', Q: '01110,10001,10001,10001,10101,10010,01101', R: '11110,10001,10001,11110,10100,10010,10001',
  S: '01111,10000,10000,01110,00001,00001,11110', T: '11111,00100,00100,00100,00100,00100,00100', U: '10001,10001,10001,10001,10001,10001,01110',
  V: '10001,10001,10001,10001,10001,01010,00100', W: '10001,10001,10001,10101,10101,10101,01010', X: '10001,10001,01010,00100,01010,10001,10001',
  Y: '10001,10001,01010,00100,00100,00100,00100', Z: '11111,00001,00010,00100,01000,10000,11111',
  0: '01110,10001,10011,10101,11001,10001,01110', 1: '010,110,010,010,010,010,111', 2: '01110,10001,00001,00010,00100,01000,11111',
  3: '11110,00001,00001,01110,00001,00001,11110', 4: '00010,00110,01010,10010,11111,00010,00010', 5: '11111,10000,11110,00001,00001,10001,01110',
  6: '00110,01000,10000,11110,10001,10001,01110', 7: '11111,00001,00010,00100,01000,01000,01000', 8: '01110,10001,10001,01110,10001,10001,01110',
  9: '01110,10001,10001,01111,00001,00010,01100', '!': '1,1,1,1,1,0,1', '.': '0,0,0,0,0,0,1', ',': '00,00,00,00,00,01,10', "'": '1,1,0,0,0,0,0', '’': '1,1,0,0,0,0,0',
  '?': '01110,10001,00001,00010,00100,00000,00100', '-': '000,000,000,111,000,000,000', ':': '0,1,0,0,0,1,0', '/': '00001,00010,00010,00100,01000,01000,10000',
  '+': '00000,00100,00100,11111,00100,00100,00000', '%': '11001,11010,00010,00100,01000,01011,10011', '·': '0,0,0,1,0,0,0', '•': '00,00,11,11,00,00,00',
  '(': '01,10,10,10,10,10,01', ')': '10,01,01,01,01,01,10', '&': '01100,10010,10100,01000,10101,10010,01101', '#': '01010,11111,01010,01010,01010,11111,01010'};
const glyph = ch => { const s = GLYPHS[ch] || GLYPHS[ch.toUpperCase()]; return s ? s.split(',') : null; };
function textWidth(str, scale = 1) { let w = 0; for (const ch of String(str)) { const gl = glyph(ch); w += (gl ? gl[0].length : 3) + 1; } return Math.max(0, w - 1) * scale; }
function text(g, str, x, y, {scale = 1, color = '#ffffff', shadow = null, align = 'left'} = {}) {
  const w = textWidth(str, scale), x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  const put = (dx, col) => { g.fillStyle = col; let cx = x0 + dx; for (const ch of String(str)) { const gl = glyph(ch); if (gl) gl.forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') g.fillRect(cx + i * scale, Math.round(y) + j * scale + dx, scale, scale); })); cx += ((gl ? gl[0].length : 3) + 1) * scale; } };
  if (shadow) put(scale, shadow); put(0, color); return w;
}
root.BlipGacha = {COLORS, draw, roll, capsule, machine, text, textWidth, size: {AW, AH, S}};
})(typeof self !== 'undefined' ? self : this);
