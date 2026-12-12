// Travel map (owner, 2026-10-28): the owner's illustrated town, rebuilt as layers so it can be edited ("you need to rebuild
// the image so it can be edited"): map/ground.webp (grass, paths, trees, the stream, the neon district) plus one cut-out
// per place (map/<room>.webp: the Hot Spring bathhouse, the Study school, the crowned Penthouse, the coffee-cup Café, the
// fountain Plaza, the handheld-console Arcade, the Blip greenhouse house, the DJ-stage Club). LAYOUT says where each
// cut-out came from and how far it has been moved (dx, dy): edit those numbers, or drag places in
// world.html?room=map&mapedit, which copies the new LAYOUT. (The cut-outs were made by ~/Documents/Blip/Design/
// map-layers-build.cjs: the grass round each place is made transparent, and its spot on the ground is filled with grass.)
// On top, drawn each frame: busy places glow, the hovered place lights up, a few things move (fountain spray, spring
// steam, the stream, the Club's dance floor, the Arcade's neon), night is its own moonlit version of the town (7 pm to 6
// am), and the season adds touches (Spooky: bats, fog, pumpkins; winter: snow). Cheap: the town is put together once
// per layout; a frame is one image draw plus a few shapes, ~8 a second only while the map is open.
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else root.BlipTravel = api; })(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// The new town (owner, 2026-12-09: "i approve the layout ive made", then "Yes, wire it in"): the map redrawn in the locked
// pixel language, with the owner's own prop layout. The layers are 2400 x 1480 (CW x CH) and come from
// art/tools/map-export.cjs: map/ground.webp (ground, shadows, props), one cut-out per place, and map/front.webp (the props
// that stand in front of a place). Everything below still works in the old picture's units (W = 1595 across), so the glow,
// beacon, pin and season drawing keep their sizes; U turns a layer pixel into those units.
// Frostfall (owner approved 2026-12-10): snow on the east road, a footbridge over the river and a sign pointing east. Shown 1 December to 6 January (?frostfall any day, ?nofrostfall never).
const FROST = typeof location !== 'undefined' && !/[?&]nofrostfall\b/.test(location.search) && (/[?&]frostfall\b/.test(location.search) || ((d) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6))(new Date()));
// While it's on, the map grows east past the river (owner, 2026-12-10: "draw and refine the frostfall village with our current
// locations and games"): EXT more layer pixels holding the village (map/xmas/frostfall-east.png, art/tools/frostfall-village.py).
const EXT = FROST ? 1440 : 0;
const TW = 2400, CW = TW + EXT, CH = 1480, U = TW / 1595, W = CW / U, H = CH / U, DIR = 'map/';
// Each place's cut-out in layer pixels (x, y, w, h), printed by map-export.cjs. LAYOUT is the same in map units, plus how
// far the place has been moved (dx, dy; world.html?room=map&mapedit).
const TOWN_KEYS = ['spring', 'study', 'rooftop', 'cafe', 'plaza', 'arcade', 'home', 'club'];
const PX = {spring: [104, 60, 600, 416], study: [952, 58, 496, 416], rooftop: [1688, 36, 448, 424], cafe: [44, 558, 512, 336], plaza: [976, 588, 400, 368], arcade: [1668, 488, 536, 320], home: [354, 944, 544, 400], club: [1608, 968, 576, 408],
  /* the Frostfall village, drawn into frostfall-east.png; boxes printed by art/tools/frostfall-village.py */
  ...(FROST ? {hut: [2414, 600, 502, 262], lodge: [2625, 989, 494, 417], hill: [3296, 680, 544, 773], pond: [2820, 372, 472, 328], lookout: [3200, 48, 404, 388]} : {})};
