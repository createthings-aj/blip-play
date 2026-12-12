// Beat Lane: the Arcade's rhythm game (plan: vault Other-Projects/Blip/Plan-Arcade-Minigames-Decor.md, A1; decisions D3, D10).
// Four lanes (D F J K or the arrow keys), notes fall to a line, hit them on the beat. Original chiptune songs made in code,
// charts generated from the song plus a seed (so two players given the same seed get the same chart), three difficulties,
// a timing nudge for slow audio devices, and a versus mode: same song, same chart, started together, live scores.
// The rules are plain functions (songs, chart, judge, run, rank) tested in beat-lane.test.cjs; the canvas, audio and
// panels sit below them. Pixel art on a small canvas shown at 2x with hard pixels, like gacha.js and mini-games.js.
(function (root) {
'use strict';
const S = 2;
const SONGS = [
  {id: 'sprout', name: 'Sprout Stroll', bpm: 104, beats: 64, root: 57, mode: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4]},
  {id: 'neon', name: 'Neon Hop', bpm: 124, beats: 72, root: 55, mode: [0, 3, 5, 7, 10], prog: [0, 3, 5, 2]},
  {id: 'steam', name: 'Steam Rush', bpm: 140, beats: 84, root: 52, mode: [0, 2, 3, 7, 8], prog: [0, 4, 5, 3]}
];
const LEVELS = {
  // [perfect, good, still counts as a miss] in ms either side of the note (plan D3: casual, between Dance-off and competitive games)
  easy: {win: [70, 150, 190], approach: 1700, dens: {q: 0.55, e: 0, dbl: 0}},
  normal: {win: [50, 100, 150], approach: 1450, dens: {q: 0.8, e: 0.45, dbl: 0}},
  hard: {win: [35, 70, 120], approach: 1200, dens: {q: 0.92, e: 0.7, dbl: 0.12}}
};
const LEAD_BEATS = 4, LANES = 4;
const songById = id => SONGS.find(s => s.id === id) || SONGS[0];
const beatMs = song => 60000 / song.bpm;
const songMs = song => (song.beats + 1) * beatMs(song);

function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// notes: [{t (ms from the song's start), lane, id}] sorted by time; the same song + level + seed always gives the same chart
function makeChart(songId, level = 'normal', seed = 0) {
  const song = songById(songId), L = LEVELS[level] || LEVELS.normal, r = rng(hash(song.id + ':' + level) ^ (seed | 0)), bm = beatMs(song), out = [];
  let last = -1, run = 0, step = LEAD_BEATS * 2;
  for (; step < song.beats * 2 - 1; step++) {
    const onBeat = step % 2 === 0, p = onBeat ? L.dens.q : L.dens.e; if (!(r() < p)) continue;
    let lane = Math.floor(r() * LANES); if (lane === last && run >= 2) lane = (lane + 1 + Math.floor(r() * 3)) % LANES;
    run = lane === last ? run + 1 : 1; last = lane; const t = step * bm / 2;
    out.push({t, lane}); if (onBeat && step % 4 === 0 && r() < L.dens.dbl) out.push({t, lane: (lane + 2) % LANES});
  }
  out.sort((a, b) => a.t - b.t || a.lane - b.lane); out.forEach((n, i) => { n.id = i; }); return out;
}

const mult = combo => Math.min(4, 1 + Math.floor(combo / 8));
// A run holds the state of one play-through. hit(lane, tMs) judges a key press, sweep(tMs) marks notes that were let go by.
function createRun(chart, level = 'normal') {
  const W = (LEVELS[level] || LEVELS.normal).win, st = {score: 0, combo: 0, best: 0, perfect: 0, good: 0, miss: 0, total: chart.length}, done = new Set();
  function judge(d) { const a = Math.abs(d); return a <= W[0] ? 'perfect' : a <= W[1] ? 'good' : a <= W[2] ? 'miss' : null; }
  function take(kind, id) {
    done.add(id); st[kind]++;
    if (kind === 'miss') st.combo = 0; else { st.combo++; st.best = Math.max(st.best, st.combo); st.score += (kind === 'perfect' ? 3 : 1) * mult(st.combo - 1); }
    return kind;
  }
  return {
    st, done,
    hit(lane, t) {
      let pick = null, bestD = Infinity;
      for (const n of chart) { if (n.lane !== lane || done.has(n.id)) continue; const d = t - n.t; if (d < -W[2]) break; if (d > W[2]) continue; if (Math.abs(d) < Math.abs(bestD)) { bestD = d; pick = n; } }
      if (!pick) return null; const kind = judge(bestD); if (!kind) return null;
      return {kind, id: pick.id, lane, d: bestD, res: take(kind, pick.id)};
    },
    sweep(t) { const lost = []; for (const n of chart) { if (n.t > t - W[2]) break; if (!done.has(n.id)) { take('miss', n.id); lost.push(n); } } return lost; },
    finished(t) { return done.size >= chart.length || (chart.length && t > chart[chart.length - 1].t + W[2] + 200); }
  };
}
const accuracy = st => st.total ? (st.perfect + st.good * 0.5) / st.total : 0;
const rankOf = st => { const a = accuracy(st) * 100; return a >= 95 ? 'S' : a >= 85 ? 'A' : a >= 70 ? 'B' : a >= 50 ? 'C' : 'D'; };
const maxScore = n => { let c = 0, s = 0; for (let k = 0; k < n; k++) { c++; s += 3 * mult(c - 1); } return s; };

// ---- the backing track: bass on the beats, a pentatonic arpeggio on the eighths, a soft hat; all scheduled on the audio clock ----
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function schedule(ctx, out, song, startAt, stopRef) {
  const bm = beatMs(song) / 1000, nodes = [];
  const note = (f, at, dur, type, vol) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0.0001, at); v.gain.exponentialRampToValueAtTime(vol, at + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(v); v.connect(out || ctx.destination); o.start(at); o.stop(at + dur + 0.05); nodes.push(o); };
  for (let b = 0; b < song.beats; b++) {
    const bar = Math.floor(b / 4), chord = song.mode[song.prog[bar % song.prog.length] % song.mode.length], at = startAt + b * bm;
    note(hz(song.root - 12 + chord), at, bm * 0.9, 'triangle', 0.09);
    for (let h = 0; h < 2; h++) { const idx = (b * 2 + h) % 4, m = song.root + 12 + chord + song.mode[(idx * 2 + (bar % 2)) % song.mode.length]; note(hz(m), at + h * bm / 2, bm * 0.42, 'square', 0.028); }
  }
  stopRef.stop = () => { for (const o of nodes) { try { o.stop(); } catch { } } };
}

