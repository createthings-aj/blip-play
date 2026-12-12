// Bloom Ball: the Arcade's pinball table (plan: vault Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md, A2; decisions D4, D5, D10).
// A night garden on one screen: two leaf flippers, two leaf slingshots, three sleepy flower Blips as bumpers, three star
// targets (all three: +1000 and a fresh petal shield), a B-L-P tulip lane across the top with a flower that grows with every
// Bloom, a lily pond, a launch lane with a one-way gate, a petal shield that saves a ball, and a gentle nudge with a tilt limit.
// The look follows Codex's reference (Art-Refs/bloom-ball/ref.png), rebuilt in Blip's pixel style. Lighting B, L and P opens Bloom mode: a second ball and
// double bumper points for 20 seconds. Three balls. Versus: both players play the same table and the same launches at the
// same time and the higher score wins (no shared physics, so lag can never decide a match).
// Physics (decision D5): a fixed 120 Hz step, each split into 4 sub-steps, a speed cap well under one ball width per
// sub-step, and the flippers tested at their angle in every sub-step, so the ball can't pass through anything. The rules are
// plain functions tested in bloom-ball.test.cjs; the drawing and panels sit below them.
(function (root) {
'use strict';
const S = 2, W = 164, H = 208, BALL_R = 3, G = 300, MAXV = 360, HZ = 120, SUB = 4;
// The bigger table (owner, 2026-12-09: "its okay if pinball needs to be a bit larger, i want it to have crazy reactions and a fun layout"):
// a big star bumper ringed by four flower bumpers, a row of six rollover lights, two kicker bars above the slingshots, a saucer
// that swallows the ball and spits it out, a points multiplier and bumper combos. Every hit leaves a burst the screen reacts to.
// Second pass (owner, same day: "larger, everything centre aligned with the right side just out of the pinball bounds, give the ball space"):
// the playfield is symmetric about x = 70 and the launch lane is its own rectangle outside the right wall; the ball enters through a one-way opening near the top.
// Third pass (owner, same day: "remove the BLP, copy the exact layout of the image i sent"): the parts sit where the owner's reference picture has
// them (three round targets across the top, a big star bumper with a ring of ten lights, a bumper upper right and one lower left, a small extra
// flipper on the right, a saucer and three square targets down the left wall, two groups of three rollover lights, a small centre bumper between
// two slanted bars, a star spot and a kick-back channel bottom left). The outline stays symmetric with the lane outside, as asked earlier. The art is Blip's own.
const FT = 2, REST = 0.5, UP = -0.5, FSPEED = 16;
// Fourth pass (owner: "go wider and remember nice padding around things"): the playfield is 132 wide (was 108), and every part has clear space round it.
const FLIPS = [{p: [62, 183], dir: 1, len: 15, key: 'left'}, {p: [102, 183], dir: -1, len: 15, key: 'right'}, {p: [130, 80], dir: -1, len: 10, key: 'right'}], PIV = FLIPS.map(f => f.p);
const CX = 82, TOP = {r: 36, y: 40, xl: 52, xr: 112}, LEFT = 16, LANE_X = 148, LANE_OUT = 158, GATE = [40, 58], LANE_END = 188;
const BUMPERS = [{x: 82, y: 66, r: 11, big: true}, {x: 126, y: 56, r: 5.5}, {x: 42, y: 92, r: 5.5}, {x: 82, y: 124, r: 5, violet: true}];
const TARGETS = [{x: 48, y: 28, v: 100}, {x: 82, y: 17, v: 250}, {x: 116, y: 28, v: 500}];
const SQUARES = [{x: 21, y: 68}, {x: 21, y: 80}, {x: 21, y: 92}];
const SPOT = {x: 22, y: 132}, DOTS = {x: 23, y: 111};
const ROLLS = [44, 55, 66, 98, 109, 120].map(x => ({x, y: 106}));
const SLINGS = [{a: [42, 146], b: [51, 167]}, {a: [122, 146], b: [113, 167]}]; /* free-standing, with an inlane behind each */
const KICKERS = [{a: [38, 120], b: [56, 132]}, {a: [126, 120], b: [108, 132]}];
const SAUCER = {x: 24, y: 52};
const RAIL = 27, RAIL_R = 137, RAIL_Y = [144, 169], FEED = [59, 105, 181]; /* the kick-back channel runs between the left wall and the left rail */
const RING = Array.from({length: 10}, (_, k) => { const an = -Math.PI / 2 + k * Math.PI / 5; return [82 + Math.cos(an) * 26, 66 + Math.sin(an) * 26]; });
const LANE = {x: 153, y: 185};
const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// the static walls as line segments [x1, y1, x2, y2]
const WALLS = (() => {
  // a rounded-rectangle outline: side walls, two quarter-circle corners and a flat top
  const w = [[LEFT, TOP.y, LEFT, H - 4], [RAIL, RAIL_Y[0], RAIL, RAIL_Y[1]], [RAIL, RAIL_Y[1], FEED[0], FEED[2]], [RAIL_R, RAIL_Y[0], RAIL_R, RAIL_Y[1]], [RAIL_R, RAIL_Y[1], FEED[1], FEED[2]], [LANE_X, GATE[1], LANE_X, LANE_END], [LANE_OUT, GATE[0] + 10, LANE_OUT, LANE_END], [LANE_X, LANE_END, LANE_OUT, LANE_END], [LANE_OUT, GATE[0] + 10, LANE_X, GATE[0]], [TOP.xl, 4, TOP.xr, 4]];
  for (const [cx, a0] of [[TOP.xl, Math.PI], [TOP.xr, Math.PI * 1.5]]) { let px = cx + TOP.r * Math.cos(a0), py = TOP.y + TOP.r * Math.sin(a0); for (let k = 1; k <= 12; k++) { const an = a0 + k / 12 * Math.PI / 2, x = cx + TOP.r * Math.cos(an), y = TOP.y + TOP.r * Math.sin(an); w.push([px, py, x, y]); px = x; py = y; } }
  return w;
})();

function createGame(seed = 0, balls = 3) {
  return {rng: rng(seed | 0), t: 0, score: 0, ballsLeft: balls, phase: 'launch', balls: [], lit: [false, false, false], bloom: 0, blooms: 0, save: 0, nudges: 0, tilt: false,
    ballT: 0, fl: FLIPS.map(() => ({a: REST})), hit: BUMPERS.map(() => 0), rolls: ROLLS.map(() => false), rollHit: ROLLS.map(() => 0), kick: [0, 0], mult: 1, combo: 0, comboT: 0, saucer: 0, saucerCd: 0, rainbows: 0, bursts: [], letterHit: [0, 0, 0], starLit: [false, false, false], starHit: [0, 0, 0], sling: [0, 0], pops: [], sparkles: 0, events: [], launched: 0};
}
const placeLane = g => { g.balls = [{x: LANE.x, y: LANE.y, vx: 0, vy: 0}]; g.phase = 'launch'; };
function launch(g) {
  if (g.phase !== 'launch') return false;
  if (!g.balls.length) placeLane(g);
  const b = g.balls[0]; b.vy = -(330 + g.rng() * 26); b.vx = 0; g.kbUsed = false; g.phase = 'play'; g.save = g.launched === 0 ? 14 : 8; g.launched++; g.nudges = 0; g.tilt = false; g.ballT = 0; g.events.push('launch'); return true;
}
function nudge(g) {
  if (g.phase !== 'play' || g.tilt) return false; g.nudges++;
  if (g.nudges > 3) { g.tilt = true; g.events.push('tilt'); return false; }
  for (const b of g.balls) { b.vx += (g.rng() - 0.5) * 36; b.vy -= 14; } g.events.push('nudge'); return true;
}

// ball against a capsule (segment plus thickness); sv is the surface velocity at the contact, e the bounciness
function bounce(b, ax, ay, bx, by, thick, e, svx = 0, svy = 0, kick = 0) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1; let t = ((b.x - ax) * dx + (b.y - ay) * dy) / len2; t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy; let nx = b.x - cx, ny = b.y - cy; const d = Math.hypot(nx, ny), R = BALL_R + thick; if (d >= R || d === 0) return null;
  nx /= d; ny /= d; b.x = cx + nx * R; b.y = cy + ny * R;
  const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny; if (vn >= 0) return {t, vn: 0};
  const j = -(1 + e) * vn + kick; b.vx += j * nx; b.vy += j * ny; return {t, vn: -vn, cx, cy};
}
function flipperPose(g, i) { const a = g.fl[i].a, [px, py] = PIV[i], dir = FLIPS[i].dir, FL = FLIPS[i].len; return {px, py, tx: px + dir * FL * Math.cos(a), ty: py + FL * Math.sin(a), a, dir}; }

const burst = (g, x, y, kind) => { g.bursts.push({x, y, kind}); if (g.bursts.length > 24) g.bursts.shift(); };
const pop = (g, x, y, text) => { g.pops.push({x, y, text, t: 0}); if (g.pops.length > 10) g.pops.shift(); };
function substep(g, dt, input) {
  const want = (!g.tilt && g.phase !== 'over');
  for (let i = 0; i < FLIPS.length; i++) { const f = g.fl[i], up = want && !!input[FLIPS[i].key], target = up ? UP : REST, prev = f.a; f.a += Math.max(-FSPEED * dt, Math.min(FSPEED * dt, target - f.a)); f.w = (f.a - prev) / dt; }
  if (g.phase === 'play') g.ballT += dt; g.bloom = Math.max(0, g.bloom - dt); g.lock = Math.max(0, (g.lock || 0) - dt); g.starLock = Math.max(0, (g.starLock || 0) - dt); g.spotCd = Math.max(0, (g.spotCd || 0) - dt); g.save = Math.max(0, g.save - dt); for (let k = 0; k < g.hit.length; k++) g.hit[k] = Math.max(0, g.hit[k] - dt); for (let k = 0; k < g.rollHit.length; k++) g.rollHit[k] = Math.max(0, g.rollHit[k] - dt); g.kick[0] = Math.max(0, g.kick[0] - dt); g.kick[1] = Math.max(0, g.kick[1] - dt); g.comboT = Math.max(0, g.comboT - dt); if (!g.comboT) g.combo = 0; g.saucer = Math.max(0, g.saucer - dt); g.saucerCd = Math.max(0, g.saucerCd - dt); g.rollLock = Math.max(0, (g.rollLock || 0) - dt);
  for (let k = 0; k < 3; k++) { g.letterHit[k] = Math.max(0, g.letterHit[k] - dt); g.starHit[k] = Math.max(0, g.starHit[k] - dt); } g.sling[0] = Math.max(0, g.sling[0] - dt); g.sling[1] = Math.max(0, g.sling[1] - dt); for (const q of g.pops) q.t += dt; while (g.pops.length && g.pops[0].t > 1) g.pops.shift();
  const live = [];
  for (const b of g.balls) {
    if (g.phase === 'launch') { live.push(b); continue; }
    if (b.hold > 0) { /* in the saucer: held for a moment, then thrown back across the table */
      b.hold -= dt; b.x = SAUCER.x; b.y = SAUCER.y; b.vx = b.vy = 0;
      if (b.hold <= 0) { b.hold = 0; b.vx = 160 + g.rng() * 40; b.vy = -(40 + g.rng() * 40); /* aimed at the star bumper */ g.saucerCd = 1.2; g.score += 500 * g.mult; g.events.push('eject'); burst(g, SAUCER.x, SAUCER.y, 'eject'); pop(g, SAUCER.x + 12, SAUCER.y - 8, '+' + 500 * g.mult); }
      live.push(b); continue; }
    b.vy += G * (1 + Math.max(0, g.ballT - 30) / 15) * dt; b.x += b.vx * dt; b.y += b.vy * dt; /* a ball that lasts too long grows heavier */
    for (const s of WALLS) bounce(b, s[0], s[1], s[2], s[3], 0.6, 0.42);
    /* the opening from the launch lane is one-way: a ball inside the table bounces off it */
    if (b.vx > 0 && b.y > GATE[0] && b.y < GATE[1] + 2 && b.x + BALL_R > LANE_X - 0.6 && b.x < LANE_X + 2) { b.x = LANE_X - 0.6 - BALL_R; b.vx *= -0.5; }
    /* a ball that sits still for a while (wedged in a corner) gets a kick */
    if (Math.hypot(b.vx, b.vy) < 10) { b.rest = (b.rest || 0) + dt; if (b.rest > (b.x > LANE_X ? 0.4 : 2.5)) { b.vy = b.x > LANE_X ? -340 : -150; b.vx = b.x > LANE_X ? 0 : (g.rng() - 0.5) * 90; /* a ball that fell back down the lane is fired again */ b.rest = 0; g.events.push('kick'); } } else b.rest = 0;
    for (let i = 0; i < FLIPS.length; i++) {
      const p = flipperPose(g, i), w = g.fl[i].w || 0, r = bounce(b, p.px, p.py, p.tx, p.ty, FT, 0.4, 0, 0);
      if (r && w) { /* a moving flipper hits harder: add its surface speed along the normal */
        const dist = Math.hypot(r.cx - p.px, r.cy - p.py), sx = p.dir > 0 ? -Math.sin(p.a) : Math.sin(p.a), sy = Math.cos(p.a), svx = w * dist * sx, svy = w * dist * sy;
        const nx = (b.x - r.cx) / (BALL_R + FT), ny = (b.y - r.cy) / (BALL_R + FT), vn = (b.vx - svx) * nx + (b.vy - svy) * ny; if (vn < 0) { const j = -(1 + 0.6) * vn; b.vx += j * nx; b.vy += j * ny; }
      }
    }
    SLINGS.forEach((sl, k) => { const r = bounce(b, sl.a[0], sl.a[1], sl.b[0], sl.b[1], 1.2, 0.55, 0, 0, 12); if (r && r.vn > 10) { g.score += 10; g.sling[k] = 0.15; g.events.push('sling'); burst(g, r.cx, r.cy, 'sling'); } });
    KICKERS.forEach((kc, k) => { const r = bounce(b, kc.a[0], kc.a[1], kc.b[0], kc.b[1], 1.2, 0.6, 0, 0, 22); if (r && r.vn > 8) { g.score += 20; g.kick[k] = 0.18; g.events.push('kicker'); burst(g, r.cx, r.cy, 'sling'); } });
    BUMPERS.forEach((m, k) => { const r = bounce(b, m.x, m.y, m.x, m.y, m.r, 0.85, 0, 0, m.big ? 44 : 32); if (r && r.vn > 4) { const pts = (m.big ? 150 : 100) * (g.bloom > 0 ? 2 : 1) * g.mult; g.score += pts; g.hit[k] = 0.25; g.events.push(m.big ? 'bigbumper' : 'bumper'); burst(g, m.x, m.y, m.big ? 'big' : 'bumper'); pop(g, m.x, m.y - m.r - 4, '+' + pts);
      g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 1.5; if (g.combo % 5 === 0) { const bonus = 250 * (g.combo / 5); g.score += bonus; g.events.push('combo'); burst(g, m.x, m.y, 'combo'); pop(g, CX, 144, 'COMBO ' + g.combo + ' +' + bonus); } } });
    ROLLS.forEach((ro, k) => { if (!g.rollLock && !g.rolls[k] && Math.hypot(b.x - ro.x, b.y - ro.y) < BALL_R + 2.5) { g.rolls[k] = true; g.rollHit[k] = 0.4; g.score += 20; g.events.push('roll'); burst(g, ro.x, ro.y, 'roll');
      if (g.rolls.every(Boolean)) { g.rolls = ROLLS.map(() => false); g.rollLock = 1.5; g.mult = Math.min(5, g.mult + 1); g.rainbows++; g.score += 2000; g.events.push('rainbow'); burst(g, CX, 106, 'rainbow'); pop(g, CX, 98, 'X' + g.mult + ' +2000'); } } });
    if (!g.saucerCd && Math.hypot(b.x - SAUCER.x, b.y - SAUCER.y) < 4.5) { b.hold = 0.7; g.saucer = 0.7; g.events.push('saucer'); burst(g, SAUCER.x, SAUCER.y, 'saucer'); live.push(b); continue; }
    TARGETS.forEach((l, k) => { if (!g.lock && !g.lit[k] && Math.hypot(b.x - l.x, b.y - l.y) < BALL_R + 5) { g.lit[k] = true; g.score += l.v; g.letterHit[k] = 0.4; g.events.push('letter'); burst(g, l.x, l.y, 'roll'); pop(g, l.x, l.y + 16, '+' + l.v); if (g.lit.every(Boolean)) { g.lit = [false, false, false]; g.bloom = 20; g.lock = 1.5; g.blooms++; g.score += 500; g.events.push('bloom'); burst(g, CX, 40, 'bloom'); pop(g, CX, 36, 'BLOOM +500'); if (g.balls.length < 2) g.extra = true; } } });
    SQUARES.forEach((st, k) => { if (!g.starLock && !g.starLit[k] && Math.hypot(b.x - st.x, b.y - st.y) < BALL_R + 3.5) { g.starLit[k] = true; g.score += 25; g.starHit[k] = 0.4; g.events.push('star'); burst(g, st.x, st.y, 'roll'); pop(g, st.x + 14, st.y - 4, '+25');
      if (g.starLit.every(Boolean)) { g.starLit = [false, false, false]; g.score += 1000; g.save = Math.max(g.save, 10); g.sparkles++; g.starLock = 1.5; g.events.push('sparkle'); burst(g, CX, 106, 'rainbow'); pop(g, CX, 150, 'TARGETS +1000'); } } });
    if (!g.spotCd && Math.hypot(b.x - SPOT.x, b.y - SPOT.y) < BALL_R + 3.5) { g.spotCd = 1; g.score += 250; g.events.push('star'); burst(g, SPOT.x, SPOT.y, 'bumper'); pop(g, SPOT.x + 16, SPOT.y - 8, '+250'); }
    /* the kick-back at the bottom of the left channel saves one ball per launch */
    if (!g.kbUsed && b.x < RAIL && b.y > 190 && b.vy > 0) { g.kbUsed = true; b.vy = -340; b.vx = 3; g.score += 100; g.events.push('kickback'); burst(g, 21.5, 192, 'eject'); pop(g, 44, 190, 'KICK BACK'); }
    const sp = Math.hypot(b.vx, b.vy); if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; } /* the cap comes after the collisions, so no impulse can exceed it */
    if (b.y > H - 6) { g.events.push('drain'); continue; }
    live.push(b);
  }
  g.balls = live;
  if (g.extra && g.phase === 'play') { g.extra = false; g.balls.push({x: 65, y: 12, vx: (g.rng() - 0.5) * 60, vy: 40}); }
  if (g.phase === 'play' && g.ballT > 100 && g.balls.length) { g.balls = []; g.save = 0; g.events.push('timeout'); } /* a ball that never drains is called after 100 s */
  if (g.phase === 'play' && !g.balls.length) {
    if (g.save > 0) { placeLane(g); g.events.push('saved'); launch(g); g.launched--; g.save = 0; /* one free save per launch */ }
    else { g.ballsLeft--; g.bloom = 0; g.mult = 1; g.combo = 0; if (g.ballsLeft <= 0) { g.phase = 'over'; g.events.push('over'); } else placeLane(g); }
  }
}
// One fixed step of 1/120 s: four sub-steps. input = {left, right}
function step(g, input = {}) {
  if (g.phase === 'over') return g; const dt = 1 / HZ / SUB; for (let k = 0; k < SUB; k++) substep(g, dt, input); g.t += 1 / HZ; return g;
}
const start = (seed = 0, balls = 3) => { const g = createGame(seed, balls); placeLane(g); return g; };