const LAYOUT = Object.fromEntries(Object.entries(PX).map(([k, [x, y, w, h]]) => [k, {x: x / U, y: y / U, w: w / U, h: h / U, dx: 0, dy: 0}]));
// A point of the original picture, moved with the cut-out it's on (lamps, steam, the fountain's spray...).
const shift = (x, y) => { for (const L of Object.values(LAYOUT)) if (x >= L.x && x < L.x + L.w && y >= L.y && y < L.y + L.h) return [x + L.dx, y + L.dy]; return [x, y]; };
// Each place: x, y = the middle of the building as fractions of the picture; box = its area (for hover and clicks).
const box = room => { const [x, y, w, h] = PX[room]; return {x: (x + 8) / CW, y: (y + 8) / CH, w: (w - 16) / CW, h: (h - 16) / CH}; };
const PLACES = [
  {room: 'spring', name: 'The Hot Spring', box: box('spring'), blurb: 'Soak, steam and slow chats.'},
  {room: 'study', name: 'The Study', box: box('study'), blurb: 'Sit at a desk and focus together.'},
  {room: 'rooftop', name: 'The Penthouse', box: box('rooftop'), blurb: 'The big screen, GIFs, videos and the pool.'},
  {room: 'cafe', name: 'Cyber Café', box: box('cafe'), blurb: 'Order a drink and grab a table.'},
  {room: 'plaza', name: 'The Plaza', box: box('plaza'), blurb: 'The fountain square. Toss a coin and make a wish.'},
  {room: 'arcade', name: 'The Arcade', box: box('arcade'), blurb: 'Whack-a-Blip and the battle screen.'},
  {room: 'home', name: 'Your Room', box: box('home'), blurb: 'Your own room. Decorate it and invite friends.'},
  {room: 'club', name: 'The Club', box: box('club'), blurb: 'Share songs and dance on the beat.'},
  ...(FROST ? [
    {room: 'hut', name: 'Trailhead Hut', box: box('hut'), blurb: 'Warm up by the stove before the trail.'},
    {room: 'lodge', name: 'Ski Lodge', box: box('lodge'), blurb: 'Cocoa by the fire and a game of pool.'},
    {room: 'hill', name: 'Sledding Hill', box: box('hill'), blurb: 'Race down on a sled.'},
    {room: 'pond', name: 'Frozen Pond', box: box('pond'), blurb: 'Skate, do loops and earn coins.'},
    {room: 'lookout', name: 'Aurora Lookout', box: box('lookout'), blurb: 'Sit by the fire and watch the lights.'}] : []),
].map(p => ({...p, x: p.box.x + p.box.w / 2, y: p.box.y + p.box.h / 2}));
// A place's hover and click area, moved with its cut-out.
const boxOf = p => { const L = LAYOUT[p.room]; return {x: p.box.x + L.dx / W, y: p.box.y + L.dy / H, w: p.box.w, h: p.box.h}; };
const GLOW = {spring: '#7fd0f2', study: '#ffd27a', rooftop: '#ffd27a', cafe: '#ff9a6b', plaza: '#7fd6e6', arcade: '#33f5ff', home: '#ff8fc8', club: '#ff5fd2', hut: '#ffb070', lodge: '#ffc070', hill: '#cfe6ff', pond: '#9fe0ff', lookout: '#8ff0b0'};
// Lamp posts in the picture (their light heads), for the night glow.
const LAMPS = [[1092, 652], [1260, 652], [1020, 824], [1332, 824], [212, 354], [596, 354],
  ...(FROST ? [[2848, 557], [3264, 493], [2432, 789], [2500, 932], [3400, 286]] : [])].map(([x, y]) => [x / U, y / U]); /* the Plaza's four posts, the Hot Spring's two stone lanterns; in Frostfall the pond's two lamps, the hut's lamp, the path lantern and the lookout's campfire */

// Night from 7 pm to 6 am (owner, 2026-10-28); a warm dusk for the 90 minutes before and the hour after.
const timeOf = (d = new Date()) => { const h = d.getHours() + d.getMinutes() / 60; return h >= 19 || h < 6 ? 'night' : h >= 17.5 || h < 7 ? 'dusk' : 'day'; };
const seasonOf = (d = new Date()) => { const m = d.getMonth() + 1, day = d.getDate(); if ((m === 10 && day >= 15) || (m === 11 && day <= 3)) return 'spooky'; if (m === 12 || m <= 2) return 'winter'; return ''; };
// The Christmas town (owner, 2026-12-09, chose the snowy option): its own set of layers in map/xmas/, shown from 1 December
// to 1 January. world.html?xmas shows it on any day and ?noxmas hides it, for checking.
const festiveOf = (d = new Date()) => { const m = d.getMonth() + 1, day = d.getDate(); return m === 12 || (m === 1 && day === 1); };
const festiveNow = () => { const q = typeof location !== 'undefined' ? location.search : ''; return /[?&]noxmas\b/.test(q) ? false : /[?&]xmas\b/.test(q) || festiveOf(); };
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = (h ^ (h >>> 13)) * 1274126177 >>> 0; return (h ^ (h >>> 16)) / 4294967296; };

// The layers load once; the town is put together (TOWN) once per layout.
const IMGS = {}; let TOWN = null, townKey = '', onLoad = [];
function load() { if (typeof Image === 'undefined' || IMGS.ground) return; const SET = festiveNow() ? 'xmas/' : ''; for (const k of ['ground', 'front', ...TOWN_KEYS]) { const im = new Image(); im.decoding = 'async'; im.onload = () => { if (loaded()) { const f = onLoad; onLoad = []; f.forEach(fn => fn()); } }; im.src = DIR + SET + k + '.webp?v=2'; /* v=2: the pixel-language town, so a browser's saved copy of the old picture is not reused */ IMGS[k] = im; }
  if (FROST) { const im = new Image(); im.onload = () => { if (loaded()) { const f = onLoad; onLoad = []; f.forEach(fn => fn()); } }; im.src = DIR + 'xmas/frostfall.png'; IMGS.frostfall = im;
    const ex = new Image(); ex.onload = im.onload; ex.src = DIR + 'xmas/frostfall-east.png?v=19'; IMGS.frostEast = ex; } }
