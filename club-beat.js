// The Club's real beat (owner, 2026-11-07: "the dancefloor should be reactive", the floor, DJ and Dance-off seemed off the music).
// Until now they followed a fixed clock: every YouTube or SoundCloud song was assumed to be 120 beats a minute, counted from the song's first
// instant, so the floor's colour steps and the DJ's bounce were never on the real beat. This finds the tempo and the phase from the kicks the
// Club's signal already detects (from the real sound, when Blip may listen), keeps them locked, and says where in the beat any moment is.
// Exposes globalThis.BlipClubBeat = {create, floorTile, MIN_BPM, MAX_BPM}. Pure: no clocks, no DOM; times are milliseconds the caller passes in.
(function (root) {
'use strict';
const MIN_BPM = 70, MAX_BPM = 180, P_MIN = 60000 / MAX_BPM, P_MAX = 60000 / MIN_BPM, MIN_GAP = 170, KEEP = 16, USE = 12, MIN_ONSETS = 6, FREE_RUN_MS = 3500, TOL = .15;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function create() {
  let on = [], anchor = 0, P = 0, have = false, lastOn = -1e9, lockedFlag = false;
  // Which period do the onsets agree on? Every pair of recent onsets votes for the period its gap would make if it spans 1 to 4 beats (so a missing or
  // an extra kick does not matter), in 1 % bins; the winning bin's votes are averaged.
  function tempo(list) {
    const bins = new Map();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const d = list[j] - list[i]; for (let k = 1; k <= 4; k++) { const p = d / k; if (p < P_MIN || p > P_MAX) continue; const b = Math.round(Math.log(p) / Math.log(1.01)); const e = bins.get(b) || { n: 0, s: 0 }; e.n++; e.s += p; bins.set(b, e) } }
    let best = null; for (const [b, e] of bins) { const near = (bins.get(b - 1) || { n: 0, s: 0 }), far = (bins.get(b + 1) || { n: 0, s: 0 }), n = e.n + near.n + far.n; if (!best || n > best.n) best = { n, p: (e.s + near.s + far.s) / n } }
    return best && best.n >= 3 ? best.p : 0;
  }
  // Where do the beats sit? Try 48 offsets across one period; keep the one that the most onsets fall close to, then refine with their average miss.
  function phase(list, period) {
    const ref = list[list.length - 1]; let bestO = 0, bestS = -1;
    for (let s = 0; s < 48; s++) { const o = s / 48 * period; let sc = 0; for (const t of list) { let d = ((t - ref - o) % period + period) % period; if (d > period / 2) d -= period; sc += Math.max(0, 1 - Math.abs(d) / (TOL * period)) } if (sc > bestS) { bestS = sc; bestO = o } }
    let sum = 0, n = 0; for (const t of list) { let d = ((t - ref - bestO) % period + period) % period; if (d > period / 2) d -= period; if (Math.abs(d) < TOL * period) { sum += d; n++ } }
    const off = bestO + (n ? sum / n : 0); let hits = 0; for (const t of list) { let d = ((t - ref - off) % period + period) % period; if (d > period / 2) d -= period; if (Math.abs(d) < TOL * period) hits++ }
    return { anchor: ref + off, hits };
  }
  function feed(t) {
    if (!(t - lastOn >= MIN_GAP)) return; lastOn = t; on.push(t); if (on.length > KEEP) on.shift();
    if (on.length < MIN_ONSETS) return;
    const list = on.slice(-USE), p = tempo(list); if (!p) return;
    const ph = phase(list, p); lockedFlag = ph.hits >= Math.max(MIN_ONSETS - 1, Math.ceil(list.length * .65));
    if (!lockedFlag) return;
    if (!have) { P = p; anchor = ph.anchor; have = true; return }
    P += (p - P) * .2;                                                                         // tempo moves slowly, so the beat does not lurch
    let d = ((ph.anchor - anchor) % P + P) % P; if (d > P / 2) d -= P; anchor += d * .4;      // phase follows the kicks, but only partly each time
  }
  return {
    feed, reset() { on = []; have = false; lockedFlag = false; lastOn = -1e9 },
    locked: now => have && lockedFlag && now - lastOn < FREE_RUN_MS,
    beat: t => have ? (t - anchor) / P : 0,           // beats since the anchor; a whole number is on a beat
    bpm: () => have ? 60000 / P : 0, period: () => P, onsets: () => on.slice()
  };
}
// How one floor tile looks this frame. The floor is an equaliser lying down: columns run from the middle (bass) to the sides (treble), and a column lights from the
// booth outwards as far as its band is loud. ripple and drop are 0..1 extras (a wave that crosses on each beat, and a burst).
function floorTile(a, c, fl, levels, ripple = 0, drop = 0) {
  const cx = fl.i + (fl.w - 1) / 2, even = fl.w % 2 === 0 ? .5 : 0, half = Math.max(1, (fl.w - 1) / 2 - even), last = Math.max(0, (levels && levels.length || 1) - 1);
  // the middle column (or the middle pair, on an even width) is the lowest band
  const band = clamp(Math.round(Math.max(0, Math.abs(a - cx) - even) / half * last), 0, last);
  const lv = clamp(levels && levels[band] || 0), depth = (c - fl.j) / Math.max(1, fl.d - 1);
  const lit = depth <= lv * 1.1 + .06;
  return { band, level: lv, lit, alpha: clamp(.2 + (lit ? .3 + lv * .45 : lv * .1) + ripple * .85 + drop * .5) };
}
root.BlipClubBeat = { create, floorTile, MIN_BPM, MAX_BPM };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BlipClubBeat;
})(typeof globalThis !== 'undefined' ? globalThis : this);