// ---- drawing ----
// The table is drawn on a finer pixel grid than the physics (F art pixels per table unit, 160 x 240 art pixels shown at 2x),
// after Codex's reference and the owner's mock-up (2026-10-29): a gold-framed B-L-P plaque row, flower bumpers in leafy cups with
// dotted orbits, star targets, a garden bridge scene with a pond, leaf slingshots, a scrollwork panel under the flippers.
const F = 5 / 3, AW = 273, AH = 347, a = v => Math.round(v * F);
const COL = {petal: '#ff8fd8', petalDark: '#c2408f', petalLight: '#ffd6ef', yolk: '#ffe58a', cream: '#fffbfe', leaf: '#3f9a45', leafLight: '#8be08b', leafDark: '#1f5a2a', gold: '#d9b350', goldDark: '#8a6a24', goldLight: '#fff0b8', neon: '#33f5ff', neonDark: '#0f6a78'};
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function px(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
function disc(g, cx, cy, r, c) { g.fillStyle = c; const R = Math.max(0, Math.round(r)); for (let dy = -R; dy <= R; dy++) { const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy))); g.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1); } }
function line(g, x0, y0, x1, y1, c, th = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n) - (th > 1 ? 1 : 0), Math.round(y0 + (y1 - y0) * i / n) - (th > 1 ? 1 : 0), th, th); }
function tri(g, p, q, r2, col) { const ys = [p[1], q[1], r2[1]], y0 = Math.round(Math.min(...ys)), y1 = Math.round(Math.max(...ys)); g.fillStyle = col;
  for (let y = y0; y <= y1; y++) { const xs = []; for (const [m, n] of [[p, q], [q, r2], [r2, p]]) { if ((m[1] <= y && n[1] > y) || (n[1] <= y && m[1] > y)) xs.push(m[0] + (y - m[1]) / (n[1] - m[1]) * (n[0] - m[0])); } if (xs.length > 1) { const x0 = Math.round(Math.min(...xs)), x1 = Math.round(Math.max(...xs)); g.fillRect(x0, y, x1 - x0 + 1, 1); } } }
