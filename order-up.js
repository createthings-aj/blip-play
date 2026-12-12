// Order Up: the Café's solo rush (plan: vault Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md, A6; decisions D4, D10).
// Three customers (stand-in Blips) ask for drinks from the café menu. Build a tray (1 to 4 for the drinks), then click the customer
// (or press Q W E) to serve them before their patience runs out. A calm shift of 90 seconds, three hearts. Later customers say their
// order and then go quiet, so you have to remember it (click a customer to hear it again). The shift comes from a seed; the step
// rules are plain functions tested in order-up.test.cjs, and the canvas and panels sit below.
(function (root) {
'use strict';
const S = 2.5, AW = 160, AH = 132;
const DRINKS = [
  {id: 'latte', name: 'Blip latte', short: 'latte', cup: '#ffffff', fill: '#c98a5a'},
  {id: 'matcha', name: 'Matcha latte', short: 'match', cup: '#ffffff', fill: '#8fd16a'},
  {id: 'cocoa', name: 'Cocoa', short: 'cocoa', cup: '#ff9fd8', fill: '#7a4a32'},
  {id: 'boba', name: 'Taro boba', short: 'boba', cup: '#efe6ff', fill: '#c9a8ff'},
];
const SHIFT = 90, SLOTS = 3, HEARTS = 3, TRAY_MAX = 2, SHOW_S = 3, PEEK_S = 1.6, WRONG_COST = 3, FREE_ORDERS = 2;
const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const LOOKS = ['#ffb38a', '#9ad7ff', '#c9a8ff', '#ffd23f', '#ff8fd8', '#8fd16a'];

function newShift(seed = 0) {
  return {r: rng(seed | 0), t: 0, left: SHIFT, hearts: HEARTS, score: 0, served: 0, combo: 0, bestCombo: 0, made: 0, tray: [], over: false,
    slots: Array.from({length: SLOTS}, (_, k) => ({c: null, wait: 0.4 + k * 0.9})), spawned: 0, log: []};
}
// the level rises with every four drinks served: bigger orders, less patience, and the orders go quiet sooner
const level = sh => Math.floor(sh.served / 4);
function makeCustomer(sh) {
  const r = sh.r, L = level(sh), big = r() < Math.min(0.7, 0.2 + L * 0.1), n = big ? 2 : 1, order = [];
  for (let k = 0; k < n; k++) order.push(DRINKS[Math.floor(r() * DRINKS.length)].id);
  const patience = Math.max(9, 17 - L * 0.8) + (n - 1) * 5, quiet = sh.spawned >= FREE_ORDERS;
  sh.spawned++;
  return {order, patience, left: patience, look: Math.floor(r() * LOOKS.length), shown: quiet ? SHOW_S : Infinity, peek: 0, quiet};
}
const orderKey = a => a.slice().sort().join(',');
function addDrink(sh, id) { if (sh.over || sh.tray.length >= TRAY_MAX || !DRINKS.some(d => d.id === id)) return false; sh.tray.push(id); return true; }
function clearTray(sh) { sh.tray.length = 0; }
// Serve slot k with the tray. Returns {ok, points} or null when there is nothing to do.
function serve(sh, k) {
  const s = sh.slots[k]; if (sh.over || !s || !s.c || !sh.tray.length) return null;
  const c = s.c, ok = orderKey(sh.tray) === orderKey(c.order); let points = 0;
  if (ok) {
    sh.combo++; sh.bestCombo = Math.max(sh.bestCombo, sh.combo); sh.served++; sh.made += c.order.length;
    points = 10 * c.order.length + Math.ceil(10 * c.left / c.patience) + Math.min(5, sh.combo - 1) * 2; sh.score += points; s.c = null; s.wait = 0.8 + sh.r() * 1.2;
  } else { sh.combo = 0; c.left = Math.max(0.5, c.left - WRONG_COST); c.peek = PEEK_S; }
  sh.tray.length = 0; sh.log.push(ok ? 'served' : 'wrong'); return {ok, points};
}
function peek(sh, k) { const c = sh.slots[k] && sh.slots[k].c; if (c && c.quiet) c.peek = PEEK_S; }
// the order shows only while it is new or being peeked at
const visible = c => !!c && (c.shown > 0 || c.peek > 0);
function step(sh, dt) {
  if (sh.over) return sh; sh.t += dt; sh.left = Math.max(0, SHIFT - sh.t);
  for (const s of sh.slots) {
    if (!s.c) { s.wait -= dt; if (s.wait <= 0 && sh.left > 4) s.c = makeCustomer(sh); continue; }
    const c = s.c; c.left -= dt; c.shown = Math.max(0, c.shown - dt); c.peek = Math.max(0, c.peek - dt);
    if (c.left <= 0) { s.c = null; s.wait = 1 + sh.r() * 1.5; sh.hearts--; sh.combo = 0; sh.log.push('left'); }
  }
  if (sh.hearts <= 0 || sh.left <= 0) sh.over = true; return sh;
}

// ---- panels ----
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
// a quiet order's question mark, drawn on whole pixels with no shadow so it stays crisp (owner 2026-12-10: the ? looked glitchy)
const QMARK = ['.###.', '#...#', '...#.', '..#..', '.....', '..#..'];
function qmark(g, x, y, color, k) { g.fillStyle = color; const x0 = Math.round((x - 2.5 * k) * 2) / 2, y0 = Math.round(y * 2) / 2; QMARK.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') g.fillRect(x0 + c * k, y0 + r * k, k, k); })); } // half-unit grid: the scene canvas is drawn at 2x
function words(g, str, x, y, color, align = 'center', scale = 1) { const T = root.BlipGacha; if (T) T.text(g, String(str).toUpperCase(), x, y, {color, shadow: '#3b2a5c', align, scale}); }
function setup(cv) { cv.width = AW * S * 2; cv.height = AH * S * 2; cv.style.width = AW * S + 'px'; cv.style.height = AH * S + 'px'; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(S * 2, 0, 0, S * 2, 0, 0); return g; }
const drinkOf = id => DRINKS.find(d => d.id === id);
function cup(g, x, y, id, w = 1) {
  if(root.BlipGameScenes?.sprite(g,id==='matcha'?14:id==='boba'?15:13,x-1,y-1,11,11))return;
  const d = drinkOf(id); x = Math.round(x); y = Math.round(y);
  rect(g, x, y + 1, 7, 7, '#3b2a5c'); rect(g, x + 1, y, 5, 8, '#3b2a5c'); rect(g, x + 1, y + 1, 5, 6, d.cup); rect(g, x + 1, y + 2, 5, 4, d.fill); rect(g, x + 7, y + 2, 2, 3, '#3b2a5c'); rect(g, x + 7, y + 3, 1, 1, d.cup);
  if (id === 'latte') rect(g, x + 3, y + 3, 1, 1, '#fff'); if (id === 'boba') { rect(g, x + 2, y + 5, 1, 1, '#3b2a5c'); rect(g, x + 4, y + 5, 1, 1, '#3b2a5c'); } if (id === 'cocoa') rect(g, x + 2, y + 1, 3, 1, '#ffffff');
}
function blip(g, x, y, look, mood, bob) {
  if(root.BlipGameScenes){g.save();if(look===2)g.filter='hue-rotate(70deg)';const drawn=root.BlipGameScenes.sprite(g,look%2?3:2,x-11,y-5+bob,22,22);g.restore();if(drawn)return;}
  if(root.BlipArcadeArt){root.BlipArcadeArt.blip(g,x,y+5+bob,LOOKS[look%LOOKS.length],mood);return}const c = LOOKS[look % LOOKS.length]; x = Math.round(x); y = Math.round(y + bob);
  rect(g, x - 6, y + 1, 12, 9, '#3b2a5c'); rect(g, x - 5, y, 10, 11, '#3b2a5c'); rect(g, x - 5, y + 1, 10, 9, c); rect(g, x - 4, y, 8, 11, c); rect(g, x - 5, y + 8, 10, 2, 'rgba(59,42,92,.25)');
  rect(g, x - 3, y + 3, 2, 3, '#3b2a5c'); rect(g, x + 1, y + 3, 2, 3, '#3b2a5c'); rect(g, x - 3, y + 3, 1, 1, '#fff'); rect(g, x + 1, y + 3, 1, 1, '#fff');
  if (mood === 'happy') { rect(g, x - 2, y + 7, 4, 1, '#3b2a5c'); rect(g, x - 3, y + 6, 1, 1, '#3b2a5c'); rect(g, x + 2, y + 6, 1, 1, '#3b2a5c'); } else if (mood === 'worried') { rect(g, x - 2, y + 7, 4, 1, '#3b2a5c'); rect(g, x - 3, y + 8, 1, 1, '#3b2a5c'); rect(g, x + 2, y + 8, 1, 1, '#3b2a5c'); } else rect(g, x - 1, y + 7, 2, 1, '#3b2a5c');
}
function heart(g, x, y, full) { const c = full ? '#ff5a8f' : '#6a4a8a'; rect(g, x + 1, y, 2, 1, c); rect(g, x + 5, y, 2, 1, c); rect(g, x, y + 1, 8, 2, c); rect(g, x + 1, y + 3, 6, 1, c); rect(g, x + 2, y + 4, 4, 1, c); rect(g, x + 3, y + 5, 2, 1, c); if (full) rect(g, x + 1, y + 1, 1, 1, '#ffd0e0'); }

const SLOT_X = [30, 80, 130], STATION_X = [5, 43, 81, 119], ST_Y = 80, ST_W = 34, ST_H = 30, SLOT_HIT = 24;

function lobby(box, o = {}) {
  const w = el('div', 'mini-lobby'); w.append(el('p', 'mini-about', 'Customers ask for drinks. Build a tray with 1 to 4, then click the customer. Orders go quiet after a moment, so remember them (click a customer to hear it again).'));
  const best = (() => { try { return (JSON.parse(localStorage.getItem('blipBest')) || {}).orderup | 0; } catch { return 0; } })(); if (best) w.append(el('p', 'mini-muted', `Your best shift: ${best} points`));
  const go = el('button', 'mini-go', 'Start a shift'); go.type = 'button'; go.onclick = () => o.onSolo && o.onSolo({seed: Math.floor(Math.random() * 99999)}); w.append(go); box.replaceChildren(w);
}

// o = {reduced, sfx(kind), onDone({score, served, bestCombo}), onClose, onAgain}
function play(box, cfg, o = {}) {
  const sh = newShift(cfg.seed | 0), cv = el('canvas', 'mini-canvas'), g = setup(cv), head = el('div', 'ld-head'), line = el('p', 'ld-line'), foot = el('div', 'mini-bar');
  const scene=root.BlipGameScenes?.create(cv,'order',{width:AW,height:AH});
  const PLATE=!!scene?.view?.plate,PX={slot:PLATE?[26,80,134]:SLOT_X,st:PLATE?[1,31,61,91]:STATION_X,sy:PLATE?92:ST_Y,sw:PLATE?26:ST_W,sh:PLATE?34:ST_H};
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Order Up. Press 1 to 4 to pick drinks, then Q, W or E to serve the customer in that spot.'); line.setAttribute('aria-live', 'polite');
  const pill = label => { const p = el('div', 'ld-player'), sc = el('span', 'ld-score', '0'); p.append(el('b', '', label), sc); return {p, sc}; };
  const scoreP = pill('Score'), timeP = pill('Shift'); head.append(scoreP.p, timeP.p);
  let raf = 0, last = 0, stopped = false, flash = null, t0 = performance.now() + 1500; const moods = [null, null, null];
  const say = (txt, kind) => { line.textContent = txt; flash = {txt, kind, until: performance.now() + 900}; };
  const slotAt = (x, y) => { for (let k = 0; k < SLOTS; k++) if (Math.abs(x - PX.slot[k]) <= SLOT_HIT / 2 && y >= 4 && y <= (PLATE ? 72 : 64)) return k; return -1; };
  const stationAt = (x, y) => { for (let k = 0; k < DRINKS.length; k++) if (x >= PX.st[k] && x < PX.st[k] + PX.sw && y >= PX.sy && y < PX.sy + PX.sh) return k; return -1; };
  const pickDrink = k => { if (addDrink(sh, DRINKS[k].id)) o.sfx && o.sfx('pour'); else o.sfx && o.sfx('bump'); };
  const doServe = k => { const was = sh.slots[k] && sh.slots[k].c, r = serve(sh, k); if (!r) { if (!sh.tray.length && was) peek(sh, k); return; }
    moods[k] = {m: r.ok ? 'happy' : 'worried', until: performance.now() + 900}; if (r.ok) { o.sfx && o.sfx('serve'); say(`+${r.points}${sh.combo > 2 ? ` · ${sh.combo} in a row` : ''}`, 'good'); } else { o.sfx && o.sfx('bump'); say('Not quite. Peek at the order.', 'bad'); } };
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(),p=scene?.point(e);if(scene&&!p)return;const x=p?p[0]:(e.clientX-r.left)/r.width*AW,y=p?p[1]:(e.clientY-r.top)/r.height*AH; if (performance.now() < t0) return;
    const st = stationAt(x, y); if (st >= 0) { pickDrink(st); return; } const sl = slotAt(x, y); if (sl >= 0) { doServe(sl); return; } if (PLATE ? x >= 125 && y >= 96 && y <= 120 : y > 112) clearTray(sh); });
  const onKey = e => { if(e.target?.matches?.('input,textarea,select')||e.ctrlKey||e.metaKey)return;const n = '1234'.indexOf(e.key); if (n >= 0 && e.key.length === 1) { e.preventDefault(); if (performance.now() >= t0) pickDrink(n); return; } const s = 'qwe'.indexOf(e.key.toLowerCase());
    if (s >= 0 && e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (performance.now() >= t0) doServe(s); } else if (e.key === 'Backspace') { e.preventDefault(); clearTray(sh); } };
  document.addEventListener('keydown', onKey);
  const cafeBg=document.createElement('canvas');cafeBg.width=AW;cafeBg.height=AH;if(root.BlipArcadeArt)root.BlipArcadeArt.cafe(cafeBg.getContext('2d'),AW,AH);else rect(cafeBg.getContext('2d'),0,0,AW,AH,'#ffe3f1');
  // G8 approved still (owner 2026-12-09): the plate layout. 1 game px = 1 still unit; customers are real Blip looks.
  function paintPlate(now) {
    if(!scene.begin())return;
    for (let k = 0; k < SLOTS; k++) {
      const c = sh.slots[k].c, x = PX.slot[k]; if (!c) continue;
      const frac = Math.max(0, c.left / c.patience), bob = o.reduced ? 0 : Math.round(Math.sin(now / 320 + k * 2));
      g.save(); g.beginPath(); g.rect(x - 16, 40, 32, 28.4); g.clip(); scene.look(c.look, x - 15, 38 + bob, 30, 32); g.restore();
      const n = c.order.length, w = n > 1 ? 15 : 9.5;
      g.fillStyle = '#180c3a'; g.beginPath(); g.roundRect(x - w - 1, 20, w * 2 + 2, 20, 3.5); g.moveTo(x - 4.4, 39); g.lineTo(x, 44.6); g.lineTo(x + 4.4, 39); g.fill();
      g.fillStyle = '#fcfbf8'; g.beginPath(); g.roundRect(x - w, 21, w * 2, 18, 3); g.moveTo(x - 3.4, 38.5); g.lineTo(x, 43.3); g.lineTo(x + 3.4, 38.5); g.fill();
      if (visible(c)) c.order.forEach((id, q) => scene.liveC('order.' + id, x + (n > 1 ? (q ? 7 : -7) : 0), 30.5)); else qmark(g, x, 25, '#4b2a8a', 1.5);
      g.fillStyle = '#fdd94a'; g.fillRect(x - 11, 79, 22 * frac, 2); g.fillStyle = '#fdf0a0'; g.fillRect(x - 11, 79, 22 * frac, .6);
    }
    for (let k = 0; k < DRINKS.length; k++) words(g, String(k + 1), PX.st[k] + 13, 116.5, '#fcfbf8', 'center', .5);
    sh.tray.forEach((id, q) => scene.liveC('order.' + id, 135.5 + q * 13, 104.5));
    words(g, 'tray', 142, 117.5, '#fcfbf8', 'center', .5);
    for (let q = 0; q < HEARTS; q++) scene.liveC(q < sh.hearts ? 'order.heart' : 'order.heartOff', 136 + q * 10, 8);
    if (sh.combo > 1) words(g, `x${sh.combo}`, 158, 15, '#fdd94a', 'right', .5);
    if (flash && flash.until > now) words(g, flash.txt, AW / 2, 85, flash.kind === 'good' ? '#bff9ff' : '#ffb3c8', 'center', .6);
    const rel = (now - t0) / 1000; if (rel < 0) { rect(g, 0, 0, AW, AH, 'rgba(24,12,58,.6)'); words(g, 'open for business', AW / 2, 56, '#ffffff', 'center', 1); }
    scene.end({score:sh.score,time:sh.left});
  }
  function paint(now) {
    if(PLATE){paintPlate(now);return}
    if(scene){if(!scene.begin())return;}else{g.drawImage(cafeBg,0,0);rect(g,0,58,AW,3,'#efbd88');}
    // Static shelves and lanterns come from the cached café scene.
    for (let k = 0; k < SLOTS; k++) {
      const s = sh.slots[k], x = SLOT_X[k], c = s.c;
      rect(g, x - 11, 56, 22, 2, 'rgba(59,42,92,.18)');
      if (!c) { rect(g, x - 5, 50, 10, 1, 'rgba(255,255,255,.55)'); continue; }
      const frac = Math.max(0, c.left / c.patience), mood = moods[k] && moods[k].until > now ? moods[k].m : frac < 0.33 ? 'worried' : 'idle', bob = o.reduced ? 0 : Math.round(Math.sin(now / 320 + k * 2));
      g.save();if(scene){g.beginPath();g.rect(x-16,15,32,35);g.clip();}blip(g,x,scene?32:40,scene?k:c.look,mood,bob);g.restore();
      // the speech bubble: cups, or "?" once the order has gone quiet
      const n = c.order.length, bw = 6 + n * 11;if(scene){g.fillStyle='#fff0d9';g.strokeStyle='#765235';g.lineWidth=.7;g.beginPath();g.roundRect(x-bw/2,8,bw,16,3);g.fill();g.stroke();}else{rect(g, x - bw / 2, 8, bw, 16, '#3b2a5c'); rect(g, x - bw / 2 + 1, 9, bw - 2, 14, '#ffffff');}rect(g, x - 2, 24, 4, 2, '#3b2a5c'); rect(g, x - 1, 24, 2, 1, '#ffffff');
      if (visible(c)) for (let q = 0; q < n; q++) cup(g, x - bw / 2 + 4 + q * 11, 11, c.order[q]); else qmark(g, x, 10, '#4b2a8a', 2);
      const bar = 20; rect(g, x - bar / 2, 53, bar, 3, '#3b2a5c'); rect(g, x - bar / 2 + 1, 54, Math.max(0, Math.round((bar - 2) * frac)), 1, frac > 0.5 ? '#6fe07f' : frac > 0.25 ? '#ffd23f' : '#ff6a6a');
    }
    // counter and the four drink stations
    if(!scene){rect(g, 0, 61, AW, 15, '#b8794a'); rect(g, 0, 61, AW, 2, '#d99a6a'); for (let x = 6; x < AW; x += 22) rect(g, x, 66, 10, 1, '#9a6236'); root.BlipArcadeArt?.wood(g,0,76,AW,56);}
    for (let k = 0; k < DRINKS.length; k++) {
      const x = STATION_X[k];if(!scene){ rect(g, x, ST_Y, ST_W, ST_H, '#3b2a5c'); rect(g, x + 1, ST_Y + 1, ST_W - 2, ST_H - 2, '#f4ead8'); rect(g, x + 1, ST_Y + ST_H - 7, ST_W - 2, 6, DRINKS[k].fill);}
      cup(g, x + 12, ST_Y + 5, DRINKS[k].id); words(g, String(k + 1), x + 4, ST_Y + 3, '#fff1ce');if(!scene)words(g, DRINKS[k].short, x + ST_W / 2, ST_Y + ST_H - 6, '#ffffff', 'center', 1);
    }
    // the tray
    if(scene){for(let q=0;q<sh.tray.length;q++)cup(g,66+q*14,103,sh.tray[q]);}else{rect(g, 12, 114, 90, 14, '#3b2a5c'); rect(g, 13, 115, 88, 12, '#d9cdb8'); words(g, 'tray', 16, 118, '#7a4a32', 'left'); for (let q = 0; q < sh.tray.length; q++) cup(g, 44 + q * 14, 116, sh.tray[q]);rect(g, 108, 114, 40, 14, '#3b2a5c'); rect(g, 109, 115, 38, 12, '#ffd0e6'); words(g, 'clear', 128, 118, '#7a4a32');}
    // hearts and the combo
    for (let q = 0; q < HEARTS; q++) heart(g, 4 + q * 10, 2, q < sh.hearts); if (sh.combo > 1) words(g, `x${sh.combo}`, AW - 6, 3, '#ffe58a', 'right');
    if (flash && flash.until > now) words(g, flash.txt, AW / 2, 72, flash.kind === 'good' ? '#bff9ff' : '#ffb3c8');
    const rel = (now - t0) / 1000; if (rel < 0) { rect(g, 0, 0, AW, AH, 'rgba(59,42,92,.55)'); words(g, 'open for business', AW / 2, 50, '#ffffff', 'center', 2); }
    scene?.end({score:sh.score,time:sh.left});
  }
  function frame(now) {
    if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (now >= t0 && !sh.over) { const before = sh.hearts; step(sh, dt); if (sh.hearts < before) { o.sfx && o.sfx('left'); say('A customer left.', 'bad'); } }
    scoreP.sc.textContent = String(sh.score); const m = Math.floor(sh.left / 60), s = Math.ceil(sh.left % 60); timeP.sc.textContent = `${m}:${String(s === 60 ? 59 : s).padStart(2, '0')}`; paint(now);
    if (sh.over) finish();
  }
  function finish() {
    stopped = true; cancelAnimationFrame(raf); const res = {score: sh.score, served: sh.served, drinks: sh.made, bestCombo: sh.bestCombo, outOfHearts: sh.hearts <= 0}; o.sfx && o.sfx('end'); o.onDone && o.onDone(res);
    if(scene)scene.begin();rect(g, 0, 0, AW, AH, '#3f2a5e'); words(g, res.outOfHearts ? 'closing early' : 'shift over', AW / 2, 10, '#bff9ff'); words(g, String(res.score), AW / 2, 24, '#ffe58a', 'center', 5); words(g, 'points', AW / 2, 64, '#bff9ff');
    words(g, `${res.served} served · best streak ${res.bestCombo}`, AW / 2, 78, '#ffffff'); blip(g, 22, 96, 0, 'happy', 0); blip(g, AW - 22, 96, 3, 'happy', 0); cup(g, AW / 2 - 4, 96, 'latte');
    scene?.end({score:sh.score,time:sh.left});
    cv.setAttribute('aria-label', `Order Up shift over: ${res.score} points, ${res.served} customers served.`);
    const w = el('div', 'mini-setup'), row = el('div', 'mini-row'), again = el('button', 'mini-go', 'Another shift'); again.type = 'button'; again.onclick = () => o.onAgain && o.onAgain();
    const close = el('button', 'mini-chip', 'Close'); close.type = 'button'; close.onclick = () => o.onClose && o.onClose(); row.append(again, close); w.append(row); box.replaceChildren(head, line, cv, w);root.BlipArcadeArt?.decorate(box,'order');
  }
  box.replaceChildren(head, line, cv, foot);root.BlipArcadeArt?.decorate(box,'order'); line.textContent = 'Press 1 to 4 for drinks, then click a customer (or Q W E).'; foot.append(el('p', 'mini-safe', 'Wrong drink? The tray clears and they wait a little less. No rush, just rhythm.'));
  if(scene){for(let k=0;k<DRINKS.length;k++){const b=el('button','mini-chip order-drink',`${k+1} ${DRINKS[k].short}`);b.type='button';b.setAttribute('aria-label','Add '+DRINKS[k].name+' to tray');b.onclick=()=>{if(performance.now()>=t0)pickDrink(k);};foot.append(b);}const clear=el('button','mini-chip order-drink','Clear tray');clear.type='button';clear.onclick=()=>clearTray(sh);foot.append(clear);}
  raf = requestAnimationFrame(frame); setTimeout(() => cv.focus(), 0);
  return {stop() { stopped = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); }, end(note) { stopped = true; cancelAnimationFrame(raf); line.textContent = note; }};
}

const api = {lobby, play, rules: {DRINKS, SHIFT, SLOTS, HEARTS, TRAY_MAX, newShift, makeCustomer, addDrink, clearTray, serve, peek, step, level, visible, orderKey, rng}};
root.BlipOrder = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
