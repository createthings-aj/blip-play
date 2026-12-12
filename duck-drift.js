// Duck Drift: the Hot Spring's race (plan: vault Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md, A5; decisions D4, D6, D10).
// A rubber duck floats down the spring on the current. Steer it up and down (arrow keys, W/S, or the mouse) around lily pads
// (they only slow you) and through steam patches (they speed you up) to the stone finish. No penalties, no lives: about
// half a minute, calm on purpose. The course comes from a seed, so two players given the same seed race the same pond and
// the faster duck wins. The step rules are plain functions tested in duck-drift.test.cjs; canvas and panels sit below.
(function (root) {
'use strict';
const S = 2, AW = 140, AH = 100, DX = 30, BANK = 10;
const COURSE = 760, SPEED = 30, SLOW = 0.45, BOOST = 1.7, SLOW_S = 0.7, BOOST_S = 1.2, STEER = 62, DUCK_R = 4;
const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// pads and steam patches along the pond, never in the first stretch and never forming a wall
function makeCourse(seed = 0) {
  const r = rng(seed | 0), pads = [], steam = []; let x = 90;
  while (x < COURSE - 50) {
    x += 22 + r() * 20; const y = BANK + 8 + r() * (AH - 2 * BANK - 16);
    if (r() < 0.68) pads.push({x, y, r: 5 + Math.floor(r() * 4), hit: false}); else steam.push({x, y, r: 6, taken: false});
  }
  return {pads, steam, length: COURSE};
}
const newDuck = () => ({x: 0, y: AH / 2, slow: 0, boost: 0, t: 0, done: false, bumps: 0, puffs: 0});
// One step of dt seconds with steer in -1..1 (up is negative). Mutates and returns the duck.
function step(duck, course, dt, steer = 0) {
  if (duck.done) return duck;
  duck.t += dt; duck.slow = Math.max(0, duck.slow - dt); duck.boost = Math.max(0, duck.boost - dt);
  duck.y = Math.max(BANK + DUCK_R, Math.min(AH - BANK - DUCK_R, duck.y + Math.max(-1, Math.min(1, steer)) * STEER * dt));
  const sp = SPEED * (duck.slow > 0 ? SLOW : 1) * (duck.boost > 0 ? BOOST : 1); duck.x += sp * dt;
  for (const p of course.pads) if (!p.hit && Math.abs(p.x - duck.x) < p.r + DUCK_R && Math.hypot(p.x - duck.x, p.y - duck.y) < p.r + DUCK_R - 1) { p.hit = true; duck.slow = SLOW_S; duck.bumps++; }
  for (const s of course.steam) if (!s.taken && Math.hypot(s.x - duck.x, s.y - duck.y) < s.r + DUCK_R) { s.taken = true; duck.boost = BOOST_S; duck.puffs++; }
  if (duck.x >= course.length) { duck.x = course.length; duck.done = true; }
  return duck;
}
const points = seconds => Math.max(0, Math.min(999, Math.round((60 - seconds) * 10)));
const progress = (duck, course) => Math.max(0, Math.min(1, duck.x / course.length));

// ---- panels ----
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function disc(g, cx, cy, r, c) { g.fillStyle = c; const R = Math.max(0, Math.round(r)); for (let dy = -R; dy <= R; dy++) { const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy))); g.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1); } }
function words(g, str, x, y, color, align = 'center', scale = 1) { const T = root.BlipGacha; if (T) T.text(g, String(str).toUpperCase(), x, y, {color, shadow: '#3b2a5c', align, scale}); }
function setup(cv) { cv.width = AW * S; cv.height = AH * S; cv.style.width = AW * S + 'px'; cv.style.height = AH * S + 'px'; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(S, 0, 0, S, 0, 0); return g; }
function drawDuck(g,x,y,squish,col='#ffd23f') {
  // G7 approved still (owner 2026-12-09): the duck with its wake is cut from it; your friend's is the same duck, see-through
  if(g._duckScene?.view?.plate&&g._duckScene.live('duck.duck',x-16.2,y-11,25.2,18))return;
  if(root.BlipGameScenes?.sprite(g,col==='#ffd23f'?4:5,x-8,y-7,16,13))return;x = Math.round(x); y = Math.round(y);
  rect(g, x - 5, y + 3, 11, 2, '#7a9ee0'); rect(g, x - 5, y - 1, 10, 5, col); rect(g, x - 5, y + 2, 10, 2, col==='#ffd23f'?'#e8b020':'#359fae'); rect(g, x - 2, y - 3, 6, 4, col); rect(g, x + 1, y - 5, 5, 5, col);
  rect(g, x + 6, y - 3, 3, 2, '#ff8a2a'); rect(g, x + 3, y - 4, 1, 1, '#3b2a5c'); rect(g,x-4,y,4,2,col==='#ffd23f'?'#ffe9a0':'#c9f6ff'); if (squish) rect(g, x - 1, y - 7, 3, 1, '#fff6c8');
}