function words(g, str, x, y, color, align = 'center', scale = 1) { const T = root.BlipGacha; if (T) T.text(g, String(str).toUpperCase(), x, y, {color, shadow: '#120a2a', align, scale}); }
function setup(cv) { cv.width = AW * S; cv.height = AH * S; cv.style.height = `min(${AH * S}px, calc(100vh - 250px))`; cv.style.width = 'auto'; cv.style.aspectRatio = `${AW} / ${AH}`; cv.style.setProperty('--cv-w', AW * S + 'px'); cv.style.setProperty('--cv-r', AW / AH); const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(S, 0, 0, S, 0, 0); return g; }
const inField = (x, y) => { if (x < LEFT + 0.5 || x > LANE_OUT - 0.5 || y < 4.5 || y > H - 4) return false; if (x > LANE_X) return y < LANE_END && y > GATE[0] + (x - LANE_X);
  if (y < TOP.y && x < TOP.xl && Math.hypot(x - TOP.xl, y - TOP.y) > TOP.r - 0.5) return false; if (y < TOP.y && x > TOP.xr && Math.hypot(x - TOP.xr, y - TOP.y) > TOP.r - 0.5) return false;
  if (x > RAIL && x < FEED[0] && y > RAIL_Y[1] + (x - RAIL) * 12 / 32) return false; if (x < RAIL_R && x > FEED[1] && y > RAIL_Y[1] + (RAIL_R - x) * 12 / 32) return false; return true; };