const loaded = () => Object.keys(IMGS).length > 0 && Object.values(IMGS).every(im => im.complete && im.naturalWidth);
const layoutKey = () => Object.values(LAYOUT).map(L => L.dx + ',' + L.dy).join(';');
function town() {
  if (!loaded() || typeof document === 'undefined') return null; const key = layoutKey(); if (TOWN && townKey === key) return TOWN;
  const c = TOWN && TOWN.width ? TOWN : document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.clearRect(0, 0, CW, CH); g.imageSmoothingEnabled = false;
  g.drawImage(IMGS.ground, 0, 0); if (IMGS.frostEast) g.drawImage(IMGS.frostEast, TW, 0); for (const [k, L] of Object.entries(LAYOUT)) if (IMGS[k]) g.drawImage(IMGS[k], Math.round((L.x + L.dx) * U), Math.round((L.y + L.dy) * U)); g.drawImage(IMGS.front, 0, 0); if (IMGS.frostfall) g.drawImage(IMGS.frostfall, 0, 0);
  TOWN = c; townKey = key; NIGHT = null; return TOWN;
}
const ready = () => !!town();

// A soft elliptical light over a place's box: busy glow and hover.
function bloom(g, box, colour, alpha) { const cx = (box.x + box.w / 2) * W, cy = (box.y + box.h / 2) * H, r = Math.max(box.w * W, box.h * H) * .62;
  const grad = g.createRadialGradient(cx, cy, r * .2, cx, cy, r); grad.addColorStop(0, colour); grad.addColorStop(1, 'transparent');
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha; g.fillStyle = grad; g.beginPath(); g.ellipse(cx, cy, r, r * box.h * H / Math.max(box.w * W, box.h * H) * 1.1, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
// The hover beacon (owner, 2026-10-29: "when mouse hover over the location have a beacon like this appear"): a light
// beam rising from the roof into the sky, glowing rings swirling round the building, sparkles, and a map pin with the
// place's icon over the roof. The card with the place's details is the page's (world.js mapTip), under the building.
// ICONS: 24x24 line icons (SVG path data) shared with the card.
const ICONS = {spring: 'M3 14h18M6 14c0 3 2.5 5 6 5s6-2 6-5M8 4c-1.2 1.5 1.2 2.6 0 4.4M12 3c-1.2 1.5 1.2 2.6 0 4.4M16 4c-1.2 1.5 1.2 2.6 0 4.4',
  study: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z', rooftop: 'M4 18h16M5 16 4 7l5 4 3-6 3 6 5-4-1 9z',
  cafe: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2.5M11 3v3M14 3.5v2.5', plaza: 'M5 20h14M8 20v-3h8v3M12 17V9M8.5 11c0-2.2 1.6-3.5 3.5-3.5s3.5 1.3 3.5 3.5M5 14h14M12 6V4',
  arcade: 'M7 9h10a4 4 0 0 1 4 4v1a3 3 0 0 1-5.3 1.9L15 15H9l-.7.9A3 3 0 0 1 3 14v-1a4 4 0 0 1 4-4zM8 11v4M6 13h4M15.5 12.5h.01M17.5 13.5h.01', home: 'M4 11l8-6 8 6v8H4zM10 19v-5h4v5',
  club: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  hut: 'M3 12l9-7 9 7M5 10.5V19h14v-8.5M10 19v-5h4v5M16 7V4h2v4.5', lodge: 'M12 3 3 20h18zM12 9l-4 8h8zM9 20v-3h6v3',
  hill: 'M2 19c4-9 8-13 11-13s6 5 9 13zM6 17h8M5 15l2-2h5M16 6V3l3 1.5L16 6', pond: 'M3 15c0-3 4-5 9-5s9 2 9 5-4 4-9 4-9-1-9-4zM8 6l2 4M14 4v3h3M7 14c2 1 5 1 7 0',
  lookout: 'M3 9c3-3 6 1 9-2s6 1 9-2M3 13c3-3 6 1 9-2s6 1 9-2M8 21l4-6 4 6M12 15v-1'};
// A building's own cut-out, drawn again over the back half of the rings so they pass behind it; at night with the same
// moonlit tint as the night town (cached per building and time).
const CUTS = {};
function cutout(room, night) { const L = LAYOUT[room], im = IMGS[room]; if (!L || !im || !im.complete || typeof document === 'undefined') return null; const key = room + (night ? ':n' : ':d') + ':' + townKey;
  if (CUTS[key]) return CUTS[key]; const cw = im.naturalWidth, ch = im.naturalHeight, c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  if (night) { const m = document.createElement('canvas'); m.width = cw; m.height = ch; m.getContext('2d').drawImage(c, 0, 0); /* its shape, so the tint stays inside it */
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#9ca4e4'; /* lighter than the town's night tint, so the highlighted place brightens (owner, 2026-10-29) */ g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-over'; }
  return (CUTS[key] = c); }
// Where a beacon stands (picture pixels, moved with the cut-out): x = its middle, top = where the beam meets the roof,
// y = the middle of the rings, rx = their half-width. Owner, 2026-10-29: centred on the Penthouse's crown, the Study's
// tower and the Club's record; the Arcade's rings go round the whole controller. The rest use the building's box.
const BEACON = Object.fromEntries(Object.entries({rooftop: {x: 1912, top: 44}, study: {x: 1200, top: 72}, club: {x: 1896, top: 990, y: 1080}, arcade: {x: 1936, top: 514, y: 640, rx: 268}, /* Frostfall (owner 2026-12-10): the hut's pin over its roof peak, the lookout's down on the ridge by the fire */ hut: {x: 2612, top: 604}, lookout: {x: 3400, top: 212, y: 318, rx: 172}}).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, q]) => [n, q / U]))]));
function beacon(g, p, s, still, night = false) {
  const b = boxOf(p), A = BEACON[p.room] || {}, at = (x, y) => shift(x, y), col = '#d070ff';
  const cx = A.x != null ? at(A.x, A.top ?? 0)[0] : (b.x + b.w / 2) * W, roof = A.top != null ? at(A.x ?? 0, A.top)[1] : b.y * H + b.h * H * .08;
  const mid = A.y != null ? at(A.x ?? 0, A.y)[1] : (b.y + b.h * .5) * H, rw = A.rx ?? b.w * W * .36;
  bloom(g, b, col, .12);
  g.save(); g.globalCompositeOperation = 'lighter';
  // the beam: wide and soft, with a bright core
  for (const [w, a] of [[Math.max(56, b.w * W * .28), .42], [Math.max(18, b.w * W * .09), .8]]) { const gr = g.createLinearGradient(0, 0, 0, roof); gr.addColorStop(0, 'rgba(180,110,255,0)'); gr.addColorStop(.55, `rgba(200,130,255,${a * .6})`); gr.addColorStop(1, `rgba(255,235,255,${a})`); g.fillStyle = gr; g.fillRect(cx - w / 2, 0, w, roof + 4); }
  g.restore();
  // rings swirling round the building, broken into arcs that turn (solid purple with a soft glow, so they stay purple)
  // (owner, 2026-10-29: "make sure the loops go infront and behind the buildings"): the far half of every ring first, then
  // the building over it, then the near half.
  const rings = front => { g.save(); g.shadowColor = col; g.shadowBlur = 16; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) { const y = mid - k * b.h * H * .2, rx = rw * (1.06 - k * .12), ry = rx * .26, /* hugging the building itself, not its whole plot (owner, 2026-10-29) */ turn = (still ? .4 : s * (k % 2 ? -.9 : .7)) + k;
      g.strokeStyle = k === 1 ? '#f0a8ff' : '#c45cf2'; g.lineWidth = k === 1 ? 3 : 5;
      for (let a = 0; a < 3; a++) { const from = turn + a * Math.PI * 2 / 3;
        // split the arc where it crosses the ring's left and right ends: angles 0..π are the near side (lower half)
        for (let u = from; u < from + 1.4;) { const next = Math.min(from + 1.4, (Math.floor(u / Math.PI + 1e-9) + 1) * Math.PI), near = Math.floor(u / Math.PI + 1e-9) % 2 === 0;
          if (near === front) { g.beginPath(); g.ellipse(cx, y, rx, ry, 0, u, next); g.stroke(); } u = next + 1e-6; } } }
    g.restore(); };
  rings(false);
  { const L = LAYOUT[p.room], c = cutout(p.room, night); if (c) g.drawImage(c, L.x + L.dx, L.y + L.dy, L.w, L.h); }
  rings(true);
  g.save(); g.globalCompositeOperation = 'lighter';
  // sparkles twinkling round it
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + (still ? 0 : s * .5), r = rw * (.8 + (k % 3) * .18), x = cx + Math.cos(a) * r, y = mid - b.h * H * .22 + Math.sin(a) * r * .55, tw = still ? 1 : .5 + .5 * Math.sin(s * 4 + k * 1.7), z = 3 + (k % 3) * 2;
    g.fillStyle = `rgba(255,240,255,${.5 + .5 * tw})`; g.fillRect(x - 1, y - z, 2, z * 2); g.fillRect(x - z, y - 1, z * 2, 2); }
  g.restore();
  // the pin over the roof, bobbing a little
  const py = Math.max(40, roof - 46 - (still ? 0 : Math.sin(s * 2.2) * 4)), R = 26;
  g.save(); g.shadowColor = '#2a0a4a99'; g.shadowBlur = 10; g.fillStyle = '#9a3fe0'; g.beginPath(); g.arc(cx, py, R, Math.PI * .8, Math.PI * .2); g.lineTo(cx, py + R * 1.55); g.closePath(); g.fill(); g.restore();
  g.save(); g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.beginPath(); g.arc(cx, py, R, Math.PI * .8, Math.PI * .2); g.lineTo(cx, py + R * 1.55); g.closePath(); g.stroke();
  g.fillStyle = '#b866ff'; g.beginPath(); g.arc(cx, py, R - 6, 0, Math.PI * 2); g.fill();
  if (typeof Path2D !== 'undefined' && ICONS[p.room]) { g.translate(cx - 14.4, py - 14.4); g.scale(1.2, 1.2); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.lineJoin = g.lineCap = 'round'; g.stroke(new Path2D(ICONS[p.room])); }
  g.restore();
}
function dot(g, x, y, r, colour, a = 1) { g.globalAlpha = a; g.fillStyle = colour; g.fillRect(Math.round(x - r), Math.round(y - r), r * 2, r * 2); g.globalAlpha = 1; }

