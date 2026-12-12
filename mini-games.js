// Blip World mini-games: Latte Drop (the Café) and Steam Breath (the Hot Spring). Plan: the vault's
// Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md (A5/A6, decisions D4, D6, D10). Pixel art on small canvases shown at 2x
// with hard pixels and the world's palette, like gacha.js; nothing animates while idle. The rules and the breathing pacing
// are plain functions, tested in mini-games.test.cjs.
//
// Latte Drop: four-in-a-row in a café cup rack, you (pink lattes) against Blip (little cyan Blips). The first player can
// force a win on a 7x6 board (solved 1988), so who starts alternates every round, and the levels play imperfectly on
// purpose: Easy takes wins and blocks, otherwise random; Normal searches 4 moves ahead with an occasional casual move;
// Hard searches 6 ahead.
//
// Steam Breath: a guided breathing meditation (owner, 2026-10-29: "a researched and tested breathing meditation activity").
// Two patterns from the research, both without breath-holds (holds are what most often bring on lightheadedness):
//  - Cyclic sighing: a deep breath in through the nose, a short second sip to top up, then a long slow sigh out. In a
//    randomised trial (Balban et al., Cell Reports Medicine 2023) five minutes a day of it improved mood and slowed
//    breathing more than the same time of mindfulness meditation.
//  - Slow breathing: 4 s in, 6 s out, 6 breaths a minute, the rate where breathing and heart rhythm line up (0.1 Hz
//    "resonance"); reviews link slow-paced breathing to lower stress and anxiety.
// Five minutes by default (the trial's daily dose), an optional "how calm do you feel" check before and after so people
// see their own change, and a safety line: breathe gently, stop if dizzy. Wellness, not medical advice.
(function (root) {
'use strict';
const S = 2;
const C = {plum: '#5b3a7e', plumDark: '#3b2a5c', cream: '#fffbfe', lilac: '#dcc3ee', pink: '#ff8fd8', hot: '#ff5fd2',
  cyan: '#33f5ff', cyanLight: '#bff9ff', yellow: '#ffe58a', green: '#7be37b', leaf: '#3f8f3f',
  wood: '#a8693e', woodDark: '#8a5a3a', slot: '#5a3a26', slotDeep: '#3f2618'};

// ---- pixel helpers (art coordinates; the canvas is scaled by S with smoothing off) ----
function setup(cv, aw, ah) {
  cv.width = aw * S; cv.height = ah * S; cv.style.width = aw * S + 'px'; cv.style.height = ah * S + 'px';
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(S, 0, 0, S, 0, 0); return g;
}
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function disc(g, cx, cy, r, c) {
  g.fillStyle = c; const R = Math.max(0, Math.round(r));
  for (let dy = -R; dy <= R; dy++) { const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy))); g.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1); }
}
function words(g, str, x, y, color, align = 'center', shadow = C.plumDark) {
  const T = root.BlipGacha; if (!T) return;
  T.text(g, str.toUpperCase(), x, y, {color, shadow, align});
}

