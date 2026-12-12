// One outline for every Blip (owner, 2026-11-05 playtest: "add a clear outline to all Blips, matching the treatment used on my personal Blip").
// AJ's own Blip is outlined with one crisp pixel of near-black plum (#2f232e). Every other Blip already has a one-pixel outline on its
// silhouette, but in its own tone, and some are weak (Hop's grey, Volt's brown, Static's slate, the Diamond blues) or missing (Neon
// Night, Pulsar and Floaty are edged with glow). So nothing is stacked on top: the outline colour a form already uses is replaced.
// Treatments (the owner picks one from the concept sheets):
//   'ink'   every form's existing outline becomes AJ's ink exactly
//   'tint'  the form's own outline darkened toward the ink, so each keeps a hint of its hue
//   'weak'  only outlines lighter than the ink's family are changed; already-dark ones stay as drawn
// Exposes globalThis.BlipOutline = {INK, edgeColour, restyle, addStroke, TREATMENTS}.
(function (root) {
'use strict';
const INK = '#2f232e', TREATMENTS = ['none', 'ink', 'tint', 'weak'];
const hex = h => { const m = /^#([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lum = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;
const toHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => toHex(a.map((v, i) => v * (1 - t) + b[i] * t));
// The most common solid colour on the silhouette's edge in the Happy frame (null when the edge is glow or translucent).
function edgeColour(frames) {
  const rows = (frames && (frames.Happy || Object.values(frames)[0])) || [], H = rows.length, W = H ? rows[0].length : 0, count = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = rows[y][x]; if (!c || !hex(c)) continue;
    // glow is translucent (rgba): it surrounds the body but is not the body's edge, so a neighbour only counts as 'inside' when it is solid
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const a = x + dx, b = y + dy; return a < 0 || b < 0 || a >= W || b >= H || !hex(rows[b][a]); })) continue;
    count.set(c, (count.get(c) || 0) + 1);
  }
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  return top && hex(top[0]) ? top[0] : null;
}
// New frames with the outline colour replaced (every frame of the form uses the same one, so the face, blinks and moves keep their outline).
function restyle(frames, treatment = 'ink') {
  if (!treatment || treatment === 'none') return frames;
  const edge = edgeColour(frames); if (!edge) return frames;
  const from = hex(edge); let to;
  if (treatment === 'ink') to = INK;
  else if (treatment === 'tint') to = mix(from, hex(INK), .6);
  else if (treatment === 'weak') to = lum(from) > .26 ? INK : edge;
  else return frames;
  if (to === edge) return frames;
  const out = {};
  for (const [name, rows] of Object.entries(frames)) {
    const H = rows.length, W = H ? rows[0].length : 0, solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!hex(rows[y][x]);
    // The old outline colour becomes ink everywhere, and so does any other solid pixel that sits on the silhouette (a paw tip, a highlight): AJ's Blip has no un-inked edge pixel.
    // Only pixels ON the silhouette change. Earlier this also recoloured every other pixel of the outline's colour, and where a colourway uses that colour for the
    // body too (Pastel Static: 74% of the body) the Blip turned black (friend's report, 2026-11-04).
    out[name] = rows.map((r, y) => r.map((c, x) => (hex(c) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => solid(x + dx, y + dy))) ? to : c));
  }
  return out;
}
// For a form with no solid outline at all (glow edges): one pixel of ink on the transparent cells that touch the body.
function addStroke(frames, ink = INK) {
  const out = {};
  for (const [name, rows] of Object.entries(frames)) {
    const H = rows.length, W = H ? rows[0].length : 0, next = rows.map(r => r.slice());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (rows[y][x] && hex(rows[y][x])) continue; // empty or glow (translucent): the ink takes the cell beside a solid body pixel, and the glow sits outside it
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < W && b < H && rows[b][a] && hex(rows[b][a]); })) next[y][x] = ink;
    }
    out[name] = next;
  }
  return out;
}
// A look whose outline colour is also its body colour (Pastel Static: half the body is the "edge" colour) has no separate outline to replace; inking its edge
// would blacken it, so it is left as drawn (owner, 2026-11-04: "the top two rows can go back to what they were").
function sharesBody(frames, limit = .25) {
  const rows = (frames && (frames.Happy || Object.values(frames)[0])) || [], edge = edgeColour(frames); if (!edge) return false;
  const H = rows.length, W = H ? rows[0].length : 0, solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!hex(rows[y][x]); let body = 0, same = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) { body++; if (rows[y][x] === edge && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => solid(x + dx, y + dy))) same++; }
  return body > 0 && same / body > limit;
}
const api = { INK, edgeColour, restyle, addStroke, sharesBody, TREATMENTS, lum, hex };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BlipOutline = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