function lobby(box, o = {}) {
  const w = el('div', 'mini-lobby'); w.append(el('p', 'mini-about', 'Float down the spring. Steer with ↑ ↓ (or W S, or the mouse) around lily pads and through steam patches. Pads only slow you down.'));
  const solo = el('button', 'mini-go', 'Float solo'); solo.type = 'button'; solo.onclick = () => o.onSolo && o.onSolo({seed: Math.floor(Math.random() * 99999)}); w.append(solo);
  if (o.people && o.people.length) { w.append(el('p', 'mini-q', 'Or race someone here (same pond):')); for (const x of o.people.slice(0, 5)) { const b = el('button', 'mini-pick'); b.type = 'button'; b.append(el('b', '', x.name), el('span', '', 'Challenge to a race')); b.onclick = () => o.onChallenge && o.onChallenge(x, {seed: Math.floor(Math.random() * 99999)}); w.append(b); } }
  box.replaceChildren(w);
}

// o = {versus:{name}, reduced, sfx(kind), onProgress(p 0..1), onDone({seconds, score, bumps, puffs}), onClose, onAgain}
function play(box, cfg, o = {}) {
  const course = makeCourse(cfg.seed | 0), duck = newDuck(), vs = o.versus || null, cv = el('canvas', 'mini-canvas'), g = setup(cv), head = el('div', 'ld-head'), line = el('p', 'ld-line'), foot = el('div', 'mini-bar');
  const scene=root.BlipGameScenes?.create(cv,'duck',{width:AW,height:AH});if(scene)g._duckScene=scene;cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Duck Drift. Steer the duck with the up and down arrow keys.'); line.setAttribute('aria-live', 'polite');
  const pill = label => { const p = el('div', 'ld-player'), sc = el('span', 'ld-score', '0%'); p.append(el('b', '', label), sc); return {p, sc}; };
  const bestPts = (() => { try { return (JSON.parse(localStorage.getItem('blipBest')) || {}).duck | 0; } catch { return 0; } })();
  const meP = pill(vs ? 'You' : 'Time'), themP = vs ? pill(vs.name) : pill('Best'); themP.sc.textContent = vs ? '0%' : String(bestPts); meP.sc.textContent = vs ? '0%' : '0.0s'; head.append(meP.p, themP.p);
  const keys = {up: false, down: false}; let target = null, raf = 0, last = 0, stopped = false, t0 = performance.now() + 3000, theirP = 0, theirDone = null, lastSent = 0, mine = null;
  const onDown = e => { if(stopped||mine||e.target?.matches?.('input,textarea,select')||e.ctrlKey||e.metaKey)return;const u = e.code === 'ArrowUp' || e.code === 'KeyW', d = e.code === 'ArrowDown' || e.code === 'KeyS'; if (!u && !d) return; e.preventDefault(); keys.up = u || keys.up; keys.down = d || keys.down; target = null; };
  const onUp = e => { if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false; if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false; };
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); const point=scene?.point(e);if(scene&&!point)return;target=point?point[1]:(e.clientY-r.top)/r.height*AH; });
  document.addEventListener('keydown', onDown); document.addEventListener('keyup', onUp);
  const release=()=>{keys.up=keys.down=false;target=null};window.addEventListener('blur',release);
  cv.addEventListener('pointerdown',e=>{cv.focus();const r=cv.getBoundingClientRect(),p=scene?.point(e);if(scene&&!p)return;target=p?p[1]:(e.clientY-r.top)/r.height*AH});
  const steerNow = () => keys.up && !keys.down ? -1 : keys.down && !keys.up ? 1 : target != null ? Math.max(-1, Math.min(1, (target - duck.y) / 12)) : 0;
  function paint(now) {
    const sx = duck.x - DX, flow = o.reduced ? 0 : now / 90;
    if(scene){if(!scene.begin())return}else rect(g,0,0,AW,AH,'#164669');if(!scene)rect(g,0,BANK+2,AW,AH-BANK*2-4,'#145879');
    if(!scene)for (let y = 8; y < AH - 8; y += 9) for (let x = -((sx * 0.6 + flow * 0.2 + y * 7) % 34); x < AW; x += 34) rect(g, x, y, 8, 1, '#4794ac');
    // steam patches and lily pads scroll past
    for(const s of course.steam){const x=s.x-sx;if(x< -12||x>AW+12||s.taken)continue;if(scene){if(!(scene.view.plate&&scene.live('duck.steam',x-6.7,s.y-12,13.5,17)))scene.sprite(7,x-7,s.y-12,14,18);continue}disc(g,x,s.y,s.r,'#72cce0');disc(g,x,s.y,s.r-2,'#246d8b');const rise=o.reduced?0:Math.sin(now/360+s.x)*1.2;disc(g,x,s.y-3+rise,3,'#b8e2ed');disc(g,x-2,s.y-7+rise,3,'#e6f5f5');disc(g,x+1,s.y-10+rise,2,'#c8e7f1')}
    for(const p of course.pads){const x=p.x-sx;if(x< -12||x>AW+12)continue;if(scene){if(!(scene.view.plate&&scene.live('duck.pad',x-p.r,p.y-p.r,p.r*2,p.r*2)))scene.sprite(6,x-p.r,p.y-p.r*.7,p.r*2,p.r*1.4);continue}disc(g,x,p.y+1,p.r,'#104c4e');disc(g,x,p.y,p.r-1,p.hit?'#70a977':'#65b54d');rect(g,x-p.r+3,p.y-2,Math.max(1,p.r-3),1,'#b4d475');g.fillStyle='#145879';g.beginPath();g.moveTo(x,p.y);g.lineTo(x+p.r,p.y);g.lineTo(x+p.r*.7,p.y+p.r*.7);g.closePath();g.fill();if(Math.floor(p.x)%3===0){disc(g,x-2,p.y-3,2,'#f5a8d0');rect(g,x-2,p.y-4,1,1,'#ffe79a')}}
    // banks (stone and moss) top and bottom, scrolling
    if(!scene)for(const [y0,dir] of [[0,1],[AH-BANK,-1]]){rect(g,0,y0,AW,BANK,'#253d42');for(let x=-((sx*.7)%18);x<AW;x+=18){rect(g,x+1,y0+1,16,8,'#636477');rect(g,x+2,y0+1,13,1,'#a4a3a0');rect(g,x+3,y0+7,12,2,'#41465a');rect(g,x+1,y0+(dir>0?7:1),5,2,'#6e9b5a');rect(g,x+6,y0+(dir>0?6:2),3,1,'#9dbd76');if(Math.floor(x+sx*.7)%4===0){disc(g,x+11,y0+4,2,'#c893d8');rect(g,x+11,y0+3,1,1,'#ffe1ac')}}rect(g,0,dir>0?BANK-1:AH-BANK,AW,1,'#88d1c7')}
    // the finish: a checkered stone line
    const fx = course.length - sx; if (fx < AW + 4) { for (let y = BANK; y < AH - BANK; y += 4) for (let k = 0; k < 2; k++) rect(g, fx + k * 4, y, 4, 4, (y / 4 + k) % 2 ? '#fffbfe' : '#5b3a7e'); }
    const bob = o.reduced ? 0 : Math.round(Math.sin(now / 260) * 1); if (duck.boost > 0 && !o.reduced) { for (let k = 0; k < 3; k++) rect(g, DX - 9 - k * 4, duck.y + 1 + (k % 2), 3, 1, '#ffffff'); }
    if(vs){const gx=Math.max(8,Math.min(AW-14,DX+(theirP*course.length-duck.x)*.25));g.save();g.globalAlpha=.65;drawDuck(g,gx,AH*.7,false,'#76dcf0');g.restore()}drawDuck(g,DX,duck.y+bob,duck.slow>0);
    const rel = (now - t0) / 1000; if (rel < 0) { const n = Math.ceil(-rel); words(g, n > 0 ? String(n) : 'go', AW / 2, 36, '#ffffff', 'center', 3); }
    if (vs&&!scene) { const bx = 12, bw = AW - 24; rect(g, bx, AH - 7, bw, 3, '#3f2a5e'); rect(g, bx, AH - 7, Math.round(bw * progress(duck, course)), 3, '#ff8fd8'); rect(g, bx, AH - 4, bw, 1, '#3f2a5e'); rect(g, bx, AH - 4, Math.round(bw * theirP), 1, '#33f5ff'); }if(scene)scene.end({time:duck.t,progress:progress(duck,course),friendProgress:vs?theirP:null});
  }
  function frame(now) {
    if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (now >= t0 && !duck.done) { const bumps = duck.bumps, puffs = duck.puffs; step(duck, course, dt, steerNow()); if (duck.bumps > bumps) o.sfx && o.sfx('bump'); if (duck.puffs > puffs) o.sfx && o.sfx('steam'); if (vs && now - lastSent > 800) { lastSent = now; o.onProgress && o.onProgress(progress(duck, course)); } if (duck.done) { meP.sc.textContent = vs ? '100%' : duck.t.toFixed(1) + 's'; finish(); return; } }
    meP.sc.textContent = vs ? Math.round(progress(duck, course) * 100) + '%' : duck.t.toFixed(1) + 's'; if (vs) themP.sc.textContent = Math.round(theirP * 100) + '%'; paint(now);
  }
  function finish() {
    document.removeEventListener('keydown',onDown);document.removeEventListener('keyup',onUp);window.removeEventListener('blur',release);
    const seconds = duck.t, res = {seconds: Math.round(seconds * 10) / 10, score: points(seconds), bumps: duck.bumps, puffs: duck.puffs}; mine = res; o.sfx && o.sfx('end'); o.onDone && o.onDone(res);
    cancelAnimationFrame(raf);if(scene)scene.begin();rect(g, 0, 0, AW, AH, '#3f2a5e'); words(g, 'you made it', AW / 2, 12, '#bff9ff'); words(g, res.seconds.toFixed(1), AW / 2, 26, '#ffe58a', 'center', 5); words(g, 'seconds', AW / 2, 66, '#bff9ff'); words(g, res.score + ' points', AW / 2, 80, '#ffffff', 'center', 2);
    drawDuck(g, 14, 14, false); drawDuck(g, AW - 22, 14, false);if(scene)scene.end({time:res.seconds,progress:1,friendProgress:vs?theirP:null});cv.setAttribute('aria-label', `Duck Drift finished in ${res.seconds} seconds, ${res.score} points.`);
    const w = el('div', 'mini-setup'); w.append(el('p', 'mini-muted', `${res.puffs} steam patch${res.puffs === 1 ? '' : 'es'} · ${res.bumps} bump${res.bumps === 1 ? '' : 's'}`)); if (vs) { const v = el('p', 'mini-q'); v.id = 'duck-verdict'; w.append(v); verdict(v); }
    const row = el('div', 'mini-row'); if (!vs) { const again = el('button', 'mini-go', 'Again'); again.type = 'button'; again.onclick = () => o.onAgain && o.onAgain(); row.append(again); } const close = el('button', 'mini-chip', 'Close'); close.type = 'button'; close.onclick = () => o.onClose && o.onClose(); row.append(close); w.append(row); foot.replaceChildren(w); line.textContent = '';
  }
  function verdict(node) { if (!mine || !node) return; if (theirDone == null) { node.textContent = `Waiting for ${vs.name} to finish…`; return; } node.textContent = mine.score > theirDone ? `You won the race, ${mine.score} to ${theirDone}!` : mine.score < theirDone ? `${vs.name} won, ${theirDone} to ${mine.score}.` : 'A dead heat!'; }
  box.replaceChildren(head,line,cv,foot);root.BlipArcadeArt?.decorate(box,'duck'); line.textContent = vs ? `Racing ${vs.name}. Same pond, fastest duck wins.` : 'Steer with ↑ ↓, W S or the mouse.'; foot.append(el('p', 'mini-safe', 'Pads only slow you down. Steam patches speed you up.'));
  raf = requestAnimationFrame(frame); setTimeout(() => cv.focus(), 0);
  return {
    stop() { stopped = true;window.removeEventListener('blur',release);release();cancelAnimationFrame(raf); document.removeEventListener('keydown', onDown); document.removeEventListener('keyup', onUp); },
    theirScore(v) { if (vs) theirP = Math.max(0, Math.min(1, (v | 0) / 10000)); },
    theirDone(v) { if (!vs) return;theirP=1;theirDone = Math.max(0, Math.min(99999, v | 0)); themP.sc.textContent = String(theirDone) + ' pts'; verdict(box.querySelector('#duck-verdict')); },
    end(note) { stopped = true;window.removeEventListener('blur',release);document.removeEventListener('keydown',onDown);document.removeEventListener('keyup',onUp);release();cancelAnimationFrame(raf); line.textContent = note; const v = box.querySelector('#duck-verdict'); if (v) v.textContent = note; else foot.replaceChildren(el('p', 'mini-about', note), (() => { const b = el('button', 'mini-chip', 'Close'); b.type = 'button'; b.onclick = () => o.onClose && o.onClose(); return b; })()); }
  };
}

const api = {lobby, play, rules: {COURSE, SPEED, SLOW, BOOST, makeCourse, newDuck, step, points, progress, rng}};
root.BlipDuck = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
