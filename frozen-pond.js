// Frozen Pond (Frostfall; owner, 2026-12-10: "more of a flowstate skating game, smooth buttery turns and you can skate with
// others in a public pond"). The skating model, kept apart from world.js so it can be tested.
//
// What it is based on (looked up before building): a skate glides because only a little ice friction resists it; a carved
// turn (the blade's edge biting) bends your path while keeping your speed, where a skid scrubs speed off; and a skating game
// feels like flow when turns are long smooth arcs and coming out of a turn keeps you going.
//
// So: you steer a heading with a soft angular spring (no snapping), your velocity is pulled round toward the heading by the
// blade's grip (a carve keeps nearly all its speed; turning harder than the edge can hold skids and costs speed), you push
// off in rhythmic strides while you steer, and with no input you glide on, slowing very gently. Holding long fast carves
// fills a Flow meter that brightens your blade marks; a crash into the snowbank knocks most of it off.
// Units: tiles and seconds, on the room's 10 x 10 grid. Headings are in tile space (0 = +i).
(function (root) {
'use strict';
const RINK = { i0: 0.85, j0: 0.85, i1: 8.15, j1: 8.15 }; // entity coordinates (a whole number is a tile centre): the ice covers tiles 1 to n-2
// the room's grid size: the ice fills all but a one-tile snowbank round it (the Frozen Pond is 22 x 22, owner 2026-12-10: "way larger")
const OBST = []; // {x, y, r} in tiles
function setObstacles(list) { OBST.length = 0; for (const o of list || []) OBST.push({ x: +o.x, y: +o.y, r: +o.r }); }
function setSize(n) { n = clamp(Math.round(Number(n) || 10), 4, 40); RINK.i0 = RINK.j0 = 0.85; RINK.i1 = RINK.j1 = n - 1.85; return RINK; }
const T = {
  maxSpeed: 4.4,  // tiles per second at full stride
  push: 4.2,      // stride acceleration
  stride: 0.46,   // seconds per stride (push for the first 55% of it)
  drag: 0.11,     // glide loss per second (ice): about 10% a second
  stopDrag: 1.6,  // extra loss below crawling speed, so you come to rest
  grip: 6.5,      // how fast the blade pulls your path round to the heading
  turnK: 26,      // heading spring
  turnC: 8,       // heading damping (critically damped near 2*sqrt(K))
  bounce: 0.42,   // speed kept off a snowbank
};
const TAU = Math.PI * 2;
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function create(i, j, h = -Math.PI * 0.75) {
  return { x: clamp(i, RINK.i0, RINK.i1), y: clamp(j, RINK.j0, RINK.j1), vx: 0, vy: 0, h, w: 0, lean: 0, push: 0, phase: 0, flow: 0, bumped: 0 };
}
const speed = s => Math.hypot(s.vx, s.vy);

// inp: {dx, dy} the direction you want to skate in tile space (any length; zero for none). Returns the state (mutated).
function step(s, inp, dt) {
  dt = clamp(Number(dt) || 0, 0, 0.05);
  if (!dt) return s;
  const want = inp && (inp.dx || inp.dy) ? Math.atan2(inp.dy, inp.dx) : null;
  let sp = speed(s);
  // heading: a soft spring toward where you point; at speed it turns in wider arcs
  if (want != null) { const k = T.turnK / (1 + sp * 0.2); s.w += (k * wrap(want - s.h) - T.turnC * s.w) * dt; }
  else s.w -= T.turnC * s.w * dt;
  s.h = wrap(s.h + s.w * dt);
  // the blade: bend the path toward the heading; anything past what the edge holds skids and loses speed
  let carve = 0;
  if (sp > 0.02) {
    const va = Math.atan2(s.vy, s.vx), off = wrap(s.h - va), turn = off * (1 - Math.exp(-T.grip * dt));
    const skid = Math.max(0, Math.abs(off) - 0.9) / Math.PI;           // beyond ~50 degrees off the path it is a skid
    sp *= 1 - Math.min(0.9, skid * 2.2 * dt);
    const na = va + turn; s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; carve = Math.abs(turn) / dt;
  }
  // strides: while you steer, push along the heading in a rhythm, less the faster you go
  if (want != null && Math.abs(wrap(want - s.h)) < 1.3) {
    s.phase = (s.phase + dt / T.stride) % 1;
    const on = s.phase < 0.55, a = on ? T.push * Math.max(0, 1 - speed(s) / T.maxSpeed) * Math.sin(s.phase / 0.55 * Math.PI) : 0;
    s.vx += Math.cos(s.h) * a * dt * 1.6; s.vy += Math.sin(s.h) * a * dt * 1.6; s.push = on ? Math.sin(s.phase / 0.55 * Math.PI) : 0;
  } else { s.push = 0; s.phase = 0; }
  // glide
  sp = speed(s);
  const loss = T.drag + (sp < 0.35 ? T.stopDrag : 0), f = Math.exp(-loss * dt);
  s.vx *= f; s.vy *= f; if (speed(s) < 0.02) { s.vx = 0; s.vy = 0; }
  s.x += s.vx * dt; s.y += s.vy * dt;
  // the snowbank round the ice
  let hit = false;
  if (s.x < RINK.i0) { s.x = RINK.i0; s.vx = Math.abs(s.vx) * T.bounce; hit = true; }
  if (s.x > RINK.i1) { s.x = RINK.i1; s.vx = -Math.abs(s.vx) * T.bounce; hit = true; }
  if (s.y < RINK.j0) { s.y = RINK.j0; s.vy = Math.abs(s.vy) * T.bounce; hit = true; }
  if (s.y > RINK.j1) { s.y = RINK.j1; s.vy = -Math.abs(s.vy) * T.bounce; hit = true; }
  // islands on the ice (the pond's big tree stands on one): slide round them, bouncing off what you hit head on
  for (const o of OBST) { const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy); if (d >= o.r || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, vn = s.vx * nx + s.vy * ny; s.x = o.x + nx * o.r; s.y = o.y + ny * o.r;
    if (vn < 0) { s.vx -= (1 + T.bounce) * vn * nx; s.vy -= (1 + T.bounce) * vn * ny; hit = true; } }
  sp = speed(s);
  if (hit && sp > 0.1) { s.h = Math.atan2(s.vy, s.vx); s.w = 0; } // the bank turns you round with it
  if (hit && sp > 0.8) { s.flow *= 0.35; s.bumped = 1; }
  s.bumped = Math.max(0, s.bumped - dt * 3);
  // flow: fast, carving, unbroken
  const fast = sp / T.maxSpeed;
  if (fast > 0.55 && carve > 0.35) s.flow = Math.min(1, s.flow + dt * 0.22 * fast);
  else if (fast < 0.3) s.flow = Math.max(0, s.flow - dt * 0.4);
  else s.flow = Math.max(0, s.flow - dt * 0.04);
  // lean into the turn (screen-side sign is applied by the drawing code)
  const leanTo = clamp(s.w * sp * 0.045, -0.32, 0.32);
  s.lean += (leanTo - s.lean) * Math.min(1, dt * 9);
  return s;
}

// Someone else skating: their last report {x, y, vx, vy, h, at} carried forward by their velocity (at most half a second)
// and eased into, so they glide smoothly between the five or so reports a second.
function follow(s, snap, now, dt) {
  if (!snap) return s;
  dt = clamp(Number(dt) || 0, 0, 0.1);
  const ahead = clamp((now - snap.at) / 1000, 0, 0.5), px = snap.x + snap.vx * ahead, py = snap.y + snap.vy * ahead, k = 1 - Math.exp(-dt * 9);
  const ox = s.x, oy = s.y;
  s.x += (clamp(px, RINK.i0, RINK.i1) - s.x) * k; s.y += (clamp(py, RINK.j0, RINK.j1) - s.y) * k;
  s.vx = snap.vx; s.vy = snap.vy;
  const oh = s.h; s.h = wrap(oh + wrap(snap.h - oh) * k); const w = dt ? wrap(s.h - oh) / dt : 0;
  s.lean += (clamp(w * speed(s) * 0.045, -0.32, 0.32) - s.lean) * Math.min(1, dt * 9);
  s.flow = clamp(Number(snap.flow) || 0, 0, 1);
  if (Math.hypot(s.x - ox, s.y - oy) > 0.001) s.push = 0;
  return s;
}

// What goes over the network, cleaned on the way in (the browser has no trusted middle layer).
function clean(p) {
  const n = (v, a, b) => { const x = Number(v); return Number.isFinite(x) ? clamp(Math.round(x * 100) / 100, a, b) : null; };
  const x = n(p?.x, 0, 40), y = n(p?.y, 0, 40), vx = n(p?.vx, -8, 8), vy = n(p?.vy, -8, 8), h = n(p?.h, -4, 4), flow = n(p?.flow, 0, 1);
  if ([x, y, vx, vy, h].some(v => v == null)) return null;
  return { x, y, vx, vy, h, flow: flow || 0 };
}

// Blade marks: two thin lines a skate's width apart, kept for a few seconds.
const MARK_MS = 7000, MARK_MAX = 260;
function mark(list, s, now) {
  const last = list[list.length - 1], sp = speed(s);
  if (sp < 0.25) { if (last && !last.gap) list.push({ gap: true, t: now }); return list; }
  if (last && !last.gap && Math.hypot(last.x - s.x, last.y - s.y) < 0.06) return list;
  list.push({ x: s.x, y: s.y, h: s.h, t: now, f: s.flow });
  while (list.length > MARK_MAX || (list.length && now - list[0].t > MARK_MS)) list.shift();
  return list;
}

// ---- things to do on the ice (owner, 2026-12-10: "fun little easter eggs or reason to play and zone out") ----
// Loops: turn a full circle while moving and it counts; loops close together chain (double, triple...).
// Laps: go all the way round near the snowbank, one way, and your lap is timed.
function tricks(tr, s, dt, now) {
  const out = [], sp = speed(s);
  if (tr.lastH == null) { tr.lastH = s.h; tr.spin = 0; tr.calm = 0; tr.chain = 0; tr.chainAt = -1e9; tr.lap = { q: -1, n: 0, dir: 0, start: now }; }
  const dh = wrap(s.h - tr.lastH); tr.lastH = s.h;
  if (sp > 1.4) { tr.spin += dh; tr.calm = 0; } else if ((tr.calm += dt) > 0.4) tr.spin = 0;
  if (Math.abs(tr.spin) >= TAU) { tr.spin -= Math.sign(tr.spin) * TAU; tr.chain = now - tr.chainAt < 2600 ? tr.chain + 1 : 1; tr.chainAt = now; out.push({ kind: 'loop', n: tr.chain }); }
  const L = tr.lap, c = (RINK.i0 + RINK.i1) / 2, half = (RINK.i1 - RINK.i0) / 2, dx = s.x - c, dy = s.y - c;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < half * 0.55 || sp < 1) { L.q = -1; return out; }
  const q = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 2)) % 4;
  if (L.q < 0) { L.q = q; L.n = 0; L.dir = 0; L.start = now; }
  else if (q !== L.q) {
    const d = (q - L.q + 4) % 4 === 1 ? 1 : (q - L.q + 4) % 4 === 3 ? -1 : 0;
    if (!d || (L.dir && d !== L.dir)) { L.q = q; L.n = 0; L.dir = 0; L.start = now; }
    else { L.dir = d; L.q = q; if (++L.n === 4) { const ms = now - L.start, best = !tr.best || ms < tr.best; if (best) tr.best = ms; out.push({ kind: 'lap', ms, best }); L.n = 0; L.start = now; } }
  }
  return out;
}
// Glints: little sparkles on the ice. Skate through one and it chimes; catch the next within 3 seconds and the note climbs.
function glints(gl, s, now, rnd = Math.random) {
  const out = []; gl.list = gl.list || []; gl.max = gl.max || 10; gl.count = gl.count || 0;
  for (let tries = 0; gl.list.length < gl.max && tries < 40; tries++) {
    const x = RINK.i0 + 0.7 + rnd() * (RINK.i1 - RINK.i0 - 1.4), y = RINK.j0 + 0.7 + rnd() * (RINK.j1 - RINK.j0 - 1.4);
    if (Math.hypot(x - s.x, y - s.y) > 2.5 && OBST.every(o => Math.hypot(x - o.x, y - o.y) > o.r + 0.5) && gl.list.every(o => Math.hypot(o.x - x, o.y - y) > 1.5)) gl.list.push({ x, y, born: now, ph: rnd() * 6 });
  }
  gl.list = gl.list.filter(o => {
    if (Math.hypot(o.x - s.x, o.y - s.y) > 0.65) return true;
    gl.chain = now - (gl.at || -1e9) < 3000 ? (gl.chain || 0) + 1 : 0; gl.at = now; gl.count++;
    out.push({ kind: 'glint', n: gl.chain, x: o.x, y: o.y }); return false;
  });
  return out;
}
// Coins for time on the ice (owner, 2026-12-10: "give people coins the longer they spend, that compounds" ... "they have to be
// actively moving tho, cannot just spin in a circle, human movement is whats covered"). A second counts only when all three
// hold: you are moving at a real pace; your input has changed in the last few seconds (a held key or a pointer held still
// does not count: someone has to be steering); and you have crossed several parts of the rink in the last half minute
// (circling in one spot does not count). Every full minute of that pays, and each minute in a row pays more, up to a cap.
// Stop for more than two minutes and the streak starts again. The server checks the timing and works out the amount itself.
const EARN = { minute: 60, gap: 120, zoneTiles: 3, zones: 5, zoneWindow: 30, inputWindow: 6, inputs: 2, minSpeed: 1, base: 2, grow: 1.15, cap: 20 };
const coinRate = n => Math.min(EARN.cap, Math.round(EARN.base * Math.pow(EARN.grow, Math.max(0, n - 1))));
// e: tracker state ({} to start); sig: a string naming the current input (held keys, or where the pointer is held, in coarse
// steps), or null for none. dt in seconds, now in ms. Returns {n, coins} when a minute completes.
function earner(e, s, sig, dt, now) {
  e.inp = e.inp || []; e.zones = e.zones || []; e.active = e.active || 0; e.idle = e.idle || 0; e.n = e.n || 0;
  if (sig !== e.sig) { if (sig != null) e.inp.push(now); e.sig = sig; }
  while (e.inp.length && now - e.inp[0] > EARN.inputWindow * 1000) e.inp.shift();
  const z = Math.floor(s.x / EARN.zoneTiles) + ',' + Math.floor(s.y / EARN.zoneTiles), last = e.zones[e.zones.length - 1];
  if (!last || last.z !== z) e.zones.push({ z, t: now }); else last.t = now;
  while (e.zones.length && now - e.zones[0].t > EARN.zoneWindow * 1000) e.zones.shift();
  const moving = speed(s) > EARN.minSpeed, steering = e.inp.length >= EARN.inputs, roaming = new Set(e.zones.map(q => q.z)).size >= EARN.zones;
  e.ok = moving && steering && roaming; e.why = !moving ? 'move' : !steering ? 'steer' : !roaming ? 'roam' : '';
  if (e.ok) { e.active += dt; e.idle = 0; } else if ((e.idle += dt) > EARN.gap) { e.n = 0; e.active = 0; }
  if (e.active >= EARN.minute) { e.active -= EARN.minute; e.n++; return { n: e.n, coins: coinRate(e.n) }; }
  return null;
}
const api = { RINK, T, OBST, setObstacles, setSize, create, step, follow, clean, mark, speed, wrap, tricks, glints, earner, coinRate, EARN, MARK_MS };
if (typeof module === 'object' && module.exports) module.exports = api; else root.BlipPond = api;
})(typeof window !== 'undefined' ? window : globalThis);