const insideA = (x, y) => inField(x / F, y / F);
const inStar = (x, y, cx, cy, R, r) => { let ins = false; const p = []; for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; p.push([cx + Math.cos(an) * q, cy + Math.sin(an) * q]); } for (let i = 0, j = 9; i < 10; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } return ins; };
// bulbs round the rim of the table: they chase, and all flash together on a big hit
const LIGHTS = (() => { const L = []; for (let y = 160; y >= TOP.y + 6; y -= 10) L.push([LEFT + 3.5, y]); for (let k = 1; k < 7; k++) { const an = Math.PI + k / 7 * Math.PI / 2; L.push([TOP.xl + Math.cos(an) * (TOP.r - 3.5), TOP.y + Math.sin(an) * (TOP.r - 3.5)]); }
  for (let x = TOP.xl + 5; x <= TOP.xr; x += 10) L.push([x, 7.5]); for (let k = 1; k < 7; k++) { const an = Math.PI * 1.5 + k / 7 * Math.PI / 2; L.push([TOP.xr + Math.cos(an) * (TOP.r - 3.5), TOP.y + Math.sin(an) * (TOP.r - 3.5)]); } for (let y = GATE[1] + 8; y <= 160; y += 10) L.push([LANE_X - 3.5, y]); const busy = [SAUCER, ...SQUARES, SPOT, DOTS]; return L.filter(([x, y]) => !busy.some(q => Math.hypot(q.x - x, q.y - y) < 9)); })();
