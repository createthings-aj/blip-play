// Comet Cleanup: the Arcade's fixed-screen space game (plan: vault Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md, A3;
// decisions D4 (original rules and look), D2 (lag-proof versus), D10 (one pixel style)).
// Your Blip pilots a little saucer along the bottom and clears grumpy space junk. What makes it its own game:
//  - the junk drifts down in curving swarms (a line, a V, a sine ribbon, a pincer) instead of marching in a grid, and a hit
//    splits it: large into two medium, medium into two small, small into stardust;
//  - there are no bunkers: four soft clouds float above you as shields, junk bursts against them, and each regrows slowly;
//    catching stardust tops up the weakest cloud;
//  - every third wave a lost satellite drifts across the top on a tether. You shoot the tether, never the satellite, to free it
//    and earn a power-up (triple beam, magnet or slow-time, 8 seconds, one at a time);
//  - hits within 1.2 s chain into a score multiplier up to x4.
// Difficulty (owner, 2026-10-29: "a little less challenging, then scale as they get better"): a gentle start, then in solo play
// the game adapts after every wave: a clean clear (no lives lost, clouds mostly intact, quick) raises the level, damage eases it
// back. The level makes swarms bigger, faster and more mixed. Versus keeps a fixed difficulty so both players get identical swarms.
// Versus (decision D2): both players get the same seeded swarms for 90 seconds and the higher score wins. No shared physics, so
// lag can never decide a match. The rules below are plain functions tested in comet-cleanup.test.cjs; canvas and panels sit below.
(function (root) {
'use strict';
const W = 120, H = 160, PLAYER_Y = 141, P_R = 6, P_SPEED = 88, FIRE_GAP = 0.2, BULLET_V = 190, CLOUD_Y = 119, REACH = 12, CLOUD_MAX = 4, REGROW = 4, POWER_S = 8, CHAIN_S = 1.2;
const RADIUS = {3: 9, 2: 6, 1: 4}, POINTS = {3: 10, 2: 20, 1: 30}, CLOUD_X = [18, 46, 74, 102], POWERS = ['wide', 'magnet', 'slow'];
const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

function createGame(seed = 0, opts = {}) {
  return {rng: rng(seed | 0), t: 0, over: false, score: 0, wave: 0, lives: 5, adaptive: !!opts.adaptive, level: 0, stat: null, inv: 0, px: W / 2, cd: 0, chain: 0, chainT: 0, power: null, timeLimit: opts.timeLimit || 0,
    bullets: [], comets: [], dust: [], items: [], sat: null, queue: [], nextWave: 1.2, nextId: 1, rescued: 0, kills: 0, events: [], pops: [],
    clouds: CLOUD_X.map(x => ({x, hp: CLOUD_MAX, t: 0, hurt: 0}))};
}
const mult = chain => 1 + Math.min(3, Math.floor(chain / 5));
const pop = (g, x, y, text) => { g.pops.push({x, y, text, t: 0}); if (g.pops.length > 8) g.pops.shift(); };

// a swarm: a list of comets that enter over time along a curving path; the formation is picked from the seed
function buildWave(g) {
  const d = g.adaptive ? g.level : 0, n = Math.min(14, 2 + Math.ceil(g.wave * 0.7 + d * 1.2)), v = Math.min(30, 11 + g.wave * 0.8 + d * 2.2), mid = Math.min(0.5, g.wave + d >= 3 ? 0.12 + 0.05 * d : 0), kinds = ['line', 'vee', 'sine', 'pincer'], kind = kinds[Math.floor(g.rng() * kinds.length)], q = [];
  for (let k = 0; k < n; k++) {
    const u = n === 1 ? 0.5 : k / (n - 1), size = g.rng() < mid ? 2 : 3, base = {size, vy: v * (0.9 + g.rng() * 0.2), w: 1.1 + g.rng() * 0.8, phase: g.rng() * 6.28};
    if (kind === 'line') q.push({...base, at: k * 0.25, x0: 12 + u * 96, amp: 6});
    else if (kind === 'vee') q.push({...base, at: Math.abs(u - 0.5) * 3.2, x0: 14 + u * 92, amp: 4});
    else if (kind === 'sine') q.push({...base, at: k * 0.55, x0: 60, amp: 40, phase: k * 0.45});
    else q.push({...base, at: k * 0.3, x0: k % 2 ? 108 - u * 30 : 12 + u * 30, amp: 10, drift: k % 2 ? -7 : 7});
  }
  g.queue = q; g.events.push('wave'); pop(g, W / 2, 40, 'WAVE ' + g.wave);
  if (g.wave % 3 === 2) g.sat = {x: -12, y: 16, vx: 17, tether: 26, hooked: true, vy: 0}; /* waves 2, 5, 8...: the first power-up comes early */
  g.stat = {lives: g.lives, cloud: g.clouds.reduce((t, c) => t + c.hp, 0), t: g.t, exp: 8 + n * 1.1};
}
function addComet(g, c) { const x0 = Math.max(REACH, Math.min(W - REACH, c.x0)); g.comets.push({id: g.nextId++, size: c.size, x0, x: x0, y: c.y !== undefined ? c.y : -RADIUS[c.size], vy: c.vy, amp: c.amp, w: c.w, phase: c.phase, age: 0, drift: c.drift || 0}); }
function killComet(g, c, byBullet) {
  g.comets.splice(g.comets.indexOf(c), 1);
  if (!byBullet) return;
  g.kills++; g.chain++; g.chainT = CHAIN_S; const m = mult(g.chain), pts = POINTS[c.size] * m; g.score += pts; pop(g, c.x, c.y - 6, '+' + pts);
  if (c.size > 1) { for (const s of [-1, 1]) addComet(g, {size: c.size - 1, x0: c.x + s * 4, x: c.x + s * 4, y: c.y, vy: c.vy * 0.85, amp: 8, w: c.w * 1.3, phase: s > 0 ? 0 : Math.PI, drift: s * 6}); g.events.push('split'); }
  else { g.events.push('small'); if (g.rng() < 0.35) g.dust.push({x: c.x, y: c.y, vy: 22}); }
}
function activate(g, type) { g.power = {type, t: POWER_S}; g.events.push('power'); pop(g, g.px, PLAYER_Y - 18, type === 'wide' ? 'TRIPLE BEAM' : type === 'magnet' ? 'MAGNET' : 'SLOW TIME'); }

// After a wave: how well did they do? Clean play raises the level, damage lowers it (solo only).
function adapt(g) {
  if (!g.adaptive || !g.stat) return; const lost = g.stat.lives - g.lives, cloudLost = g.stat.cloud - g.clouds.reduce((t, c) => t + c.hp, 0), took = g.t - g.stat.t;
  let perf = (lost === 0 ? 0.5 : -0.9 * lost) + (cloudLost <= 1 ? 0.3 : cloudLost >= 4 ? -0.4 : 0) + (took < g.stat.exp ? 0.3 : 0); if (g.lives <= 2) perf -= 0.3;
  g.level = Math.max(0, Math.min(8, g.level + perf)); g.events.push('level');
}
// One step of dt seconds. input = {left, right, fire}
function step(g, dt, input = {}) {
  if (g.over) return g;
  g.t += dt; g.inv = Math.max(0, g.inv - dt); g.cd = Math.max(0, g.cd - dt); for (const q of g.pops) q.t += dt; while (g.pops.length && g.pops[0].t > 1) g.pops.shift();
  g.chainT = Math.max(0, g.chainT - dt); if (g.chainT === 0) g.chain = 0;
  if (g.power) { g.power.t -= dt; if (g.power.t <= 0) g.power = null; }
  const slow = g.power && g.power.type === 'slow' ? 0.5 : 1;
  // the saucer
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0); g.px = Math.max(REACH, Math.min(W - REACH, g.px + dir * P_SPEED * dt));
  if (input.fire && g.cd <= 0) { g.cd = FIRE_GAP; const xs = g.power && g.power.type === 'wide' ? [-5, 0, 5] : [0]; for (const dx of xs) g.bullets.push({x: g.px + dx, y: PLAYER_Y - 8}); g.events.push('fire'); }
  for (const b of g.bullets) b.y -= BULLET_V * dt; g.bullets = g.bullets.filter(b => b.y > -8);
  // clouds regrow
  for (const c of g.clouds) { c.hurt = Math.max(0, c.hurt - dt); if (c.hp < CLOUD_MAX) { c.t += dt; if (c.t >= REGROW) { c.hp++; c.t = 0; } } else c.t = 0; }
  // waves
  if (!g.comets.length && !g.queue.length && g.t >= g.nextWave) { if (g.wave > 0) adapt(g); g.wave++; buildWave(g); g.waveT = 0; }
  if (g.queue.length) { g.waveT = (g.waveT || 0) + dt; while (g.queue.length && g.queue[0].at <= g.waveT) addComet(g, g.queue.shift()); if (!g.queue.length) g.nextWave = g.t + Math.max(0.8, 1.6 - 0.1 * (g.adaptive ? g.level : 0)); }
  // comets drift on curving paths
  for (const c of g.comets) { c.age += dt * slow; c.y += c.vy * dt * slow; c.x0 += c.drift * dt * slow; /* comets never stray where the saucer's beam can't reach them: their centres stay within the saucer's travel */ c.x = Math.max(REACH, Math.min(W - REACH, c.x0 + c.amp * Math.sin(c.w * c.age + c.phase))); }
  // bullets against comets (each bullet is spent on the first comet it reaches)
  for (const b of g.bullets) { if (b.dead) continue; for (const c of g.comets) if (Math.hypot(c.x - b.x, c.y - b.y) < RADIUS[c.size] + 1) { b.dead = true; killComet(g, c, true); break; } }
  g.bullets = g.bullets.filter(b => !b.dead);
  // the satellite: shoot its tether (never the satellite itself)
  const s = g.sat; if (s) { s.x += s.vx * dt; s.y += s.vy * dt; if (!s.hooked) s.vy = -34;
    if (s.hooked) for (const b of g.bullets) if (!b.dead && Math.abs(b.x - s.x) <= 2.5 && b.y > s.y + 5 && b.y < s.y + 5 + s.tether) { b.dead = true; s.hooked = false; g.rescued++; g.score += 500; g.events.push('rescue'); pop(g, s.x, s.y + 12, '+500'); g.items.push({x: Math.max(REACH, Math.min(W - REACH, s.x)), y: s.y + 14, type: POWERS[Math.floor(g.rng() * POWERS.length)], vy: 26}); }
    g.bullets = g.bullets.filter(b => !b.dead); if (s.x > W + 16 || s.y < -20) g.sat = null; }
  // clouds, then the saucer, take the comets that reach them
  for (const c of [...g.comets]) {
    const r = RADIUS[c.size], cl = g.clouds.find(k => k.hp > 0 && Math.abs(k.x - c.x) < 11 + r * 0.5 && c.y + r >= CLOUD_Y - 3 && c.y - r <= CLOUD_Y + 6);
    if (cl) { cl.hp = Math.max(0, cl.hp - (c.size === 3 ? 2 : 1)); cl.hurt = 0.3; killComet(g, c, false); g.events.push('cloud'); continue; }
    if (g.inv <= 0 && Math.hypot(c.x - g.px, c.y - PLAYER_Y) < r + P_R - 3) { killComet(g, c, false); g.lives--; g.inv = 1.6; g.chain = 0; g.events.push('hit'); if (g.lives <= 0) { g.over = true; g.events.push('over'); return g; } continue; }
    if (c.y - r > H + 6) g.comets.splice(g.comets.indexOf(c), 1);
  }
  // stardust and power-ups fall; the magnet pulls them in
  for (const list of [g.dust, g.items]) for (const d of list) { d.y += (d.vy || 22) * dt; if (g.power && g.power.type === 'magnet') { const dx = g.px - d.x, dy = PLAYER_Y - d.y, dist = Math.hypot(dx, dy); if (dist < 56 && dist > 0.1) { d.x += dx / dist * 70 * dt; d.y += dy / dist * 70 * dt; } } }
  for (const d of [...g.dust]) if (Math.hypot(d.x - g.px, d.y - PLAYER_Y) < P_R + 3) { g.dust.splice(g.dust.indexOf(d), 1); g.score += 10; const weak = g.clouds.filter(k => k.hp < CLOUD_MAX).sort((p, q) => p.hp - q.hp)[0]; if (weak) weak.hp++; g.events.push('dust'); pop(g, d.x, d.y - 6, '+10'); }
  for (const d of [...g.items]) if (Math.hypot(d.x - g.px, d.y - PLAYER_Y) < P_R + 4) { g.items.splice(g.items.indexOf(d), 1); activate(g, d.type); }
  g.dust = g.dust.filter(d => d.y < H + 6); g.items = g.items.filter(d => d.y < H + 6);
  if (g.timeLimit && g.t >= g.timeLimit) { g.over = true; g.events.push('over'); }
  return g;
}

// ---- drawing and panels ----
// Drawn on a fine grid (F = 2 art pixels per field unit, 240 x 320 art pixels shown at 2x = 480 x 640), after Codex's reference
// (Art-Refs/comet-cleanup/ref.png). Everything has a dark outline and bold colour so it reads at a glance: angry rock blobs in
// three sizes with flame tails, a saucer with a visible Blip pilot, big labelled power-up capsules, and a smiling satellite.
const S = 2, F = 2, AW = 240, AH = 320, a = v => Math.round(v * F);
const C = {cream: '#fffbfe', cyan: '#33f5ff', cyanLight: '#bff9ff', pink: '#ff8fd8', pinkDark: '#c2408f', gold: '#ffe58a', goldDark: '#c9a04a', lilac: '#dcc3ee', leaf: '#3f9a45', leafLight: '#8be08b', ink: '#3b2a5c', outline: '#150d30'};
const POWER_INFO = {wide: {name: 'Triple beam', short: 'TRIPLE', col: '#33f5ff', about: 'Fires three beams at once.'}, magnet: {name: 'Magnet', short: 'MAGNET', col: '#ff5f7a', about: 'Pulls stardust and power-ups to you.'}, slow: {name: 'Slow time', short: 'SLOW', col: '#ffd24d', about: 'Space junk drifts at half speed.'}};
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function px(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
function disc(g, cx, cy, r, c) { g.fillStyle = c; const R = Math.max(0, Math.round(r)); for (let dy = -R; dy <= R; dy++) { const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy))); g.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1); } }
function ring(g, cx, cy, r, c, step = 8) { g.fillStyle = c; for (let k = 0; k < 360; k += step) g.fillRect(Math.round(cx + Math.cos(k * Math.PI / 180) * r), Math.round(cy + Math.sin(k * Math.PI / 180) * r), 1, 1); }
function line(g, x0, y0, x1, y1, c, th = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), th, th); }
function words(g, str, x, y, color, align = 'center', scale = 1) { const T = root.BlipGacha; if (T) T.text(g, String(str).toUpperCase(), x, y, {color, shadow: '#120a2a', align, scale}); }
function setup(cv) { cv.width = AW * S; cv.height = AH * S; cv.style.width = AW * S + 'px'; cv.style.height = AH * S + 'px'; cv.style.setProperty('--cv-w', AW * S + 'px'); cv.style.setProperty('--cv-r', AW / AH); const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(S, 0, 0, S, 0, 0); return g; }
const sparkle = (g, x, y, c, big) => { px(g, x, y, '#fffbfe'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(g, x + dx, y + dy, c); if (big) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [0, 3], [0, -3]]) px(g, x + dx, y + dy, c); };

