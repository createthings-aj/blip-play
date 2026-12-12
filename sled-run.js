// Sled Run (Frostfall, the Sledding Hill). STILL for the owner, 2026-12-10: one frame of the race, drawn by the same code the game
// will use. You ride down the screen toward the camera, steering between pines, rocks and slalom gates; ramps throw you in the air;
// snowflakes are the pickups. Friends race side by side (up to 4). Things are told apart by shape: pines are stacked triangles,
// rocks are round with snow caps, ramps carry chevrons, snowflakes have six arms, gates are poles with triangle pennants.
(function (root) {
'use strict';
const AW = 960, AH = 600;
const C = { snow: '#f6f8ff', snow2: '#e6edfa', shadow: '#c9d5ee', shadowD: '#a9b9de', ink: '#180c3a', pine: '#2f6656', pineD: '#1f3d3a', pineL: '#3f8270', bark: '#5e3220',
  rock: '#8d8aa3', rockD: '#5f5b78', wood: '#8a4f2e', woodL: '#c98a55', woodD: '#5e3220', red: '#d2414f', redD: '#9c2c3e', cream: '#fff4e3', pink: '#ff7ac8', gold: '#ffe58a', plum: '#2a1630', plumL: '#4d3496' };
const SLEDS = ['#d2414f', '#3d6fd8', '#2fa866', '#f4c534'];
const rng = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

function drawFrame(g, st, t) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const circ = (x, y, rad, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
  const ell = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const tri = (ax, ay, bx, by, cx, cy, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.closePath(); g.fill(); };
  const scroll = st.scroll;
  // ---- the slope: snow, groomed corduroy, old sled tracks, blue shadow streaks ----
  r(0, 0, AW, AH, C.snow);
  for (let y = -((scroll * 1) % 14); y < AH; y += 14) r(150, y, AW - 300, 2, '#eef2fc');
  g.strokeStyle = C.shadow; g.lineWidth = 2;
  for (const [x0, a, f] of [[300, 40, .011], [520, 60, .008], [690, 30, .014]]) for (const dx of [0, 14]) { g.beginPath(); for (let y = 0; y <= AH; y += 8) { const x = x0 + dx + Math.sin((y + scroll) * f) * a; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  // sled ruts: two grooves behind every rider
  g.lineWidth = 3; g.strokeStyle = '#c5d2ee';
  for (const q of st.racers) if (q.trail && q.trail.length > 1) for (const off of [-17, 17]) { g.beginPath(); q.trail.forEach(([x, y], k) => { const yy = y - scroll; k ? g.lineTo(x + off, yy) : g.moveTo(x + off, yy); }); g.stroke(); }
  // forest edges with snow banks
  for (const side of [0, 1]) {
    const x0 = side ? AW - 150 : 0; r(x0, 0, 150, AH, '#dfe7f6');
    g.fillStyle = C.snow; g.beginPath(); const edge = side ? AW - 150 : 150; g.moveTo(edge, 0); for (let y = 0; y <= AH; y += 20) g.lineTo(edge + (side ? 1 : -1) * (10 + Math.sin((y + scroll) * .03) * 8), y); g.lineTo(edge, AH); g.closePath(); g.fill();
    // safety fence: posts with a rope, so the edge reads by shape
    for (let y = -((scroll) % 60); y < AH; y += 60) { const x = side ? AW - 156 : 150; r(x - 2, y, 6, 26, C.ink); r(x - 1, y + 1, 4, 24, C.woodL); r(x - 1, y + 4, 4, 4, C.red); }
  }
  // ---- things on the slope, sorted by y so nearer ones draw on top ----
  const items = st.items.map(o => ({ ...o, sy: o.y - scroll })).filter(o => o.sy > -120 && o.sy < AH + 60);
  for (const o of [...items, ...st.racers.map(q => ({ ...q, k: 'racer', sy: q.y }))].sort((a, b) => a.sy - b.sy)) {
    const x = o.x, y = o.sy;
    if (o.k === 'pine') { const s = o.s || 1; ell(x + 10 * s, y + 4, 34 * s, 10 * s, '#a9b9de66'); r(x - 4 * s, y - 14 * s, 8 * s, 16 * s, C.bark);
      for (let k = 0; k < 3; k++) { const by = y - 10 * s - k * 22 * s, hw = (34 - k * 8) * s, hh = 34 * s; tri(x - hw - 3, by + 3, x, by - hh - 3, x + hw + 3, by + 3, C.pineD); tri(x - hw, by, x, by - hh, x + hw, by, C.pine); tri(x - hw * .2, by - hh * .3, x, by - hh, x - hw * .85, by, C.pineL);
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - hw * .55, by - hh * .45); g.lineTo(x, by - hh); g.lineTo(x + hw * .5, by - hh * .5); g.lineTo(x + hw * .2, by - hh * .38); g.lineTo(x, by - hh * .52); g.lineTo(x - hw * .25, by - hh * .36); g.closePath(); g.fill(); } }
    else if (o.k === 'rock') { ell(x + 6, y + 6, 30, 9, '#a9b9de66'); ell(x, y - 8, 30, 20, C.ink); ell(x, y - 9, 27, 17, C.rock); ell(x + 7, y - 4, 18, 10, C.rockD); ell(x - 5, y - 18, 20, 8, '#fff'); r(x - 14, y - 16, 6, 3, C.snow2); }
    else if (o.k === 'ramp') { // a wooden kicker, the lip toward the bottom; chevrons point the way
      ell(x, y + 18, 66, 12, '#a9b9de88'); g.fillStyle = C.ink; g.beginPath(); g.moveTo(x - 62, y - 40); g.lineTo(x + 62, y - 40); g.lineTo(x + 66, y + 14); g.lineTo(x - 66, y + 14); g.closePath(); g.fill();
      g.fillStyle = C.wood; g.beginPath(); g.moveTo(x - 58, y - 37); g.lineTo(x + 58, y - 37); g.lineTo(x + 62, y + 6); g.lineTo(x - 62, y + 6); g.closePath(); g.fill();
      for (let k = 0; k < 5; k++) r(x - 58 + k * 1, y - 30 + k * 8, 116 + k * 2, 2, C.woodD);
      r(x - 66, y + 6, 132, 8, C.woodD); r(x - 62, y - 40, 124, 5, '#fff');
      for (const dx of [-28, 0, 28]) for (const dy of [-26, -10]) { g.strokeStyle = C.cream; g.lineWidth = 5; g.beginPath(); g.moveTo(x + dx - 9, y + dy - 5); g.lineTo(x + dx, y + dy + 4); g.lineTo(x + dx + 9, y + dy - 5); g.stroke(); } }
    else if (o.k === 'gate') { // two poles with pennants; ride between them for a bonus
      for (const s of [-1, 1]) { const px = x + s * o.w / 2; ell(px + 4, y + 3, 10, 4, '#a9b9de88'); r(px - 3, y - 64, 6, 66, C.ink); r(px - 2, y - 63, 4, 64, s < 0 ? C.red : C.plumL);
        const dir = -s; tri(px, y - 64, px + dir * 30, y - 53, px, y - 42, C.ink); tri(px + dir * 2, y - 61, px + dir * 25, y - 53, px + dir * 2, y - 45, s < 0 ? C.red : C.plumL); }
      g.setLineDash([6, 6]); g.strokeStyle = '#a9b9de'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - o.w / 2, y); g.lineTo(x + o.w / 2, y); g.stroke(); g.setLineDash([]); }
    else if (o.k === 'flake') { const tw = Math.sin(t / 250 + o.x) * .2 + 1; circ(x, y - 20, 22 * tw, '#ffe58a30'); g.save(); g.translate(x, y - 20); g.rotate(t / 1500 + o.x);
      for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); r(-3, -15, 6, 15, C.ink); }
      for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); r(-1.5, -13, 3, 13, '#fff'); r(-6, -10, 3, 3, '#fff'); r(3, -10, 3, 3, '#fff'); } circ(0, 0, 4, C.gold); g.restore(); }
    else if (o.k === 'racer') sled(g, o, t, r, ell, circ);
    else if (o.k === 'finish' || o.k === 'start') { // a checkered band across the run between two posts with a banner
      const x0 = 160, x1 = AW - 160; for (let k = 0; k < 2; k++) for (let c = 0; c < (x1 - x0) / 16; c++) r(x0 + c * 16, y - 16 + k * 8, 16, 8, (c + k) % 2 ? C.ink : '#fff');
      if (o.k === 'finish') for (const px of [x0 - 6, x1 - 6]) { r(px, y - 110, 12, 110, C.ink); r(px + 2, y - 108, 8, 106, C.red); }
      if (o.k === 'finish') { r(x0, y - 112, x1 - x0, 34, C.ink); r(x0 + 3, y - 109, x1 - x0 - 6, 28, C.plum); g.font = '900 18px -apple-system,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.gold; g.fillText('FINISH', AW / 2, y - 96); } }
  }
  // snow spray: little puffs kicked up by carving, ramps and crashes
  if (st.spray) for (const p of st.spray) { const a = p.life / p.max; g.globalAlpha = Math.min(1, a * 1.6); circ(p.x, p.y - scroll - (p.z || 0), p.r * (0.5 + a * 0.5), '#ffffff'); g.globalAlpha = 1; circ(p.x, p.y - scroll - (p.z || 0), p.r * .35 * a, '#dbe4f5'); }
  else { const me = st.racers.find(q => q.me); for (let k = 0; k < 18; k++) { const a = (k * 2.4 + t / 90) % 1, dx = Math.sin(k * 7.3) * 26 * a, dy = -a * 60; circ(me.x + dx + me.lean * -30 * a, me.y - 6 + dy, 5 * (1 - a) + 1.5, '#ffffff'); } }
  if (st.pops) for (const p of st.pops) { const a = 1 - p.age / 0.9; g.globalAlpha = Math.max(0, a); g.font = '900 20px -apple-system,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.fillText(p.text, p.x + 2, p.y - scroll - p.age * 50 + 2); g.fillStyle = C.gold; g.fillText(p.text, p.x, p.y - scroll - p.age * 50); g.globalAlpha = 1; }
  // ---- HUD ----
  // hill progress: start to finish, a face for each racer
  const hx = 190, hw = AW - 380, hy = 24;
  r(hx - 4, hy - 4, hw + 8, 20, C.ink); r(hx, hy, hw, 12, '#4d3496'); r(hx, hy, hw * st.progress[0], 12, '#7fd6f2');
  for (let k = 0; k < 9; k++) r(hx + (k + 1) * hw / 10 - 1, hy + 2, 2, 8, '#694db1');
  { const fx = hx + hw + 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) r(fx + x * 6, hy - 6 + y * 6, 6, 6, (x + y) % 2 ? '#fff' : C.ink); }
  st.racers.forEach((q, i) => { const x = hx + hw * st.progress[i], y = hy + 6; circ(x, y, q.me ? 15 : 12, C.ink); circ(x, y, q.me ? 12 : 9.5, SLEDS[i]); const c = q.img; if (c) { const s = (q.me ? 22 : 17) / c.width; g.drawImage(c, x - c.width * s / 2, y - c.height * s * .62, c.width * s, c.height * s); } if (q.me) { g.strokeStyle = C.gold; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); } });
  // place, time and snowflakes on plum plates with room around the words
  const plate = (x, y, w, h) => { r(x - 3, y - 3, w + 6, h + 6, C.ink); r(x, y, w, h, C.plum); r(x, y, w, 3, '#4d3496'); };
  const text = (s, x, y, size, c, align = 'left', weight = 800) => { g.font = `${weight} ${size}px -apple-system,system-ui,sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.fillText(s, x + 2, y + 2); g.fillStyle = c; g.fillText(s, x, y); };
  plate(16, 16, 128, 70); text(st.place[0], 30, 50, 44, C.gold); text(st.place[1], 30 + g.measureText(st.place[0]).width + 2, 40, 20, C.gold); text(`of ${st.racers.length}`, 128, 66, 14, '#c9b8f0', 'right', 700);
  plate(AW - 144, 16, 128, 30); text(st.time, AW - 30, 30, 18, C.cream, 'right');
  plate(AW - 144, 56, 128, 30); { g.save(); g.translate(AW - 124, 70); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.fillStyle = '#fff'; g.fillRect(-1.5, -9, 3, 9); } g.restore(); } text(`× ${st.flakes}`, AW - 30, 70, 18, C.cream, 'right');
  // the tuck/boost meter along the bottom
  if (st.count != null && st.count > 0) { const n = Math.ceil(st.count), f = st.count % 1; g.globalAlpha = Math.min(1, f * 3); text(String(n), AW / 2, AH * .55, 120 + (1 - f) * 30, C.gold, 'center', 900); g.globalAlpha = 1; }
  else if (st.count != null && st.count > -0.8) { g.globalAlpha = Math.min(1, (st.count + 0.8) * 2); text('GO!', AW / 2, AH * .55, 110, C.pink, 'center', 900); g.globalAlpha = 1; }
  plate(AW / 2 - 150, AH - 40, 300, 22); r(AW / 2 - 146, AH - 36, 292 * st.boost, 14, C.pink); r(AW / 2 - 146, AH - 36, 292 * st.boost, 4, '#ffb8e3'); g.font = '900 13px -apple-system,system-ui,sans-serif'; g.textAlign = 'right'; g.fillStyle = C.ink; g.fillText('TUCK', AW / 2 - 164, AH - 28);
}
// a sled seen from the front, the rider sitting on it, a name tag above; in the air it rides higher with its shadow left on the snow
function sled(g, q, t, r, ell, circ) {
  const x = q.x, y = q.y, air = q.air || 0, s = q.me ? 1.15 : 1, col = SLEDS[q.i], lean = q.lean || 0;
  ell(x, y + 10, 40 * s * (1 - air * .004), 10 * s, '#7f8fc066');
  g.save(); g.translate(x, y - air); g.rotate(lean * .3 + (q.rot || 0)); const sq = air ? 1 + Math.min(air, 60) / 600 : 1 + (q.bob || 0); g.scale(sq, sq);
  // runners and the sled body
  r(-38 * s, 6 * s, 76 * s, 6 * s, C.ink); r(-36 * s, 7 * s, 72 * s, 3 * s, '#c4ccd8');
  g.fillStyle = C.ink; g.beginPath(); g.moveTo(-36 * s, -8 * s); g.lineTo(36 * s, -8 * s); g.lineTo(32 * s, 8 * s); g.lineTo(-32 * s, 8 * s); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.moveTo(-33 * s, -6 * s); g.lineTo(33 * s, -6 * s); g.lineTo(30 * s, 5 * s); g.lineTo(-30 * s, 5 * s); g.closePath(); g.fill();
  r(-33 * s, -6 * s, 66 * s, 3 * s, '#ffffff80'); r(-24 * s, -2 * s, 48 * s, 2 * s, '#00000030');
  // the rider: the real Blip sprite, squashed a little as if sitting, with arms gripping the sides
  const c = q.img; if (c) { const w = 64 * s, h = c.height * w / c.width; g.drawImage(c, -w / 2, -h + 4 * s, w, h * .96); }
  // the curled front of the sled in front of the rider's feet
  g.fillStyle = C.ink; g.beginPath(); g.ellipse(0, 4 * s, 30 * s, 9 * s, 0, 0, Math.PI); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(0, 3 * s, 27 * s, 7 * s, 0, 0, Math.PI); g.fill(); r(-27 * s, 2 * s, 54 * s, 2 * s, '#ffffff70');
  g.restore();
  // name tag
  const name = q.name; g.font = '800 13px -apple-system,system-ui,sans-serif'; const tw = g.measureText(name).width + 16, ty = y - air - 86 * s;
  r(x - tw / 2 - 2, ty - 11, tw + 4, 24, C.ink); r(x - tw / 2, ty - 9, tw, 20, q.me ? C.gold : C.cream); g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, x, ty);
}

// The still: one frame of a four-way race halfway down the hill.
function still(box, o = {}) {
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; cv.className = 'mini-canvas sled-canvas'; const g = cv.getContext('2d');
  const look = root.blipLook, mine = root.blipMe;
  const st = { scroll: 1200, flakes: 12, time: '0:41.6', place: ['2', 'nd'], boost: .62, progress: [.54, .58, .49, .45],
    racers: [{ i: 0, me: true, name: 'You', x: 470, y: 270, lean: -.3, img: mine && mine() }, { i: 1, name: 'Mochi', x: 650, y: 410, air: 64, lean: .2, img: look && look(3) }, { i: 2, name: 'Pip', x: 300, y: 214, lean: .1, img: look && look(5) }, { i: 3, name: 'Bean', x: 765, y: 230, lean: -.1, img: look && look(7) }],
    items: [] };
  for (const [k, x, y, s] of [['pine', 210, 1320, 1.1], ['pine', 250, 1560], ['rock', 540, 1575], ['pine', 610, 1640, .9], ['gate', 430, 1590], ['flake', 380, 1390], ['flake', 520, 1650], ['flake', 395, 1505], ['ramp', 650, 1400], ['pine', 820, 1700, 1.2], ['rock', 230, 1700], ['flake', 700, 1730], ['pine', 180, 1180, .9], ['flake', 340, 1250]])
    st.items.push({ k, x, y, s, w: k === 'gate' ? 150 : 0 });
  for (let k = 0; k < 9; k++) { st.items.push({ k: 'pine', x: 40 + (k % 3) * 30, y: 1170 + k * 82, s: .8 + (k % 2) * .25 }); st.items.push({ k: 'pine', x: AW - 50 - ((k + 1) % 3) * 30, y: 1210 + k * 80, s: .75 + ((k + 1) % 2) * .3 }); }
  let raf = 0, stopped = false; const frame = t => { if (stopped) return; drawFrame(g, st, o.reduced ? 0 : t); raf = requestAnimationFrame(frame); }; raf = requestAnimationFrame(frame);
  const hint = document.createElement('p'); hint.className = 'mini-safe sled-help'; hint.textContent = '← → steer · hold Space to tuck for speed · hit a ramp to jump · ride between the flags for a bonus';
  box.replaceChildren(cv, hint);
  return { stop() { stopped = true; cancelAnimationFrame(raf); } };
}

// ---------------- the game ----------------
// Momentum model (owner 2026-12-10: "buttery smooth motion with momentum"). Steering never snaps: your input sets where the sled
// wants to point, and a critically damped spring turns it there, so carves build and unwind smoothly. Gravity pulls you faster the
// straighter you point downhill; air drag and carving bleed speed, so wide carves cost momentum and straight lines build it. Tucking
// lowers drag but turns slower. Physics runs at a fixed 240 steps a second; the camera follows on its own spring and looks further
// ahead the faster you go.
const FINISH = 15000, LEFT = 182, RIGHT = AW - 182, G = 560, DRAG = 0.00128, TUCK_DRAG = 0.00072, ROLL = 24, CARVE = 0.55, W_TURN = 7.5, MAX_H = 1.2, AIR_G = 1100;
const BODY = { pine: 20, rock: 28 };
function course(seed = 1) {
  const R = rng(seed), items = [{ k: 'start', x: AW / 2, y: 60 }, { k: 'finish', x: AW / 2, y: FINISH }];
  const free = (x, y, d) => !items.some(o => o.k !== 'start' && o.k !== 'finish' && !o.decor && Math.abs(o.y - y) < d && Math.abs(o.x - x) < d * 1.3);
  for (let y = 520; y < FINISH - 300;) {
    const roll = R(), x = LEFT + 40 + R() * (RIGHT - LEFT - 80);
    if (roll < .36) { if (free(x, y, 90)) items.push({ k: 'pine', x, y, s: .85 + R() * .35 }); }
    else if (roll < .52) { if (free(x, y, 90)) items.push({ k: 'rock', x, y }); }
    else if (roll < .76) { const n = 3 + Math.floor(R() * 3), cx = x, sw = (R() - .5) * 160; for (let k = 0; k < n; k++) items.push({ k: 'flake', x: Math.max(LEFT + 20, Math.min(RIGHT - 20, cx + Math.sin(k / n * 3) * sw)), y: y + k * 70 }); y += n * 50; }
    else if (roll < .86) { const rx = Math.max(LEFT + 70, Math.min(RIGHT - 70, x)); if (free(rx, y, 160)) { items.push({ k: 'ramp', x: rx, y }); items.push({ k: 'flake', x: rx, y: y + 260 }); y += 120; } }
    else { const gx = Math.max(LEFT + 90, Math.min(RIGHT - 90, x)); if (free(gx, y, 120)) items.push({ k: 'gate', x: gx, y, w: 150 }); }
    y += 150 + R() * 140 - Math.min(60, y / 300); // the course tightens toward the bottom
  }
  for (let y = -200, k = 0; y < FINISH + 800; y += 78, k++) { items.push({ k: 'pine', decor: true, x: 40 + (k % 3) * 30 + R() * 10, y: y + R() * 30, s: .75 + R() * .35 }); items.push({ k: 'pine', decor: true, x: AW - 50 - ((k + 1) % 3) * 30 - R() * 10, y: y + 40 + R() * 30, s: .75 + R() * .35 }); }
  return items.sort((a, b) => a.y - b.y);
}
const rider = (i, x, name) => ({ i, x, wy: 120, v: 0, h: 0, hv: 0, air: 0, az: 0, spin: 0, safe: 0, tuck: 1, tucking: false, flakes: 0, done: null, name, trail: [], lastTrail: 0 });
// one physics step for one rider. input: {steer -1..1, tuck bool}. Returns events.
function step(q, inp, dt, items, ev = []) {
  if (q.done != null) { q.v = Math.max(0, q.v - 500 * dt); q.wy += q.v * dt; return ev; }
  const tuck = inp.tuck && q.tuck > 0.02 && !q.air;
  q.tucking = tuck; q.tuck = Math.max(0, Math.min(1, q.tuck + (tuck ? -0.32 : 0.1) * dt));
  // the steering spring (critically damped), slower while tucked or crashed
  const target = q.spin > 0 ? 0 : Math.max(-1, Math.min(1, inp.steer)) * MAX_H, w = W_TURN * (tuck ? 0.6 : 1) * (q.air ? 0.15 : 1);
  q.hv += (w * w * (target - q.h) - 2 * w * q.hv) * dt; q.h += q.hv * dt;
  // speed: gravity along the heading, drag, rolling resistance, and what carving costs
  const drag = tuck ? TUCK_DRAG : DRAG;
  if (!q.air) q.v += (G * Math.cos(q.h) - drag * q.v * q.v - ROLL - CARVE * Math.abs(q.hv) * q.v * 0.6) * dt;
  else q.v -= drag * 0.4 * q.v * q.v * dt;
  q.v = Math.max(0, q.v);
  q.x += Math.sin(q.h) * q.v * dt; q.wy += Math.cos(q.h) * q.v * dt;
  if (q.x < LEFT) { q.x = LEFT; q.h = Math.abs(q.h) * 0.35; q.hv = Math.abs(q.hv) * .3; q.v *= 0.86; ev.push({ k: 'fence', q }); }
  if (q.x > RIGHT) { q.x = RIGHT; q.h = -Math.abs(q.h) * 0.35; q.hv = -Math.abs(q.hv) * .3; q.v *= 0.86; ev.push({ k: 'fence', q }); }
  // air: a ballistic hop
  if (q.air) { q.az += q.avz * dt; q.avz -= AIR_G * dt; if (q.az <= 0) { q.az = 0; q.air = 0; q.v *= 1.04; ev.push({ k: 'land', q }); } }
  q.spin = Math.max(0, q.spin - dt); q.safe = Math.max(0, q.safe - dt);
  // what's on the snow near the rider
  for (const o of items) { if (o.decor || o.y < q.wy - 60) continue; if (o.y > q.wy + 60) break; const dx = q.x - o.x, dy = q.wy - o.y;
    if ((o.k === 'pine' || o.k === 'rock') && !q.air && !q.safe && Math.abs(dx) < BODY[o.k] + 16 && Math.abs(dy) < 16) { q.v *= 0.3; q.spin = 0.7; q.safe = 1.4; q.hv += (dx > 0 ? 9 : -9); ev.push({ k: 'crash', q, o }); }
    else if (o.k === 'ramp' && !q.air && Math.abs(dx) < 64 && dy > -10 && dy < 12 && !o['hit' + q.i]) { o['hit' + q.i] = 1; q.air = 1; q.az = 0.01; q.avz = 160 + q.v * 0.42; ev.push({ k: 'jump', q }); }
    else if (o.k === 'flake' && !o['got' + q.i] && Math.hypot(dx, dy) < 38 + (q.air ? 10 : 0)) { o['got' + q.i] = 1; q.flakes++; ev.push({ k: 'flake', q, o }); }
    else if (o.k === 'gate' && !o['gate' + q.i] && dy >= 0 && dy < 20) { o['gate' + q.i] = 1; if (Math.abs(dx) < o.w / 2 - 6) { q.flakes += 2; q.v *= 1.05; ev.push({ k: 'gate', q, o }); } } }
  if (q.wy - q.lastTrail > 14 && !q.air) { q.trail.push([q.x, q.wy]); q.lastTrail = q.wy; if (q.trail.length > 90) q.trail.shift(); }
  if (q.air && q.trail.length && q.trail[q.trail.length - 1] !== null) q.lastTrail = q.wy;
  return ev;
}
// a bot looks ahead, slides away from trees and rocks, leans toward snowflakes, and tucks on the straights
function botInput(q, items, skill, t) {
  let want = q.goal ?? q.x; const ahead = items.filter(o => !o.decor && o.y > q.wy + 40 && o.y < q.wy + 320 + q.v * 0.25);
  const danger = ahead.filter(o => o.k === 'pine' || o.k === 'rock').find(o => Math.abs(o.x - want) < 70);
  if (danger) want = danger.x + (q.x >= danger.x ? 95 : -95);
  else { const f = ahead.find(o => o.k === 'flake' && !o['got' + q.i] && Math.abs(o.x - q.x) < 170) || ahead.find(o => o.k === 'ramp' && Math.abs(o.x - q.x) < 140); if (f) want = f.x; else want = q.lane + Math.sin(t * 0.4 + q.i * 2) * 60; }
  want = Math.max(LEFT + 30, Math.min(RIGHT - 30, want)); q.goal = want;
  const steer = Math.max(-1, Math.min(1, (want - q.x) / 150 - q.h * 0.6)) * skill;
  return { steer, tuck: Math.abs(steer) < 0.25 && q.tuck > 0.3 * (2 - skill) };
}
function play(box, cfg = {}, o = {}) {
  const seed = cfg.seed || Math.floor(Math.random() * 1e9), items = course(seed), look = root.blipLook, mine = root.blipMe;
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; cv.className = 'mini-canvas sled-canvas'; cv.tabIndex = 0; cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Sled Run. Left and right arrows steer, hold Space or Down to tuck. On a touch screen, hold left or right of your sled to steer.'); const g = cv.getContext('2d');
  const names = ['You', 'Mochi', 'Pip', 'Bean'], looks = [null, 3, 5, 7], lanes = [AW / 2 - 60, AW / 2 + 60, AW / 2 - 180, AW / 2 + 180];
  const racers = names.map((n, i) => Object.assign(rider(i, lanes[i], n), { me: i === 0, lane: lanes[i], img: i ? look && look(looks[i]) : mine && mine(), skill: [1, .97, .93, .9][i] }));
  const st = { scroll: -260, flakes: 0, time: '0:00.0', place: ['1', 'st'], boost: 1, progress: [0, 0, 0, 0], racers, items, spray: [], pops: [], count: 3 };
  const hint = document.createElement('p'); hint.className = 'mini-safe sled-help'; hint.textContent = '← → steer · hold Space to tuck for speed · hit a ramp to jump · ride between the flags for a bonus';
  box.replaceChildren(cv, hint); setTimeout(() => cv.focus(), 0);
  const keys = {}; let ptr = null;
  const kd = e => { if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyS'].includes(e.code)) { keys[e.code] = 1; e.preventDefault(); } }, ku = e => { keys[e.code] = 0; };
  document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);
  const toX = e => { const b = cv.getBoundingClientRect(); return (e.clientX - b.left) / b.width * AW; };
  cv.addEventListener('pointerdown', e => { ptr = toX(e); cv.setPointerCapture?.(e.pointerId); }); cv.addEventListener('pointermove', e => { if (ptr != null) ptr = toX(e); });
  const up = () => { ptr = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  let steerS = 0; // the keyboard steer eases in and out too, so a tap is a nudge and a hold is a carve
  const myInput = dt => { const me = racers[0]; let s = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    if (ptr != null) s = Math.max(-1, Math.min(1, (ptr - me.x) / 140)); steerS += (s - steerS) * (1 - Math.exp(-dt * 9));
    return { steer: steerS, tuck: !!(keys.Space || keys.ArrowDown || keys.KeyS) }; };
  const puff = (x, y, n, sp, z = 0) => { if (o.reduced) n = Math.ceil(n / 3); for (let k = 0; k < n; k++) st.spray.push({ x: x + (Math.random() - .5) * 30, y, z, vx: (Math.random() - .5) * sp, vy: -Math.random() * sp * .6, r: 3 + Math.random() * 5, life: .5 + Math.random() * .4, max: .9 }); };
  let raf = 0, last = 0, acc = 0, stopped = false, clock = 0, ended = false, camV = 0;
  const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  function tick(dt) {
    if (st.count > -1) st.count -= dt; if (st.count > 0) return;
    clock += dt;
    for (const q of racers) { const inp = q.me ? myInput(dt) : botInput(q, items, q.skill, clock); const ev = step(q, inp, dt, items);
      // spray from carving: more when turning hard at speed
      const carve = Math.abs(q.hv) * q.v; if (!q.air && q.done == null && Math.random() < Math.min(.9, carve / 2200 + q.v / 4000)) puff(q.x - Math.sin(q.h) * 10 + (q.hv > 0 ? -22 : 22), q.wy - 8, 1, 120);
      for (const e of ev) { if (e.k === 'crash') { puff(q.x, q.wy, 14, 320); if (q.me) o.sfx?.('crash'); }
        else if (e.k === 'jump' && q.me) o.sfx?.('jump'); else if (e.k === 'land') { puff(q.x, q.wy, 8, 200); if (q.me) o.sfx?.('land'); }
        else if (e.k === 'flake' && q.me) { o.sfx?.('flake'); st.pops.push({ x: e.o.x, y: e.o.y - 30, text: '+1', age: 0 }); }
        else if (e.k === 'gate' && q.me) { o.sfx?.('gate'); st.pops.push({ x: e.o.x, y: e.o.y - 70, text: 'GATE +2', age: 0 }); } else if (e.k === 'fence' && q.me) o.sfx?.('bump'); }
      if (q.done == null && q.wy >= FINISH) { q.done = clock; if (q.me) o.sfx?.('finish'); } }
    for (const p of st.spray) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; } st.spray = st.spray.filter(p => p.life > 0).slice(-260);
    for (const p of st.pops) p.age += dt; st.pops = st.pops.filter(p => p.age < .9);
    const me = racers[0];
    if (me.done != null && !ended && clock - me.done > 1.4) { ended = true; const place = rank().indexOf(me) + 1; o.onDone?.({ place, time: me.done, flakes: me.flakes, timeText: fmt(me.done) }); }
  }
  const rank = () => [...racers].sort((a, b) => (a.done ?? 1e9) - (b.done ?? 1e9) || b.wy - a.wy);
  function frame(now) {
    if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; acc += dt;
    while (acc >= 1 / 240) { tick(1 / 240); acc -= 1 / 240; }
    // camera: a spring that keeps you in the top third and looks further ahead at speed
    const me = racers[0], target = me.wy - 170 - Math.min(90, me.v * 0.08); const k = 7, d = target - st.scroll; camV += (k * k * d - 2 * k * camV) * dt; st.scroll += camV * dt;
    if (st.count > 0) st.scroll = Math.min(st.scroll, target);
    for (const q of racers) { q.y = q.wy - st.scroll; q.air = q.az; q.lean = q.h; q.rot = q.spin > 0 ? Math.sin(q.spin * 18) * q.spin * 0.9 : 0; q.bob = q.tucking ? -0.06 : Math.sin(now / 140 + q.i) * 0.012 * Math.min(1, q.v / 400); }
    const order = rank(), pl = order.indexOf(me) + 1; st.place = [String(pl), ['st', 'nd', 'rd', 'th'][pl - 1]]; st.progress = racers.map(q => Math.min(1, Math.max(0, q.wy / FINISH)));
    st.flakes = me.flakes; st.boost = me.tuck; st.time = fmt(me.done ?? clock);
    drawFrame(g, st, o.reduced ? 0 : now);
  }
  raf = requestAnimationFrame(frame);
  return { stop() { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); }, state: () => st };
}
const api = { still, play, drawFrame, AW, AH, rules: { course, rider, step, botInput, FINISH, LEFT, RIGHT } };
root.BlipSled = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
