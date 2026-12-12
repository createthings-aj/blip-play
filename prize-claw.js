// Prize Claw: the Arcade's crane (plan: vault Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md, A4; decisions D1, D10).
// A glass cabinet with eight prizes (arcade-only room cosmetics: trophy, joystick lamp, capsule shelf). You steer the claw and
// pick WHICH prize to go for by lining it up; whether the grip holds is a roll made by Blip Online with the odds posted on the
// machine (Common 40%, Rare 28%, Epic 15%, Legendary 6%), and a prize is guaranteed by the 8th try. 60 coins a try, 10 a day.
// The claw says plainly that it is chance: aiming picks the prize, the grip is the roll, and there is no fake near-miss (D1). The
// app can never grant a prize or coins itself: it asks the server (supabase/proposed/2026-10-29_arcade_crane.sql) and animates
// the answer.
// Art: rebuilt to match Codex's reference exactly (Art-Refs/prize-claw/ref.png, which the owner approved; his words on an earlier
// attempt: "scrap that, design it like the reference image original"): a hot-pink cabinet with gold trim and cream neon tubes, a
// scalloped marquee with sparkles, bulbs, star finials and a Blip peeking over it, a starry glass window with a grey claw on a
// coiled cable, glowing rings under the prizes, a hazard-striped chute, a raised control panel and a vented lower body.
// 180 x 240 art pixels shown at 2.5x, drawn at 5x so every pixel is crisp on a Retina screen.
// The pure helpers (prize layout, aiming) are tested in prize-claw.test.cjs; the canvas, animation and panel sit below them.
(function (root) {
'use strict';
const S = 2.5, BS = 5, AW = 180, AH = 240, GL = 17, GR = 163, GT = 56, FLOOR = 143, RAIL = 60, CHUTE_X = 35, PILE_L = 31, PILE_R = 151, TOL = 7;
const RAR = {common: '#c3cad8', rare: '#3f9dff', epic: '#a85cf2', legendary: '#ffc23a'}, GRIP = {common: 40, rare: 28, epic: 15, legendary: 6};
const cap = s => s[0].toUpperCase() + s.slice(1), OL = '#1a0a3a';
const PINK = '#ee3fa6', PINK_LT = '#ff8fd8', PINK_DK = '#b02a80', GOLD = '#f5b84a', GOLD_LT = '#ffe39a', GOLD_DK = '#b8832a', CREAM = '#fff2c0', PLUM = '#2a1660', PLUM_DK = '#1a0c44';
const FAMILY = {trophy: 0, joylamp: 1, prizeshelf: 2}, RANK = {common: 0, rare: 1, epic: 2, legendary: 3};

// where each prize sits along the floor: trophies on the left, then lamps, then shelves, as in the reference; within a family by rarity
function layout(prizes) {
  const sorted = prizes.slice().sort((a, b) => (FAMILY[a.id.split('.')[0]] - FAMILY[b.id.split('.')[0]]) || (RANK[a.rarity] - RANK[b.rarity])), n = sorted.length;
  return sorted.map((p, k) => ({...p, x: n === 1 ? (PILE_L + PILE_R) / 2 : PILE_L + k * (PILE_R - PILE_L) / (n - 1), y: FLOOR, taken: false}));
}
// which prize is the claw lined up with (the nearest within reach), or -1
function nearest(items, x, tol = TOL) { let best = -1, bd = tol + 1e-9; items.forEach((p, k) => { if (p.taken) return; const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = k; } }); return best; }
const oddsText = r => `${GRIP[r]}%`;
const clampX = x => Math.max(GL + 9, Math.min(GR - 9, x));

// ---- drawing helpers ----
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function px(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
function disc(g, cx, cy, r, c) { g.fillStyle = c; const R = Math.max(0, Math.round(r)); for (let dy = -R; dy <= R; dy++) { const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy))); g.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1); } }
function line(g, x0, y0, x1, y1, c, th = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), th, th); }
function trap(g, y0, y1, w0, w1, c, cx = 0) { for (let y = y0; y <= y1; y++) { const w = Math.round(w0 + (w1 - w0) * (y - y0) / Math.max(1, y1 - y0)); rect(g, cx - w, y, w * 2 + 1, 1, c); } }
function words(g, str, x, y, color, align = 'center', scale = 1) { const T = root.BlipGacha; if (T) T.text(g, String(str).toUpperCase(), x, y, {color, shadow: '#120a2a', align, scale}); }
function setup(cv) { cv.width = AW * BS; cv.height = AH * BS; cv.style.width = AW * S + 'px'; cv.style.height = AH * S + 'px'; cv.style.setProperty('--cv-w', AW * S + 'px'); cv.style.setProperty('--cv-r', AW / AH); const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(BS, 0, 0, BS, 0, 0); return g; }
const tintHex = (h, a) => { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(a > 0 ? v + (255 - v) * a : v * (1 + a)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const sparkle = (g, x, y, c, big) => { px(g, x, y, '#ffffff'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(g, x + dx, y + dy, c); if (big) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [0, 3], [0, -3]]) px(g, x + dx, y + dy, c); px(g, x - 1, y - 1, c); px(g, x + 1, y + 1, c); px(g, x - 1, y + 1, c); px(g, x + 1, y - 1, c); } };
const star5 = (g, x, y, c, d) => { rect(g, x - 1, y - 5, 3, 2, c); rect(g, x - 2, y - 3, 5, 2, c); rect(g, x - 5, y - 2, 11, 2, c); rect(g, x - 4, y, 9, 2, c); rect(g, x - 5, y + 2, 4, 2, c); rect(g, x + 2, y + 2, 4, 2, c); px(g, x - 1, y - 3, d); };

