// Lodge Pool (owner, 2026-12-10: "in the lodge make a pool game with refined physics and gameplay"; pooltool by ekiefl as the
// physics guide). 8-ball on a 7-foot bar table in the Ski Lodge, against Frost (a bot) or two players on one device.
// Physics, after pooltool's ball model (Han 2005 / Leckie & Greenspan): each ball has a velocity and a spin. A struck ball first
// SLIDES (the cloth's sliding friction turns the contact point's slip into roll), then ROLLS (a small rolling friction), and side
// spin decays on its own. Collisions between balls swap the normal velocity and keep each ball's spin, so draw, follow and stun
// come out of the model by themselves. Cushions bounce with restitution and grip the ball, so side spin changes the rebound angle.
// Pocket jaws are hard points the ball can rattle off. Everything is in metres and seconds, stepped at 1/600 s.
// The physics and the 8-ball rules are plain functions, tested in lodge-pool.test.cjs; the canvas and controls sit below them.
(function (root) {
'use strict';
// ---- table and ball (metres) ----
const L = 1.98, W = 0.99, R = 0.028575, G = 9.81;
const MU_S = 0.2, MU_R = 0.012, MU_SP = 0.0127, E_BALL = 0.95, E_RAIL = 0.78, MU_RAIL = 0.14, E_JAW = 0.6, DT = 1 / 600;
const CORNER_GAP = 0.072, SIDE_GAP = 0.058;
const POCKETS = [[-0.012, -0.012, 0.062], [L / 2, -0.034, 0.056], [L + 0.012, -0.012, 0.062], [-0.012, W + 0.012, 0.062], [L / 2, W + 0.034, 0.056], [L + 0.012, W + 0.012, 0.062]];
const JAWS = [[CORNER_GAP, 0], [L / 2 - SIDE_GAP, 0], [L / 2 + SIDE_GAP, 0], [L - CORNER_GAP, 0], [CORNER_GAP, W], [L / 2 - SIDE_GAP, W], [L / 2 + SIDE_GAP, W], [L - CORNER_GAP, W], [0, CORNER_GAP], [0, W - CORNER_GAP], [L, CORNER_GAP], [L, W - CORNER_GAP]];
const HEAD_X = L * 0.25, FOOT = [L * 0.75, W / 2];
const SOLIDS = [1, 2, 3, 4, 5, 6, 7], STRIPES = [9, 10, 11, 12, 13, 14, 15];
const groupOf = n => n >= 1 && n <= 7 ? 'solids' : n >= 9 ? 'stripes' : n === 8 ? 'eight' : 'cue';
const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const ball = (n, x, y) => ({ n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, spot: [0, 0, 1] });

// A full rack: the 8 in the middle, one solid and one stripe in the back corners, the rest shuffled; the cue ball behind the head string.
function rack(seed = 1) {
  const r = rng(seed), rest = [2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const order = [1, rest[0], rest[1], rest[2], 8, rest[3], rest[4], rest[5], rest[6], rest[7], 9, rest[8], rest[9], rest[10], rest[11]];
  const balls = [ball(0, HEAD_X, W / 2)], d = 2 * R + 0.0002; let k = 0;
  for (let row = 0; row < 5; row++) for (let c = 0; c <= row; c++) { const n = order[k++]; balls.push(ball(n, FOOT[0] + row * d * Math.sqrt(3) / 2, FOOT[1] + (c - row / 2) * d)); }
  // the back corners: one of each group
  const back = balls.slice(11, 16), corners = [back[0], back[4]];
  if (groupOf(corners[0].n) === groupOf(corners[1].n)) { const other = back.slice(1, 4).find(b => b.n !== 8 && groupOf(b.n) !== groupOf(corners[0].n)); if (other) [other.n, corners[1].n] = [corners[1].n, other.n]; }
  return balls;
}

// Strike the cue ball: power 0..1, aim angle in radians, tip offset a (side, + is right) and b (+ is top) as a fraction of R.
function strike(cue, power, ang, a = 0, b = 0) {
  const m = Math.hypot(a, b); if (m > 0.5) { a *= 0.5 / m; b *= 0.5 / m; }
  const V = 0.35 + Math.pow(Math.max(0, Math.min(1, power)), 1.25) * 6.4, th = ang - a * 0.022; /* squirt: side spin pushes the cue ball off line a little */
  const dx = Math.cos(th), dy = Math.sin(th);
  cue.vx = V * dx; cue.vy = V * dy;
  const k = 2.5 * b * V / R; cue.wx = -dy * k; cue.wy = dx * k; /* b = 0.4 is natural roll */
  cue.wz = -2.5 * a * V / R;
}
// the slip of the cloth contact point: zero when the ball rolls
const slip = b => [b.vx - R * b.wy, b.vy + R * b.wx];
const moving = b => b.on && (Math.abs(b.vx) + Math.abs(b.vy) > 1e-4 || Math.abs(b.wx) + Math.abs(b.wy) > 1e-3 || Math.abs(b.wz) > 0.05);

function cloth(b, dt) {
  const [ux, uy] = slip(b), u = Math.hypot(ux, uy);
  if (u > 0.004) { // sliding: friction against the slip, spinning the ball toward rolling
    const ex = ux / u, ey = uy / u, dv = MU_S * G * dt, dw = 2.5 * MU_S * G * dt / R;
    const stop = u / 3.5; // never overshoot the rolling state
    const f = Math.min(dv, stop) / dv;
    b.vx -= ex * dv * f; b.vy -= ey * dv * f; b.wx -= ey * dw * f; b.wy += ex * dw * f;
  } else { // rolling: a small resistance, spin locked to the roll
    const v = Math.hypot(b.vx, b.vy);
    if (v < 0.004) { b.vx = b.vy = 0; b.wx = b.wy = 0; }
    else { const nv = Math.max(0, v - MU_R * G * dt); b.vx *= nv / v; b.vy *= nv / v; b.wx = -b.vy / R; b.wy = b.vx / R; }
  }
  const dz = 2.5 * MU_SP * G * dt / R; b.wz = Math.abs(b.wz) <= dz ? 0 : b.wz - Math.sign(b.wz) * dz;
  // turn the number spot with the ball (for drawing): rotate by w*dt
  const wx = b.wx * dt, wy = b.wy * dt, wz = b.wz * dt, [sx, sy, sz] = b.spot;
  let nx = sx + (wy * sz - wz * sy), ny = sy + (wz * sx - wx * sz), nz = sz + (wx * sy - wy * sx); const nn = Math.hypot(nx, ny, nz) || 1; b.spot = [nx / nn, ny / nn, nz / nn];
}

function collideBalls(a, b, ev) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * R || d === 0) return;
  const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  const push = (2 * R - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
  if (rel <= 0) return;
  const j = rel * (1 + E_BALL) / 2; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
  // a little throw: the cue ball's side spin and the cut angle nudge the object ball off the line of centres
  const tx = -ny, ty = nx, s = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + R * (a.wz + b.wz), th = Math.max(-1, Math.min(1, s / Math.max(rel, 0.05))) * 0.03 * j;
  b.vx += tx * th; b.vy += ty * th; a.vx -= tx * th; a.vy -= ty * th;
  ev.push({ k: 'ball', a: a.n, b: b.n, s: rel });
}

function railHit(b, nx, ny, ev) { // n points from the ball into the cushion
  const vn = b.vx * nx + b.vy * ny; if (vn <= 0) return false;
  const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, s = vt + R * b.wz;
  const J = (1 + E_RAIL) * vn, d = Math.min(MU_RAIL * J, Math.abs(s) * 2 / 7), sg = Math.sign(s);
  const nvt = vt - sg * d; b.wz -= sg * d * 2.5 / R;
  b.vx = -E_RAIL * vn * nx + nvt * tx; b.vy = -E_RAIL * vn * ny + nvt * ty;
  b.wx *= 0.7; b.wy *= 0.7; // the cushion nose grabs some of the roll
  ev.push({ k: 'rail', n: b.n, s: vn }); return true;
}
function cushions(b, ev) {
  const inCornerX = b.x < CORNER_GAP || b.x > L - CORNER_GAP, inSide = Math.abs(b.x - L / 2) < SIDE_GAP, inCornerY = b.y < CORNER_GAP || b.y > W - CORNER_GAP;
  if (!inCornerX && !inSide) { if (b.y < R) { b.y = R; railHit(b, 0, -1, ev); } else if (b.y > W - R) { b.y = W - R; railHit(b, 0, 1, ev); } }
  if (!inCornerY) { if (b.x < R) { b.x = R; railHit(b, -1, 0, ev); } else if (b.x > L - R) { b.x = L - R; railHit(b, 1, 0, ev); } }
  for (const [jx, jy] of JAWS) { const dx = jx - b.x, dy = jy - b.y, d = Math.hypot(dx, dy); if (d < R && d > 0) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = jx - nx * R; b.y = jy - ny * R; if (vn > 0) { b.vx -= (1 + E_JAW) * vn * nx; b.vy -= (1 + E_JAW) * vn * ny; ev.push({ k: 'rail', n: b.n, s: vn }); } } }
}
function pockets(b, ev) {
  for (let p = 0; p < POCKETS.length; p++) { const [px, py, pr] = POCKETS[p]; if (Math.hypot(b.x - px, b.y - py) < pr) { b.on = false; b.vx = b.vy = b.wx = b.wy = b.wz = 0; b.x = px; b.y = py; ev.push({ k: 'pot', n: b.n, p }); return; } }
  if (b.x < -0.08 || b.x > L + 0.08 || b.y < -0.08 || b.y > W + 0.08) { b.on = false; ev.push({ k: 'pot', n: b.n, p: -1 }); } // never lose a ball off the table
}

// Advance the table by `seconds`. Returns the events (ball, rail, pot) in order.
function advance(balls, seconds) {
  const ev = [], n = Math.max(1, Math.round(seconds / DT));
  for (let s = 0; s < n; s++) {
    let any = false;
    for (const b of balls) { if (!moving(b)) continue; any = true; b.x += b.vx * DT; b.y += b.vy * DT; cloth(b, DT); }
    if (!any) break;
    for (let i = 0; i < balls.length; i++) { const a = balls[i]; if (!a.on) continue; for (let j = i + 1; j < balls.length; j++) { const b = balls[j]; if (b.on && Math.abs(a.x - b.x) < 2 * R && Math.abs(a.y - b.y) < 2 * R) collideBalls(a, b, ev); } }
    for (const b of balls) if (b.on) { cushions(b, ev); pockets(b, ev); }
  }
  return ev;
}
const settled = balls => !balls.some(moving);
// run a whole shot to rest (for the bot's planning and the tests)
function runShot(balls, maxSeconds = 30) { const ev = []; for (let t = 0; t < maxSeconds && !settled(balls); t += 0.1) ev.push(...advance(balls, 0.1)); return ev; }

// ---- 8-ball rules ----
const newGame = (seed = 1, names = ['You', 'Frost']) => ({ balls: rack(seed), turn: 0, groups: [null, null], names, breakShot: true, inHand: false, behindLine: true, winner: null, note: '', shots: 0 });
const left = (st, grp) => st.balls.filter(b => b.on && groupOf(b.n) === grp).length;
const mine = (st, p) => st.groups[p];
// Score a finished shot from its events. Mutates the game; returns {foul, again, note}.
function judge(st, ev) {
  const p = st.turn, o = 1 - p, grp = st.groups[p], first = ev.find(e => e.k === 'ball' && (e.a === 0 || e.b === 0)), firstN = first ? (first.a === 0 ? first.b : first.a) : null;
  const pots = ev.filter(e => e.k === 'pot').map(e => e.n), scratch = pots.includes(0), eight = pots.includes(8), objs = pots.filter(n => n !== 0 && n !== 8);
  const wasClear = grp ? st.balls.filter(b => groupOf(b.n) === grp && (b.on || objs.includes(b.n))).length === 0 : false;
  let foul = false, why = '';
  if (scratch) { foul = true; why = 'the cue ball went in'; }
  else if (firstN == null) { foul = true; why = 'no ball was hit'; }
  else if (grp && !(wasClear && firstN === 8) && groupOf(firstN) !== grp) { foul = true; why = `hit ${groupOf(firstN) === 'eight' ? 'the 8' : 'the other group'} first`; }
  else if (!grp && firstN === 8 && !st.breakShot) { foul = true; why = 'hit the 8 first'; }
  const name = st.names[p], other = st.names[o], V = (n, he, you) => n === 'You' ? you : he;
  st.shots++;
  if (eight) {
    if (st.breakShot && !scratch) { const b8 = st.balls.find(b => b.n === 8); Object.assign(b8, ball(8, FOOT[0], FOOT[1])); st.breakShot = false; st.note = `The 8 went in on the break, so it comes back. ${name} ${V(name, 'shoots', 'shoot')} again.`; return { foul: false, again: true, note: st.note }; }
    const won = !foul && grp && wasClear; st.winner = won ? p : o;
    st.note = won ? `${name} sank the 8. ${name} ${V(name, 'wins', 'win')}!` : `${name} sank the 8 ${foul ? 'on a foul' : 'too early'}. ${other} ${V(other, 'wins', 'win')}!`; return { foul, again: false, note: st.note };
  }
  if (!grp && !foul && objs.length && !st.breakShot) { const g0 = groupOf(objs[0]); st.groups[p] = g0; st.groups[o] = g0 === 'solids' ? 'stripes' : 'solids'; }
  const own = st.groups[p], made = objs.filter(n => !own || groupOf(n) === own).length;
  const again = !foul && (st.breakShot ? objs.length > 0 : made > 0);
  st.breakShot = false;
  if (scratch) { const c = st.balls[0]; Object.assign(c, ball(0, HEAD_X, W / 2)); }
  st.inHand = foul; st.behindLine = false;
  if (!again) st.turn = o;
  const g = st.groups[st.turn], gl = g ? `${g === 'solids' ? 'solids, 1 to 7' : 'stripes, 9 to 15'}` : 'open table', nx = st.names[st.turn], turnOf = nx === 'You' ? 'Your turn' : `${nx}'s turn`;
  st.note = foul ? `Foul: ${name} ${why}. Ball in hand for ${st.names[st.turn]}.` : again ? `${name} ${V(name, 'keeps', 'keep')} shooting (${gl}).` : `${turnOf} (${gl}).`;
  if (!foul && !again && objs.length === 0 && firstN != null) st.note = `${name} missed. ${turnOf} (${gl}).`;
  return { foul, again, note: st.note };
}

// ---- Frost, the bot: pots the easiest of its balls (straight, clear lines; cut angle and distance score it) ----
function clearLine(balls, ax, ay, bx, by, skip) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  for (const b of balls) { if (!b.on || skip.includes(b.n)) continue; const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / l2)), px = ax + t * dx - b.x, py = ay + t * dy - b.y; if (px * px + py * py < (2 * R) * (2 * R) * 0.98) return false; }
  return true;
}
const pocketMouth = ([px, py]) => [Math.max(R, Math.min(L - R, px)), Math.max(R, Math.min(W - R, py))];
function plan(st, r = Math.random) {
  const p = st.turn, grp = st.groups[p], cue = st.balls[0];
  const targets = st.balls.filter(b => b.on && b.n !== 0 && (grp ? (left(st, grp) ? groupOf(b.n) === grp : b.n === 8) : b.n !== 8));
  let best = null;
  for (const t of targets) for (const pk of POCKETS) {
    const [mx, my] = pocketMouth(pk), dx = mx - t.x, dy = my - t.y, dl = Math.hypot(dx, dy); if (dl < 1e-3) continue;
    const gx = t.x - dx / dl * 2 * R, gy = t.y - dy / dl * 2 * R; // ghost ball
    if (gx < R || gx > L - R || gy < R || gy > W - R) continue;
    const cx = gx - cue.x, cy = gy - cue.y, cl = Math.hypot(cx, cy); if (cl < 1e-3) continue;
    const cut = Math.acos(Math.max(-1, Math.min(1, (cx * dx + cy * dy) / (cl * dl)))); if (cut > 1.25) continue;
    if (!clearLine(st.balls, cue.x, cue.y, gx, gy, [0, t.n]) || !clearLine(st.balls, t.x, t.y, mx, my, [0, t.n])) continue;
    const score = Math.cos(cut) * 2 - (cl + dl) * 0.6 - (pk[2] < 0.06 ? 0.15 : 0);
    if (!best || score > best.score) best = { score, ang: Math.atan2(cy, cx), power: Math.min(1, 0.28 + (cl + dl * 1.6) * 0.22 + cut * 0.12), t: t.n };
  }
  if (!best) { // no clean pot: a soft safety on the nearest legal ball
    const t = targets.sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y))[0] || st.balls.find(b => b.on && b.n !== 0);
    best = { score: -9, ang: Math.atan2(t.y - cue.y, t.x - cue.x), power: 0.3, t: t.n, safety: true };
  }
  const miss = (r() - 0.5) * 0.022; // Frost is good, not perfect
  return { ang: best.ang + miss, power: best.power, a: 0, b: best.safety ? -0.1 : 0.1 + (r() - 0.5) * 0.2, t: best.t };
}
// with ball in hand, Frost puts the cue ball where its easiest pot is
function placeFor(st, r = Math.random) {
  const cue = st.balls[0]; let best = null;
  for (let k = 0; k < 40; k++) { const x = R + r() * (L - 2 * R), y = R + r() * (W - 2 * R); if (!freeSpot(st.balls, x, y)) continue; cue.x = x; cue.y = y; const pl = plan(st, () => 0.5); const s = pl.power < 0.9 ? 1 - pl.power : 0; if (!best || s > best.s) best = { s, x, y }; }
  if (best) { cue.x = best.x; cue.y = best.y; }
}
const freeSpot = (balls, x, y) => x > R && x < L - R && y > R && y < W - R && !balls.some(b => b.on && b.n !== 0 && Math.hypot(b.x - x, b.y - y) < 2 * R + 0.002);