function drawBase(g) {
  const r = rng(31), bands = ['#070d34', '#0a1240', '#0e1648', '#131a4e', '#191c54', '#201e5a', '#271f5e', '#2a1b5a'];
  for (let y = 0; y < AH; y++) rect(g, 0, y, AW, 1, bands[Math.min(7, Math.floor(y / 40))]);
  for (let k = 0; k < 150; k++) { const x = Math.floor(r() * AW), y = Math.floor(r() * 270), c = r(); px(g, x, y, c < 0.1 ? '#fff6c8' : c < 0.45 ? '#6a7ad0' : '#3a4a9a'); }
  for (let k = 0; k < 20; k++) { const x = 8 + Math.floor(r() * 224), y = 10 + Math.floor(r() * 200); rect(g, x, y + 4, 1, 6, '#ffe58a88'); sparkle(g, x, y, '#ffe58a', false); }
  for (let k = 0; k < 34; k++) sparkle(g, 5 + Math.floor(r() * 230), 5 + Math.floor(r() * 250), '#6a7ad0', false);
  // a ringed planet and a couple of dim moons
  disc(g, 200, 48, 20, '#3a2478'); disc(g, 198, 46, 18, '#5a3aa0'); disc(g, 192, 40, 8, '#7a5ac8'); for (let k = 0; k < 360; k += 2) { const ang = k * Math.PI / 180, x = 200 + Math.cos(ang) * 38, y = 50 + Math.sin(ang) * 8 + Math.cos(ang) * -7; if (Math.sin(ang) > -0.25 || Math.abs(Math.cos(ang)) > 0.55) px(g, x, y, k % 4 ? '#c9a8ff' : '#a78bfa'); }
  disc(g, 18, 54, 11, '#2a1f66'); disc(g, 16, 52, 8, '#3a2f80'); px(g, 13, 49, '#5a4ea0'); disc(g, 46, 224, 9, '#231a5c'); disc(g, 214, 200, 8, '#231a5c'); disc(g, 128, 128, 5, '#1c1850');
  // the ground: dark rocks, mist, cyan crystals and a still lake
  for (let k = 0; k < 8; k++) disc(g, 14 + k * 34, 286 + (k % 2) * 4, 22, '#3a1f6a88'); rect(g, 0, 302, AW, 18, '#120c2e');
  for (let x = 0; x < AW; x++) { const h = 9 + Math.round(Math.sin(x / 9) * 5 + Math.sin(x / 3.1) * 2); rect(g, x, 302 - h, 1, h + 2, '#170f38'); px(g, x, 302 - h, '#2c1f5a'); }
  rect(g, 0, 310, AW, 10, '#0b0b2a'); for (const [gx, gy] of [[54, 312], [100, 316], [140, 313], [182, 317], [80, 318]]) rect(g, gx, gy, 8, 1, '#2a3a8a');
  for (const [cx, cy, h] of [[10, 298, 15], [24, 302, 8], [224, 296, 16], [214, 302, 9]]) { for (let k = 0; k < h; k++) rect(g, cx - Math.floor((h - k) / 4), cy - k, 4 + Math.floor((h - k) / 4) * 2, 1, k % 3 ? '#1aa8c0' : '#33f5ff'); px(g, cx, cy - h, '#ffffff'); }
}
function drawCloud(g, cl, now) {
  const cx = a(cl.x), cy = a(CLOUD_Y), hp = cl.hp, hurt = cl.hurt > 0, k = 1.34;
  if (hp <= 0) { ring(g, cx, cy, 20, Math.floor(now / 300) % 2 ? '#a78bfa' : '#6a5ab0', 14); words(g, 'regrowing', cx, cy - 3, '#8a7ac0'); return; }
  const puffs = [[-13, 3, 7], [-5, -3, 8], [5, -4, 9], [13, 1, 7], [0, 4, 8]].slice(0, hp === 4 ? 5 : hp === 3 ? 4 : hp === 2 ? 3 : 2), sc = (hp === 4 ? 1 : hp === 3 ? 0.95 : hp === 2 ? 0.85 : 0.7) * k;
  for (const [dx, dy, rr] of puffs) disc(g, cx + dx * sc, cy + dy * sc + 2, rr * sc + 1.5, '#2a1050');
  for (const [dx, dy, rr] of puffs) disc(g, cx + dx * sc, cy + dy * sc + 1, rr * sc, hurt ? '#ffe0f0' : '#c27ac8');
  for (const [dx, dy, rr] of puffs) disc(g, cx + dx * sc, cy + dy * sc, rr * sc - 1, hurt ? '#ffffff' : '#ffc2ea');
  for (const [dx, dy, rr] of puffs) disc(g, cx + dx * sc - 1, cy + dy * sc - 2, Math.max(1, rr * sc - 5), '#fff0fb');
  if (hp === 1) { line(g, cx - 3, cy - 7, cx + 2, cy + 1, '#8a4a9a', 2); line(g, cx + 2, cy + 1, cx - 2, cy + 7, '#8a4a9a', 2); }
  for (let i = 0; i < hp; i++) rect(g, cx - 10 + i * 6, cy + 13, 4, 3, i < hp ? '#fff6c8' : '#6a5ab0'); /* the shield pips: how strong this cloud is */
  if (cl.t > 2.5 && hp < 4) sparkle(g, cx + 20, cy - 8, '#fff6c8', false);
}
const TINT = {3: ['#8a7aae', '#6a5a8e', '#b0a0d0'], 2: ['#8a8ac4', '#6a6aa4', '#b0b0e4'], 1: ['#a88abc', '#886a9c', '#d0b0e0']};
function drawComet(g, c, now) {
  const r = a(RADIUS[c.size]), x = a(c.x), y = a(c.y), vx = c.amp * c.w * Math.cos(c.w * c.age + c.phase) + c.drift, vy = Math.max(8, c.vy), len = Math.hypot(vx, vy) || 1, tx = -vx / len, ty = -vy / len, tl = c.size === 3 ? 26 : c.size === 2 ? 18 : 11, [base, shade, lite] = TINT[c.size];
  // a flickering flame tail: violet glow, pink body, hot core, sway and embers
  const ph = now / 90, wide = c.size === 3 ? 15 : c.size === 2 ? 10 : 6, TL = tl + 10, pts = [];
  for (let k = r - 3; k < r + TL; k++) { const t = (k - r) / TL, flick = 1 + Math.sin(ph + k * 0.7 + c.id) * 0.22, wd = Math.max(1, wide * (1 - t) * flick), sway = Math.sin(ph * 0.6 + k * 0.3 + c.id) * (c.size === 3 ? 2 : 1) * t; pts.push([x + tx * k - ty * sway, y + ty * k + tx * sway, wd, t]); }
  for (const [bx, by, wd] of pts) disc(g, bx, by, wd / 2 + 2, '#7a4ac866');
  for (const [bx, by, wd, t] of pts) disc(g, bx, by, wd * 0.5, t < 0.5 ? '#ff5fd2' : '#c04aa8');
  for (const [bx, by, wd, t] of pts) if (t < 0.6) disc(g, bx, by, Math.max(0.5, wd * 0.28), t < 0.25 ? '#fff6c8' : '#ffb85a');
  for (let k = 0; k < 4; k++) { const q = pts[Math.min(pts.length - 1, 4 + ((k * 5 + (c.id | 0)) % Math.max(1, pts.length - 4)))]; if (q) px(g, q[0] + Math.sin(ph + k * 2.1) * (wide * 0.5), q[1] + 1, k % 2 ? '#ffd27a' : '#ff8fd8'); }
  // the rock: dark outline, lumpy body, shading, craters, then the angry face
  const id = c.id * 7, lumps = []; for (let k = 0; k < 6; k++) { const ang = (k * 60 + id * 29) * Math.PI / 180; lumps.push([x + Math.cos(ang) * r * 0.82, y + Math.sin(ang) * r * 0.82, Math.max(2.5, r * 0.34)]); }
  disc(g, x, y, r + 2, C.outline); for (const [lx, ly, lr] of lumps) disc(g, lx, ly, lr + 2, C.outline);
  disc(g, x, y, r, base); for (const [lx, ly, lr] of lumps) disc(g, lx, ly, lr, base);
  disc(g, x + r * 0.15, y + r * 0.25, r * 0.72, shade); disc(g, x - r * 0.15, y - r * 0.2, r * 0.7, base); for (const [lx, ly, lr] of lumps.slice(0, 3)) disc(g, lx - 1, ly - 1, Math.max(1, lr - 2), lite);
  disc(g, x - r * 0.45, y - r * 0.55, Math.max(2, r * 0.22), lite); px(g, x + r * 0.5, y + r * 0.55, shade); px(g, x + r * 0.45, y + r * 0.5, shade); px(g, x - r * 0.1, y + r * 0.72, shade);
  const ex = Math.max(3, Math.round(r * 0.36)), ey = y - Math.round(r * 0.06), ew = c.size === 3 ? 5 : c.size === 2 ? 4 : 3, eh = c.size === 3 ? 6 : c.size === 2 ? 5 : 4;
  for (const s of [-1, 1]) { rect(g, x + s * ex - Math.floor(ew / 2), ey - Math.floor(eh / 2), ew, eh, '#fffbfe'); rect(g, x + s * ex - Math.floor(ew / 2) + (s < 0 ? 1 : 0), ey + 1, Math.max(2, ew - 2), eh - 2, C.ink);
    line(g, x + s * (ex + ew / 2 + 1), ey - eh / 2 - 3, x + s * Math.max(1, ex - ew / 2), ey - eh / 2 - 0.5, C.outline, c.size === 3 ? 2 : 1); }
  const my = ey + Math.round(r * 0.5); if (c.size === 3) { rect(g, x - 5, my, 10, 4, C.outline); for (let k = 0; k < 4; k++) rect(g, x - 4 + k * 2.5, my, 2, 2, '#fffbfe'); } else if (c.size === 2) { rect(g, x - 3, my, 7, 2, C.outline); px(g, x - 4, my + 1, C.outline); px(g, x + 4, my + 1, C.outline); } else rect(g, x - 2, my, 5, 1, C.outline);
  if (c.size > 1) { rect(g, x - ex - ew, ey + 3, 3, 2, '#ff9fc8'); rect(g, x + ex + ew - 2, ey + 3, 3, 2, '#ff9fc8'); }
}
function drawSaucer(g, x, y, inv, now, power, firing) {
  if (inv > 0 && Math.floor(now / 80) % 2) return;
  const fl = Math.floor(now / 90) % 2;
  disc(g, x, y + 12, 6, '#33f5ff44'); rect(g, x - 4, y + 11, 9, 4 + fl, '#33f5ff'); rect(g, x - 2, y + 11, 5, 3 + fl, '#fff6c8'); rect(g, x - 6, y + 12, 2, 2 + fl, '#33f5ffaa'); rect(g, x + 5, y + 12, 2, 2 + fl, '#33f5ffaa');
  if (power && power.type === 'magnet') ring(g, x, y, 36, '#ff5f7a', 12);
  // fins and hull
  tri(g, [x - 24, y + 5], [x - 15, y - 1], [x - 15, y + 9], C.outline); tri(g, [x - 23, y + 5], [x - 16, y + 1], [x - 16, y + 8], C.gold);
  tri(g, [x + 24, y + 5], [x + 15, y - 1], [x + 15, y + 9], C.outline); tri(g, [x + 23, y + 5], [x + 16, y + 1], [x + 16, y + 8], C.gold);
  disc(g, x, y + 3, 1, C.outline); rect(g, x - 22, y - 1, 45, 12, C.outline); rect(g, x - 20, y - 3, 41, 3, C.outline); rect(g, x - 18, y + 9, 37, 4, C.outline);
  rect(g, x - 21, y, 43, 10, '#c9d3e6'); rect(g, x - 19, y - 2, 39, 3, '#e6edf7'); rect(g, x - 21, y, 43, 1, '#ffffff'); rect(g, x - 17, y + 9, 35, 3, '#8f9bb8'); rect(g, x - 21, y + 6, 43, 3, C.pink); rect(g, x - 21, y + 8, 43, 1, C.pinkDark);
  for (let k = 0; k < 7; k++) { const on = (k + Math.floor(now / 140)) % 3 === 0; rect(g, x - 18 + k * 6, y + 2, 3, 3, on ? '#fff6c8' : ['#ffe58a', '#33f5ff', '#7be37b', '#ff8fd8'][k % 4]); }
  // the glass dome with the Blip pilot
  disc(g, x, y - 5, 13, C.outline); rect(g, x - 13, y - 5, 27, 6, C.outline); disc(g, x, y - 5, 11, '#7ad8f0'); rect(g, x - 11, y - 5, 23, 5, '#7ad8f0'); disc(g, x, y - 6, 10, '#bff9ff'); rect(g, x - 10, y - 6, 21, 5, '#bff9ff'); px(g, x - 7, y - 11, '#ffffff'); rect(g, x - 8, y - 10, 3, 1, '#ffffff'); rect(g, x - 9, y - 9, 1, 3, '#ffffff');
  disc(g, x, y - 4, 7, '#a888d0'); disc(g, x, y - 5, 6, '#e8d4fb'); rect(g, x - 3, y - 6, 2, 3, C.ink); rect(g, x + 2, y - 6, 2, 3, C.ink); px(g, x - 3, y - 6, '#ffffff'); px(g, x + 2, y - 6, '#ffffff'); rect(g, x - 2, y - 1, 5, 1, C.ink); px(g, x - 3, y - 2, C.ink); px(g, x + 3, y - 2, C.ink); rect(g, x - 6, y - 3, 2, 2, '#ff9fc8'); rect(g, x + 5, y - 3, 2, 2, '#ff9fc8');
  rect(g, x, y - 15, 1, 5, C.leaf); rect(g, x - 5, y - 17, 5, 3, C.leafLight); rect(g, x + 1, y - 16, 5, 3, C.leafLight); rect(g, x - 4, y - 17, 3, 1, '#d6f9d6');
  if (power && power.type === 'wide') for (const dx of [-10, 0, 10]) { rect(g, x + dx - 1, y - 20, 3, 4, '#33f5ff'); px(g, x + dx, y - 21, '#ffffff'); }
  if (firing) disc(g, x, y - 20, 3, '#bff9ff88');
}
function tri(g, p, q, r2, col) { const ys = [p[1], q[1], r2[1]], y0 = Math.round(Math.min(...ys)), y1 = Math.round(Math.max(...ys)); g.fillStyle = col;
  for (let y = y0; y <= y1; y++) { const xs = []; for (const [m, n] of [[p, q], [q, r2], [r2, p]]) { if ((m[1] <= y && n[1] > y) || (n[1] <= y && m[1] > y)) xs.push(m[0] + (y - m[1]) / (n[1] - m[1]) * (n[0] - m[0])); } if (xs.length > 1) { const x0 = Math.round(Math.min(...xs)), x1 = Math.round(Math.max(...xs)); g.fillRect(x0, y, x1 - x0 + 1, 1); } } }