// one prize standing on (x, y); k scales it (the reveal draws it big). A glowing ring sits under it in its rarity colour.
function drawPrize(g, p, x, y, now = 0, k = 1, ring = true) {
  const f = root.BlipShop && root.BlipShop.find(p.id), [m, s, l] = f ? f.variant.pal : ['#ff8fd8', '#c2408f', '#ffd6ef'], item = p.id.split('.')[0], v = p.id.split('.')[1], dk = tintHex(m, -0.4), lt = tintHex(m, 0.5);
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(k, k);
  if (ring) { const c = RAR[p.rarity]; g.globalAlpha = 0.35; disc(g, 0, 1, 11, c); g.globalAlpha = 1; rect(g, -10, 0, 21, 2, c); rect(g, -8, 2, 17, 1, c); rect(g, -10, 0, 21, 1, tintHex(c, 0.45)); }
  if (item === 'trophy') {
    rect(g, -7, -4, 15, 4, OL); rect(g, -6, -4, 13, 3, '#3a2858'); rect(g, -6, -4, 13, 1, '#5a4290'); rect(g, -3, -3, 7, 1, GOLD);
    rect(g, -2, -9, 5, 5, OL); rect(g, -1, -9, 3, 5, s); rect(g, 0, -9, 1, 5, l);
    rect(g, -11, -19, 4, 7, OL); rect(g, -10, -18, 2, 5, s); rect(g, -9, -19, 3, 1, m); rect(g, 8, -19, 4, 7, OL); rect(g, 9, -18, 2, 5, s); rect(g, 8, -19, 3, 1, m);
    trap(g, -21, -10, 9, 4, OL); trap(g, -20, -10, 8, 3, s); trap(g, -20, -11, 7, 3, m); rect(g, -6, -19, 3, 7, l); rect(g, -5, -20, 4, 1, l); rect(g, 2, -14, 3, 1, dk);
    if (v === 'silver') { rect(g, -1, -17, 3, 1, '#8a96c8'); rect(g, 0, -18, 1, 3, '#8a96c8'); }
    if (v === 'gold' || v === 'rainbow') { const cols = ['#ff5f7a', '#ffb85a', '#ffe58a', '#7be37b', '#59c8ff', '#a78bfa']; for (let r2 = 0; r2 < 6; r2++) rect(g, -5, -19 + r2 * 2, 10, 1, cols[r2] + (v === 'rainbow' ? 'cc' : '55')); if (Math.floor(now / 350) % 2) sparkle(g, 8, -22, '#fff6c8', false); else sparkle(g, -9, -10, '#fff6c8', false); }
  } else if (item === 'joylamp') {
    rect(g, -9, -4, 19, 4, OL); rect(g, -8, -4, 17, 3, m); rect(g, -8, -4, 17, 1, lt); rect(g, -8, -2, 17, 1, dk); rect(g, 3, -2, 3, 1, OL);
    rect(g, -2, -10, 5, 6, OL); rect(g, -1, -10, 3, 6, '#9aa8c4'); disc(g, 0, -11, 4, OL); disc(g, 0, -11, 3, m); px(g, -1, -12, '#ffffff');
    line(g, 1, -12, 5, -19, OL, 3); line(g, 1, -12, 5, -19, '#c9d3e6', 1);
    g.globalAlpha = 0.3; disc(g, 8, -12, 7, '#fff6c8'); g.globalAlpha = 1; trap(g, -26, -17, 3, 7, OL, 8); trap(g, -25, -18, 2, 6, m, 8); rect(g, 4, -19, 9, 2, '#fff6c8'); rect(g, 6, -23, 2, 3, lt);
  } else {
    const wood = v === 'wood', galaxy = v === 'galaxy', frame = wood ? '#a8693e' : galaxy ? '#2a1a5e' : v === 'candy' ? '#ff8f78' : '#f4f1fa', inner = wood ? '#3a2616' : galaxy ? '#150a38' : '#e8d8f4';
    rect(g, -9, -20, 19, 20, OL); rect(g, -8, -19, 17, 19, frame); rect(g, -8, -19, 17, 1, tintHex(frame, 0.4)); rect(g, -6, -22, 13, 3, OL); rect(g, -5, -22, 11, 2, frame); rect(g, -3, -24, 7, 2, OL); rect(g, -2, -24, 5, 1, frame);
    rect(g, -6, -17, 13, 15, inner); rect(g, -6, -10, 13, 1, tintHex(frame, -0.2)); const caps = wood ? ['#ff5f5f', '#4a90e8', '#ffb23a', '#ffd24d'] : galaxy ? ['#ff8fd8', '#7ab8ff', '#ffe58a', '#c9a8ff'] : ['#ff8fd8', '#7ad8ff', '#ffc2ea', '#bfe8c0'];
    for (let r2 = 0; r2 < 2; r2++) for (let c = 0; c < 2; c++) { const cx = -4 + c * 6, cy = -15 + r2 * 7; disc(g, cx + 1, cy + 2, 3, OL); disc(g, cx + 1, cy + 2, 2.4, caps[r2 * 2 + c]); px(g, cx, cy + 1, '#ffffff'); }
    if (!wood && !galaxy) { rect(g, -2, -24, 2, 1, '#ff8fd8'); rect(g, 1, -24, 2, 1, '#ff8fd8'); rect(g, -3, -23, 7, 1, '#ff8fd8'); rect(g, -2, -22, 5, 1, '#ff8fd8'); }
    if (galaxy) { px(g, -2, -23, '#ffe58a'); px(g, 3, -21, '#ffe58a'); px(g, 5, -19, '#ffffff'); rect(g, -7, -2, 15, 1, '#a78bfa'); }
  }
  g.restore();
}