// ---- drawing ----
const LANE_COL = [{c: '#ff5fd2', d: '#a8288c', l: '#ffc2ea'}, {c: '#33f5ff', d: '#1a8f9a', l: '#d2fdff'}, {c: '#ffe58a', d: '#b8942a', l: '#fff6d0'}, {c: '#7be37b', d: '#3a9a3a', l: '#d6f9d6'}];
const KEYS = ['D', 'F', 'J', 'K'], KEYCODES = {KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3};
const AW = 112, AH = 140, LX = 12, LW = 22, HITY = 106;
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function arrow(g,x,y,lane,color){g.save();g.translate(Math.round(x),Math.round(y));g.scale(.85,.85*(g._blipSpriteRatio||1));g.rotate([-Math.PI/2,Math.PI,0,Math.PI/2][lane]);g.fillStyle=color+'66';g.strokeStyle=color;g.lineWidth=2.5;g.shadowColor=color;g.shadowBlur=3;g.beginPath();g.moveTo(0,-7);g.lineTo(7,0);g.lineTo(3,0);g.lineTo(3,6);g.lineTo(-3,6);g.lineTo(-3,0);g.lineTo(-7,0);g.closePath();g.fill();g.stroke();g.shadowBlur=0;g.strokeStyle='#fff1e8';g.lineWidth=.65;g.stroke();g.restore()}
function words(g, str, x, y, color, align = 'center', scale = 1) { const T = root.BlipGacha; if (T) T.text(g, String(str).toUpperCase(), x, y, {color, shadow: '#1c1238', align, scale}); }
function setup(cv) { cv.width = AW * S; cv.height = AH * S; cv.style.width = AW * S + 'px'; cv.style.height = AH * S + 'px'; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(S, 0, 0, S, 0, 0); return g; }