const STAR_BM = ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'];
const drawStar = (g, cx, cy, c, hi) => STAR_BM.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') px(g, cx - 4 + i, cy - 4 + j, hi && j < 4 && i === 4 ? hi : c); }));
const sparkle = (g, x, y, c, big) => { px(g, x, y, '#fffbfe'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(g, x + dx, y + dy, c); if (big) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) px(g, x + dx, y + dy, c); };
const whiteFlower = (g, x, y) => { for (const [dx, dy] of [[0, -2], [2, -1], [1, 2], [-1, 2], [-2, -1]]) rect(g, x + dx - 1, y + dy - 1, 2, 2, '#fffbfe'); rect(g, x - 1, y - 1, 2, 2, COL.yolk); };
// the static scenery, drawn once: a night table with rays fanning up from the flippers and a big star behind the star bumper
function drawBase(g) {
  rect(g, 0, 0, AW, AH, '#180c3a');
  const big = BUMPERS.find(m => m.big), bx = a(big.x), by = a(big.y), ox = a(CX), oy = a(194);
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { if (!insideA(x + 0.5, y + 0.5)) continue; const ray = Math.floor((Math.atan2(y - oy, x - ox) + Math.PI) * 14 / Math.PI) % 2;
    px(g, x, y, Math.abs(Math.hypot(x - bx, y - by) - 32) < 1.5 ? '#b9a4ee' : Math.hypot(x - bx, y - by) < 32 ? '#33216a' : inStar(x, y, bx, by, 54, 30) ? '#694db1' : inStar(x, y, bx, by, 74, 40) ? (ray ? '#3a2678' : '#45308a') : ray ? '#24164e' : '#2a1a58'); }
  // chevrons pointing up the middle, the lane to the right with gold arrows
  for (const [y, c, w] of [[a(172), '#694db1', 15], [a(161), '#5a42a4', 13], [a(151), '#4d3496', 11], [a(142), '#3a2678', 9]]) { tri(g, [ox, y - 10], [ox - w, y + 2], [ox + w, y + 2], c); tri(g, [ox, y - 3], [ox - w, y + 6], [ox + w, y + 6], '#2a1a58'); }
  for (const y of [a(128), a(140), a(152)]) tri(g, [a(LANE.x), y - 4], [a(LANE.x) - 3, y + 1], [a(LANE.x) + 3, y + 1], COL.gold);
  // dotted orbits round the bumpers
  for (const m of BUMPERS) for (let k = 0; k < 360; k += (m.big ? 8 : 12)) px(g, a(m.x) + Math.cos(k * Math.PI / 180) * (a(m.r) + 8), a(m.y) + Math.sin(k * Math.PI / 180) * (a(m.r) + 8), '#694db1');
  // neon rails: the real walls
  for (const s of WALLS) { line(g, a(s[0]), a(s[1]) + 1, a(s[2]), a(s[3]) + 1, COL.neonDark, 3); line(g, a(s[0]), a(s[1]), a(s[2]), a(s[3]), COL.neon, 2); }
  for (const s of WALLS) line(g, a(s[0]) + 1, a(s[1]) + 1, a(s[2]) + 1, a(s[3]) + 1, '#bff9ff', 1);
  for (let y = a(GATE[0]) + 3; y < a(GATE[1]); y += 4) rect(g, a(LANE_X), y, 2, 2, '#ffc2ea'); /* the one-way flap */
  // the slingshot bodies (leafy wedges) and the saucer cup
  disc(g, a(SAUCER.x), a(SAUCER.y), 9, COL.goldDark); disc(g, a(SAUCER.x), a(SAUCER.y), 8, COL.gold); disc(g, a(SAUCER.x), a(SAUCER.y), 6, '#120a2a'); disc(g, a(SAUCER.x) + 1, a(SAUCER.y) + 1, 4, '#24164e');
}
function drawBumper(g, m, hit, awake) {
  const cx = a(m.x), cy = a(m.y), wake = hit > 0, z = (m.r / 6) * (1 + hit * 1.4); /* a hit bumper swells, then settles */
  if (wake) { disc(g, cx, cy, 17 * z, '#ffd0f044'); disc(g, cx, cy, 14 * z, '#ffd0f077'); }
  disc(g, cx, cy + 3, 12 * z, COL.leafDark); disc(g, cx, cy + 2, 11 * z, COL.leaf);
  for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4 + (wake ? 0.2 : 0), rr = (wake ? 9 : 8) * z; disc(g, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr - 1, 4 * z, m.big ? (k % 2 ? '#fff0b8' : COL.yolk) : m.violet ? (k % 2 ? '#e4d6ff' : '#c9a8ff') : k % 2 ? '#ffc2ea' : COL.petal); px(g, cx + Math.cos(ang) * (rr + 1), cy + Math.sin(ang) * (rr + 1) - 2, COL.petalLight); }
  disc(g, cx, cy, 7 * z, m.big ? COL.petalDark : '#e8b84a'); disc(g, cx, cy - 1, 6 * z, m.big ? COL.petal : COL.yolk); if (m.big) drawStar(g, cx, cy - 8, '#fff6c8', '#ffffff'); rect(g, cx - 4, cy - 5, 3, 1, '#fff6c8'); px(g, cx - 5, cy - 4, '#fff6c8');
  if (wake || awake) { rect(g, cx - 4, cy - 2, 2, 3, '#3b2a5c'); rect(g, cx + 2, cy - 2, 2, 3, '#3b2a5c'); rect(g, cx - 2, cy + 2, 5, 2, '#3b2a5c'); rect(g, cx - 1, cy + 3, 3, 1, '#ff8a8a'); }
  else { rect(g, cx - 5, cy - 1, 3, 1, '#3b2a5c'); rect(g, cx + 2, cy - 1, 3, 1, '#3b2a5c'); px(g, cx - 5, cy, '#3b2a5c'); px(g, cx + 4, cy, '#3b2a5c'); rect(g, cx - 2, cy + 2, 4, 1, '#3b2a5c'); px(g, cx - 3, cy + 1, '#3b2a5c'); px(g, cx + 2, cy + 1, '#3b2a5c'); }
  rect(g, cx - 6, cy + 1, 2, 2, '#ff9fc8'); rect(g, cx + 4, cy + 1, 2, 2, '#ff9fc8');
}
function draw(g, base, game, now, fx) {
  const calm = fx.reduced, sh = calm ? 0 : fx.shake; g.save(); if (sh > 0.2) g.translate(Math.round((Math.random() - 0.5) * sh * 2), Math.round((Math.random() - 0.5) * sh * 2));
  g.drawImage(base, 0, 0, AW, AH);
  // rim bulbs: a slow chase, a fast one in Bloom mode, all on together right after a big hit
  { const fast = game.bloom > 0, tick = Math.floor(now / (fast ? 60 : 130)); LIGHTS.forEach(([lx, ly], i) => { const on = fx.flash > 0.25 || (calm ? i % 3 === 0 : (i + tick) % (fast ? 2 : 4) === 0); if (on) { disc(g, a(lx), a(ly), 3, '#ffe58a55'); disc(g, a(lx), a(ly), 1.6, '#fff6c8'); } else disc(g, a(lx), a(ly), 1.6, '#694db1'); }); }
  ROLLS.forEach((ro, k) => { const lit = game.rolls[k] || game.rollHit[k] > 0, x = a(ro.x), y = a(ro.y); if (lit) disc(g, x, y, 9, '#fff6c855'); disc(g, x, y, 6, lit ? COL.gold : '#24164e'); disc(g, x, y, 5, lit ? '#fff6c8' : '#4d3496'); disc(g, x, y - 1, 3, lit ? '#ffffff' : '#694db1'); });
  KICKERS.forEach((kc, k) => { const flash = game.kick[k] > 0; line(g, a(kc.a[0]), a(kc.a[1]) + 1, a(kc.b[0]), a(kc.b[1]) + 1, COL.petalDark, 4); line(g, a(kc.a[0]), a(kc.a[1]), a(kc.b[0]), a(kc.b[1]), flash ? '#ffffff' : COL.petal, 3); for (const e of [kc.a, kc.b]) { disc(g, a(e[0]), a(e[1]), 2.4, COL.goldDark); disc(g, a(e[0]), a(e[1]), 1.6, COL.goldLight); } });
  if (game.saucer > 0) { const r = 6 + Math.floor(now / 60) % 4 * 2; disc(g, a(SAUCER.x), a(SAUCER.y), r, '#fff6c844'); disc(g, a(SAUCER.x), a(SAUCER.y), 5, '#fff6c8'); }
  TARGETS.forEach((l, k) => { const lit = game.lit[k] || game.letterHit[k] > 0, x = a(l.x), y = a(l.y); if (lit) disc(g, x, y, 18, '#ffe58a55'); disc(g, x, y, 14, COL.goldDark); disc(g, x, y, 13, COL.gold); disc(g, x, y, 11, lit ? '#fff6c8' : '#33216a'); words(g, l.v, x, y - 3, lit ? '#7a4a00' : '#e4d6ff'); });
  { const bigHit = game.hit[BUMPERS.findIndex(m => m.big)] > 0; RING.forEach(([rx, ry], k) => { const on = bigHit || fx.flash > 0.25 || k < game.combo; if (on) disc(g, a(rx), a(ry), 7, '#fff6c855'); disc(g, a(rx), a(ry), 4, on ? COL.gold : COL.goldDark); disc(g, a(rx), a(ry), 3, on ? '#fff6c8' : '#33216a'); disc(g, a(rx), a(ry), 1, on ? '#ffffff' : '#694db1'); }); }
  [[0, 0], [-5, 0], [5, 0], [0, -5], [0, 5]].forEach(([dx, dy], k) => { const on = k < game.mult; disc(g, a(DOTS.x) + dx * F, a(DOTS.y) + dy * F, 2, on ? '#fff6c8' : '#4d3496'); }); /* five dots: the multiplier */
  { const on = !game.kbUsed, x = a(21.5), y = a(196); tri(g, [x, y - 6], [x - 4, y + 1], [x + 4, y + 1], on ? COL.yolk : '#4d3496'); rect(g, x - 5, y + 3, 11, 2, on ? COL.gold : '#33216a'); }
  { const lit = game.spotCd > 0, x = a(SPOT.x), y = a(SPOT.y); disc(g, x, y, 8, lit ? '#ffe58a' : '#33216a'); disc(g, x, y, 7, lit ? '#fff6c8' : '#24164e'); drawStar(g, x, y, lit ? '#b8942a' : '#8a7440', null); }
  SQUARES.forEach((st, k) => { const lit = game.starLit[k] || game.starHit[k] > 0, x = a(st.x), y = a(st.y); if (lit) disc(g, x, y, 8, '#ffe58a55'); rect(g, x - 4, y - 5, 8, 10, COL.goldDark); rect(g, x - 3, y - 4, 6, 8, lit ? '#fff6c8' : '#4d3496'); rect(g, x - 3, y - 4, 6, 1, lit ? '#ffffff' : '#694db1'); });
  SLINGS.forEach((sl, k) => { const flash = game.sling[k] > 0, n = 16; for (const [r, c] of [[4.5, COL.goldDark], [3.5, flash ? '#ffffff' : COL.gold], [1.5, flash ? '#ffffff' : COL.goldLight]]) for (let q = 0; q <= n; q++) disc(g, a(sl.a[0] + (sl.b[0] - sl.a[0]) * q / n) - (r < 2 ? 1 : 0), a(sl.a[1] + (sl.b[1] - sl.a[1]) * q / n) - (r < 2 ? 1 : 0), r, c); });
  BUMPERS.forEach((m, k) => drawBumper(g, m, game.hit[k], game.bloom > 0 && Math.floor(now / 250) % 2 === 0));
  if (game.bloom > 0 && !fx.reduced) for (let k = 0; k < 14; k++) { const x = 14 + ((k * 61 + Math.sin(now / 700 + k) * 9 + 400) % 132), y = (now / 22 + k * 31) % AH; if (insideA(x, y)) { rect(g, x, y, 2, 2, k % 2 ? COL.petal : COL.petalLight); px(g, x + 2, y + 2, COL.petal); } }
  if (game.save > 0 && game.phase === 'play' && (game.save > 2 || Math.floor(now / 120) % 2 === 0)) for (let x = a(PIV[0][0]); x <= a(PIV[1][0]) - 4; x += 6) { const y = a(196); rect(g, x, y, 5, 3, COL.petal); rect(g, x + 1, y - 1, 3, 1, COL.petalLight); px(g, x + 2, y + 3, COL.petalDark); }
  if (game.phase === 'launch') { const x0 = a(LANE_X) + 5, y0 = a(LANE_END) + 2; for (let y = y0; y < y0 + 10; y += 2) { rect(g, x0 + (y % 4 ? 0 : 1), y, 6, 1, '#9aa8c4'); } rect(g, x0 + 1, y0 - 2, 4, 1, '#e6edf7'); }
  for (let i = 0; i < FLIPS.length; i++) { const p = flipperPose(game, i), L = FLIPS[i].len * F, px0 = p.px * F, py0 = p.py * F; for (let t = 0; t <= L; t++) { const x = px0 + p.dir * t * Math.cos(p.a), y = py0 + t * Math.sin(p.a), th = 9 - 4 * t / L; disc(g, x, y, th / 2 + 1, COL.petalDark); }
    for (let t = 0; t <= L; t++) { const x = px0 + p.dir * t * Math.cos(p.a), y = py0 + t * Math.sin(p.a), th = 9 - 4 * t / L; disc(g, x, y, th / 2 - 0.2, COL.petal); disc(g, x, y - 1.2, th / 2 - 1.8, '#ffc2ea'); }
    disc(g, px0, py0, 7, COL.goldDark); disc(g, px0, py0, 6, '#2a6a30'); disc(g, px0, py0, 5, '#4aaa4a'); whiteFlower(g, px0, py0); }
  for (const b of game.balls) { const tr = fx.trail.get(b) || []; tr.forEach((q, k) => { g.globalAlpha = 0.1 + k * 0.05; disc(g, a(q[0]), a(q[1]), 4, game.bloom > 0 ? '#ffc2ea' : '#bff9ff'); }); g.globalAlpha = 1; }
  for (const b of game.balls) { const x = a(b.x), y = a(b.y); disc(g, x, y + 1, 5, '#5a6a8a'); disc(g, x, y, 5, '#9aa8c4'); disc(g, x, y - 1, 4, '#dfe6f5'); disc(g, x - 1, y - 2, 2, '#ffffff'); px(g, x + 2, y + 2, '#7a8aaa'); }
  for (const q of game.pops) { const age = q.t; g.globalAlpha = Math.max(0, 1 - age * age); words(g, q.text, a(q.x), a(q.y) - age * 12, '#ffe58a'); g.globalAlpha = 1;
    if (age < 0.4 && !fx.reduced) for (let k = 0; k < 4; k++) { const ang = k * Math.PI / 2 + 0.7, d = 5 + age * 22; sparkle(g, a(q.x) + Math.cos(ang) * d, a(q.y) + 10 + Math.sin(ang) * d, '#fff6c8'); } }
  // reactions: shock rings and sparks thrown by every hit
  for (const r of fx.rings) { const R = 4 + r.t * r.sp, n = Math.max(10, Math.floor(R * 1.6)); g.globalAlpha = Math.max(0, 1 - r.t / r.life); for (let k = 0; k < n; k++) { const an = k / n * Math.PI * 2; rect(g, a(r.x) + Math.cos(an) * R, a(r.y) + Math.sin(an) * R, r.w, r.w, r.c); } g.globalAlpha = 1; }
  for (const q of fx.parts) { g.globalAlpha = Math.max(0, 1 - q.t / q.life); rect(g, q.x, q.y, q.s, q.s, q.c); g.globalAlpha = 1; }
  for (let k = 0; k < game.ballsLeft; k++) { disc(g, 14 + k * 11, AH - 6, 3, '#9aa8c4'); disc(g, 14 + k * 11, AH - 7, 2, '#dfe6f5'); }
  if (game.mult > 1) words(g, 'x' + game.mult, a(CX), a(201), '#ffe58a', 'center', 2);
  if (game.combo > 1 && game.comboT > 0) words(g, game.combo + ' combo', a(CX), a(138), '#ffc2ea');
  if (game.bloom > 0) { rect(g, 14, 4, AW - 28, 1, COL.yolk); rect(g, 14, AH - 5, AW - 28, 1, COL.yolk); }
  if (game.tilt) words(g, 'tilt', a(CX), a(92), '#ff6b8a', 'center', 2);
  if (game.phase === 'launch' && !fx.hideHint) { const x0 = a(CX) - 50, y0 = a(88); rect(g, x0, y0, 100, 20, COL.goldDark); rect(g, x0 + 1, y0 + 1, 98, 18, COL.gold); rect(g, x0 + 2, y0 + 2, 96, 16, '#0a2c4c'); rect(g, x0 + 2, y0 + 2, 96, 1, '#1a5a7c'); words(g, 'press space', a(CX), y0 + 6, '#bff9ff'); }
  g.restore();
  if (!calm && fx.flash > 0) { g.globalAlpha = Math.min(0.45, fx.flash * 0.5); rect(g, 0, 0, AW, AH, fx.flashC); g.globalAlpha = 1; }
}
// what each kind of burst throws: [sparks, spark speed, ring speed, shake, flash, colours]
const BURST = {bumper: [10, 70, 70, 2, 0, ['#ffc2ea', '#ff8fd8', '#fff6c8']], big: [22, 110, 110, 4, 0.5, ['#fff6c8', '#ffe58a', '#ffffff']], sling: [5, 50, 0, 1, 0, ['#8be08b', '#ffffff']], roll: [6, 40, 45, 0, 0, ['#fff6c8', '#ffffff']],
  saucer: [8, 30, 40, 0, 0, ['#ffe58a']], eject: [26, 130, 130, 5, 0.7, ['#ffe58a', '#ffffff', '#33f5ff']], combo: [30, 140, 150, 5, 0.6, ['#ff8fd8', '#ffffff', '#ffe58a']], rainbow: [60, 170, 190, 7, 1, ['#ff8fd8', '#33f5ff', '#ffe58a', '#8be08b', '#ffffff']], bloom: [60, 170, 190, 7, 1, ['#ff8fd8', '#ffd6ef', '#ffffff', '#ffe58a']]};