// The night town (owner, 2026-10-28: "a nighttime version of the map to switch on 7pm - 6am"; then "simplify the lighting
// situation", the per-pixel lights looked glitchy): one smooth moonlit tint over the whole picture, and a single soft warm
// glow over each building. The lamp posts glow on top each frame (LAMPS). Nothing is picked out pixel by pixel.
let NIGHT = null;
function nightArt() {
  const base = town(); if (NIGHT || !base) return NIGHT;
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.drawImage(base, 0, 0); g.scale(U, U);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#6a74c4'; g.fillRect(0, 0, W, H); /* a clearer, bluer night: it was #40488a, which greyed everything */
  g.globalCompositeOperation = 'lighter'; for (const p of PLACES) { const b = boxOf(p), x = (b.x + b.w / 2) * W, y = (b.y + b.h * .55) * H, r = Math.max(b.w * W, b.h * H) * .55, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,200,120,.26)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.globalCompositeOperation = 'source-over'; NIGHT = c; return NIGHT;
}

// Draws one frame into a 2D context sized W x H. t: ms; hover: a room; busy: {room: true}; still: no motion.
function paint(g, {t = 0, hover = null, busy = {}, still = false, time = 'day', season = ''} = {}) {
  const s = still ? 0 : t / 1000;
  const night = time === 'night', art = night ? nightArt() : null;
  const base = town(); if (art) g.drawImage(art, 0, 0, W, H); else if (base) g.drawImage(base, 0, 0, W, H); else { g.fillStyle = night ? '#1c2440' : '#9fcf7a'; g.fillRect(0, 0, W, H); }
  // time of day: dusk warms the picture; night is its own picture (nightArt) with the lamps breathing a little
  if (time === 'dusk' || (night && !art && ready())) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = night ? '#4a5090' : '#f2c0a0'; g.fillRect(0, 0, W, H); g.restore(); }
  if (night) { g.save(); g.globalCompositeOperation = 'lighter'; LAMPS.forEach(([x0, y0], k) => { const [x, y] = shift(x0, y0); const a = .3 + (still ? 0 : .08 * Math.sin(s * 1.7 + k)), gr = g.createRadialGradient(x, y, 2, x, y, 40); gr.addColorStop(0, `rgba(255,214,130,${a})`); gr.addColorStop(1, 'rgba(255,214,130,0)'); g.fillStyle = gr; g.fillRect(x - 40, y - 40, 80, 80); }); g.restore(); }
  // busy places glow softly (a slow pulse); the hovered one lights up
  PLACES.forEach((p, k) => { if (busy[p.room]) bloom(g, boxOf(p), GLOW[p.room], .32 + (still ? .06 : .12 * Math.sin(s * 2.4 + k))); });
  if (hover) { const p = PLACES.find(q => q.room === hover); if (p) beacon(g, p, s, still, night); }
  if (still) return;
  // Moving touches, placed on the new town (owner, 2026-12-09: "add the motion back to the new map"). M turns a layer pixel
  // into map units. Skipped when still (reduced motion).
  const M = (x, y) => shift(x / U, y / U);
  // the stream shimmers: the river's middle is the same curve map-stamp-build.cjs draws
  for (let k = 0; k < 30; k++) { const y = (k * 47 + s * 38) % H, yu = y * U / 4, x = (578 + 7 * Math.sin(yu / 38) + 3 * Math.sin(yu / 13)) * 4 / U + ((k * 13) % 26) - 13; dot(g, x, y, 2, '#ffffff', .65); dot(g, x + 4, y + 1, 1.5, '#dff6ff', .55); }
  // fountain: spray from the upper bowl out into the basin, and glinting coins
  { const [fx, fy] = M(1176, 762); for (let k = 0; k < 14; k++) { const ph = (s * 1.3 + k / 14) % 1, side = k % 2 ? 1 : -1, reach = 16 + (k % 3) * 7; dot(g, fx + side * (5 + ph * reach), fy - 7 * Math.sin(ph * Math.PI) + ph * 36, 2, '#e8f8ff', .85); }
    for (let k = 0; k < 5; k++) if (Math.sin(s * 3 + k * 2.1) > .75) dot(g, fx - 24 + k * 12, fy + 40 + (k % 2) * 5, 1.8, '#fff3b0', .95); }
  // steam over the hot spring's pool
  const [sx0, sy0] = M(404, 380); for (let k = 0; k < 12; k++) { const ph = (s * .28 + k / 12) % 1, x = sx0 - 62 + (k % 6) * 25 + Math.sin(s * 1.7 + k) * 7, y = sy0 - ph * 70; g.globalAlpha = .3 * (1 - ph); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 9 + ph * 9, 5 + ph * 5, 0, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1;
  // the Club's dance floor pulses on the beat; the Arcade's screen glows
  { const beat = (s * 2) % 1, a = beat < .2 ? .35 : .1, [cx, cy] = M(1896, 1290), [ax, ay] = M(1849, 549); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.fillStyle = '#c86bff'; g.beginPath(); g.ellipse(cx, cy, 84, 24, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = .12 + .1 * Math.max(0, Math.sin(s * 3.3)); g.fillStyle = '#33f5ff'; g.fillRect(ax, ay, 174 / U, 82 / U); g.restore(); }
  // seasons
  if (season === 'spooky') {
    for (let k = 0; k < 5; k++) { const ph = (s * .06 + k / 5) % 1, x = ph * (W + 120) - 60, y = 60 + k * 70 + Math.sin(s * 2.4 + k) * 24, f = Math.sin(s * 12 + k) > 0;
      g.fillStyle = '#2a1a3a'; g.fillRect(x - 3, y - 3, 6, 6); g.fillRect(x - 12, y - (f ? 8 : 0), 9, 4); g.fillRect(x + 3, y - (f ? 8 : 0), 9, 4); }
    for (let k = 0; k < 3; k++) { const fx = ((s * 14 + k * 420) % (W + 400)) - 200, fy = 360 + k * 200; const gr = g.createLinearGradient(fx, 0, fx + 380, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(240,236,255,.06)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(fx, fy, 380, 28); }
    spookyDecor(g, s, night, still); }
  if (season === 'winter') { for (let k = 0; k < 90; k++) { const x = (hash(k, 3) * W + Math.sin(s + k) * 14 + W) % W, y = (hash(k, 9) * H + s * (24 + k % 9 * 4)) % H; dot(g, x, y, 2.4, '#ffffff', .9); } }
}
// Spooky pumpkins sit on the grass (fixed spots, drawn every frame so they glow at night).
const PUMPKINS = [[40, 360], [540, 330], [620, 640], [700, 610], [980, 560], [1060, 300], [1440, 300], [880, 950], [470, 965], [320, 960], [1000, 860], [40, 880]];
// Jack-o'-lanterns in the rooms' style (world.js drawPumpkin; owner, 2026-10-29: "change all these pumpkins to the other style"):
// rounded lobes, ribs, a highlight and a carved face that glows at night.
const ell = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), 0, 0, Math.PI * 2); g.fill(); };
function jackFace(g, x, y, w, h, col) { g.fillStyle = col; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + d * w * .38, y - h * .62); g.lineTo(x + d * w * .1, y - h * .62); g.lineTo(x + d * w * .24, y - h * .9); g.closePath(); g.fill(); }
  g.beginPath(); g.moveTo(x - w * .44, y - h * .44); for (let k = 0; k <= 6; k++) g.lineTo(x - w * .44 + k * w * .147, y - h * (k % 2 ? .3 : .44)); for (let k = 6; k >= 0; k--) g.lineTo(x - w * .44 + k * w * .147, y - h * (k % 2 ? .14 : .24)); g.closePath(); g.fill(); }