// ---- panels ----
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const chip = (label, on, fn) => { const b = el('button', 'mini-chip' + (on ? ' on' : ''), label); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.onclick = fn; return b; };
const store = { read(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } }, write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
const prefs = () => { const p = store.read('blipBeatPrefs', {}); return {song: songById(p.song).id, level: LEVELS[p.level] ? p.level : 'normal', offset: Math.max(-200, Math.min(200, Math.round(+p.offset || 0)))}; };

// The setup panel: song, difficulty, timing nudge, then Play solo or challenge someone in the room.
function lobby(box, o = {}) {
  const p = prefs(); let {song, level, offset} = p;
  const draw = () => {
    store.write('blipBeatPrefs', {song, level, offset});
    const w = el('div', 'mini-lobby'), songs = el('div', 'mini-row'), lv = el('div', 'mini-row'), nudge = el('div', 'mini-row mini-scale');
    for (const s of SONGS) songs.append(chip(s.name, s.id === song, () => { song = s.id; draw(); }));
    for (const k of ['easy', 'normal', 'hard']) lv.append(chip(k[0].toUpperCase() + k.slice(1), k === level, () => { level = k; draw(); }));
    const minus = chip('−', false, () => { offset = Math.max(-200, offset - 10); draw(); }), plus = chip('+', false, () => { offset = Math.min(200, offset + 10); draw(); });
    minus.setAttribute('aria-label', 'Hits count later'); plus.setAttribute('aria-label', 'Hits count earlier');
    nudge.append(el('span', 'mini-end', 'timing'), minus, el('b', 'mini-offset', (offset > 0 ? '+' : '') + offset + ' ms'), plus);
    const best = store.read('blipBest', {})[o.dance?'ddr':'beat'] | 0;
    w.append(el('p', 'mini-about', o.dance?'Step with ← ↓ ↑ → or A S W D as arrows meet the top receptors.':'Hit the falling notes on the beat. D F J K or the arrow keys.'), songs, lv, nudge, el('p', 'mini-muted', 'If your hits feel early or late, nudge the timing. Slow Bluetooth audio usually needs +.' + (best ? `  Best: ${best}` : '')));
    const solo = el('button', 'mini-go', 'Play solo'); solo.type = 'button'; solo.onclick = () => o.onSolo && o.onSolo({song, level, offset, seed: Math.floor(Math.random() * 99999)}); w.append(solo);
    if (o.people && o.people.length) { w.append(el('p', 'mini-q', 'Or race someone here (same song, same notes):')); for (const x of o.people.slice(0, 5)) { const b = el('button', 'mini-pick'); b.type = 'button'; b.append(el('b', '', x.name), el('span', '', 'Challenge to ' + songById(song).name)); b.onclick = () => o.onChallenge && o.onChallenge(x, {song, level, offset, seed: Math.floor(Math.random() * 99999)}); w.append(b); } }
    box.replaceChildren(w);
  };
  draw();
}