function react(fx, b) {
  const [n, sp, ring, shake, flash, cols] = BURST[b.kind] || BURST.roll, few = fx.reduced ? 0.3 : 1;
  for (let k = 0; k < n * few; k++) { const an = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8); fx.parts.push({x: a(b.x), y: a(b.y), vx: Math.cos(an) * v, vy: Math.sin(an) * v - 20, t: 0, life: 0.35 + Math.random() * 0.45, s: Math.random() < 0.3 ? 2 : 1, c: cols[k % cols.length]}); }
  if (ring) { fx.rings.push({x: b.x, y: b.y, t: 0, life: 0.45, sp: ring, w: 1, c: cols[0]}); if (flash) fx.rings.push({x: b.x, y: b.y, t: -0.08, life: 0.6, sp: ring * 1.5, w: 2, c: '#ffffff'}); }
  fx.shake = Math.max(fx.shake, shake); if (flash) { fx.flash = Math.max(fx.flash, flash); fx.flashC = cols[0]; }
  if (fx.parts.length > 260) fx.parts.splice(0, fx.parts.length - 260); if (fx.rings.length > 16) fx.rings.shift();
}
function reactStep(fx, dt) { fx.shake = Math.max(0, fx.shake - dt * 22); fx.flash = Math.max(0, fx.flash - dt * 3); for (const q of fx.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 160 * dt; } fx.parts = fx.parts.filter(q => q.t < q.life); for (const r of fx.rings) r.t += dt; fx.rings = fx.rings.filter(r => r.t < r.life); }

