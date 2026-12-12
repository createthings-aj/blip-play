// Hatching (owner, 2026-10-29: "new people will crack their egg and get a random choice of blip they cant change"). One
// roll decides the Blip you get, for good: which Blip (Common / Rare / Epic), its colourway (Classic ... Legendary),
// whether it has Kitty, and a 1 in 1,000 chance of the mythic Pulsar instead. The result is a look id (blip-looks.js).
// Blip Online repeats these odds in supabase/proposed/2026-10-29_hatch.sql (hatch_blip) and keeps the result on the
// profile; this module rolls for a player who hatches before they have an account, and for the tests.
// Exposes globalThis.BlipHatch = {SPECIES, STYLES, KITTY, MYTHIC, roll, cardFor, TIERS, cryptoRand}.
(function (root) {
'use strict';
// [look id, chance in %, stars]
const SPECIES = [['blip', 14, 1], ['volt', 14, 1], ['tide', 14, 1], ['ember', 14, 1], ['bloom', 14, 1],
  ['static', 8, 2], ['hop', 8, 2], ['peep', 8, 2], ['boo', 3, 3], ['mothy', 3, 3]];
// [code ('' = Classic), chance in %, stars]. The neon colourways were removed (owner, 2026-11-05); their 5% went to Sorbet and Pastel.
const RETIRED = {ac: 'sb', nn: 'pa', np: 'sb'};
const STYLES = [['', 70, 0], ['sb', 14.5, 1], ['pa', 14.5, 1], ['di', 1 / 3, 3], ['cg', 1 / 3, 3], ['wg', 1 / 3, 3]];
const KITTY = 3, MYTHIC = 0.1, MAX_STARS = 6;
const TIERS = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];
const pick = (table, r) => { let acc = 0; for (const row of table) { acc += row[1]; if (r * 100 < acc) return row; } return table[table.length - 1]; };
function cryptoRand() { const c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : require('node:crypto').webcrypto; const a = new Uint32Array(1); c.getRandomValues(a); return a[0] / 4294967296; }
// rand: () => number in [0, 1), called once per decision (mythic, species, colourway, Kitty)
function roll(rand = cryptoRand) {
  if (rand() * 100 < MYTHIC) return {look: 'pulsar', stars: 7, tier: 'Mythic', mythic: true, kitty: false};
  const sp = pick(SPECIES, rand()), st = pick(STYLES, rand()), kitty = rand() * 100 < KITTY;
  const stars = Math.min(MAX_STARS, sp[2] + st[2]);
  return {look: sp[0] + (st[0] ? '-' + st[0] : '') + (kitty ? '-k' : ''), stars, tier: cardTier(stars), mythic: false, kitty};
}
const cardTier = stars => stars >= 7 ? 'Mythic' : stars >= 5 ? 'Legendary' : stars === 4 ? 'Epic' : stars === 3 ? 'Rare' : 'Common';
// The stars and tier of a look id (for the collector card of a Blip hatched earlier)
function fromLook(look) { const m = /^([a-z]{2,12})(?:-([a-z]{2}))?(-k)?$/.exec(String(look || '')); if (!m) return {look: 'blip', stars: 1, tier: 'Common', mythic: false, kitty: false};
  if (m[1] === 'pulsar') return {look: 'pulsar', stars: 7, tier: 'Mythic', mythic: true, kitty: false};
  const sp = SPECIES.find(r => r[0] === m[1]), st = STYLES.find(r => r[0] === (RETIRED[m[2]] || m[2] || '')), stars = Math.min(MAX_STARS, (sp ? sp[2] : 1) + (st ? st[2] : 0));
  return {look: m[2] && RETIRED[m[2]] ? m[1] + '-' + RETIRED[m[2]] + (m[3] || '') : String(look), stars, tier: cardTier(stars), mythic: false, kitty: !!m[3]}; }
// What the collector card says
function cardFor(r) { const lines = {Common: 'You hatched a Blip!', Rare: 'You hatched a rare Blip!', Epic: 'You hatched an epic Blip!', Legendary: 'You hatched a legendary Blip!', Mythic: 'You hatched a mythic Blip!'}; return {stars: r.stars, tier: r.tier, line: lines[r.tier]}; }
root.BlipHatch = {SPECIES, STYLES, KITTY, MYTHIC, MAX_STARS, TIERS, roll, fromLook, cardFor, cardTier, cryptoRand};
if (typeof module !== 'undefined') module.exports = root.BlipHatch;
})(typeof globalThis !== 'undefined' ? globalThis : this);