// The game itself. cfg = {song, level, seed, offset}; o = {versus:{name}, audio:{ctx,out}, reduced, sfx(kind), onScore(score), onDone(result), onClose, onAgain}
function play(box, cfg, o = {}) {
  const dance=cfg.mode==='dance', keys=dance?['←','↓','↑','→']:KEYS, keycodes=dance?{ArrowLeft:0,ArrowDown:1,ArrowUp:2,ArrowRight:3,KeyA:0,KeyS:1,KeyW:2,KeyD:3}:KEYCODES, targetY=dance?24:HITY; const song = songById(cfg.song), level = LEVELS[cfg.level] ? cfg.level : 'normal', L = LEVELS[level], chart = makeChart(song.id, level, cfg.seed | 0), run = createRun(chart, level);
  const vs = o.versus || null, offset = cfg.offset | 0, cv = el('canvas', 'mini-canvas'), g = setup(cv), head = el('div', 'ld-head'), line = el('p', 'ld-line'), foot = el('div', 'mini-bar');
  const scene=dance?root.BlipGameScenes?.create(cv,'ddr',{width:AW,height:AH}):null;cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${dance?'Dance Pads':'Beat Lane'}, ${song.name}, ${level}. ${dance?'Arrow keys or A S W D.':'Four lanes: D, F, J, K.'}`); line.setAttribute('aria-live', 'polite');
  const pill = label => { const p = el('div', 'ld-player'), n = el('b', '', label), sc = el('span', 'ld-score', '0'); p.append(n, sc); return {p, sc}; };
  const meP = pill('You'), themP = vs ? pill(vs.name) : pill('Best'); themP.sc.textContent = vs ? '0' : String(store.read('blipBest', {})[dance?'ddr':'beat'] | 0); head.append(meP.p, themP.p);
  const lead = 3000, t0 = performance.now() + lead; let theirs = 0, theirDone = null, raf = 0, stopped = false, finished = false, flash = [0, 0, 0, 0], pop = null, paused = null, sched = {}, lastSent = 0;
  const clock = () => performance.now() - t0, ctx = o.audio && o.audio.ctx;
  if (ctx) { try { if (ctx.state === 'suspended') ctx.resume(); schedule(ctx, o.audio.out, song, ctx.currentTime + lead / 1000, sched); } catch { } }
  const press = lane => {
    if (finished || stopped || paused || clock() < -300) return;
    flash[lane] = performance.now() + 120; const r = run.hit(lane, clock() - offset);
    if (r) { pop = {kind: r.kind, t: performance.now()}; o.sfx && o.sfx(r.kind); } else o.sfx && o.sfx('tap');
    scoreUi();
  };
  function scoreUi() { meP.sc.textContent = String(run.st.score); if (vs) themP.sc.textContent = String(theirs); meP.p.classList.toggle('on', !vs || run.st.score >= theirs); if (vs) themP.p.classList.toggle('on', theirs > run.st.score); }
  function paint(now) {
    if(scene){if(!scene.begin())return}else{g.clearRect(0, 0, AW, AH); rect(g, 0, 0, AW, AH, '#241748'); rect(g, 0, 0, AW, 1, '#33f5ff'); rect(g, 0, AH - 1, AW, 1, '#33f5ff');}
    if(!scene)for (let i = 0; i < LANES; i++) { rect(g, LX + i * LW, 0, LW, AH, i % 2 ? '#2c1d58' : '#33236a'); rect(g, LX + i * LW, 0, 1, AH, '#46348a'); }
    if(!scene){rect(g, LX + LANES * LW, 0, 1, AH, '#46348a'); rect(g, LX - 3, 0, 3, AH, '#1c1238'); rect(g, LX + LANES * LW + 1, 0, 3, AH, '#1c1238');}
    if(!dance)rect(g,LX,HITY+4,LANES*LW,1,'#6a56b0');
    const t = clock();
    for (const n of chart) {
      if (run.done.has(n.id)) continue; const y = dance?targetY+(n.t-t)/L.approach*(AH-targetY):HITY-(n.t-t)/L.approach*HITY; if (y < -8) continue; if (y > AH + 8) continue;
      const c = LANE_COL[dance&&n.lane===3?0:n.lane], x = LX + n.lane * LW + 2; if(dance){if(!(scene?.view?.plate&&scene.live('ddr.a'+n.lane,x+LW/2-2-8.6,y-15.5,17.1,31)))arrow(g,x+LW/2-2,y,n.lane,c.c);continue} rect(g, x, y - 3, LW - 4, 7, c.d); rect(g, x, y - 3, LW - 4, 5, c.c); rect(g, x + 1, y - 3, LW - 6, 1, c.l); rect(g, x, y - 3, 1, 1, '#241748'); rect(g, x + LW - 5, y - 3, 1, 1, '#241748');
    }
    for (let i = 0; i < LANES; i++) { const c = LANE_COL[dance&&i===3?0:i], on = flash[i] > now, x = LX + i * LW + 2;
      if(dance&&scene?.view?.plate){if(on)scene.live('ddr.a'+i,LX+i*LW+LW/2-8.6,targetY-15.5,17.1,31);continue}
      if(dance){g.save();g.translate(LX+i*LW+LW/2,targetY);g.scale(1,g._blipSpriteRatio||1);g.strokeStyle=on?'#fff':c.c;g.lineWidth=.7;g.strokeRect(-9,-9,18,18);g.restore();arrow(g,LX+i*LW+LW/2,targetY,i,on?c.l:c.c);continue;}
      rect(g, x, targetY - 3, LW - 4, 7, on ? c.l : '#1c1238'); rect(g, x, targetY - 3, LW - 4, 1, on ? '#ffffff' : c.c); rect(g, x, targetY + 3, LW - 4, 1, c.c); rect(g, x, targetY - 3, 1, 7, c.c); rect(g, x + LW - 5, targetY - 3, 1, 7, c.c); words(g,keys[i],LX+i*LW+LW/2,HITY+9,on?c.l:c.c); }
    if (run.st.combo >= 3) words(g, run.st.combo + ' combo', AW / 2, dance?AH-18:14, '#ffe58a');
    if (pop && now - pop.t < 500) words(g, pop.kind, AW / 2, (dance?AH-30:34)-Math.min(8,(now-pop.t)/60), pop.kind === 'perfect' ? '#ffe58a' : pop.kind === 'good' ? '#33f5ff' : '#ff6b8a');
    if (t < 0) { const n = Math.ceil(-t / 1000); words(g, n > 0 ? String(n) : 'go', AW / 2, 50, '#ffffff', 'center', 3); words(g, song.name, AW / 2, 76, '#bff9ff'); }
    if (paused) { rect(g, 0, 0, AW, AH, '#241748cc'); words(g, 'paused', AW / 2, 60, '#ffffff'); words(g, 'click to resume', AW / 2, 74, '#bff9ff'); }
    if (vs && theirs > 0) { const mine = run.st.score, tot = Math.max(1, mine + theirs); rect(g, LX, 2, LANES * LW, 2, '#46348a'); rect(g, LX, 2, Math.round(LANES * LW * mine / tot), 2, '#ff5fd2'); }if(scene)scene.end({score:run.st.score,combo:run.st.combo,friend:vs?theirs:0,accuracy:Math.round(accuracy(run.st)*100)});
  }
  function frame(now) {
    if (stopped) return; raf = requestAnimationFrame(frame); if (paused) { paint(now); return; }
    const t = clock(); run.sweep(t - offset);
    if (vs && now - lastSent > 900) { lastSent = now; o.onScore && o.onScore(run.st.score, run.st.combo); }
    scoreUi(); paint(now); if (!finished && run.finished(t - offset)) finish();
  }
  function result() { const st = run.st; return {score: st.score, accuracy: Math.round(accuracy(st) * 100), perfect: st.perfect, good: st.good, miss: st.miss, best: st.best, rank: rankOf(st)}; }
  function finish() {
    if (finished) return; finished = true; sched.stop && sched.stop(); const res = result(); o.sfx && o.sfx('end'); o.onDone && o.onDone(res); showEnd(res);
  }
  function showEnd(res) {
    cancelAnimationFrame(raf); const w = el('div', 'mini-setup'), bestBefore = store.read('blipBest', {})[dance?'ddr':'beat'] | 0, rc = {S: '#ffe58a', A: '#7be37b', B: '#33f5ff', C: '#ffb3e2', D: '#c9b8f0'}[res.rank];
    paint(performance.now());if(scene)scene.begin();rect(g,0,0,AW,AH,'#241748'); rect(g, 0, 0, AW, 1, '#33f5ff'); rect(g, 0, AH - 1, AW, 1, '#33f5ff');
    words(g, 'song complete', AW / 2, 12, '#bff9ff'); words(g, res.rank, AW / 2, 30, rc, 'center', 8); words(g, res.score + ' points', AW / 2, 96, '#ffffff', 'center', 2);
    words(g, `${res.accuracy}% accuracy`, AW / 2, 114, '#bff9ff'); words(g, `best combo ${res.best}`, AW / 2, 124, '#bff9ff');if(scene)scene.end({score:res.score,combo:res.best,friend:vs?theirs:0});
    cv.setAttribute('aria-label', `Beat Lane finished. Rank ${res.rank}, ${res.score} points, ${res.accuracy} percent accuracy.`);
    w.append(el('p', 'mini-muted', `${res.perfect} perfect · ${res.good} good · ${res.miss} missed` + (!vs && res.score > bestBefore ? ' · new best!' : '')));
    if (vs) { const verdict = el('p', 'mini-q'); verdict.id = 'beat-verdict'; w.append(verdict); renderVerdict(verdict, res); }
    const row = el('div', 'mini-row'); if (!vs) { const again = el('button', 'mini-go', 'Again'); again.type = 'button'; again.onclick = () => o.onAgain && o.onAgain(); row.append(again); }
    const close = el('button', 'mini-chip', 'Close'); close.type = 'button'; close.onclick = () => o.onClose && o.onClose(); row.append(close); w.append(row); foot.replaceChildren(w); line.textContent = '';
  }
  function renderVerdict(node, res) {
    if (!vs) return; if (theirDone == null) { node.textContent = `Waiting for ${vs.name} to finish…`; return; }
    node.textContent = res.score > theirDone ? `You win, ${res.score} to ${theirDone}!` : res.score < theirDone ? `${vs.name} wins, ${theirDone} to ${res.score}.` : `A tie at ${res.score}!`;
  }
  const onKey = e => { if (e.target?.matches?.('input,textarea,select') || e.metaKey || e.ctrlKey || !(e.code in keycodes) || e.repeat) return; e.preventDefault(); press(keycodes[e.code]); };
  const onBlur = () => { if (vs || finished || stopped || paused) return; paused = {at: performance.now()}; try { ctx && ctx.suspend(); } catch { } };
  const resume = () => { if (!paused) return; const gap = performance.now() - paused.at; paused = null; try { ctx && ctx.resume(); } catch { } void gap; };
  cv.addEventListener('pointerdown', e => { if (paused) { resume(); return; } const r=cv.getBoundingClientRect(),point=scene?.point(e);if(scene&&!point)return;const x=(point?point[0]:(e.clientX-r.left)/r.width*AW)-LX; if (x >= 0 && x < LANES * LW) { e.preventDefault(); press(Math.floor(x / LW)); } });
  document.addEventListener('keydown', onKey); window.addEventListener('blur', onBlur);
  box.replaceChildren(head, line, cv, foot);if(dance)root.BlipArcadeArt?.decorate(box,'ddr'); line.textContent = vs ? `Racing ${vs.name}. Same notes, highest score wins.` : `${song.name} · ${level}`; foot.append(el('p', 'mini-safe', dance?'Arrow keys or A S W D. Tap a lane works too.':'D F J K or arrows. Click a lane works too.'));
  scoreUi(); raf = requestAnimationFrame(frame); setTimeout(() => cv.focus(), 0);
  return {
    stop() { stopped = true; cancelAnimationFrame(raf); sched.stop && sched.stop(); document.removeEventListener('keydown', onKey); window.removeEventListener('blur', onBlur); },
    theirScore(v) { if (!vs) return; theirs = Math.max(0, Math.min(99999, v | 0)); scoreUi(); },
    theirDone(v) { if (!vs) return; theirDone = Math.max(0, Math.min(99999, v | 0)); themP.sc.textContent = String(theirDone); const n = box.querySelector('#beat-verdict'); if (n) renderVerdict(n, result()); },
    end(note) { if (!finished) { finished = true; sched.stop && sched.stop(); } line.textContent = note; const n = box.querySelector('#beat-verdict'); if (n) n.textContent = note; else { cancelAnimationFrame(raf); foot.replaceChildren(el('p', 'mini-about', note), (() => { const b = el('button', 'mini-chip', 'Close'); b.type = 'button'; b.onclick = () => o.onClose && o.onClose(); return b; })()); } }
  };
}

const api = {lobby, play, prefs, rules: {SONGS, LEVELS, LANES, LEAD_BEATS, makeChart, createRun, accuracy, rankOf, maxScore, mult, songMs, beatMs, songById, rng}};
root.BlipBeat = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
