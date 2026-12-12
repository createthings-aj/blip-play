// Where a hat sits on each Blip (owner, 2026-11-05 playtest: "audit every available hat against every supported Blip form").
// Hats used to share one fixed row (the classic Blip's head, row 9), so on a Boo, a Floaty, an AJ or a Peep they buried the face
// or floated. Each form's attachment point now comes from its own pixels: the top row of its head dome (the biggest connected shape,
// so detached sparkles and rings are ignored, and the first row at least 45% as wide as the body, so ears, antennae and
// sprouts don't count) and the centre of that dome. The classic Blip family keeps its old row exactly.
// Exposes globalThis.BlipFit = {anchor(art, id), analyse(frames), LEGACY_TOP}.
(function (root) {
'use strict';
const LEGACY_TOP = 9, DOME_FRACTION = .45, MIN_DOME = 6;
// id -> {top?, cx?}: only for a form whose head can't be read from its pixels. Pulsar's body is a star whose upper point is narrow, so the hat
// sits one row above where the solid body starts (the version reviewed on the hat sheet, 2026-11-05).
const OVERRIDE = { pulsar: { top: 8 } };
function biggestShape(mask) {
  const H = mask.length, W = mask[0].length, seen = mask.map(r => r.map(() => false));
  let best = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!mask[y][x] || seen[y][x]) continue;
    const stack = [[x, y]], pts = []; seen[y][x] = true;
    while (stack.length) {
      const [a, b] = stack.pop(); pts.push([a, b]);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = a + dx, ny = b + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && mask[ny][nx] && !seen[ny][nx]) { seen[ny][nx] = true; stack.push([nx, ny]); }
      }
    }
    if (pts.length > best.length) best = pts;
  }
  return best;
}
// frames: {name: rows of colour|null}. Uses the Happy frame (the others only move the face).
function analyse(frames) {
  const rows = (frames && (frames.Happy || Object.values(frames)[0])) || [];
  if (!rows.length) return { top: LEGACY_TOP, cx: 15, bodyWidth: 0 };
  const solid = c => /^#[0-9a-f]{6}$/i.test(String(c || '')); // glow and halo pixels are translucent (rgba): not part of the head
  const mask = rows.map(r => Array.from(r, solid)), shape = biggestShape(mask);
  const keep = mask.map(r => r.map(() => false)); for (const [x, y] of shape) keep[y][x] = true;
  const width = keep.map(r => r.filter(Boolean).length), maxW = Math.max(...width);
  const dome = width.findIndex(n => n >= Math.max(MIN_DOME, Math.round(DOME_FRACTION * maxW)));
  const next = Math.min(rows.length - 1, dome + 1); let lo = Infinity, hi = -Infinity;
  keep[next].forEach((on, x) => { if (on) { lo = Math.min(lo, x); hi = Math.max(hi, x); } });
  return { top: dome < 0 ? LEGACY_TOP : dome, cx: isFinite(lo) ? (lo + hi + 1) / 2 : 15, bodyWidth: maxW };
}
const cache = new Map();
// {top, cx}: the row the hat's base sits on and the column it centres on, in the 30x25 sprite grid.
function anchor(art, id) {
  const key = String(id); const hit = cache.get(key); if (hit && hit.art === art) return hit.v;
  let v;
  try { v = analyse(root.BlipLooks.build(art, root.BlipLooks.valid ? root.BlipLooks.valid(key) : key).frames); } catch { v = { top: LEGACY_TOP, cx: 15, bodyWidth: 0 }; }
  v = { ...v, ...(OVERRIDE[key] || {}) };
  cache.set(key, { art, v }); return v;
}
// The head point for one hat on one Blip: the form's own point plus the owner-approved nudge from blip-hat-fit.js (none: no nudge).
function hat(art, id, hatId) {
  const a = anchor(art, id), o = root.BlipHatFit && root.BlipHatFit.fit && root.BlipHatFit.fit[String(id)] && root.BlipHatFit.fit[String(id)][hatId];
  return o ? { ...a, cx: a.cx + (o[0] || 0), top: a.top + (o[1] || 0), grow: o[2] || 0 } : a;
}
// A Blip's own top parts under a hat (owner, 2026-12-09: "some need to hide parts of themselves as the cosmetic overlays weird").
// The leaf, bolt, drop, flame, flower, ears or antennae above the head are hidden while a hat sits over them: a part goes when the hat
// covers more than half of its width. Hats that leave the top of the head open keep everything (KEEP_TOP).
// Returns the Happy frame as rows of colour|null with those parts removed, or null when nothing is hidden.
const KEEP_TOP = { none: 1, headphones: 1, halo: 1, cat: 1 }, underCache = new Map();
function under(art, id, hatId, live) { // live: [dx, dy, grow] to try a placement that is not saved yet (the review page)
  const H = root.BlipStyle && root.BlipStyle.HATS && root.BlipStyle.HATS[hatId]; if (!H || !H.rows || KEEP_TOP[hatId]) return null;
  const key = id + '|' + hatId, hit = live ? null : underCache.get(key); if (hit && hit.art === art) return hit.v;
  let v = null;
  try {
    const b = anchor(art, id), a = live ? { ...b, cx: b.cx + (live[0] || 0), top: b.top + (live[1] || 0), grow: live[2] || 0 } : hat(art, id, hatId), rows = root.BlipLooks.build(art, root.BlipLooks.valid ? root.BlipLooks.valid(String(id)) : String(id)).frames.Happy;
    const w = H.rows[0].length + (a.grow || 0), x0 = Math.round(a.cx - w / 2), x1 = x0 + w - 1, top = Math.min(a.top, rows.length);
    const mask = rows.slice(0, top).map(r => r.map(c => !!c)), seen = mask.map(r => r.map(() => false)), out = rows.map(r => r.slice()); let cut = false;
    for (let y = 0; y < top; y++) for (let x = 0; x < mask[y].length; x++) {
      if (!mask[y][x] || seen[y][x]) continue;
      const stack = [[x, y]], pts = []; seen[y][x] = true;
      while (stack.length) { const [p, q] = stack.pop(); pts.push([p, q]);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = p + dx, ny = q + dy;
          if (ny >= 0 && ny < top && nx >= 0 && nx < mask[ny].length && mask[ny][nx] && !seen[ny][nx]) { seen[ny][nx] = true; stack.push([nx, ny]); } } }
      const cols = new Set(pts.map(p => p[0])); let inside = 0; for (const c of cols) if (c >= x0 && c <= x1) inside++;
      if (inside * 2 > cols.size) { for (const [p, q] of pts) out[q][p] = null; cut = true; }
    }
    if (cut) v = out;
  } catch { v = null; }
  if (!live) underCache.set(key, { art, v }); return v;
}
// The same as a canvas at 1 pixel per Blip pixel, or null when nothing is hidden (draw the usual sprite).
function underCanvas(art, id, hatId) {
  const rows = under(art, id, hatId); if (!rows || !root.document) return null;
  const c = root.document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const x = c.getContext('2d');
  rows.forEach((r, y) => r.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect(i, y, 1, 1); } })); return c;
}
const api = { anchor, hat, under, underCanvas, KEEP_TOP, analyse, LEGACY_TOP, OVERRIDE };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BlipFit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
