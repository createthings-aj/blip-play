// Advent calendar (Frostfall, the Trailhead Hut). STILL for the owner, 2026-12-10.
// 24 doors, one a day from 1 December. A door you missed stays openable later, so nobody loses a day.
// Owner 2026-12-10: "come up with 20 christmas exclusive cosmetics, add some rarity options in the advent calendar". Every door rolls
// one of 30 (owner added 10 more the same day) Christmas-only cosmetics (never sold in the Shop). The odds improve each week toward Christmas and door 24 is always
// Legendary. A cosmetic you already own becomes coins, as with capsules. The odds for today's door are shown before you open it.
// States are told apart by shape, not colour: an open door shows its prize with a rarity frame (plain, notched corners, double frame,
// star badge), today's door has a star badge and a bounce, a door you can still open has a ribbon, a future door has a padlock.
(function (root) {
'use strict';
const XMAS = [
  // common
  { id: 'candycanebubble.stripe', name: 'Candy Cane Bubble', slot: 'bubble', rarity: 'common', icon: '🍬' },
  { id: 'gingerbubble.iced', name: 'Gingerbread Bubble', slot: 'bubble', rarity: 'common', icon: '🍪' },
  { id: 'jinglebump.bells', name: 'Jingle Bump', slot: 'bump', rarity: 'common', icon: '🔔' },
  { id: 'peppermintwrap.swirl', name: 'Peppermint Wrap', slot: 'wrap', rarity: 'common', icon: '🎁' },
  { id: 'minitree.decor', name: 'Mini Tree', slot: 'decor', rarity: 'common', icon: '🎄' },
  { id: 'stockingshelf.decor', name: 'Christmas Stocking', slot: 'decor', rarity: 'common', icon: '🧦' },
  { id: 'snowglobe.decor', name: 'Snow Globe', slot: 'decor', rarity: 'common', icon: '🔮' },
  { id: 'santahat.red', name: 'Santa Hat', slot: 'hat', rarity: 'common', icon: '🎅' },
  { id: 'candycanes.decor', name: 'Candy Cane', slot: 'decor', rarity: 'common', icon: '🍭' },
  { id: 'hotcocoa.decor', name: 'Hot Cocoa', slot: 'decor', rarity: 'common', icon: '☕' },
  { id: 'woodsled.decor', name: 'Wooden Sled', slot: 'decor', rarity: 'common', icon: '🛷' },
  // rare
  { id: 'snowtrail.flakes', name: 'Snowflake Trail', slot: 'trail', rarity: 'rare', icon: '❄️' },
  { id: 'frostybubble.ice', name: 'Frosty Bubble', slot: 'bubble', rarity: 'rare', icon: '💬' },
  { id: 'twinklelights.string', name: 'Twinkle Lights', slot: 'outline', rarity: 'rare', icon: '💡' },
  { id: 'snowballpop.burst', name: 'Snowball Pop', slot: 'bump', rarity: 'rare', icon: '⚪' },
  { id: 'presentpile.decor', name: 'Present Pile', slot: 'decor', rarity: 'rare', icon: '🎁' },
  { id: 'antlers.reindeer', name: 'Reindeer Antlers', slot: 'hat', rarity: 'rare', icon: '🦌' },
  { id: 'wreath.decor', name: 'Christmas Wreath', slot: 'decor', rarity: 'rare', icon: '🎄' },
  { id: 'snowman.decor', name: 'Snowman', slot: 'decor', rarity: 'rare', icon: '⛄' },
  { id: 'ornamentbubble.bauble', name: 'Ornament Bubble', slot: 'bubble', rarity: 'rare', icon: '🔴' },
  // epic
  { id: 'sleighbell.entrance', name: 'Sleigh Bell Entrance', slot: 'entrance', rarity: 'epic', icon: '🛎️' },
  { id: 'aurora.outline', name: 'Aurora Outline', slot: 'outline', rarity: 'epic', icon: '🌌' },
  { id: 'snowcrown.ice', name: 'Snowflake Crown', slot: 'hat', rarity: 'epic', icon: '👑' },
  { id: 'mistletoe.sprig', name: 'Mistletoe', slot: 'overhead', rarity: 'epic', icon: '🌿' },
  { id: 'lightreindeer.decor', name: 'Light-up Reindeer', slot: 'decor', rarity: 'epic', icon: '🦌' },
  // more, 2026-12-10 ("add a gingerbread man decoration. Santa beard cosmetic, more")
  { id: 'gingerman.decor', name: 'Gingerbread Man', slot: 'decor', rarity: 'common', icon: '🍪' },
  { id: 'giftsack.decor', name: "Santa's Sack", slot: 'decor', rarity: 'common', icon: '🎒' },
  { id: 'frostybreath.puff', name: 'Frosty Breath', slot: 'breath', rarity: 'common', icon: '💨' },
  { id: 'gifttrail.presents', name: 'Gift Trail', slot: 'trail', rarity: 'common', icon: '🎁' },
  { id: 'nutcracker.decor', name: 'Nutcracker', slot: 'decor', rarity: 'rare', icon: '💂' },
  { id: 'santabeard.white', name: 'Santa Beard', slot: 'beard', rarity: 'rare', icon: '🎅' },
  { id: 'northstar.gold', name: 'North Star', slot: 'overhead', rarity: 'epic', icon: '⭐' },
  // legendary
  { id: 'snowangel.wings', name: 'Snow Angel Entrance', slot: 'entrance', rarity: 'legendary', icon: '👼' },
  { id: 'starsleigh.trail', name: 'Little Elf', slot: 'trail', rarity: 'legendary', icon: '🧝' },
  { id: 'snowcloud.flurry', name: 'Snow Cloud', slot: 'overhead', rarity: 'legendary', icon: '🌨️' },
];
const RARITIES = ['common', 'rare', 'epic', 'legendary'], REFUND = { common: 40, rare: 120, epic: 300, legendary: 700 };
// odds by week, as [common, rare, epic, legendary]; door 24 is always legendary
const ODDS = [[60, 30, 9, 1], [45, 35, 16, 4], [30, 40, 23, 7]];
const oddsFor = d => d === 24 ? [0, 0, 0, 100] : ODDS[Math.min(2, Math.floor((d - 1) / 8))];
const COSMETICS = Object.fromEntries(XMAS.map(x => [x.id, x]));
// the board layout: day numbers in shuffled positions (fixed, so everyone's board looks the same)
const LAYOUT = [13, 2, 20, 7, 17, 9, 4, 22, 11, 1, 15, 24, 18, 6, 10, 23, 3, 14, 8, 21, 16, 5, 19, 12];
// roll today's door: a rarity from the odds, then a cosmetic of that rarity, preferring ones you don't own yet
function prizeFor(d, r = Math.random, owned = []) {
  const o = oddsFor(d); let x = r() * 100, k = 0; while (k < 3 && x >= o[k]) { x -= o[k]; k++; }
  const rar = RARITIES[k], pool = XMAS.filter(c => c.rarity === rar), fresh = pool.filter(c => !owned.includes(c.id)), list = fresh.length ? fresh : pool;
  const c = list[Math.floor(r() * list.length)];
  return owned.includes(c.id) ? { kind: 'coins', coins: REFUND[rar], dup: c.name, rarity: rar, icon: c.icon } : { kind: 'cosmetic', ...c };
}
// a prize as the server stores it ({kind, id, rarity, coins}) in the shape the board shows
function fromServer(p) {
  const c = p && COSMETICS[p.id];
  if (p && p.kind === 'cosmetic' && c) return { kind: 'cosmetic', ...c };
  return { kind: 'coins', coins: +(p && p.coins) || 0, dup: c ? c.name : null, rarity: (p && p.rarity) || 'common', icon: c ? c.icon : '●' };
}
// what each door is today. today: {month 0-11, date}
function doorState(d, opened, today) {
  if (opened[d]) return 'open';
  if (today.month !== 11) return today.month === 0 && today.date <= 6 ? 'missed' : 'locked'; // early January: the season is still on, catch up
  if (d < today.date) return 'missed';
  if (d === today.date) return 'today';
  return 'locked';
}
const load = (store, year) => { try { const v = JSON.parse(store.getItem('blipAdvent') || 'null'); if (v && v.year === year) return v; } catch {} return { year, opened: {} }; };
const save = (store, v) => { try { store.setItem('blipAdvent', JSON.stringify(v)); } catch {} };
function open(d, data, today, owned = [], r = Math.random) {
  const s = doorState(d, data.opened, today); if (s !== 'today' && s !== 'missed') return null;
  const p = prizeFor(d, r, owned);
  data.opened[d] = p; return p;
}

// ---- the panel ----
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
function panel(box, o = {}) {
  const now = o.now || new Date(), today = { month: now.getMonth(), date: now.getDate() }, year = today.month === 0 ? now.getFullYear() - 1 : now.getFullYear();
  // o.server (signed-in web players, world.js): the doors opened on the account, and open(d) -> Promise of the server's prize
  const srv = o.server || null, store = o.store || root.localStorage, data = srv ? { year, opened: Object.fromEntries(Object.entries(srv.opened || {}).map(([d, p]) => [d, fromServer(p)])) } : load(store, year);
  const wrap = el('div', 'advent'), board = el('div', 'advent-board'), roof = el('div', 'advent-roof'), grid = el('div', 'advent-grid'), note = el('p', 'advent-note'), card = el('div', 'advent-card'), odds = el('div', 'advent-odds');
  note.setAttribute('aria-live', 'polite');
  const sign = el('div', 'advent-sign'); sign.append(el('b', '', 'Frostfall Advent'), el('span', '', today.month === 11 && today.date <= 24 ? `December ${today.date}` : 'See you next December'));
  roof.append(sign); board.append(roof, grid); wrap.append(el('p', 'mini-muted advent-sub', 'A Christmas-only cosmetic behind every door. Missed one? It waits for you.'), board, odds, note, card);
  const paint = () => {
    grid.replaceChildren();
    for (const d of LAYOUT) {
      const s = doorState(d, data.opened, today), b = el('button', `advent-door s-${s}${data.opened[d] ? ' ar-' + (data.opened[d].rarity || 'common') : ''}`); b.type = 'button'; b.dataset.day = d;
      const num = el('span', 'advent-num', String(d)), p = data.opened[d];
      if (s === 'open') { b.append(el('span', 'advent-prize', p.icon || '●'), el('span', 'advent-what', p.kind === 'coins' ? `${p.coins} ●` : p.name), num); if (p.rarity === 'legendary') b.append(el('span', 'advent-badge', '★')); b.setAttribute('aria-label', `Day ${d}, opened: ${p.kind === 'coins' ? p.coins + ' coins' : p.name}`); }
      else { b.append(num); if (s === 'today') b.append(el('span', 'advent-star', '★')); if (s === 'missed') b.append(el('span', 'advent-ribbon')); if (s === 'locked') b.append(el('span', 'advent-lock')); b.setAttribute('aria-label', `Day ${d}, ${s === 'locked' ? 'opens on December ' + d : s === 'today' ? "today's door" : 'missed, still open'}`); }
      if (s === 'locked') b.setAttribute('aria-disabled', 'true'); b.onclick = () => click(d, b); grid.append(b);
    }
    const left = LAYOUT.filter(d => ['today', 'missed'].includes(doorState(d, data.opened, today))).length;
    const t0 = LAYOUT.find(d => ['today', 'missed'].includes(doorState(d, data.opened, today))), od = oddsFor(t0 || Math.min(24, Math.max(1, today.date)));
    odds.replaceChildren(el('b', '', t0 === 24 ? 'Door 24 is always Legendary' : 'Odds for each door this week'), ...(t0 === 24 ? [] : RARITIES.map((k, i) => el('span', `advent-odd ar-${k}`, `${k[0].toUpperCase() + k.slice(1)} ${od[i]}%`))));
    note.textContent = left ? `${left} door${left > 1 ? 's' : ''} to open` : today.month === 11 && today.date < 24 ? `Come back tomorrow for door ${today.date + 1}` : 'All open. Merry Frostfall!';
  };
  function click(d, b) {
    const s = doorState(d, data.opened, today);
    if (s === 'open') { show(d, data.opened[d], false); return; }
    if (s === 'locked') { note.textContent = `Door ${d} opens on December ${d}.`; return; }
    if (srv) { if (b.classList.contains('opening')) return; b.classList.add('opening');
      srv.open(d).then(sp => { const p = fromServer(sp); data.opened[d] = p; setTimeout(() => { paint(); show(d, p, true); o.onPrize && o.onPrize(p, d); }, o.reduced ? 0 : 520); },
        e => { b.classList.remove('opening'); note.textContent = String(e && e.message || 'That door is stuck. Try again.'); }); return; }
    const p = open(d, data, today, o.owned || []); save(store, data); b.classList.add('opening');
    setTimeout(() => { paint(); show(d, p, true); o.onPrize && o.onPrize(p, d); }, o.reduced ? 0 : 520);
  }
  function show(d, p, fresh) {
    card.replaceChildren(); card.className = `advent-card on ar-${p.rarity || 'coins'}`;
    const rr = p.rarity || 'common', RR = rr[0].toUpperCase() + rr.slice(1);
    card.append(el('span', 'advent-card-day', `Day ${d}`), el('span', `advent-card-rarity r-${rr}`, RR), el('span', 'advent-card-icon', p.icon || '●'), el('b', '', p.kind === 'coins' ? `${p.coins} coins` : p.name),
      el('span', 'advent-card-sub', p.kind === 'coins' ? (p.dup ? `You already have ${p.dup}, so coins instead` : 'Added to your coins') : p.slot === 'hat' ? 'Christmas only · hat (being fitted to every Blip)' : p.slot !== 'hat' && p.slot !== 'decor' && o.extraReady && !o.extraReady(p) ? 'Christmas only · in Style once it has been checked' : p.slot === 'decor' ? (o.decorReady && !o.decorReady(p) ? 'Christmas only · in Decorate once it has been checked' : 'Christmas only · find it in Decorate') : `Christmas only · ${({ decor: 'for your room', hat: 'hat', bubble: 'chat bubble', bump: 'bump effect', wrap: 'gift wrap', trail: 'trail', outline: 'outline', entrance: 'entrance', name: 'name tag', overhead: 'over your head' })[p.slot]}`));
    const ok = el('button', 'mini-chip advent-ok', 'Nice!'); ok.type = 'button'; ok.onclick = () => { card.className = 'advent-card'; card.replaceChildren(); }; setTimeout(() => ok.focus(), 0);
    if (p.kind === 'cosmetic' && o.onWear && (!o.canWear || o.canWear(p))) { const w = el('button', 'mini-chip advent-wear', 'Wear it'); w.type = 'button'; w.onclick = () => o.onWear(p); card.append(w); }
    card.append(ok);
  }
  box.replaceChildren(wrap); paint();
  const t = LAYOUT.find(d => doorState(d, data.opened, today) === 'today'); if (t) setTimeout(() => grid.querySelector(`[data-day="${t}"]`)?.focus(), 0);
  return { stop() {} };
}
const api = { panel, rules: { prizeFor, doorState, open, load, fromServer, LAYOUT, COSMETICS, XMAS, ODDS, oddsFor, RARITIES } };
root.BlipAdvent = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