// ---- the cabinet, drawn once ----
function drawCabinet(g) {
  // a starry plum night behind the machine
  rect(g, 0, 0, AW, AH, '#1c1040'); for (let k = 0; k < 60; k++) { const x = (k * 53) % AW, y = (k * 97) % AH; px(g, x, y, k % 5 ? '#3a2a80' : '#6a5ac8'); } for (const [x, y] of [[8, 8], [172, 14], [5, 120], [176, 90], [10, 200], [172, 190]]) sparkle(g, x, y, '#ffe58a', false);
  // the body: hot pink with gold trim and a darker rim
  rect(g, 7, 30, 166, 204, OL); rect(g, 8, 31, 164, 202, PINK_DK); rect(g, 9, 32, 162, 200, PINK);
  for (const sx of [10, 160]) { rect(g, sx, 36, 12, 196, PINK_LT); rect(g, sx, 36, 12, 1, '#ffd6ef'); rect(g, sx + 11, 36, 1, 196, PINK_DK); }
  // pillar caps with gold star finials
  for (const cx of [15, 165]) { rect(g, cx - 9, 28, 19, 10, OL); rect(g, cx - 8, 29, 17, 8, GOLD); rect(g, cx - 8, 29, 17, 2, GOLD_LT); rect(g, cx - 8, 35, 17, 2, GOLD_DK); rect(g, cx - 6, 38, 13, 10, PINK_DK); rect(g, cx - 5, 39, 11, 9, PLUM); sparkle(g, cx, 43, CREAM, false); star5(g, cx, 22, GOLD_LT, GOLD_DK); }
  // the marquee: a scalloped pink arch with a dark starry panel, bulbs and big sparkles
  const top = x => Math.round(27 - 18 * Math.exp(-Math.pow((x - 90) / 34, 2)) + (Math.abs(Math.sin((x - 23) / 5)) > 0.8 ? 1 : 0));
  for (let x = 24; x <= 156; x++) { const t = top(x); rect(g, x, t - 2, 1, 50 - t, OL); }
  for (let x = 25; x <= 155; x++) { const t = top(x); rect(g, x, t - 1, 1, 49 - t, PINK); rect(g, x, t - 1, 1, 2, '#ffb3e6'); }
  for (let x = 30; x <= 150; x++) { const t = top(x) + 4; rect(g, x, t, 1, 45 - t, PLUM_DK); }
  for (let x = 31; x <= 149; x++) { const t = top(x) + 5; rect(g, x, t, 1, 44 - t, PLUM); }
  for (const [x, y, big] of [[90, 24, 2], [64, 31, 1], [116, 31, 1], [47, 35, 0], [135, 35, 0], [77, 17, 0], [103, 17, 0], [56, 23, 0], [128, 23, 0], [76, 33, 0], [104, 33, 0]]) { sparkle(g, x, y, GOLD_LT, big > 0); if (big === 2) { for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [5, 0], [-5, 0], [0, 5], [0, -5]]) px(g, x + dx, y + dy, GOLD_LT); rect(g, x - 2, y - 2, 5, 5, '#fff6c8'); } }
  for (let k = 0; k < 10; k++) { const bx = 33 + k * 12.7; disc(g, bx, 41, 3, OL); disc(g, bx, 41, 2, k % 2 ? '#ffffff' : '#fff0b0'); g.globalAlpha = 0.3; disc(g, bx, 41, 4, '#ffe58a'); g.globalAlpha = 1; }
  rect(g, 22, 47, 136, 3, GOLD_DK); rect(g, 22, 47, 136, 2, GOLD); rect(g, 22, 47, 136, 1, GOLD_LT);
  // Blip peeking over the left of the marquee
  disc(g, 41, 17, 10, OL); disc(g, 41, 18, 9, '#ff8fb8'); disc(g, 41, 17, 8, '#ffc2d6'); rect(g, 36, 16, 2, 3, '#3b2a5c'); rect(g, 44, 16, 2, 3, '#3b2a5c'); rect(g, 38, 20, 5, 1, '#3b2a5c'); rect(g, 33, 19, 3, 2, '#ff7a9a'); rect(g, 47, 19, 3, 2, '#ff7a9a'); px(g, 36, 16, '#ffffff'); px(g, 44, 16, '#ffffff');
  rect(g, 41, 5, 1, 4, '#3f9a45'); rect(g, 35, 3, 6, 3, '#8be08b'); rect(g, 42, 2, 6, 3, '#8be08b'); rect(g, 36, 3, 4, 1, '#d6f9d6'); disc(g, 52, 25, 3, OL); disc(g, 52, 25, 2, '#ffc2d6'); disc(g, 31, 25, 3, OL); disc(g, 31, 25, 2, '#ffc2d6');
  // gold bands, neon tubes on the pillars and the glass window frame
  for (const tx of [11, 164]) { rect(g, tx - 1, 58, 5, 84, OL); rect(g, tx, 59, 3, 82, CREAM); rect(g, tx + 1, 59, 1, 82, '#ffffff'); g.globalAlpha = 0.25; rect(g, tx - 3, 58, 9, 84, '#ffe58a'); g.globalAlpha = 1; rect(g, tx - 1, 190, 5, 22, OL); rect(g, tx, 191, 3, 20, CREAM); }
  rect(g, GL - 3, GT - 3, GR - GL + 6, 125, OL); rect(g, GL - 2, GT - 2, GR - GL + 4, 123, PINK_DK); rect(g, GL, GT, GR - GL, 119, '#1a0c44');
  // inside the glass: a starry purple backdrop with a cloud band, neon tubes in the corners, the rail and soft reflections
  for (let y = GT; y < GT + 119; y++) { const u = (y - GT) / 119; rect(g, GL, y, GR - GL, 1, u < 0.35 ? '#241058' : u < 0.7 ? '#2e1670' : '#341a7a'); }
  for (let x = GL; x < GR; x += 1) { const h = 10 + Math.round(Math.sin(x / 7) * 4 + Math.sin(x / 2.7) * 2); rect(g, x, GT + 119 - 36 - h, 1, h, '#3d2290'); }
  for (let k = 0; k < 40; k++) { const x = GL + 4 + (k * 37) % (GR - GL - 8), y = GT + 8 + (k * 53) % 84; px(g, x, y, k % 6 ? '#5a46b0' : '#ffe58a'); } for (const [x, y] of [[45, 80], [118, 70], [132, 108], [72, 96], [26, 100]]) sparkle(g, x, y, '#8a7ae0', false);
  for (const tx of [GL + 7, GR - 9]) { rect(g, tx - 1, GT + 14, 4, 70, OL); rect(g, tx, GT + 15, 2, 68, CREAM); g.globalAlpha = 0.18; rect(g, tx - 4, GT + 14, 10, 70, '#ffe58a'); g.globalAlpha = 1; }
  rect(g, GL, GT, GR - GL, 3, '#3a3a6a'); rect(g, GL + 3, RAIL - 3, GR - GL - 6, 6, OL); rect(g, GL + 4, RAIL - 2, GR - GL - 8, 4, '#aab4c8'); rect(g, GL + 4, RAIL - 2, GR - GL - 8, 1, '#ffffff'); rect(g, GL + 4, RAIL + 1, GR - GL - 8, 1, '#6a728a');
  for (let k = 0; k < 14; k++) px(g, GL + 8 + k * 10, RAIL, '#8a92a8');
  for (let y = GT + 3; y < GT + 60; y++) { const x0 = GL + 20 + (y - GT) * 0.7; rect(g, x0, y, 5, 1, '#ffffff10'); rect(g, x0 + 9, y, 2, 1, '#ffffff0c'); } for (let y = GT + 3; y < GT + 50; y++) { const x0 = GR - 36 - (y - GT) * 0.6; rect(g, x0, y, 4, 1, '#ffffff0c'); }
  // the glossy floor shelf and a dim reflection band
  rect(g, GL, FLOOR + 2, GR - GL, 3, '#6a58b8'); rect(g, GL, FLOOR + 2, GR - GL, 1, '#a898f0'); rect(g, GL, FLOOR + 5, GR - GL, 13, '#2a1668'); rect(g, GL, FLOOR + 5, GR - GL, 1, '#3a2290'); for (let y = FLOOR + 7; y < FLOOR + 17; y += 3) rect(g, GL, y, GR - GL, 1, '#341c80');
  rect(g, GL, FLOOR + 18, GR - GL, 14, '#1f1052');
  // the prize chute: a dark opening with a hazard-striped frame, below the floor at the left
  rect(g, GL, FLOOR + 6, 40, 27, OL); for (let k = 0; k < 13; k++) { rect(g, GL + 1 + k * 3, FLOOR + 7, 3, 2, k % 2 ? '#ffd24d' : '#ee3fa6'); } for (let k = 0; k < 9; k++) { rect(g, GL + 1, FLOOR + 9 + k * 3, 2, 3, k % 2 ? '#ffd24d' : '#ee3fa6'); rect(g, GL + 37, FLOOR + 9 + k * 3, 2, 3, k % 2 ? '#ee3fa6' : '#ffd24d'); }
  rect(g, GL + 3, FLOOR + 9, 34, 23, '#0a0422'); rect(g, GL + 3, FLOOR + 9, 34, 4, '#140a3a'); rect(g, GL + 3, FLOOR + 29, 34, 3, '#2a1668');
  rect(g, GL - 1, FLOOR + 33, GR - GL + 2, 4, GOLD); rect(g, GL - 1, FLOOR + 33, GR - GL + 2, 1, GOLD_LT); rect(g, GL - 1, FLOOR + 36, GR - GL + 2, 1, GOLD_DK);
  // the raised control panel: gold-rimmed pink bar, an LED display with the 60 (the joystick and the red button are drawn live on top)
  rect(g, 27, 181, 126, 22, OL); rect(g, 28, 182, 124, 20, GOLD); rect(g, 29, 183, 122, 18, PINK); rect(g, 29, 183, 122, 2, PINK_LT); rect(g, 29, 199, 122, 2, PINK_DK); for (const rx of [33, 147]) { disc(g, rx, 187, 1.5, GOLD_LT); disc(g, rx, 197, 1.5, GOLD_LT); }
  rect(g, 36, 186, 20, 12, PLUM_DK); rect(g, 37, 187, 18, 10, PLUM); rect(g, 124, 186, 14, 12, PLUM_DK);
  rect(g, 77, 184, 36, 16, OL); rect(g, 78, 185, 34, 14, GOLD); rect(g, 79, 186, 32, 12, '#0a0422'); rect(g, 79, 186, 32, 1, '#241058'); disc(g, 85, 192, 3, GOLD_DK); disc(g, 85, 192, 2, GOLD_LT); rect(g, 84, 189, 2, 6, GOLD); words(g, '60', 100, 189, '#ffc23a', 'center', 1);
  // the lower body: vented pink panels, a starry centre panel and gold-starred side panels
  rect(g, 11, 206, 158, 22, OL); rect(g, 12, 207, 156, 20, PINK_LT); rect(g, 13, 208, 154, 18, PINK); rect(g, 13, 208, 154, 2, '#ffb3e6');
  for (const vx of [38, 107]) { rect(g, vx, 211, 36, 13, PINK_DK); rect(g, vx + 1, 212, 34, 11, PLUM_DK); for (let k = 0; k < 4; k++) rect(g, vx + 5, 214 + k * 3, 26, 1, PINK_LT); }
  rect(g, 76, 209, 28, 17, OL); rect(g, 77, 210, 26, 15, PLUM_DK); rect(g, 78, 211, 24, 13, PLUM); sparkle(g, 90, 217, CREAM, true); sparkle(g, 82, 213, GOLD_LT, false); sparkle(g, 98, 221, GOLD_LT, false);
  for (const sx of [14, 156]) { rect(g, sx, 209, 10, 16, PLUM_DK); rect(g, sx + 1, 210, 8, 14, PLUM); sparkle(g, sx + 5, 214, GOLD_LT, false); px(g, sx + 5, 220, GOLD_LT); px(g, sx + 4, 220, GOLD_LT); px(g, sx + 6, 220, GOLD_LT); }
  rect(g, 9, 228, 162, 5, GOLD_DK); rect(g, 9, 228, 162, 4, GOLD); rect(g, 9, 228, 162, 1, GOLD_LT);
  for (const fx of [14, 154]) { rect(g, fx, 233, 12, 6, OL); rect(g, fx + 1, 233, 10, 4, '#2a2040'); }
}