// ---- Latte Drop rules ----
const COLS = 7, ROWS = 6, ORDER = [3, 2, 4, 1, 5, 0, 6], YOU = 1, BLIP = 2;
const newBoard = () => Array.from({length: COLS}, () => []);
const canDrop = (b, c) => c >= 0 && c < COLS && b[c].length < ROWS;
const at = (b, c, r) => (b[c] && b[c][r]) || 0;
const full = b => b.every(col => col.length >= ROWS);
function drop(b, c, p) { if (!canDrop(b, c)) return -1; b[c].push(p); return b[c].length - 1; }
function winLine(b, c, r) {
  const p = at(b, c, r); if (!p) return null;
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const line = [[c, r]];
    for (const s of [1, -1]) { let k = 1; while (at(b, c + dc * k * s, r + dr * k * s) === p) { line.push([c + dc * k * s, r + dr * k * s]); k++; } }
    if (line.length >= 4) return line;
  }
  return null;
}
// Every run of four cells, scored for player p: threes and twos with room to grow, the centre column a little.
const WINDOWS = (() => { const w = []; for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const cells = [0, 1, 2, 3].map(k => [c + dc * k, r + dr * k]); if (cells.every(([x, y]) => x >= 0 && x < COLS && y >= 0 && y < ROWS)) w.push(cells); } return w; })();
function heuristic(b, p) {
  const o = 3 - p; let s = 0;
  for (const cells of WINDOWS) { let mine = 0, theirs = 0; for (const [c, r] of cells) { const v = at(b, c, r); if (v === p) mine++; else if (v === o) theirs++; }
    if (theirs === 0) s += mine === 3 ? 5 : mine === 2 ? 2 : 0; if (mine === 0) s -= theirs === 3 ? 6 : theirs === 2 ? 2 : 0; }
  for (const v of b[3]) s += v === p ? 3 : v === o ? -3 : 0;
  return s;
}
function search(b, depth, alpha, beta, p) {
  let best = -Infinity;
  for (const c of ORDER) {
    if (!canDrop(b, c)) continue; const r = drop(b, c, p); let v;
    if (winLine(b, c, r)) v = 100000 + depth; else if (full(b)) v = 0; else if (depth <= 1) v = heuristic(b, p); else v = -search(b, depth - 1, -beta, -alpha, 3 - p);
    b[c].pop(); if (v > best) best = v; if (best > alpha) alpha = best; if (alpha >= beta) break;
  }
  return best === -Infinity ? 0 : best;
}
function winningMove(b, p) { for (const c of ORDER) { if (!canDrop(b, c)) continue; const r = drop(b, c, p), w = winLine(b, c, r); b[c].pop(); if (w) return c; } return -1; }
function bestMove(b, p, level = 'normal', rand = Math.random) {
  const moves = ORDER.filter(c => canDrop(b, c)); if (!moves.length) return -1;
  const win = winningMove(b, p); if (win >= 0) return win;
  const block = winningMove(b, 3 - p); if (block >= 0) return block;
  // moves that don't hand the other player a win right above them
  const safe = moves.filter(c => { const r = drop(b, c, p), give = winningMove(b, 3 - p) >= 0; b[c].pop(); return !give && r >= 0; });
  const pool = safe.length ? safe : moves;
  if (level === 'easy') return pool[Math.floor(rand() * pool.length)];
  if (level === 'normal' && rand() < 0.2) return pool[Math.floor(rand() * pool.length)];
  const depth = level === 'hard' ? 6 : 4; let pick = pool[0], top = -Infinity;
  for (const c of pool) { drop(b, c, p); const v = -search(b, depth - 1, -Infinity, Infinity, 3 - p); b[c].pop(); if (v > top) { top = v; pick = c; } }
  return pick;
}

// ---- Steam Breath pacing ----
const PATTERNS = {
  sigh: {name: 'Cyclic sighing', about: 'Breathe in deeply through your nose, take a second short sip to fill up, then let it all out in a long, slow sigh through your mouth.',
    steps: [{kind: 'in', s: 2.5, cue: 'breathe in', from: 0, to: 0.8}, {kind: 'top', s: 1, cue: 'a little more', from: 0.8, to: 1}, {kind: 'out', s: 6, cue: 'slowly sigh out', from: 1, to: 0}]},
  slow: {name: 'Slow breathing', about: 'Breathe in gently for 4 counts and out for 6, six breaths a minute. Through the nose if that’s comfortable.',
    steps: [{kind: 'in', s: 4, cue: 'breathe in', from: 0, to: 1}, {kind: 'out', s: 6, cue: 'breathe out', from: 1, to: 0}]}
};
const cycleSeconds = id => PATTERNS[id].steps.reduce((a, st) => a + st.s, 0);
const breathsPerMinute = id => 60 / cycleSeconds(id);
const ease = u => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, u))) / 2;
// Where the breath is t seconds in: which step, how far through it, how full the lungs are (0..1), which breath.
function phaseAt(id, t) {
  const pat = PATTERNS[id], cyc = cycleSeconds(id), breath = Math.floor(Math.max(0, t) / cyc); let x = Math.max(0, t) - breath * cyc, i = 0;
  while (i < pat.steps.length - 1 && x >= pat.steps[i].s) { x -= pat.steps[i].s; i++; }
  const st = pat.steps[i], u = Math.min(1, x / st.s);
  return {step: i, kind: st.kind, cue: st.cue, u, level: st.from + (st.to - st.from) * ease(u), breath, left: st.s - x};
}
const sessionBreaths = (id, minutes) => Math.round(minutes * 60 / cycleSeconds(id));