// aim preview: where the cue ball first meets a ball (ghost) or a rail
function aimPreview(balls, ang) {
  const c = balls[0], dx = Math.cos(ang), dy = Math.sin(ang); let tHit = Infinity, hit = null;
  for (const b of balls) { if (!b.on || b.n === 0) continue; const fx = b.x - c.x, fy = b.y - c.y, t = fx * dx + fy * dy; if (t <= 0) continue; const d2 = fx * fx + fy * fy - t * t, r2 = 4 * R * R; if (d2 > r2) continue; const th = t - Math.sqrt(r2 - d2); if (th < tHit) { tHit = th; hit = b; } }
  const tx = dx > 0 ? (L - R - c.x) / dx : dx < 0 ? (R - c.x) / dx : Infinity, ty = dy > 0 ? (W - R - c.y) / dy : dy < 0 ? (R - c.y) / dy : Infinity, tRail = Math.min(tx, ty);
  if (hit && tHit < tRail) { const gx = c.x + dx * tHit, gy = c.y + dy * tHit, nx = (hit.x - gx) / (2 * R), ny = (hit.y - gy) / (2 * R); return { gx, gy, hit, nx, ny }; }
  return { gx: c.x + dx * tRail, gy: c.y + dy * tRail, hit: null };
}

// ---- drawing (a pixel-art table seen from above) ----
const S = 1, AW = 1050, AH = 600, K = 455, TX = 80, TY = 90, RAIL = 42; // K: pixels per metre on the logical canvas
const COL = { 1: '#f4c534', 2: '#3d6fd8', 3: '#e2414f', 4: '#7d4fc4', 5: '#ff8a2a', 6: '#2fa866', 7: '#8a2f3a', 8: '#1b1630' };
const colOf = n => COL[n > 8 ? n - 8 : n] || '#fff';
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
function play(box, cfg = {}, o = {}) {
  const vsBot = cfg.mode !== 'two', names = vsBot ? ['You', 'Frost'] : ['Player 1', 'Player 2'];
  let st = newGame(cfg.seed || Math.floor(Math.random() * 1e9), names);
  const cv = el('canvas', 'mini-canvas pool-canvas'); cv.width = AW * S; cv.height = AH * S; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Pool table. Move to aim, press and drag back to set the power, let go to shoot. Arrow keys fine-tune the aim, hold Space for power.');
  const head = el('div', 'ld-head pool-head'), line = el('p', 'ld-line pool-line'), foot = el('div', 'mini-bar pool-foot');
  const pill = i => { const p = el('div', 'ld-player'), sc = el('span', 'ld-score', ''); p.append(el('b', '', names[i]), sc); return { p, sc }; };
  const P = [pill(0), pill(1)]; head.append(P[0].p, P[1].p); line.setAttribute('aria-live', 'polite');
  // the spin picker: click where the cue tip meets the cue ball
  const spin = el('canvas', 'pool-spin'); spin.width = spin.height = 64; spin.title = 'Spin: click where the cue hits the cue ball. Top for follow, bottom for draw, sides for english. Double-click to reset.';
  spin.setAttribute('aria-label', 'Spin picker');
  let tipA = 0, tipB = 0;
  const paintSpin = () => { const s = spin.getContext('2d'); s.clearRect(0, 0, 64, 64); s.fillStyle = '#180c3a'; s.beginPath(); s.arc(32, 32, 30, 0, 7); s.fill(); s.fillStyle = '#fcfbf8'; s.beginPath(); s.arc(32, 32, 27, 0, 7); s.fill(); s.strokeStyle = '#c9c4d8'; s.lineWidth = 1; s.beginPath(); s.arc(32, 32, 13.5, 0, 7); s.stroke(); s.beginPath(); s.moveTo(32, 6); s.lineTo(32, 58); s.moveTo(6, 32); s.lineTo(58, 32); s.stroke(); s.fillStyle = '#e2414f'; s.strokeStyle = '#180c3a'; s.lineWidth = 2; s.beginPath(); s.arc(32 + tipA * 54, 32 - tipB * 54, 5, 0, 7); s.fill(); s.stroke(); };
  spin.addEventListener('click', e => { const r = spin.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width * 64 - 32) / 54, y = -((e.clientY - r.top) / r.height * 64 - 32) / 54, m = Math.hypot(x, y); tipA = m > 0.5 ? x * 0.5 / m : x; tipB = m > 0.5 ? y * 0.5 / m : y; paintSpin(); });
  spin.addEventListener('dblclick', () => { tipA = tipB = 0; paintSpin(); });
  const spinNote = el('span', 'pool-spin-note', 'Spin');
  const restart = el('button', 'mini-chip', 'New rack'); restart.type = 'button'; restart.onclick = () => { st = newGame(Math.floor(Math.random() * 1e9), names); aim = Math.PI; note(st.names[0] === 'You' ? 'You break.' : st.names[0] + ' breaks.'); busy = false; o.onRestart && o.onRestart(); };
  const close = el('button', 'mini-chip', 'Close'); close.type = 'button'; close.onclick = () => o.onClose && o.onClose();
  const sw = el('div', 'pool-spin-box'); sw.append(spin, spinNote); foot.append(sw, el('p', 'mini-safe pool-help', 'Move to aim · press and drag back for power · let go to shoot'), restart, close);
  box.replaceChildren(head, line, cv, foot); paintSpin();
  let aim = 0, charging = false, power = 0, downAt = null, busy = false, stopped = false, raf = 0, last = 0, dragCue = false, keyPow = 0, botAt = 0, botPlan = null;
  const note = t => { line.textContent = t; };
  const human = () => !st.winner && !(vsBot && st.turn === 1);
  const toTable = e => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * AW - TX) / K, ((e.clientY - r.top) / r.height * AH - TY) / K]; };
  cv.addEventListener('pointermove', e => { if (busy || !human()) return; const [x, y] = toTable(e), c = st.balls[0];
    if (dragCue) { if (freeSpot(st.balls, x, y) && (!st.behindLine || x < HEAD_X)) { c.x = x; c.y = y; } return; }
    if (charging && downAt) { power = Math.max(0, Math.min(1, Math.hypot(x - downAt[0], y - downAt[1]) / 0.55)); return; }
    aim = Math.atan2(y - c.y, x - c.x); });
  cv.addEventListener('pointerdown', e => { cv.focus(); if (busy || !human()) return; const [x, y] = toTable(e), c = st.balls[0]; cv.setPointerCapture?.(e.pointerId);
    if (st.inHand && Math.hypot(x - c.x, y - c.y) < R * 2.2) { dragCue = true; return; }
    aim = Math.atan2(y - c.y, x - c.x); charging = true; downAt = [x, y]; power = 0; });
  const release = () => { if (dragCue) { dragCue = false; return; } if (!charging) return; charging = false; downAt = null; if (power > 0.02) shoot(aim, power, tipA, tipB); power = 0; };
  cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', () => { charging = false; dragCue = false; power = 0; });
  const onKey = e => { if (stopped || busy || !human() || e.target?.matches?.('input,textarea,select')) return; const fine = e.shiftKey ? 0.035 : 0.004;
    if (e.code === 'ArrowLeft') { aim -= fine; e.preventDefault(); } else if (e.code === 'ArrowRight') { aim += fine; e.preventDefault(); }
    else if (e.code === 'Space' && !e.repeat) { keyPow = performance.now(); e.preventDefault(); } };
  const onKeyUp = e => { if (e.code !== 'Space' || !keyPow || stopped) return; const p = Math.min(1, (performance.now() - keyPow) / 1600); keyPow = 0; if (human() && !busy) shoot(aim, p, tipA, tipB); };
  document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);
  let shotEv = [];
  function shoot(ang, pw, a, b) { busy = true; shotEv = []; strike(st.balls[0], pw, ang, a, b); o.sfx && o.sfx('cue', pw); st.inHand = false; tipA = tipB = 0; paintSpin(); }
  function after() {
    busy = false; const res = judge(st, shotEv);
    if (st.winner != null) { note(res.note); o.onDone && o.onDone({ won: vsBot ? st.winner === 0 : null, winner: st.names[st.winner] }); return; }
    note(res.note);
    if (vsBot && st.turn === 1) { botAt = performance.now() + 900; botPlan = null; }
  }
  function frame(now) {
    if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (busy) { const ev = advance(st.balls, dt); for (const x of ev) { shotEv.push(x); if (o.sfx) o.sfx(x.k === 'pot' ? 'pot' : x.k, x.s || 0); } if (settled(st.balls)) after(); }
    else if (vsBot && st.turn === 1 && st.winner == null && now > botAt) {
      if (!botPlan) { if (st.inHand) placeFor(st); botPlan = plan(st); botPlan.from = aim; botPlan.t0 = now; }
      const u = Math.min(1, (now - botPlan.t0) / 700), d = Math.atan2(Math.sin(botPlan.ang - botPlan.from), Math.cos(botPlan.ang - botPlan.from)); aim = botPlan.from + d * (u * u * (3 - 2 * u));
      if (u >= 1 && now - botPlan.t0 > 1100) { const pl = botPlan; botPlan = null; shoot(pl.ang, pl.power, pl.a, pl.b); }
    }
    if (keyPow) power = Math.min(1, (now - keyPow) / 1600);
    for (let i = 0; i < 2; i++) { const gr = st.groups[i]; P[i].sc.textContent = gr ? `${gr === 'solids' ? 'Solids' : 'Stripes'} · ${left(st, gr) || '8 next'}` : 'Open'; P[i].p.classList.toggle('on', st.turn === i && st.winner == null); }
    paint(now);
  }
  // drawing at 2.5x the old size (owner 2026-12-10: "make the pool game a little larger ... its too pixelated"): one canvas pixel per
  // logical pixel, cell-shaded balls with printed numbers, wood-grain rails, leather pockets and a lamp pool of light on the cloth.
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const circ = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const sx = x => TX + x * K, sy = y => TY + y * K;
  const shade = (hex, f) => { const n = parseInt(hex.slice(1, 7), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)); return `rgb(${c})`; };
  const tones = {}; const toneOf = c => tones[c] || (tones[c] = [shade(c, -0.42), shade(c, -0.2), c, shade(c, 0.5)]);
  function drawBall(b, cx = sx(b.x), cy = sy(b.y), r = R * K) {
    cx = Math.round(cx); cy = Math.round(cy); const ri = Math.ceil(r);
    g.fillStyle = '#0000004a'; g.beginPath(); g.ellipse(cx + r * .28, cy + r * .42, r * 1.02, r * .8, 0, 0, 7); g.fill();
    circ(cx, cy, r + 1.6, '#180c3a');
    const base = b.n === 0 ? '#fcfbf8' : colOf(b.n), white = toneOf('#fcfbf8'), col = toneOf(base), [sxp, syp, szp] = b.spot;
    for (let y = -ri; y <= ri; y++) for (let x = -ri; x <= ri; x++) {
      const d2 = (x * x + y * y) / (r * r); if (d2 > 1) continue; const nz = Math.sqrt(1 - d2), nx = x / r, ny = y / r;
      const l = -0.42 * nx - 0.55 * ny + 0.72 * nz;
      // stripes: a band around the ball's equator, which turns with the number spot
      let tc = col; if (b.n > 8) { const dot = nx * sxp + ny * syp + nz * szp; tc = Math.abs(dot) < 0.62 ? col : white; } else if (b.n === 0) tc = white;
      g.fillStyle = l > 0.93 ? tc[3] : l > 0.45 ? tc[2] : l > 0.05 ? tc[1] : tc[0]; g.fillRect(cx + x, cy + y, 1, 1);
    }
    // the number on its white spot, turning as the ball rolls (hidden when it faces away)
    if (b.n > 0 && szp > 0.2) { const ox = cx + sxp * r * .58, oy = cy + syp * r * .58, k = 0.55 + szp * 0.45, sr = r * .5 * k;
      g.save(); g.translate(ox, oy); g.scale(1, 1); circ(0, 0, sr, '#fcfbf8'); g.fillStyle = '#180c3a'; g.font = `800 ${Math.round(r * (b.n > 9 ? .62 : .74) * k)}px -apple-system,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(b.n), 0, r * .05); g.restore(); }
    if (b.n === 0 && szp > 0.25) circ(cx + sxp * r * .55, cy + syp * r * .55, r * .14, '#e2414f'); // the cue ball's red dot shows its spin
    circ(cx - r * .38, cy - r * .42, r * .16, '#ffffffd0');
  }
  function paint(now) {
    const TW_ = L * K, TH_ = W * K;
    g.clearRect(0, 0, cv.width, cv.height); px(0, 0, AW, AH, '#2a1630');
    // table frame: ink edge, wood with grain, a lit top lip and a dark lower lip
    px(TX - RAIL - 4, TY - RAIL - 4, TW_ + RAIL * 2 + 8, TH_ + RAIL * 2 + 8, '#180c3a'); px(TX - RAIL, TY - RAIL, TW_ + RAIL * 2, TH_ + RAIL * 2, '#8a4f2e');
    g.save(); g.beginPath(); g.rect(TX - RAIL, TY - RAIL, TW_ + RAIL * 2, TH_ + RAIL * 2); g.clip();
    for (let k = 0; k < 26; k++) { const yy = (k * 37) % (RAIL - 6) + 3; px(TX - RAIL + ((k * 131) % 300), TY - RAIL + yy, 60 + (k * 53) % 120, 1, '#7a4428'); px(TX + TW_ - 300 + ((k * 97) % 300), TY + TH_ + yy, 40 + (k * 41) % 110, 1, '#7a4428'); }
    for (let k = 0; k < 12; k++) { const xx = (k * 29) % (RAIL - 6) + 3; px(TX - RAIL + xx, TY + (k * 61) % (TH_ - 60), 1, 40 + (k * 17) % 50, '#7a4428'); px(TX + TW_ + xx, TY + (k * 83) % (TH_ - 60), 1, 40 + (k * 13) % 50, '#7a4428'); }
    g.restore();
    px(TX - RAIL, TY - RAIL, TW_ + RAIL * 2, 3, '#c98a55'); px(TX - RAIL, TY - RAIL, 3, TH_ + RAIL * 2, '#b27445'); px(TX - RAIL, TY + TH_ + RAIL - 5, TW_ + RAIL * 2, 5, '#5e3220'); px(TX + TW_ + RAIL - 4, TY - RAIL, 4, TH_ + RAIL * 2, '#6b3a22');
    // pearl diamonds (little rhombuses) on the rails
    const dia = (x, y) => { g.fillStyle = '#180c3a'; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 5, y); g.lineTo(x, y + 6); g.lineTo(x - 5, y); g.closePath(); g.fill(); g.fillStyle = '#fff4e3'; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 3, y); g.lineTo(x, y + 4); g.lineTo(x - 3, y); g.closePath(); g.fill(); };
    for (let k = 1; k < 8; k++) if (k !== 4) { dia(sx(L * k / 8), TY - RAIL / 2 - 2); dia(sx(L * k / 8), TY + TH_ + RAIL / 2); }
    for (let k = 1; k < 4; k++) { dia(TX - RAIL / 2 - 1, sy(W * k / 4)); dia(TX + TW_ + RAIL / 2, sy(W * k / 4)); }
    // cushions (darker cloth with a lit nose), then the bed with the lamp's pool of light
    px(TX - 12, TY - 12, TW_ + 24, TH_ + 24, '#1c5649'); px(TX - 3, TY - 3, TW_ + 6, 2, '#3f8f7d'); px(TX - 3, TY - 3, 2, TH_ + 6, '#3f8f7d');
    px(TX, TY, TW_, TH_, '#2f7d6d'); { const gr = g.createRadialGradient(TX + TW_ / 2, TY + TH_ / 2, 30, TX + TW_ / 2, TY + TH_ / 2, TW_ * .62); gr.addColorStop(0, '#3a8f7c'); gr.addColorStop(.55, '#2f7d6d'); gr.addColorStop(1, '#246657'); g.fillStyle = gr; g.fillRect(TX, TY, TW_, TH_); }
    g.fillStyle = '#ffffff07'; for (let k = 0; k < 900; k++) g.fillRect(TX + ((k * 0.618034) % 1) * TW_, TY + ((k * 0.7548777) % 1) * TH_, 2, 1);
    px(sx(HEAD_X), TY, 1, TH_, '#6cb3a1'); circ(sx(FOOT[0]), sy(FOOT[1]), 2.4, '#6cb3a1');
    // pockets: leather drop with a brass-free ink rim and a dark throat
    for (const [x, y, r] of POCKETS) { const pr = (r < 0.06 ? 0.046 : 0.05) * K; circ(sx(x), sy(y), pr + 5, '#180c3a'); circ(sx(x), sy(y), pr + 2, '#3a2440'); circ(sx(x), sy(y), pr, '#0b0618'); g.strokeStyle = '#5a4470'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx(x), sy(y), pr + 1, 3.6, 5.4); g.stroke(); }
    // aim guide, cue and power
    const c = st.balls[0];
    if (!busy && st.winner == null && c.on) {
      const pv = aimPreview(st.balls, aim), x0 = sx(c.x), y0 = sy(c.y), x1 = sx(pv.gx), y1 = sy(pv.gy), n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 9));
      if (human() || botPlan) { for (let k = 1; k < n; k++) circ(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 1.4, '#fcfbf8b0');
        g.strokeStyle = '#fcfbf8c8'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.arc(x1, y1, R * K, 0, 7); g.stroke(); g.setLineDash([]);
        if (pv.hit) for (let k = 1; k < 9; k++) circ(sx(pv.hit.x) + pv.nx * k * 9, sy(pv.hit.y) + pv.ny * k * 9, 1.6, '#ffe58a'); }
      const back = 16 + power * 75, dx = Math.cos(aim), dy = Math.sin(aim), seg = (a, b, w0, w1, col) => { const ax = x0 - dx * a, ay = y0 - dy * a, bx = x0 - dx * b, by = y0 - dy * b, nx = -dy, ny = dx; g.fillStyle = col; g.beginPath(); g.moveTo(ax + nx * w0, ay + ny * w0); g.lineTo(bx + nx * w1, by + ny * w1); g.lineTo(bx - nx * w1, by - ny * w1); g.lineTo(ax - nx * w0, ay - ny * w0); g.closePath(); g.fill(); };
      const Lc = 300, wd = u => 2.4 + u * 3.6; seg(back - 2, back + Lc + 2, wd(0) + 1.6, wd(1) + 1.6, '#180c3a');
      seg(back, back + 5, wd(0), wd(0.02), '#7fd6f2'); seg(back + 5, back + 16, wd(.02), wd(.05), '#fff4e3'); seg(back + 16, back + 190, wd(.05), wd(.63), '#e0b07a');
      seg(back + 120, back + 190, wd(.4), wd(.63), '#c98a55'); seg(back + 190, back + 230, wd(.63), wd(.77), '#3a2440'); for (let k = 0; k < 5; k++) seg(back + 194 + k * 8, back + 197 + k * 8, wd(.65), wd(.66), '#5a4470'); seg(back + 230, back + Lc, wd(.77), wd(1), '#8a2f3a'); seg(back + Lc - 6, back + Lc, wd(.98), wd(1), '#180c3a');
    }
    if (st.inHand && human() && !busy) { const cx = sx(c.x), cy = sy(c.y); g.strokeStyle = '#ffe58a'; g.lineWidth = 2; g.setLineDash([6, 5]); g.lineDashOffset = -now / 40; g.beginPath(); g.arc(cx, cy, R * K + 9, 0, 7); g.stroke(); g.setLineDash([]); }
    for (const b of st.balls) if (b.on) drawBall(b);
    // power bar under the table
    if (charging || keyPow) { const bx = TX + TW_ - 320; px(bx, 16, 320, 16, '#180c3a'); px(bx + 3, 19, 314 * power, 10, power > 0.8 ? '#ff7ac8' : '#ffe58a'); }
    // pocketed balls along the top
    let x = TX + 14; for (const b of st.balls) if (!b.on && b.n) { drawBall({ ...b, spot: [0, 0, 1] }, x, 24, R * K * .8); x += 30; }
  }
  note((st.names[0] === 'You' ? 'You break' : st.names[0] + ' breaks') + '. Move to aim, press and drag back for power, let go to shoot.');
  aim = Math.PI * 0 + Math.atan2(FOOT[1] - st.balls[0].y, FOOT[0] - st.balls[0].x);
  raf = requestAnimationFrame(frame); setTimeout(() => cv.focus(), 0);
  return { stop() { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); }, state: () => st };
}

const api = { play, rules: { L, W, R, POCKETS, rack, strike, advance, runShot, settled, slip, newGame, judge, plan, placeFor, freeSpot, aimPreview, groupOf, left } };
root.BlipPool = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