// ---- panel ----
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
// o = {api(action, args) -> Promise, day() -> number, reduced, sfx(kind), onResult(res), onClose}
function open(box, o = {}) {
  // G13 approved still (owner 2026-12-09): the cabinet is the still's plate (game-art/claw.png: 184 x 250 units drawn at 0.96 game px per
  // unit, 1.7 in from the left). In this window the glass, rail, floor, chute and prize row are measured from it; the tested helpers keep their own.
  const plate = new Image(); plate.src = 'game-art/claw.png'; const U = u => 1.7 + 0.96 * u, V = v => 0.96 * v;
  const GL = 28, GR = 152, GT = 59.5, RAIL = 65, FLOOR = 149.4, CHUTE_X = 46, clampX = x => Math.max(GL + 9, Math.min(GR - 9, x)), onPlate = () => plate.complete && plate.naturalWidth > 0;
  const cv = el('canvas', 'mini-canvas'), g = setup(cv), base = document.createElement('canvas'); base.width = AW * BS; base.height = AH * BS; { const bg = base.getContext('2d'); bg.imageSmoothingEnabled = false; bg.setTransform(BS, 0, 0, BS, 0, 0); drawCabinet(bg); }
  const head = el('div', 'ld-head'), status = el('p', 'ld-line'), foot = el('div', 'mini-bar'), pill = label => { const p = el('div', 'ld-player'), sc = el('span', 'ld-score', '–'); p.append(el('b', '', label), sc); return {p, sc}; };
  const coinP = pill('Coins'), triesP = pill('Tries today'); head.append(coinP.p, triesP.p);
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Prize Claw machine. Move the claw with the arrow keys and press space to drop it.'); status.setAttribute('aria-live', 'polite');
  const dropBtn = el('button', 'mini-go', 'Drop the claw · 60 ●'); dropBtn.type = 'button'; foot.append(dropBtn);
  foot.append(el('p', 'mini-safe', 'Grip odds: ' + Object.keys(GRIP).map(r => `${cap(r)} ${GRIP[r]}%`).join(' · ') + '. A prize is guaranteed by the 8th try.'));
  const prizes = layout(((root.BlipShop && root.BlipShop.clawPrizes(o.day ? o.day() : 0)) || []).map(e => ({id: e.id, name: e.name, rarity: e.rarity})));
  prizes.forEach(p => { p.x = U(47) + (p.x - PILE_L) * (U(140) - U(47)) / (PILE_R - PILE_L); p.y = FLOOR; });
  const st = {coins: null, tries: null, pity: 8, state: 'loading', owned: new Set()}, claw = {x: 90, y: RAIL + 10, open: 1, carry: null}; let raf = 0, stopped = false, last = 0, anim = null, pending = null, reveal = null, keys = {left: false, right: false}, mouseX = null;
  const say = t => { if (status.textContent !== t) status.textContent = t; };
  const paintPills = () => { coinP.sc.textContent = st.coins == null ? '–' : String(st.coins); triesP.sc.textContent = st.tries == null ? '–' : String(st.tries); };
  const take = v => { if (!v) return; if (v.signedOut) { st.state = 'signedout'; return; } if (v.notReady) { st.state = 'notready'; return; } st.state = 'ready'; if (Number.isFinite(+v.coins)) st.coins = +v.coins; if (Number.isFinite(+v.tries_left)) st.tries = +v.tries_left; if (Number.isFinite(+v.pity_in)) st.pity = +v.pity_in; if (Array.isArray(v.prizes)) st.owned = new Set(v.prizes.map(String)); paintPills(); };
  Promise.resolve(o.api('arcade-state', {})).then(take).catch(() => { st.state = 'error'; }).then(() => { say(st.state === 'ready' ? 'Line the claw up over a prize, then drop it.' : st.state === 'signedout' ? 'Sign in to Blip Online to play the claw.' : st.state === 'notready' ? 'The claw is still being set up. It opens soon.' : 'The claw can’t reach Blip Online right now.'); dropBtn.disabled = st.state !== 'ready'; });
  dropBtn.disabled = true;
  const aim = () => nearest(prizes, claw.x);
  const swapFor = id => { const f = root.BlipShop && root.BlipShop.find(id); return f ? {id, name: f.name, rarity: f.variant.rarity} : {}; };
  function drop() {
    if (anim || reveal || st.state !== 'ready') return; const k = aim(); if (k < 0) { say('Line the claw up with a prize first.'); o.sfx && o.sfx('nope'); return; }
    if (st.coins != null && st.coins < 60) { say('You need 60 coins for a try. Earn more from games and focus time.'); return; } if (st.tries === 0) { say('That’s 10 tries today. The claw rests until tomorrow.'); return; }
    const p = prizes[k]; claw.x = p.x; anim = {phase: 'down', t: 0, k}; dropBtn.disabled = true;
    pending = Promise.resolve(o.api('arcade-crane', {target: p.id})).then(v => (v && v.notReady) ? {error: 'The claw is still being set up.'} : v).catch(e => ({error: String((e && e.message) || e).replace(/^.*?:\s*/, '')})).then(v => { if (anim) anim.answer = v; return v; });
    say(`Going for the ${p.name} (${oddsText(p.rarity)} grip)…`); o.sfx && o.sfx('drop');
  }
  const dur = ms => o.reduced ? ms * 0.35 : ms;
  function step(dt) {
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (!anim && !reveal) { if (dir) { claw.x = clampX(claw.x + dir * 56 * dt); mouseX = null; } else if (mouseX != null) claw.x = clampX(claw.x + Math.max(-76 * dt, Math.min(76 * dt, mouseX - claw.x))); claw.y = RAIL + 10; claw.open = 1; return; }
    if (!anim) return; anim.t += dt * 1000; const p = prizes[anim.k], bottom = p.y - (onPlate() ? 24 : 33), top = RAIL + 10;
    if (anim.phase === 'down') { claw.y = top + (bottom - top) * Math.min(1, anim.t / dur(850)); if (anim.t >= dur(850)) { anim.phase = 'wait'; anim.t = 0; } }
    else if (anim.phase === 'wait') { claw.y = bottom; const a = anim.answer; if (a) { anim.res = a; if (a.error) { anim.phase = 'up'; anim.t = 0; } else { take(a); anim.phase = 'close'; anim.t = 0; } } }
    else if (anim.phase === 'close') { claw.open = 1 - Math.min(1, anim.t / dur(330)); if (anim.t >= dur(330)) { anim.phase = 'lift'; anim.t = 0; claw.carry = anim.res.won ? {...p, ...swapFor(anim.res.item_id)} : p; p.taken = true; } }
    else if (anim.phase === 'lift') { const u = Math.min(1, anim.t / dur(1000)), won = anim.res.won, stop = won ? 1 : 0.45; claw.y = bottom + (top - bottom) * Math.min(u, stop);
      if (!won && u >= stop) { anim.phase = 'slip'; anim.t = 0; claw.carry = null; claw.open = 1; anim.fallY = claw.y + 30; anim.vy = 0; o.sfx && o.sfx('slip'); } else if (u >= 1) { anim.phase = 'carry'; anim.t = 0; anim.fromX = claw.x; } }
    else if (anim.phase === 'slip') { anim.vy += 360 * dt; anim.fallY += anim.vy * dt; if (anim.fallY >= p.y) { anim.fallY = p.y; if (anim.vy > 50 && !anim.bounced) { anim.vy *= -0.3; anim.bounced = 1; } else { p.taken = false; anim.phase = 'up'; anim.t = 0; } } }
    else if (anim.phase === 'up') { claw.y += (top - claw.y) * Math.min(1, dt * 7); if (anim.t >= dur(550)) finish(); }
    else if (anim.phase === 'carry') { const u = Math.min(1, anim.t / dur(900)); claw.x = anim.fromX + (CHUTE_X - anim.fromX) * u; if (u >= 1) { anim.phase = 'release'; anim.t = 0; claw.open = 1; anim.fallY = claw.y + 32; anim.vy = 0; o.sfx && o.sfx('release'); } }
    else if (anim.phase === 'release') { anim.vy += 380 * dt; anim.fallY += anim.vy * dt; if (anim.fallY >= FLOOR + 26) finish(); }
  }
  function finish() {
    const res = anim && anim.res; anim = null; claw.carry = null; for (const p of prizes) p.taken = false; dropBtn.disabled = st.state !== 'ready';
    if (!res || res.error) { say(res && res.error ? res.error : 'Something went wrong. You weren’t charged.'); return; }
    o.onResult && o.onResult(res); o.sfx && o.sfx(res.won ? (res.rarity === 'legendary' ? 'jackpot' : 'win') : 'lose');
    if (res.won) { const f = root.BlipShop && root.BlipShop.find(res.item_id); say(res.duplicate ? `Already yours: the ${f ? f.name : 'prize'} turned into ${res.refund} coins.` : `You won the ${f ? f.name : 'prize'}!`); reveal = {res, p: {id: res.item_id, name: f ? f.name : 'Prize', rarity: res.rarity}, t: 0}; }
    else { say(st.pity <= 1 ? 'No grip this time. The next try is guaranteed!' : `No grip this time. A prize is guaranteed in ${st.pity} tries.`); reveal = {res, p: null, t: 0}; }
  }
  function paint(now) {
    if (onPlate()) { rect(g, 0, 0, AW, AH, '#180c3a'); g.drawImage(plate, U(0), 0, 184 * 0.96, 250 * 0.96);
      for (let k = 0; k < 9; k++) if (Math.floor(now / 380 + k) % 2) disc(g, U(36 + k * 14), V(48.6), 1.4, '#ffffff');
      const me = root.blipMe && root.blipMe(); if (me) { g.save(); g.beginPath(); g.rect(0, 0, AW, V(26.4)); g.clip(); const w = V(19), h = w * me.height / me.width; g.drawImage(me, U(48) - w / 2, V(30) - h, w, h); g.restore(); }
      words(g, '60', U(101.5), V(196.2) - 2.5, '#fdd94a', 'center', 0.72); }
    else { g.drawImage(base, 0, 0, AW, AH);
    // the marquee bulbs chase and the stars twinkle
    for (let k = 0; k < 10; k++) { if (Math.floor(now / 380 + k) % 2) { const bx = 33 + k * 12.7; disc(g, bx, 41, 2, '#ffffff'); } } }
    const aimK = (!anim && !reveal) ? aim() : (anim ? anim.k : -1);
    // dim reflections of the prizes on the glossy floor, then the prizes
    const pk = onPlate() ? 0.6 : 1;
    if (pk === 1) { g.globalAlpha = 0.16; prizes.forEach(p => { if (!p.taken) { g.save(); g.translate(0, FLOOR * 2 + 7); g.scale(1, -0.35); drawPrize(g, p, p.x, 0, now, 1, false); g.restore(); } }); g.globalAlpha = 1; }
    prizes.forEach((p, k) => { if (p.taken) return; if (k === aimK) { const c = RAR[p.rarity], hw = Math.round(11 * pk), ty = p.y - Math.round(31 * pk); rect(g, p.x - hw, ty, hw * 2 + 1, 1, c); rect(g, p.x - hw, ty, 1, 5, c); rect(g, p.x + hw, ty, 1, 5, c); } drawPrize(g, p, p.x, p.y, now, pk); });
    if (anim && anim.phase === 'slip') drawPrize(g, prizes[anim.k], prizes[anim.k].x, anim.fallY, now, pk);
    if (anim && anim.phase === 'release' && claw.carry) drawPrize(g, claw.carry, claw.x, anim.fallY, now, pk, false);
    // the carriage on the rail, a coiled cable beside the shaft, and the grey three-prong claw with a pink jointed head
    const cx = Math.round(claw.x), cy = Math.round(claw.y);
    rect(g, cx - 7, RAIL - 4, 15, 9, OL); rect(g, cx - 6, RAIL - 3, 13, 7, PINK); rect(g, cx - 6, RAIL - 3, 13, 2, PINK_LT); rect(g, cx - 4, RAIL + 2, 9, 1, PINK_DK); px(g, cx - 5, RAIL - 1, '#c9d3e6'); px(g, cx + 5, RAIL - 1, '#c9d3e6');
    rect(g, cx - 2, RAIL + 4, 5, cy - RAIL - 4, OL); rect(g, cx - 1, RAIL + 4, 3, cy - RAIL - 4, '#9aa8c4'); rect(g, cx - 1, RAIL + 4, 1, cy - RAIL - 4, '#e6edf7');
    for (let y = RAIL + 6; y < cy - 2; y += 3) { px(g, cx + 4, y, '#150d30'); px(g, cx + 5, y + 1, '#2a1a50'); px(g, cx + 4, y + 2, '#150d30'); }
    const op = Math.round(claw.open * 7 + 2); rect(g, cx - 6, cy - 4, 13, 9, OL); rect(g, cx - 5, cy - 3, 11, 7, PINK); rect(g, cx - 5, cy - 3, 11, 2, PINK_LT); rect(g, cx - 5, cy + 2, 11, 1, PINK_DK); rect(g, cx - 3, cy - 6, 7, 3, '#9aa8c4'); px(g, cx - 4, cy, '#c9d3e6'); px(g, cx + 4, cy, '#c9d3e6');
    for (const sg of [-1, 1]) { const jx = cx + sg * op, tx = cx + sg * (op + 1); line(g, cx + sg * 3, cy + 5, jx, cy + 12, OL, 4); line(g, jx, cy + 12, tx - sg * 3, cy + 20, OL, 4); line(g, cx + sg * 3, cy + 5, jx, cy + 12, '#c9d3e6', 2); line(g, jx, cy + 12, tx - sg * 3, cy + 20, '#e6edf7', 2); px(g, jx, cy + 12, '#ff8fd8'); }
    rect(g, cx - 1, cy + 5, 3, 13, OL); rect(g, cx, cy + 5, 1, 13, '#9aa8c4');
    if (claw.carry && anim && anim.phase !== 'release') drawPrize(g, claw.carry, claw.x, claw.y + (pk === 1 ? 33 : 24), now, pk, false);
    // the joystick lever and the red button react to input
    if (!onPlate()) { const jx2 = 66 + (keys.right ? 3 : 0) - (keys.left ? 3 : 0); disc(g, 66, 195, 7, OL); disc(g, 66, 195, 6, '#2a2040'); disc(g, 66, 195, 4, GOLD); rect(g, 65, 186, 3, 9, '#c9d3e6'); disc(g, jx2, 184, 6, OL); disc(g, jx2, 184, 5, '#ee3a4a'); rect(g, jx2 - 3, 181, 3, 2, '#ffb0b8');
    disc(g, 126, 192, 10, OL); disc(g, 126, 192, 9, GOLD); disc(g, 126, 192, 7, anim ? '#7a1a2a' : '#ee3a4a'); rect(g, 123, 188, 4, 2, '#ffb0b8'); }
    if (st.state !== 'ready' && st.state !== 'loading') { rect(g, GL, GT + 3, GR - GL, 116, '#0a0422cc'); words(g, st.state === 'notready' ? 'coming soon' : st.state === 'signedout' ? 'sign in to play' : 'offline', AW / 2, 104, '#ffe58a', 'center', 2); }
    if (reveal) { rect(g, GL, GT + 3, GR - GL, 116, '#0a0422e8'); const r = reveal.res;
      if (r.won) { const col = RAR[reveal.p.rarity]; rect(g, GL + 20, 80, GR - GL - 40, 50, col + '33'); rect(g, GL + 20, 80, GR - GL - 40, 1, col); rect(g, GL + 20, 129, GR - GL - 40, 1, col); drawPrize(g, reveal.p, AW / 2, 124, now, 2, true); words(g, r.duplicate ? 'already yours' : 'you won!', AW / 2, 64, '#ffe58a', 'center', 2); words(g, reveal.p.name, AW / 2, 137, '#ffffff'); words(g, cap(reveal.p.rarity), AW / 2, 147, col); words(g, r.duplicate ? `+${r.refund} coins back` : 'in your Decorate menu', AW / 2, 157, '#bff9ff'); words(g, 'click to continue', AW / 2, 167, '#8a7ac0'); }
      else { words(g, 'no grip', AW / 2, 96, '#ffffff', 'center', 2); words(g, st.pity <= 1 ? 'next try is guaranteed' : `guaranteed in ${st.pity} tries`, AW / 2, 122, '#ffe58a'); } }
  }
  function frame(now) { if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; step(dt);
    if (st.state === 'ready' && !anim && !reveal) { const k = aim(), p = prizes[k]; say(k >= 0 ? `Aiming at the ${p.name}: ${cap(p.rarity)}, ${oddsText(p.rarity)} grip. Press space to drop.` : 'Line the claw up over a prize, then drop it.'); }
    if (reveal && !reveal.res.won) { if (reveal.t0 === undefined) reveal.t0 = now; else if (now - reveal.t0 > 1500) reveal = null; } /* a miss clears itself; a win waits for a click */
    paint(now); }
  const onKey = (e, on) => { const c = e.code; if (c === 'ArrowLeft' || c === 'KeyA') keys.left = on; else if (c === 'ArrowRight' || c === 'KeyD') keys.right = on; else if (on && (c === 'Space' || c === 'Enter')) { if (reveal) reveal = null; else drop(); } else return; e.preventDefault(); };
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mouseX = (e.clientX - r.left) / r.width * AW; }); cv.addEventListener('pointerleave', () => { mouseX = null; });
  cv.addEventListener('pointerdown', e => { if (reveal) { reveal = null; return; } const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * AW, y = (e.clientY - r.top) / r.height * AH; if (x > 112 && x < 142 && y > 178 && y < 206) drop(); else if (!anim) mouseX = x; });
  dropBtn.onclick = () => drop();
  box.replaceChildren(head, status, cv, foot); say('Loading the machine…'); raf = requestAnimationFrame(frame); setTimeout(() => cv.focus(), 0);
  return {stop() { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); }};
}

const api = {open, layout, nearest, oddsText, clampX, GRIP, RAR, rules: {AW, AH, GL, GR, FLOOR, CHUTE_X, PILE_L, PILE_R, TOL}};
root.BlipClaw = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