// ---- Latte Drop UI ----
// Hand-drawn sprites (one letter per pixel) so the pieces stay crisp at 2x. After Codex's reference board
// (Art-Refs/latte-drop/ref.png): your latte in a pink mug with a heart, the other side's iced drink with a straw.
const SPRITES = {
  mug: {pal: {o: '#c2408f', f: '#fff3e6', h: '#ff5fd2', p: '#ff8fd8', L: '#ffc2ea'}, rows: [
    '.ooooooooo...', 'offfhfhfffo..', 'offhhhhhffo..', 'offfhhhfffo..', 'offffhffffoo.', 'oLppppppppo.o',
    'oLppppppppo.o', 'oLppppppppo.o', 'opppppppppoo.', 'opppppppppo..', '.ooooooooo...']},
  iced: {pal: {o: '#1a9aa8', w: '#ffffff', c: '#33f5ff', k: '#bff9ff', i: '#e8fdff', S: '#a78bfa'}, rows: [
    '......SS...', '.....S.....', 'oooooSooooo', 'owwwwwwwwwo', '.okccccccco', '.okccccccco', '.okciccccco',
    '.okcciiccco', '..okccccco.', '..okccccco.', '..occcccco.', '...ooooo...']}
};
function sprite(g, name, x, y, alpha = 1) {
  if(root.BlipGameScenes){g.globalAlpha=alpha;const drawn=root.BlipGameScenes.sprite(g,name==='mug'?11:12,x-7,y-7,14,14);g.globalAlpha=1;if(drawn)return;}
  // Solid counters stay legible against the wooden rack, including while falling.
  g.globalAlpha=alpha;circle(g,x,y,RING,'#21143d');circle(g,x,y,RING.slice(1,-1).map(w=>Math.max(2,w-2)),name==='mug'?'#2477ff':'#ffe14a');
  g.fillStyle=name==='mug'?'#c7e5ff':'#fff6b0';g.fillRect(Math.round(x-3),Math.round(y-4),4,2);g.globalAlpha=1;
}
// A clean 14 px pixel circle (row widths), the shape of every slot
const RING = [4, 8, 10, 12, 12, 14, 14, 14, 14, 12, 12, 10, 8, 4];
function circle(g, cx, cy, rows, col) { g.fillStyle = col; const h = rows.length; rows.forEach((w, j) => g.fillRect(Math.round(cx - w / 2), Math.round(cy - h / 2) + j, w, 1)); }
function spriteIcon(name) { const c = document.createElement('canvas'), w = 16, h = 16; c.width = w; c.height = h; c.className = 'ld-icon'; c.style.width = w * 2 + 'px'; c.style.height = h * 2 + 'px'; c.setAttribute('aria-hidden', 'true'); sprite(c.getContext('2d'), name, w / 2, h / 2); return c; }