function jack(g, x, y, w, night) { const h = w * 1.13, P = Math.max(1, w / 9);
  if (night) { const gr = g.createRadialGradient(x, y - h * .6, 2, x, y - h * .6, w * 2.6); gr.addColorStop(0, 'rgba(255,170,60,.5)'); gr.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gr; g.fillRect(x - w * 2.6, y - h * .6 - w * 2.6, w * 5.2, w * 5.2); }
  ell(g, x, y, w * .95, h * .28, 'rgba(30,10,0,.3)'); ell(g, x - w * .36, y - h * .55, w * .5, h * .56, night ? '#9a4210' : '#c95a14'); ell(g, x + w * .36, y - h * .55, w * .5, h * .56, night ? '#b05014' : '#e8701a'); ell(g, x, y - h * .6, w * .58, h * .62, night ? '#c05a18' : '#ff8a2a');
  ell(g, x - w * .3, y - h * .95, w * .16, h * .1, night ? '#d97a30' : '#ffc078'); g.fillStyle = night ? '#a04a14' : '#e0681a'; g.fillRect(x - w * .22, y - h * 1.12, P, h * .98); g.fillRect(x + w * .22, y - h * 1.12, P, h * .98);
  g.fillStyle = '#3f6a24'; g.fillRect(x - P, y - h * 1.38, P * 2, h * .34); g.fillStyle = '#5fa83a'; g.fillRect(x + P, y - h * 1.34, P * 3, P); jackFace(g, x, y, w, h, night ? '#ffe27a' : '#3a1a08'); }