function drawSat(g, s, now) {
  const x = a(s.x), y = a(s.y);
  if (s.hooked) { for (let k = 10; k < a(s.tether) + 10; k += 3) rect(g, x, y + k, 1, 2, '#e6edf7'); const hy = y + a(s.tether) + 10; rect(g, x - 4, hy, 9, 2, C.outline); rect(g, x - 3, hy, 7, 1, '#c9d3e6'); rect(g, x - 4, hy + 2, 2, 4, '#c9d3e6'); rect(g, x + 3, hy + 2, 2, 4, '#c9d3e6'); ring(g, x, hy + 2, 9, '#ff5f7a', 30); words(g, 'shoot here', x + 12, hy - 1, '#ffd0d8', 'left'); }
  for (const s2 of [-1, 1]) { rect(g, x + s2 * 19 - 9, y - 7, 18, 14, C.outline); rect(g, x + s2 * 19 - 8, y - 6, 16, 12, '#2a4aa0'); for (let k = 0; k < 4; k++) rect(g, x + s2 * 19 - 8 + k * 4, y - 6, 1, 12, '#6a8af0'); rect(g, x + s2 * 19 - 8, y, 16, 1, '#6a8af0'); rect(g, x + s2 * 19 - 8, y - 6, 16, 1, '#9ac0ff'); }
  rect(g, x - 12, y - 11, 24, 22, C.outline); rect(g, x - 11, y - 10, 22, 20, '#9aa8c4'); rect(g, x - 10, y - 9, 20, 18, '#f3f0ff'); rect(g, x - 10, y - 9, 20, 2, '#ffffff'); rect(g, x - 6, y - 3, 3, 4, C.ink); rect(g, x + 3, y - 3, 3, 4, C.ink); px(g, x - 6, y - 3, '#ffffff'); px(g, x + 3, y - 3, '#ffffff'); rect(g, x - 4, y + 4, 8, 1, C.ink); px(g, x - 5, y + 3, C.ink); px(g, x + 4, y + 3, C.ink); rect(g, x - 9, y + 2, 3, 2, '#ff9fc8'); rect(g, x + 7, y + 2, 3, 2, '#ff9fc8');
  rect(g, x, y - 17, 1, 6, '#c9d3e6'); disc(g, x, y - 18, 2, s.hooked ? '#ff5f7a' : '#7be37b');
  if (!s.hooked) { sparkle(g, x - 26, y - 10, '#ffe58a', true); sparkle(g, x + 26, y - 6, '#ffe58a', true); words(g, 'thanks!', x, y + 18, '#ffe58a'); }
}
function drawIcon(g, type, x, y, on, now, frac, big) { /* the power-up capsules: a dark disc, a bold coloured ring and a glyph that says what it does */
  const col = POWER_INFO[type].col, R = big ? 14 : 11;
  if (on) disc(g, x, y, R + 4, col + '33'); disc(g, x, y, R + 2, C.outline); disc(g, x, y, R, '#1a1448');
  for (let k = 0; k < 360; k += 6) { if (!on || k / 360 <= frac) { g.fillStyle = col; g.fillRect(Math.round(x + Math.cos((k - 90) * Math.PI / 180) * (R - 0.5)), Math.round(y + Math.sin((k - 90) * Math.PI / 180) * (R - 0.5)), 2, 2); } }
  if (type === 'wide') { for (const dx of [-6, 0, 6]) { rect(g, x + dx - 1, y - 4, 3, 11, col); rect(g, x + dx, y - 6, 1, 2, '#ffffff'); px(g, x + dx - 2, y - 3, col); px(g, x + dx + 2, y - 3, col); } }
  else if (type === 'magnet') { /* a tilted horseshoe: red body, silver tips, little pull lines */
    const rot = (u, v, c) => { const an = -0.6, ru = u * Math.cos(an) - v * Math.sin(an), rv = u * Math.sin(an) + v * Math.cos(an); rect(g, x + Math.round(ru), y + Math.round(rv), 2, 2, c); };
    for (let v = -9; v <= 8; v++) for (let u = -9; u <= 9; u++) { const bend = v > 1, d = Math.hypot(u, v - 1), leg = Math.abs(u) >= 4 && Math.abs(u) <= 8 && v <= 1, arc = bend && d >= 4 && d <= 8.6; if (leg || arc) rot(u, v, v < -5 && leg ? '#e6edf7' : (v === -5 && leg ? '#9aa8c4' : col)); }
    for (const [u, v] of [[-6, -13], [0, -13], [6, -13]]) rot(u, v, '#fff6c8'); }
  else { ring(g, x, y, 7, col, 12); disc(g, x, y, 6, '#2a2058'); rect(g, x, y - 5, 1, 6, '#ffffff'); rect(g, x, y, 4, 1, '#ffffff'); px(g, x - 5, y - 1, col); px(g, x + 5, y - 1, col); px(g, x, y + 5, col); }
}
function draw(g, base, game, now, fx) {
  g.drawImage(base, 0, 0, AW, AH);
  for (const cl of game.clouds) drawCloud(g, cl, now);
  if (game.sat) drawSat(g, game.sat, now);
  for (const c of game.comets) drawComet(g, c, now);
  for (const d of game.dust) { rect(g, a(d.x), a(d.y) - 8, 1, 6, '#ffe58a88'); sparkle(g, a(d.x), a(d.y), C.gold, true); }
  for (const it of game.items) { const bob = Math.round(Math.sin(now / 200 + it.x) * 2); drawIcon(g, it.type, a(it.x), a(it.y) + bob, true, now, 1, true); words(g, POWER_INFO[it.type].short, a(it.x), a(it.y) + 18 + bob, '#ffffff'); sparkle(g, a(it.x) + 14, a(it.y) - 12, '#fff6c8', false); }
  for (const b of game.bullets) { rect(g, a(b.x) - 2, a(b.y) - 9, 5, 14, '#33f5ff55'); rect(g, a(b.x) - 1, a(b.y) - 10, 3, 14, '#33f5ff'); rect(g, a(b.x), a(b.y) - 11, 1, 12, '#ffffff'); }
  drawSaucer(g, a(game.px), a(PLAYER_Y), game.inv, now, game.power, game.cd > FIRE_GAP * 0.6);
  for (const q of game.pops) { const age = q.t, big = /[A-Z]{3}/.test(q.text) && !/^\+/.test(q.text); g.globalAlpha = Math.max(0, 1 - age * age); words(g, q.text, a(q.x), a(q.y) - age * 18, '#ffe58a', 'center', big ? 2 : 1); g.globalAlpha = 1; }
  for (let k = 0; k < game.lives; k++) { const x = 20 + k * 24, y0 = 14; rect(g, x - 10, y0 + 1, 21, 5, C.outline); rect(g, x - 9, y0, 19, 5, '#e6edf7'); rect(g, x - 9, y0 + 3, 19, 2, C.pink); disc(g, x, y0 - 2, 5, C.outline); disc(g, x, y0 - 2, 4, '#bff9ff'); rect(g, x - 1, y0 - 3, 3, 2, '#d9b8f5'); }
  const pw = game.power; if (pw) { const info = POWER_INFO[pw.type]; drawIcon(g, pw.type, 22, 304, true, now, pw.t / 8, false); words(g, info.name, 40, 296, '#ffffff', 'left'); rect(g, 40, 308, 70, 4, C.outline); rect(g, 41, 309, Math.round(68 * pw.t / 8), 2, info.col); }
  if (game.chain >= 5) words(g, 'x' + mult(game.chain), AW - 8, 8, '#ffe58a', 'right', 3);
  if (fx.banner && now - fx.banner.t < 1400) { const age = (now - fx.banner.t) / 1400; g.globalAlpha = Math.min(1, 2.4 * (1 - age)); words(g, fx.banner.text, AW / 2, 96, '#ffffff', 'center', 4); g.globalAlpha = 1; }
  if (fx.paused) { rect(g, 0, 0, AW, AH, '#0b1240cc'); words(g, 'paused', AW / 2, 130, '#ffffff', 'center', 3); words(g, 'click to resume', AW / 2, 162, '#bff9ff', 'center', 1); }
}

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const store = {read(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } }, write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }};
const best = () => (store.read('blipBest', {}).comet | 0);
const prefs = () => ({auto: store.read('blipCometPrefs', {}).auto !== false});
function lobby(box, o = {}) {
  let {auto} = prefs();
  const draw = () => {
    store.write('blipCometPrefs', {auto}); const w = el('div', 'mini-lobby cc-lobby');
    w.append(el('p', 'mini-about', 'Clear the drifting space junk and keep your clouds alive. It starts gentle and ramps up as you get better.'));
    const row = el('div', 'mini-row'), chip = el('button', 'mini-chip' + (auto ? ' on' : ''), auto ? 'Auto-fire: on' : 'Auto-fire: off'); chip.type = 'button'; chip.setAttribute('aria-pressed', String(auto)); chip.onclick = () => { auto = !auto; draw(); }; row.append(chip); w.append(row);
    w.append(el('p', 'mini-muted', '← → or A D or the mouse to move · Space or the mouse button to fire' + (best() ? ` · Best ${best()}` : '')));
    const solo = el('button', 'mini-go', 'Play solo'); solo.type = 'button'; solo.onclick = () => o.onSolo && o.onSolo({seed: Math.floor(Math.random() * 99999), auto}); w.append(solo);
    if (o.people && o.people.length) { w.append(el('p', 'mini-q', 'Or race someone here (same swarms, 90 seconds):')); for (const x of o.people.slice(0, 5)) { const b = el('button', 'mini-pick'); b.type = 'button'; b.append(el('b', '', x.name), el('span', '', 'Challenge: highest score wins')); b.onclick = () => o.onChallenge && o.onChallenge(x, {seed: Math.floor(Math.random() * 99999), auto}); w.append(b); } }
    box.replaceChildren(w);
  };
  draw();
}
// o = {versus:{name}, reduced, sfx(kind), onScore(score), onDone({score, wave, rescued}), onClose, onAgain}
function play(box, cfg, o = {}) {
  const vs = o.versus || null, game = createGame(cfg.seed | 0, {timeLimit: vs ? 90 : 0, adaptive: !vs}), exposed = o.expose && o.expose(game), cv = el('canvas', 'mini-canvas'), g = setup(cv), base = document.createElement('canvas'); base.width = AW; base.height = AH; drawBase(base.getContext('2d'));
  const head = el('div', 'ld-head'), status = el('p', 'ld-line'), foot = el('div', 'mini-bar'), pill = label => { const p = el('div', 'ld-player'), sc = el('span', 'ld-score', '0'); p.append(el('b', '', label), sc); return {p, sc}; };
  const meP = pill('Score'), themP = vs ? pill(vs.name) : pill('Best'); themP.sc.textContent = vs ? '0' : String(best()); head.append(meP.p, themP.p);
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Comet Cleanup. Move with the arrow keys, fire with space.'); status.setAttribute('aria-live', 'polite');
  const keys = {left: false, right: false, fire: false}, fx = {reduced: !!o.reduced, banner: null, paused: false}; let target = null, mouseFire = false, raf = 0, last = 0, acc = 0, stopped = false, finished = false, lastSent = 0, theirs = 0, theirDone = null, mine = null, lastStatus = '';
  const setKey = (e, on) => { const c = e.code; if (c === 'ArrowLeft' || c === 'KeyA') keys.left = on; else if (c === 'ArrowRight' || c === 'KeyD') keys.right = on; else if (c === 'Space' || c === 'Enter' || c === 'ArrowUp' || c === 'KeyW') keys.fire = on; else return false; return true; };
  const onDown = e => { if (setKey(e, true)) { e.preventDefault(); target = null; } }, onUp = e => { if (setKey(e, false)) e.preventDefault(); };
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); target = (e.clientX - r.left) / r.width * W; });
  cv.addEventListener('pointerdown', e => { if (fx.paused) { fx.paused = false; return; } e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } mouseFire = true; const r = cv.getBoundingClientRect(); target = (e.clientX - r.left) / r.width * W; });
  const relM = () => { mouseFire = false; }; cv.addEventListener('pointerup', relM); cv.addEventListener('pointercancel', relM); cv.addEventListener('pointerleave', () => { target = null; });
  const onBlur = () => { if (!vs && !finished && !stopped) fx.paused = true; };
  document.addEventListener('keydown', onDown); document.addEventListener('keyup', onUp); window.addEventListener('blur', onBlur);
  const say = t => { if (t !== lastStatus) { lastStatus = t; status.textContent = t; } };
  const inputNow = () => { let left = keys.left, right = keys.right; if (!left && !right && target != null) { if (target < game.px - 2) left = true; else if (target > game.px + 2) right = true; } return {left, right, fire: cfg.auto || keys.fire || mouseFire}; };
  function handle(now) {
    for (const ev of game.events.splice(0)) {
      o.sfx && o.sfx(ev);
      if (ev === 'wave') { fx.banner = {text: 'wave ' + game.wave, t: now}; if (game.wave % 3 === 2) say('A lost satellite! Shoot its tether, not the satellite.'); }
      else if (ev === 'rescue') say('Satellite freed! Grab the power-up.'); else if (ev === 'hit') say(game.lives === 1 ? 'Last life!' : `${game.lives} lives left`);
    }
    if (!game.events.length && lastStatus === '') say(`Wave ${game.wave}`);
  }
  function frame(now) {
    if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
    if (!fx.paused && !finished) { acc += dt; const inp = inputNow(); while (acc >= 1 / 60) { step(game, 1 / 60, inp); acc -= 1 / 60; } handle(now); }
    meP.sc.textContent = String(game.score); if (vs) themP.sc.textContent = String(theirs); meP.p.classList.toggle('on', !vs || game.score >= theirs); if (vs) themP.p.classList.toggle('on', theirs > game.score);
    if (vs) { const left = Math.max(0, Math.ceil(game.timeLimit - game.t)); if (!game.over) say(`Wave ${game.wave} · ${left}s left`); if (now - lastSent > 900) { lastSent = now; o.onScore && o.onScore(game.score); } }
    else if (!game.over && !game.events.length && game.t - (frame.lastSay || 0) > 1) { frame.lastSay = game.t; if (!/satellite|Satellite/.test(lastStatus)) say(`Wave ${game.wave} · ${game.lives} ${game.lives === 1 ? 'life' : 'lives'}`); }
    if (game.over) { finish(); return; } draw(g, base, game, now, fx);
  }
  function finish() {
    if (finished) return; finished = true; cancelAnimationFrame(raf); const res = {score: game.score, wave: game.wave, rescued: game.rescued}; mine = res; o.sfx && o.sfx('end'); o.onDone && o.onDone(res);
    const b0 = best(); g.drawImage(base, 0, 0, AW, AH); rect(g, 0, 0, AW, AH, '#0b1240dd'); words(g, game.timeLimit && game.t >= game.timeLimit ? 'time up' : 'cleanup over', AW / 2, 36, '#bff9ff', 'center', 3); words(g, String(res.score), AW / 2, 90, '#ffe58a', 'center', 8); words(g, 'points', AW / 2, 160, '#bff9ff', 'center', 3);
    words(g, `wave ${res.wave}`, AW / 2, 196, '#ffc2ea', 'center', 2); words(g, `${res.rescued} satellite${res.rescued === 1 ? '' : 's'} freed`, AW / 2, 216, '#ffc2ea', 'center', 1); drawSaucer(g, AW / 2, 252, 0, 0, null, false); cv.setAttribute('aria-label', `Comet Cleanup finished with ${res.score} points, wave ${res.wave}.`);
    const w = el('div', 'mini-setup'); if (!vs && res.score > b0) w.append(el('p', 'mini-muted', 'New best!')); if (vs) { const v = el('p', 'mini-q'); v.id = 'comet-verdict'; w.append(v); verdict(v); }
    const row = el('div', 'mini-row'); if (!vs) { const again = el('button', 'mini-go', 'Again'); again.type = 'button'; again.onclick = () => o.onAgain && o.onAgain(); row.append(again); } const close = el('button', 'mini-chip', 'Close'); close.type = 'button'; close.onclick = () => o.onClose && o.onClose(); row.append(close); w.append(row); foot.replaceChildren(w); status.textContent = '';
  }
  function verdict(n) { if (!mine || !n) return; if (theirDone == null) { n.textContent = `Waiting for ${vs.name} to finish…`; return; } n.textContent = mine.score > theirDone ? `You win, ${mine.score} to ${theirDone}!` : mine.score < theirDone ? `${vs.name} wins, ${theirDone} to ${mine.score}.` : `A tie at ${mine.score}!`; }
  box.replaceChildren(head, status, cv, foot); say(vs ? `Racing ${vs.name}. Same swarms, 90 seconds.` : 'Wave 1'); foot.append(el('p', 'mini-safe', '← → or A D or the mouse move · Space or the mouse button fires' + (cfg.auto ? ' (auto-fire is on)' : '')));
  raf = requestAnimationFrame(frame); setTimeout(() => cv.focus(), 0);
  return {
    stop() { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onDown); document.removeEventListener('keyup', onUp); window.removeEventListener('blur', onBlur); },
    theirScore(v) { if (vs) theirs = Math.max(0, Math.min(99999, v | 0)); },
    theirDone(v) { if (!vs) return; theirDone = Math.max(0, Math.min(99999, v | 0)); themP.sc.textContent = String(theirDone); verdict(box.querySelector('#comet-verdict')); },
    end(note) { stopped = true; cancelAnimationFrame(raf); status.textContent = note; const v = box.querySelector('#comet-verdict'); if (v) v.textContent = note; else foot.replaceChildren(el('p', 'mini-about', note), (() => { const b = el('button', 'mini-chip', 'Close'); b.type = 'button'; b.onclick = () => o.onClose && o.onClose(); return b; })()); }
  };
}

const api = {lobby, play, prefs, rules: {W, H, REACH, adapt, PLAYER_Y, P_R, CLOUD_Y, CLOUD_MAX, RADIUS, POINTS, POWERS, createGame, step, mult, rng, buildWave}};
root.BlipComet = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