function latte(box, o = {}) {
  // o.versus = {name, iStart, send(col), next()}: a friend in the Café instead of Blip. Their moves arrive through
  // theirMove(col) (the world's 'match' messages); each side sees itself as the pink lattes.
  const vs = o.versus || null, them = vs ? vs.name : 'Blip';
  const CELL = 17, BX = 8, BY = 16, IW = COLS * CELL + 10, IH = ROWS * CELL + 8, AW = IW + 16, AH = BY + IH + 12;
  const cv = document.createElement('canvas'); cv.className = 'mini-canvas'; cv.tabIndex = 0; cv.setAttribute('role', 'img');
  const g = setup(cv, AW, AH), bar = document.createElement('div'); bar.className = 'mini-bar';
  const scene=root.BlipGameScenes?.create(cv,'latte',{width:AW,height:AH});
  // G6 approved plate (owner 2026-12-09): the counters are cut from the approved still
  const put=(name,x,y,alpha=1)=>{if(scene?.view?.plate){g.globalAlpha=alpha;const ok=scene.live(name==='mug'?'latte.you':'latte.them',x-8.1,y-8.1,16.2,16.2);g.globalAlpha=1;if(ok)return}sprite(g,name,x,y,alpha)};
  // the header: both players as pills with their piece and score; the one whose turn it is lights up
  const head = document.createElement('div'); head.className = 'ld-head';
  const pill = (icon, label) => { const p = document.createElement('div'); p.className = 'ld-player'; const n = document.createElement('b'), sc = document.createElement('span'); n.textContent = label; sc.className = 'ld-score'; p.append(spriteIcon(icon), n, sc); return {p, sc}; };
  const meP = pill('mug', 'You'), themP = pill('iced', them), line = document.createElement('p'); line.className = 'ld-line'; line.setAttribute('aria-live', 'polite');
  head.append(meP.p, themP.p);
  let level = 'normal', board = newBoard(), turn = YOU, starter = vs && !vs.iStart ? BLIP : YOU, hover = 3, over = null, falling = null, busy = false, raf = 0, wins = 0, losses = 0, pending = [], stopped = false;
  const say = t => {
    line.textContent = t; cv.setAttribute('aria-label', 'Latte Drop board. ' + t);
    meP.sc.textContent = String(wins); themP.sc.textContent = String(losses);
    meP.p.classList.toggle('on', !over && turn === YOU); themP.p.classList.toggle('on', !over && turn === BLIP);
    meP.p.classList.toggle('won', !!over && over.who === YOU); themP.p.classList.toggle('won', !!over && over.who === BLIP);
    o.status && o.status('');
  };
  const cellXY = (c, r) => [BX + 5 + c * CELL + CELL / 2, BY + 4 + (ROWS - 1 - r) * CELL + CELL / 2];
  function paint(now = 0) {
    if(scene){if(!scene.begin())return;}else g.clearRect(0, 0, AW, AH);
    if(!scene){
    // two posts with caps and feet, a frame, and open round slots the café wall shows through
    for (const px of [BX - 5, BX + IW]) { rect(g, px, BY - 4, 5, IH + 12, C.woodDark); rect(g, px + 1, BY - 4, 3, IH + 12, C.wood); rect(g, px + 1, BY - 4, 1, IH + 12, '#c98a5a'); rect(g, px - 1, BY - 6, 7, 3, C.woodDark); rect(g, px - 2, BY + IH + 6, 9, 3, C.woodDark); }
    rect(g, BX, BY, IW, IH, C.woodDark); rect(g,BX+1,BY+1,IW-2,IH-2,'#a06a40');for(let x=BX+3;x<BX+IW-3;x+=17){rect(g,x,BY+2,1,IH-4,'#c58d58');for(let y=BY+8;y<BY+IH;y+=23)rect(g,x+2,y,6,1,'#8e5537')} rect(g, BX + 1, BY + 1, IW - 2, 1, '#c98a5a');
    if (!over && turn === YOU && !falling && canDrop(board, hover)) { const [x] = cellXY(hover, 0); rect(g, x - 7, BY + 2, 14, IH - 4, '#b97c4c'); }
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const [x, y] = cellXY(c, r); circle(g, x, y, RING, '#6a4024'); circle(g, x + 0.5, y + 1, RING.slice(1).map(w => Math.max(2, w - 2)), '#23182f'); }
    }
    for (let c = 0; c < COLS; c++) for (let r = 0; r < board[c].length; r++) { if (falling && falling.c === c && falling.r === r) continue; const [x, y] = cellXY(c, r); put(board[c][r] === YOU ? 'mug' : 'iced', x, y); }
    if (falling) { const [x, y1] = cellXY(falling.c, falling.r), y0 = BY - 8, u = Math.min(1, (now - falling.t) / falling.ms); put(falling.p === YOU ? 'mug' : 'iced', x, y0 + (y1 - y0) * u * u); }
    if (over && over.line) for (const [c, r] of over.line) { const [x, y] = cellXY(c, r); g.strokeStyle = C.yellow; g.lineWidth = 1; g.strokeRect(Math.round(x) - 7.5, Math.round(y) - 7.5, 15, 15); }
    if (!over && turn === YOU && !falling) { const [x] = cellXY(hover, 0); put('mug', x, BY - 8, canDrop(board, hover) ? 0.9 : 0.35); }
    scene?.end({score:wins,friend:losses,turn:over?'ROUND OVER':turn===YOU?'YOUR TURN':'THEIR TURN',hover:!over&&turn===YOU&&!falling?hover:-1,them});
  }
  function animate(p, c, r, then) {
    if (o.reduced) { then(); paint(); return; }
    const f = falling = {p, c, r, t: performance.now(), ms: 160 + (ROWS - r) * 30};
    const done = () => { if (falling !== f) return; falling = null; cancelAnimationFrame(raf); then(); paint(); };
    const step = now => { if (falling !== f) return; paint(now); if (now - f.t < f.ms) raf = requestAnimationFrame(step); else done(); };
    raf = requestAnimationFrame(step); setTimeout(done, f.ms + 120); /* frames pause while the window is hidden; the move still lands */
  }
  const theirTurn = () => vs ? `${them}’s turn` : 'Blip is thinking…';
  function play(c, p) {
    if (over || busy || !canDrop(board, c)) return false; busy = true; const r = drop(board, c, p); o.sfx && o.sfx('drop'); if (vs && p === YOU) vs.send(c);
    animate(p, c, r, () => {
      busy = false; const lineWin = winLine(board, c, r);
      if (lineWin) { over = {who: p, line: lineWin}; if (p === YOU) { wins++; o.sfx && o.sfx('win'); o.onWin && o.onWin(wins); } else { losses++; o.sfx && o.sfx('lose'); } say(p === YOU ? 'You win! Four in a row.' : `${them} wins this round.`); paint(); paintBar(); return; }
      if (full(board)) { over = {who: 0}; say('A draw: the rack is full.'); paint(); paintBar(); return; }
      turn = 3 - p; say(turn === YOU ? 'Your turn: pick a column.' : theirTurn()); paint();
      if (turn === BLIP && vs && pending.length) play(pending.shift(), BLIP);
      else if (turn === BLIP && !vs) setTimeout(() => { if (!over && turn === BLIP && !stopped) play(bestMove(board, BLIP, level), BLIP); }, 420);
    });
    return true;
  }
  function round() { board = newBoard(); over = null; pending = []; turn = starter; starter = 3 - starter; say(turn === YOU ? 'You start: pick a column.' : vs ? `${them} starts.` : 'Blip starts…'); paint(); paintBar(); if (turn === BLIP && !vs) setTimeout(() => !stopped && play(bestMove(board, BLIP, level), BLIP), 500); }
  function paintBar() {
    bar.replaceChildren();
    if (!vs) for (const [id, name] of [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'mini-chip' + (level === id ? ' on' : ''); b.textContent = name; b.setAttribute('aria-pressed', String(level === id)); b.onclick = () => { level = id; paintBar(); }; bar.append(b); }
    if (vs && (!over || over.note)) return; /* with a friend: only between rounds, and both boards start the next one */
    const n = document.createElement('button'); n.type = 'button'; n.className = 'mini-go'; n.textContent = over ? 'Next round' : 'Restart'; n.onclick = () => { if (vs) vs.next(); round(); }; bar.append(n);
  }
  const colAt = e => { const r = cv.getBoundingClientRect(),p=scene?.point(e);if(scene&&!p)return -1;const x=p?p[0]:(e.clientX-r.left)/r.width*AW; return Math.max(0, Math.min(COLS - 1, Math.floor((x - BX - 5) / CELL))); };
  cv.onpointermove = e => { const c = colAt(e); if (c>=0&&c !== hover) { hover = c; if (!falling) paint(); } };
  cv.onclick = e => { const c=colAt(e);if(c>=0&&turn===YOU)play(c,YOU); };
  cv.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { hover = Math.max(0, Math.min(COLS - 1, hover + (e.key === 'ArrowLeft' ? -1 : 1))); paint(); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { if (turn === YOU) play(hover, YOU); e.preventDefault(); }
    else if (/^[1-7]$/.test(e.key)) { hover = +e.key - 1; if (turn === YOU) play(hover, YOU); e.preventDefault(); }
  };
  const hint = document.createElement('p'); hint.className = 'mini-safe'; hint.textContent = 'Click a column, or use ← → and Enter (1–7 work too).';
  box.replaceChildren(head,line,cv,bar,hint);root.BlipArcadeArt?.decorate(box,'latte');round(); setTimeout(() => cv.focus(), 0);
  if(scene){const columns=document.createElement('div');columns.className='reference-columns';for(let c=0;c<COLS;c++){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',`Drop blue counter in column ${c+1}`);b.style.left=(26.4+c*8.2)+'%';b.textContent=String(c+1);b.onclick=()=>{hover=c;if(turn===YOU)play(c,YOU);};columns.append(b);}box.append(columns);root.BlipGameScenes.asset('latte').addEventListener('load',()=>{if(!stopped)paint();},{once:true});root.BlipGameScenes.asset('sprites').addEventListener('load',()=>{if(!stopped)paint();},{once:true});}
  return {stop() { stopped = true; cancelAnimationFrame(raf); },
    // the friend's move: played when it's their turn, or held until your own cup has landed
    theirMove(c) { if (!vs || over || !Number.isInteger(c) || c < 0 || c >= COLS) return; if (turn === BLIP && !busy) play(c, BLIP); else pending.push(c); },
    next() { if (vs && over && !over.note) round(); },
    end(note) { over = {who: 0, note}; say(note); paint(); paintBar(); }};
}

// ---- Steam Breath UI ----
function breath(box, o = {}) {
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  // G14 approved still (owner 2026-12-09): the panel is the still's plate (game-art/breath.png, 160 x 120 units); the steam, your Blip, the dots and the words are live
  const plate = new Image(); plate.src = 'game-art/breath.png';
  const prefs = read('blipBreathPrefs') || {}; let pattern = PATTERNS[prefs.pattern] ? prefs.pattern : 'sigh', minutes = [1, 3, 5].includes(prefs.minutes) ? prefs.minutes : 5, before = 0, raf = 0, stopped = false;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const chip = (label, on, fn) => { const b = el('button', 'mini-chip' + (on ? ' on' : ''), label); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.onclick = fn; return b; };
  const calmRow = (val, fn) => { const r = el('div', 'mini-row mini-scale'); r.append(el('span', 'mini-end', 'tense')); for (let k = 1; k <= 5; k++) { const b = chip(String(k), val === k, () => fn(k)); b.setAttribute('aria-label', `${k} of 5${k === 1 ? ', tense' : k === 5 ? ', calm' : ''}`); r.append(b); } r.append(el('span', 'mini-end', 'calm')); return r; };
  function setupView() {
    const wrap = el('div', 'mini-setup');
    const pats = el('div', 'mini-row'); for (const id of Object.keys(PATTERNS)) pats.append(chip(PATTERNS[id].name, pattern === id, () => { pattern = id; setupView(); }));
    const lens = el('div', 'mini-row'); for (const m of [1, 3, 5]) lens.append(chip(m + ' min', minutes === m, () => { minutes = m; setupView(); }));
    const go = el('button', 'mini-go', 'Begin'); go.type = 'button'; go.onclick = run;
    wrap.append(pats, el('p', 'mini-about', PATTERNS[pattern].about), lens, el('p', 'mini-q', 'How calm do you feel? (optional)'), calmRow(before, k => { before = before === k ? 0 : k; setupView(); }),
      go, el('p', 'mini-safe', 'Breathe gently, never forcing it. If you feel dizzy or uncomfortable, stop and breathe normally.'));
    box.replaceChildren(wrap); o.status && o.status('', 'Steam Breath');
  }
  function run() {
    write('blipBreathPrefs', {pattern, minutes});
    const onPlate = plate.complete && plate.naturalWidth > 0, AW = onPlate ? 160 : 140, AH = 120, cv = el('canvas', 'mini-canvas'); cv.setAttribute('role', 'img'); const live = el('p', 'mini-cue sr-only'); live.setAttribute('aria-live', 'polite');
    const g = onPlate ? (() => { cv.width = AW * 4; cv.height = AH * 4; cv.style.width = AW * S + 'px'; cv.style.height = AH * S + 'px'; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.setTransform(4, 0, 0, 4, 0, 0); return c; })() : setup(cv, AW, AH);
    box.replaceChildren(cv, live);
    const total = minutes * 60, t0 = performance.now(); let lastStep = -1, lastFrame = 0;
    // After Codex's reference (Art-Refs/steam-breath/ref.png), rebuilt in Blip's pixel style: a sunset spring, hills and a low
    // sun, a bamboo spout, boulders and a lantern, a sleepy Blip soaking, and the steam cloud that is the breathing guide.
    const sky = ['#4a2f7a', '#5b3a8a', '#7a4a9a', '#a35aa6', '#c96fa6', '#e488a6', '#f2a39c'], stars = [[10, 5], [28, 12], [47, 4], [92, 9], [111, 3], [129, 13], [70, 15]];
    const rock = (x, y, r) => { disc(g, x, y, r, '#4a3448'); disc(g, x - 1, y - 1, r - 1, '#6a4e5e'); rect(g, x - r + 2, y - r + 2, Math.max(1, r - 2), 1, '#8a6a74'); };
    const frame = now => {
      if (stopped) return; raf = requestAnimationFrame(frame); if (now - lastFrame < 66) return; lastFrame = now; /* about 15 frames a second is plenty for a slow breath */
      const t = (now - t0) / 1000; if (t >= total) { finish(); return; }
      const ph = phaseAt(pattern, t), k = ph.step + ph.breath * 10;
      if (k !== lastStep) { lastStep = k; live.textContent = ph.cue.charAt(0).toUpperCase() + ph.cue.slice(1); o.cue && o.cue(ph.kind); }
      if (onPlate) { const lv = ph.level, nB = sessionBreaths(pattern, minutes), left = Math.ceil(total - t), say = (str, x, y, col, sc, al = 'center') => root.BlipGacha && root.BlipGacha.text(g, String(str).toUpperCase(), x, y, {color: col, shadow: C.plumDark, align: al, scale: sc}), dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
        g.drawImage(plate, 0, 0, AW, AH);
        // steam curls above the window: they rise and lengthen as you breathe in
        for (const [wx, p0, y0, y1] of [[60, 0, 9, 21], [72, 3, 6, 18], [86, 1.4, 8, 20], [99, 4, 5, 19]]) { const top = y1 - (y1 - y0) * (0.35 + 0.65 * lv);
          for (let y = top; y < y1; y += 0.25) rect(g, wx + Math.sin(y / 2.6 + p0 + (o.reduced ? 0 : t * 1.6)) * 1.8 - 0.75, y, 1.5, 0.5, y < (top + y1) / 2 ? '#4d3496' : '#694db1'); }
        // your Blip soaking in the round window, rising a little with each breath in
        const me = root.blipMe && root.blipMe(); if (me) { g.save(); g.beginPath(); g.arc(80, 52, 25, 0, 7); g.clip(); g.beginPath(); g.rect(0, 0, AW, 52.4); g.clip(); const w = 19, h = w * me.height / me.width; g.drawImage(me, 80 - w / 2, 56.5 - lv * 2.4 - h, w, h); g.restore(); }
        // six dots fill as the session goes by
        const done = Math.min(6, Math.floor(t / total * 6) + 1); for (let i = 0; i < 6; i++) { const x = 62.5 + i * 7; if (i < done) { dot(x, 106, 2.3, '#e6e4ec'); dot(x, 106, 1.5, '#fcfbf8'); } else { dot(x, 106, 2.3, '#4d3496'); dot(x, 106, 1.3, '#24164e'); } }
        say(`${Math.min(nB, ph.breath + 1)} of ${nB}`, 26, 12.2, '#fcfbf8', 0.62); say(ph.cue, 80, 90, '#fcfbf8', 0.85);
        say(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 150, 10, '#b9a4ee', 0.62, 'right');
        o.status && o.status(`${ph.breath + 1} / ${nB}`, 'Steam Breath'); return; }
      sky.forEach((c, i) => rect(g, 0, i * 9, AW, 9, c)); for (const [x, y] of stars) rect(g, x, y, 1, 1, (o.reduced || ((x + Math.floor(t)) % 5)) ? '#ffd9f0' : C.cream);
      disc(g, 112, 63, 8, '#ffe0a0'); rect(g, 103, 63, 19, 9, '#e488a6'); disc(g, 112, 63, 6, '#fff0c0'); rect(g, 103, 63, 19, 9, '#e488a6');
      for (let x = 0; x < AW; x++) { const h = Math.round((6 + Math.sin(x / 13) * 4 + Math.sin(x / 5.3) * 1.5) * (x > 98 && x < 126 ? 0.35 : 1)); /* a dip where the sun sets */ rect(g, x, 63 - h, 1, h + 1, x < 70 ? '#5a3a7a' : '#7a4a92'); }
      for (let x = 0; x < 46; x++) { const h = Math.round(10 + Math.sin(x / 6) * 3 + (x % 4 === 0 ? 2 : 0)); rect(g, x, 66 - h, 1, h, '#3f2a5e'); }
      rect(g, 0, 64, AW, AH - 64, '#8a86d0'); rect(g, 0, 64, AW, 1, '#c9c2f2'); for (let k = 0; k < 6; k++) rect(g, 100 + (k % 2) * 3, 66 + k * 2, 10 - k, 1, '#ffe0a0');
      for (let x = 4; x < AW; x += 17) rect(g, x + (o.reduced ? 0 : Math.round(Math.sin(t / 2 + x) * 2)), 72 + (x % 3) * 4, 7, 1, '#b4b0ec');
      rect(g, 2, 52, 4, 32, '#8a6a3a'); rect(g, 3, 52, 1, 32, '#c9a060'); rect(g, 2, 50, 24, 5, '#8a6a3a'); rect(g, 2, 51, 24, 2, '#c9a060'); rect(g, 24, 50, 3, 5, '#6a4a2a');
      rect(g, 24, 55, 2, 16, '#d8e8ff'); rect(g, 25, 55, 1, 16, '#ffffff'); rect(g, 21, 70, 8, 1, '#ffffff');
      rect(g, 122, 54, 9, 12, '#3a2a2a'); rect(g, 123, 56, 7, 8, '#ffb85a'); rect(g, 125, 56, 1, 8, '#3a2a2a'); rect(g, 121, 52, 11, 2, '#3a2a2a'); rect(g, 125, 66, 3, 10, '#3a2a2a');
      const lv = ph.level, cx = AW / 2, bob = Math.round(lv * 2), wy = 92 - bob;
      // the steam cloud rises and swells as you breathe in, settles and shrinks as you breathe out
      const r0 = 5 + lv * 11, cy = 50 - lv * 18;
      for (let k = 0; k < 5; k++) { const yy = wy - 12 - k * ((wy - 12 - cy) / 5), xx = cx + (o.reduced ? 0 : Math.sin(t * 1.3 + k) * 2) + (k % 2 ? 1 : -1); g.globalAlpha = 0.55; disc(g, xx, yy, 2 + k * 0.4, '#f4e8ff'); }
      g.globalAlpha = 0.95; disc(g, cx, cy + 3, r0, '#e6d2f8'); disc(g, cx - r0 * 0.65, cy + 5, r0 * 0.62, '#e6d2f8'); disc(g, cx + r0 * 0.65, cy + 5, r0 * 0.62, '#e6d2f8');
      disc(g, cx, cy, r0 * 0.9, C.cream); disc(g, cx - r0 * 0.62, cy + 3, r0 * 0.5, C.cream); disc(g, cx + r0 * 0.62, cy + 3, r0 * 0.5, '#fff3fb'); g.globalAlpha = 1;
      // a sleepy Blip soaking, rising a little with each breath in
      disc(g, cx, wy, 13, '#f3dcef'); disc(g, cx, wy - 1, 12, '#fff7fb'); rect(g, cx - 6, wy - 3, 3, 1, C.plumDark); rect(g, cx - 7, wy - 4, 1, 1, C.plumDark); rect(g, cx + 4, wy - 3, 3, 1, C.plumDark); rect(g, cx + 7, wy - 4, 1, 1, C.plumDark);
      rect(g, cx - 1, wy, 3, 1, C.plumDark); rect(g, cx - 10, wy - 1, 3, 2, '#ffb3d6'); rect(g, cx + 8, wy - 1, 3, 2, '#ffb3d6');
      rect(g, cx, wy - 18, 1, 6, C.leaf); rect(g, cx - 4, wy - 20, 4, 3, C.green); rect(g, cx + 1, wy - 21, 4, 3, C.green); rect(g, cx - 3, wy - 20, 2, 1, '#b8f5b8');
      rect(g, 0, wy + 2, AW, AH - wy - 2, '#8a86d0d0'); rect(g, cx - 16, wy + 2, 33, 1, '#c9c2f2');
      rock(6, 112, 10); rock(30, 116, 8); rock(118, 114, 10); rock(138, 110, 7);
      words(g, ph.cue, AW / 2, 4, C.cream); const left = Math.ceil(total - t); words(g, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, AW - 4, AH - 10, C.cream, 'right');
      o.status && o.status(`${ph.breath + 1} / ${sessionBreaths(pattern, minutes)}`, 'Steam Breath');
    };
    raf = requestAnimationFrame(frame);
    function finish() {
      cancelAnimationFrame(raf); let after = 0;
      const done = () => { const hist = read('blipBreath') || []; hist.push({at: Date.now(), pattern, minutes, before, after}); write('blipBreath', hist.slice(-30)); o.onDone && o.onDone({pattern, minutes, before, after}); };
      const view = () => { const wrap = el('div', 'mini-setup'); wrap.append(el('p', 'mini-about', `Done: ${minutes} minute${minutes > 1 ? 's' : ''} of ${PATTERNS[pattern].name.toLowerCase()}. Take a normal breath.`), el('p', 'mini-q', 'How calm do you feel now?'),
        calmRow(after, k => { after = k; view(); }), el('p', 'mini-about', before && after ? `Calm ${before} → ${after}` : ''));
        const again = el('button', 'mini-go', 'Again'); again.type = 'button'; again.onclick = () => { done(); before = after; setupView(); };
        const fin = el('button', 'mini-go', 'Finish'); fin.type = 'button'; fin.onclick = () => { done(); o.onClose && o.onClose(); }; const row = el('div', 'mini-row'); row.append(again, fin); wrap.append(row); box.replaceChildren(wrap); };
      view(); o.cue && o.cue('done');
    }
  }
  setupView();
  return {stop() { stopped = true; cancelAnimationFrame(raf); }};
}

const api = {latte, breath, rules: {COLS, ROWS, YOU, BLIP, newBoard, canDrop, drop, winLine, full, bestMove, heuristic}, breathing: {PATTERNS, cycleSeconds, breathsPerMinute, phaseAt, sessionBreaths}};
root.BlipMini = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
