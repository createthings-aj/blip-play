// Arcade stars (owner, 2026-12-10, plan in docs/proposal-stars-tickets.md): games pay stars, like arcade tickets, instead of
// coins. Stars buy the 12 arcade prizes at the Star Counter or swap for coins (4 stars = 1 coin).
//
// A round pays 1 to 20 stars: a "good round" (that game's par) pays 10, double par pays the 20 cap, so playing better feels
// better, and a daily cap of 200 means a faked score from the player's own browser cannot matter much. Part 1 keeps stars in
// this browser; the server part waits for the big Supabase update. The rules are plain functions, tested in arcade-stars.test.cjs.
(function (root) {
'use strict';
// a good round's score for each game (scoreboard keys in world.js); tune here
const PAR = { stars: 15, dance: 40, ddr: 60, whack: 15, latte: 1, flappy: 10, duck: 30, pinball: 5000, comet: 2000,
  orderup: 200, sled: 20, tower: 150, beat: 300 };
const ROUND_MAX = 20, DAILY = 200, SWAP = 4;
const PRICE = { common: 150, rare: 400, epic: 900, legendary: 2000 };
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
const dayOf = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

// stars a round is worth before the daily cap: nothing for a zero score or an unknown game
function forRound(game, score) {
  const par = PAR[game], s = Number(score) || 0;
  if (!par || s <= 0) return 0;
  return clampInt(Math.round(s / par * 10), 1, ROUND_MAX);
}
function fresh(st, now) {
  const day = dayOf(now), w = { stars: clampInt(st?.stars, 0, 1e7), day: st?.day || day, today: clampInt(st?.today, 0, DAILY) };
  if (w.day !== day) { w.day = day; w.today = 0; }
  return w;
}
// pay a round: returns the new wallet and how many stars were added (0 once today's cap is reached)
function earn(st, game, score, now) {
  const w = fresh(st, now), add = Math.min(forRound(game, score), DAILY - w.today);
  w.stars += add; w.today += add;
  return { wallet: w, added: add };
}
// swap stars for coins: only whole coins, so a swap uses a multiple of 4 stars
function swap(st, stars, now) {
  const w = fresh(st, now), n = clampInt(stars, 0, w.stars), coins = Math.floor(n / SWAP);
  if (coins < 1) return { wallet: w, coins: 0, spent: 0 };
  w.stars -= coins * SWAP;
  return { wallet: w, coins, spent: coins * SWAP };
}
// buy a prize by rarity; null if there are not enough stars
function buy(st, rarity, now) {
  const w = fresh(st, now), price = PRICE[rarity];
  if (!price || w.stars < price) return null;
  w.stars -= price;
  return { wallet: w, spent: price };
}

const api = { PAR, ROUND_MAX, DAILY, SWAP, PRICE, forRound, fresh, earn, swap, buy, dayOf };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BlipStars = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