// the big clusters by the buildings, then the small ones scattered on the grass
const BIG_PUMPKINS = [[735, 640, 2.4], [785, 655, 3], [838, 642, 2.2], [790, 628, 1.8], [520, 806, 2.6], [905, 724, 2.2], [1130, 584, 2.2], [150, 466, 2.4], [455, 664, 2.2], [1010, 354, 2.2]];
function pumpkins(g, night) { const all = [...PUMPKINS.map(([x0, y0]) => { const [x, y] = shift(x0, y0); return [x, y + 8, 11]; }), ...BIG_PUMPKINS.map(([x, y, k]) => [x, y, k * 6.5])].sort((a, b) => a[1] - b[1]);
  for (const [x, y, w] of all) jack(g, x, y, w, night); }

// ---- Halloween on the map, day and night (owner, 2026-10-29: "during the day the map also needs some halloween decorations") ----
// The still parts (bunting between the lamp posts, cobwebs, a scarecrow, hay bales, a small graveyard, a black cat, a witch hat on the
// fountain, big pumpkin clusters and a purple-and-amber vignette) are drawn once into their own layer; the moving parts (friendly
// ghosts bobbing, dangling spiders, falling autumn leaves) are drawn every frame. Only in the Spooky season (Oct 15 to Nov 3).
let SPOOKY = null;
const grid = (g, x, y, u, rows, C) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.' || !C[ch]) return; g.fillStyle = C[ch]; g.fillRect(Math.round(x + i * u), Math.round(y + j * u), Math.ceil(u), Math.ceil(u)); }));
const GHOST = ['..oooooooo..', '.owwwwwwwwo.', 'owwwwwwwwwwo', 'owwkkwwkkwwo', 'owwkkwwkkwwo', 'owwwwwwwwwwo', 'owppwwwwppwo', 'owwwwkkwwwwo', 'owwwwwwwwwwo', 'owgwwwwwwgwo', 'owwwwwwwwwwo', 'owwowwwwowwo', 'owo.owwo.owo', '.o...oo...o.'];
const GHOST_C = {o: '#5a4a8a', w: '#ffffff', g: '#e0dcf4', k: '#2a1a3a', p: '#ffb8d4'};
const GHOSTS = [[335, 525, 1], [735, 330, 2], [1035, 445, 3], [560, 705, 4], [940, 770, 5], [470, 215, 6], [1385, 650, 7], [215, 760, 8]];
const TOMB = ['...oooo...', '..occcco..', '.occcccco.', '.occkkcco.', '.occcccco.', '.ockkkkco.', '.occcccco.', '.occkkcco.', '.occcccco.', 'oooooooooo'];
const TOMB_C = {o: '#4a4a5a', c: '#a8aebc', k: '#6a7080'};
const CAT = ['..o...o...', '.oo...oo..', '.ooooooo..', 'ooyooyoo..', 'ooooooooo.', '.ooooooooo', '.ooooooooo', '.oooooooo.', '.oo...oooo', '.oo.....oo'];
const CAT_C = {o: '#1a1030', y: '#ffe27a'};
function spookyLayer() {
  if (SPOOKY || typeof document === 'undefined') return SPOOKY; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  // bunting: pennant strings sagging between lamp posts and around the plaza
  const strings = [[657, 488, 683, 463], [683, 463, 800, 415], [800, 415, 887, 463], [887, 463, 909, 488], [909, 488, 906, 563], [906, 563, 656, 565], [656, 565, 657, 488], [556, 500, 578, 548], [1053, 428, 1093, 481], [1093, 481, 1135, 515], [390, 222, 583, 235], [1157, 307, 1357, 307], [122, 215, 150, 372], [456, 298, 583, 235], [1048, 576, 1117, 676]];
  const pen = ['#ff8a2a', '#7a4aa8', '#1a1030', '#ffd24d', '#7be37b'];
  for (const [x0, y0, x1, y1] of strings) { const len = Math.hypot(x1 - x0, y1 - y0), sag = Math.min(26, len * .12), n = Math.max(2, Math.floor(len / 15)); g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 20; k++) { const u = k / 20, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    for (let k = 1; k < n; k++) { const u = k / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag; g.fillStyle = '#1a1030'; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.lineTo(x, y + 16); g.closePath(); g.fill(); g.fillStyle = pen[k % pen.length]; g.beginPath(); g.moveTo(x - 5, y + 1); g.lineTo(x + 5, y + 1); g.lineTo(x, y + 12); g.closePath(); g.fill(); } }
  // a witch hat on top of the fountain
  { const x = 785, y = 452; g.fillStyle = '#1a1030'; g.beginPath(); g.ellipse(x, y + 4, 26, 7, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x - 15, y + 2); g.lineTo(x + 6, y - 46); g.lineTo(x + 15, y + 2); g.closePath(); g.fill(); g.fillStyle = '#2a1a4a'; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 6, y - 40); g.lineTo(x + 12, y); g.closePath(); g.fill(); g.fillStyle = '#7a4aa8'; g.fillRect(x - 13, y - 10, 26, 7); g.fillStyle = '#ffd24d'; g.fillRect(x - 3, y - 10, 7, 7); g.fillStyle = '#1a1030'; g.fillRect(x - 1, y - 8, 3, 3); }
  // a graveyard patch and a black cat on the open grass (the scarecrow and hay bales were removed, owner 2026-10-29)
  for (const [x, y, k] of [[540, 940, 4], [600, 952, 4.4], [662, 942, 4]]) grid(g, x, y, k, TOMB, TOMB_C);
  grid(g, 612, 722, 4.4, CAT, CAT_C);
  // cobwebs in the four corners with a spider in each
  const web = (ox, oy, sx, sy) => { g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 1.6; const R = 230; for (let k = 0; k <= 5; k++) { const a = k * Math.PI / 10; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + sx * Math.cos(a) * R, oy + sy * Math.sin(a) * R); g.stroke(); }
    for (let r = 46; r <= R; r += 46) { g.beginPath(); for (let k = 0; k <= 5; k++) { const a = k * Math.PI / 10, x = ox + sx * Math.cos(a) * r, y = oy + sy * Math.sin(a) * r, mx = ox + sx * Math.cos(a - Math.PI / 20) * r * .88, my = oy + sy * Math.sin(a - Math.PI / 20) * r * .88; if (k) g.quadraticCurveTo(mx, my, x, y); else g.moveTo(x, y); } g.stroke(); }
    g.fillStyle = '#1a1030'; const bx = ox + sx * 92, by = oy + sy * 92; g.beginPath(); g.arc(bx, by, 9, 0, 7); g.fill(); g.beginPath(); g.arc(bx - sx * 8, by - sy * 8, 5, 0, 7); g.fill(); g.strokeStyle = '#1a1030'; g.lineWidth = 2; for (const d of [-1, 1]) for (const e of [-1, 0, 1]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + d * 18, by + e * 11); g.stroke(); } };
  web(0, 0, 1, 1); web(W, 0, -1, 1); web(0, H, 1, -1); web(W, H, -1, -1);
  // the spooky vignette: purple at the edges, a little amber warmth everywhere
  const v = g.createRadialGradient(W / 2, H / 2, H * .38, W / 2, H / 2, H * .95); v.addColorStop(0, 'rgba(60,20,90,0)'); v.addColorStop(1, 'rgba(60,20,90,.34)'); g.fillStyle = v; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,140,40,.06)'; g.fillRect(0, 0, W, H);
  SPOOKY = c; return c;
}
function spookyDecor(g, s, night, still) {
  const layer = spookyLayer(); if (layer) g.drawImage(layer, 0, 0, W, H);
  // friendly ghosts bobbing and drifting a little (a soft glow round them at night)
  for (const [x0, y0, k] of GHOSTS) { const x = x0 + Math.sin(s * .7 + k) * 22, y = y0 + Math.sin(s * 1.3 + k * 2) * 9; if (night) { const gr = g.createRadialGradient(x, y, 4, x, y, 54); gr.addColorStop(0, 'rgba(210,230,255,.45)'); gr.addColorStop(1, 'rgba(210,230,255,0)'); g.fillStyle = gr; g.fillRect(x - 54, y - 54, 108, 108); }
    g.globalAlpha = night ? .9 : .82; g.fillStyle = 'rgba(40,20,70,.18)'; g.beginPath(); g.ellipse(x, y + 62, 18, 5, 0, 0, Math.PI * 2); g.fill(); grid(g, x - 18, y - 21, 3, GHOST, GHOST_C); g.globalAlpha = 1; }
  // spiders dangling from the top edge on their threads
  for (const [x, base] of [[420, 44], [1020, 38], [1330, 50], [780, 30]]) { const y = base + Math.sin(s * 1.4 + x) * 18; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); g.fillStyle = '#1a1030'; g.beginPath(); g.arc(x, y + 6, 8, 0, 7); g.fill(); g.strokeStyle = '#1a1030'; g.lineWidth = 2; for (const d of [-1, 1]) for (const e of [-1, 0, 1]) { g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + d * 14, y + 6 + e * 9); g.stroke(); } g.fillStyle = '#ff4a3a'; g.fillRect(x - 4, y + 3, 2, 2); g.fillRect(x + 2, y + 3, 2, 2); }
  // falling autumn leaves
  const LC = ['#e8782a', '#c24a1a', '#f2b035', '#a8532a', '#d8a020'];
  for (let k = 0; k < 40; k++) { const x = ((hash(k, 11) * W + s * (16 + k % 7 * 5) + Math.sin(s * 1.5 + k) * 26) % W + W) % W, y = ((hash(k, 12) * H + s * (30 + k % 5 * 7)) % H + H) % H, a = s * 2 + k; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = LC[k % LC.length]; g.fillRect(-5, -3, 10, 6); g.fillStyle = 'rgba(80,30,0,.5)'; g.fillRect(-5, 0, 10, 1); g.restore(); }
}