// ---- panels ----
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const best = () => { try { return (JSON.parse(localStorage.getItem('blipBest')) || {}).pinball | 0; } catch { return 0; } };
function lobby(box, o = {}) {
  const w = el('div', 'mini-lobby'); w.append(el('p', 'mini-about', 'Three balls. Light the three round targets at the top for Bloom: a second ball and double points. Light all six dots to raise your multiplier. Z and / (or ← and →) flip, Space launches, N nudges the table (three times, then it tilts).'));
  const solo = el('button', 'mini-go', 'Play solo'); solo.type = 'button'; solo.onclick = () => o.onSolo && o.onSolo({seed: Math.floor(Math.random() * 99999)}); w.append(solo);
  if (o.people && o.people.length) { w.append(el('p', 'mini-q', 'Or play the same table as someone here:')); for (const x of o.people.slice(0, 5)) { const b = el('button', 'mini-pick'); b.type = 'button'; b.append(el('b', '', x.name), el('span', '', 'Challenge: highest score wins')); b.onclick = () => o.onChallenge && o.onChallenge(x, {seed: Math.floor(Math.random() * 99999)}); w.append(b); } }
  box.replaceChildren(w);
}
// o = {versus:{name}, reduced, sfx(kind), onScore(score), onDone({score, blooms}), onClose, onAgain}
function play(box, cfg, o = {}) {
  const game = start(cfg.seed | 0), vs = o.versus || null, cv = el('canvas', 'mini-canvas'), g = setup(cv), base = document.createElement('canvas'); base.width = AW; base.height = AH; drawBase(base.getContext('2d'));
  const head = el('div', 'ld-head'), line1 = el('p', 'ld-line'), foot = el('div', 'mini-bar'), pill = label => { const p = el('div', 'ld-player'), sc = el('span', 'ld-score', '0'); p.append(el('b', '', label), sc); return {p, sc}; };
  const meP = pill('You'), themP = vs ? pill(vs.name) : pill('Best'); themP.sc.textContent = vs ? '0' : String(best()); head.append(meP.p, themP.p);
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Bloom Ball pinball table. Z and slash or the arrow keys flip, space launches.'); line1.setAttribute('aria-live', 'polite');
  const fx = {reduced: !!o.reduced, hideHint: !!o.hideHint, trail: new WeakMap(), parts: [], rings: [], shake: 0, flash: 0, flashC: '#ffffff'}, keys = {left: false, right: false}, lastBloomSay = {n: 0}; let raf = 0, last = 0, acc = 0, stopped = false, finished = false, lastSent = 0, theirs = 0, theirDone = null, mine = null;
  const setKey = (e, on) => { if (e.code === 'KeyZ' || e.code === 'ArrowLeft' || e.code === 'ShiftLeft') keys.left = on; else if (e.code === 'Slash' || e.code === 'ArrowRight' || e.code === 'ShiftRight') keys.right = on; else return false; return true; };
  const onDown = e => { if (setKey(e, true)) { e.preventDefault(); return; } if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (launch(game)) o.sfx && o.sfx('launch'); } else if (e.code === 'KeyN' || e.code === 'ArrowUp') { e.preventDefault(); if (nudge(game)) o.sfx && o.sfx('nudge'); } };
  const onUp = e => { if (setKey(e, false)) e.preventDefault(); };
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * AW / (r.width || AW * S); if (game.phase === 'launch' && x > a(LANE_X - 2)) { launch(game); return; } e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } if (x < a(CX)) keys.left = true; else keys.right = true; });
  const rel = () => { keys.left = keys.right = false; }; cv.addEventListener('pointerup', rel); cv.addEventListener('pointercancel', rel);
  document.addEventListener('keydown', onDown); document.addEventListener('keyup', onUp);
  const say = t => { line1.textContent = t; };
  function handle() {
    for (const b of game.bursts.splice(0)) react(fx, b);
    for (const ev of game.events.splice(0)) { o.sfx && o.sfx(ev); if (ev === 'bloom') say('Bloom! A second ball and double points.'); else if (ev === 'saved') say('Petal shield! The ball is back.'); else if (ev === 'drain') say(game.ballsLeft <= 1 ? 'Last ball' : `${game.ballsLeft} balls left`); else if (ev === 'launch') say(`Ball ${3 - game.ballsLeft + 1} of 3`); else if (ev === 'sparkle') say('Stars! A fresh petal shield and +1000.'); else if (ev === 'rainbow') say(`All six lit! Bumpers now score x${game.mult}.`); else if (ev === 'saucer') say('Gulp!'); else if (ev === 'kickback') say('Kick back! That one was free.'); else if (ev === 'eject') say('Wheee!'); else if (ev === 'combo') say(`${game.combo} bumpers in a row!`); else if (ev === 'timeout') say('That ball took too long. Next one!'); else if (ev === 'tilt') say('Tilt! Flippers are off until the ball drains.'); }
  }
  function frame(now) {
    if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; acc += dt; const inp = {left: keys.left, right: keys.right};
    while (acc >= 1 / HZ) { step(game, inp); acc -= 1 / HZ; } handle(); reactStep(fx, dt);
    meP.sc.textContent = String(game.score); if (vs) themP.sc.textContent = String(theirs); meP.p.classList.toggle('on', !vs || game.score >= theirs); if (vs) themP.p.classList.toggle('on', theirs > game.score);
    if (vs && now - lastSent > 900) { lastSent = now; o.onScore && o.onScore(game.score); }
    for (const b of game.balls) { const t = fx.trail.get(b) || []; t.push([b.x, b.y]); if (t.length > 7) t.shift(); fx.trail.set(b, t); }
    if (game.bloom > 0) { const n = Math.ceil(game.bloom); if (n !== lastBloomSay.n) { lastBloomSay.n = n; say(`Bloom x2 · ${n}s`); } } else lastBloomSay.n = 0;
    if (game.phase === 'over') { finish(); return; } draw(g, base, game, now, fx);
  }
  function finish() {
    if (finished) return; finished = true; cancelAnimationFrame(raf); g.setTransform(S, 0, 0, S, 0, 0); const res = {score: game.score, blooms: game.blooms}; mine = res; o.sfx && o.sfx('end'); o.onDone && o.onDone(res);
    const b0 = best(); rect(g, 0, 0, AW, AH, '#1a1038'); rect(g, 0, 0, AW, 1, '#33f5ff'); rect(g, 0, AH - 1, AW, 1, '#33f5ff'); for (let y = 0; y < AH; y += 7) for (let x = ((y / 7) % 2 ? -7 : 0); x < AW; x += 14) rect(g, x + 1, y + 1, 12, 1, '#2a1b5a');
    words(g, 'game over', AW / 2, 24, '#bff9ff', 'center', 2); words(g, String(res.score), AW / 2, 66, '#ffe58a', 'center', 6); words(g, 'points', AW / 2, 118, '#bff9ff', 'center', 2); words(g, `${res.blooms} bloom${res.blooms === 1 ? '' : 's'}`, AW / 2, 146, '#ffc2ea');
    drawBumper(g, {x: 40, y: 128, r: 6}, 0.2, true); drawBumper(g, {x: 100, y: 128, r: 6}, 0.2, true); cv.setAttribute('aria-label', `Bloom Ball finished with ${res.score} points.`);
    const w = el('div', 'mini-setup'); if (!vs && res.score > b0) w.append(el('p', 'mini-muted', 'New best!')); if (vs) { const v = el('p', 'mini-q'); v.id = 'pin-verdict'; w.append(v); verdict(v); }
    const row = el('div', 'mini-row'); if (!vs) { const again = el('button', 'mini-go', 'Again'); again.type = 'button'; again.onclick = () => o.onAgain && o.onAgain(); row.append(again); } const close = el('button', 'mini-chip', 'Close'); close.type = 'button'; close.onclick = () => o.onClose && o.onClose(); row.append(close); w.append(row); foot.replaceChildren(w); line1.textContent = '';
  }
  function verdict(n) { if (!mine || !n) return; if (theirDone == null) { n.textContent = `Waiting for ${vs.name} to finish…`; return; } n.textContent = mine.score > theirDone ? `You win, ${mine.score} to ${theirDone}!` : mine.score < theirDone ? `${vs.name} wins, ${theirDone} to ${mine.score}.` : `A tie at ${mine.score}!`; }
  box.replaceChildren(head, line1, cv, foot); say(vs ? `Racing ${vs.name} on the same table. Press Space to launch.` : 'Press Space to launch. Z and / flip.'); foot.append(el('p', 'mini-safe', 'Flip: Z and / (or ← →) · Launch: Space · Nudge: N · or click either half of the table'));
  raf = requestAnimationFrame(frame); setTimeout(() => cv.focus(), 0);
  return {
    stop() { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onDown); document.removeEventListener('keyup', onUp); },
    theirScore(v) { if (vs) theirs = Math.max(0, Math.min(99999, v | 0)); },
    theirDone(v) { if (!vs) return; theirDone = Math.max(0, Math.min(99999, v | 0)); themP.sc.textContent = String(theirDone); verdict(box.querySelector('#pin-verdict')); },
    end(note) { stopped = true; cancelAnimationFrame(raf); line1.textContent = note; const v = box.querySelector('#pin-verdict'); if (v) v.textContent = note; else foot.replaceChildren(el('p', 'mini-about', note), (() => { const b = el('button', 'mini-chip', 'Close'); b.type = 'button'; b.onclick = () => o.onClose && o.onClose(); return b; })()); }
  };
}

const api = {lobby, play, rules: {W, H, BALL_R, HZ, SUB, MAXV, WALLS, BUMPERS, TARGETS, SQUARES, SPOT, SLINGS, KICKERS, ROLLS, SAUCER, PIV, createGame, start, launch, nudge, step, flipperPose, rng}};
root.BlipPinball = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