// Shows a frame in a canvas (sized to the picture; the page scales it).
function render(canvas, opts = {}) {
  load(); if (canvas.width !== CW) canvas.width = CW; if (canvas.height !== CH) canvas.height = CH;
  const g = canvas.getContext('2d'); if (g.setTransform) g.setTransform(U, 0, 0, U, 0, 0); g.imageSmoothingEnabled = false; paint(g, opts); if (opts.season === 'spooky') pumpkins(g, opts.time === 'night');
  if (!ready()) onLoad.push(() => render(canvas, opts)); /* draw again once the layers are in */
}
// The older call: the town scaled into any 2D context (the egg's small Travel page).
function draw(g, w, h, {hover = null, sel = null, busy = {}} = {}) { load(); if (!g.save) return; g.save(); g.scale(w / W, h / H); paint(g, {hover: hover || sel, busy, still: true}); g.restore(); }
// Each place's area as fractions of the map, for the page's hover and click buttons.
const bounds = () => PLACES.map(boxOf);
// Editing (world.html?room=map&mapedit): move a place's cut-out, and the LAYOUT to paste back into this file.
function setOffset(room, dx, dy) { const L = LAYOUT[room]; if (!L) return; L.dx = Math.round(dx); L.dy = Math.round(dy); }
const layout = () => JSON.parse(JSON.stringify(LAYOUT));

return {PLACES, W, H, CW, CH, EXT, DIR, LAYOUT, GLOW, ICONS, timeOf, seasonOf, festiveOf, render, draw, bounds, load, setOffset, layout, shift};
});
