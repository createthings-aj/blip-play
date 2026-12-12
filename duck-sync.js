// Hot Spring rubber ducks that every Blip in the room sees (owner, 2026-11-05 playtest: "sync rubber ducks across clients").
// A duck is only {id, owner, seed, age}: where it floats at any moment is a pure function of its seed and how long it has been out, so
// nobody sends positions and nobody runs a different random simulation. One message when a duck goes in, one when it is squeaked, one when
// it is taken out; a person who walks in is sent each existing duck once, with its current age. Ages travel as "ms since it went in" and are
// laid on the receiver's own clock, so a wrong wall clock cannot move a duck. Nothing is stored: ducks last while the room does.
(function (root) {
'use strict';
const MAX_DUCKS = 8, PER_PERSON = 3, LIFE_MS = 20 * 60 * 1000, MIN_GAP_MS = 1500;
const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// bounce back and forth between lo and hi
function fold(x, lo, hi) { const w = hi - lo; if (!(w > 0)) return lo; const m = ((x - lo) % (2 * w) + 2 * w) % (2 * w); return lo + (m > w ? 2 * w - m : m); }
// Where the duck floats ageMs after it went in, inside pool {i0,i1,j0,j1}; di/dj are its drift in tiles per second.
function position(seed, ageMs, pool) {
  const r = rng(seed), i0 = pool.i0 + r() * (pool.i1 - pool.i0), j0 = pool.j0 + r() * (pool.j1 - pool.j0);
  const speed = () => { const v = .08 + r() * .22; return r() < .5 ? -v : v; }, di = speed(), dj = speed(), s = Math.max(0, ageMs) / 1000;
  return { i: fold(i0 + di * s, pool.i0, pool.i1), j: fold(j0 + dj * s, pool.j0, pool.j1), di, dj };
}
const ID_RE = /^[A-Za-z0-9_-]{1,24}$/;
// A message from someone else, as the main process also checks it: null when it isn't one.
function clean(p) {
  if (!p || typeof p !== 'object' || !ID_RE.test(String(p.id))) return null;
  const op = String(p.op); if (!['add', 'squeak', 'remove'].includes(op)) return null;
  const out = { op, id: String(p.id) };
  if (op === 'add') { out.seed = Math.max(1, Math.min(999999, Math.round(Number(p.seed)) || 1)); out.age = Math.max(0, Math.min(LIFE_MS, Math.round(Number(p.age)) || 0)); }
  return out;
}
class Flock {
  constructor(now = () => 0) { this.now = now; this.list = []; this.lastAdd = new Map(); }
  clear() { this.list = []; this.lastAdd.clear(); }
  has(id) { return this.list.some(d => d.id === id); }
  // fromId: who sent it ('me' for your own). Returns the duck added, or null (full, a duplicate, too many from one person or too fast).
  add(msg, fromId) {
    const m = clean(msg); if (!m || m.op !== 'add' || this.has(m.id)) return null;
    const t = this.now(); if (this.list.length >= MAX_DUCKS) return null;
    if (this.list.filter(d => d.owner === fromId).length >= PER_PERSON) return null;
    // the id must belong to its sender, so nobody can replace someone else's duck by guessing its id
    if (!m.id.startsWith(String(fromId).slice(0, 8) + '-') && fromId !== 'me') return null;
    if (fromId !== 'me' && m.age < 1000) { const last = this.lastAdd.get(fromId) ?? -1e9; if (t - last < MIN_GAP_MS) return null; this.lastAdd.set(fromId, t); }
    const d = { id: m.id, owner: fromId, seed: m.seed, born: t - m.age, sq: 0 }; this.list.push(d); return d;
  }
  squeak(id, until) { const d = this.list.find(x => x.id === id); if (d) d.sq = until; return !!d; }
  // only the owner can take a duck out
  remove(id, fromId) { const k = this.list.findIndex(d => d.id === id && d.owner === fromId); if (k < 0) return false; this.list.splice(k, 1); return true; }
  dropOwner(fromId) { const n = this.list.length; this.list = this.list.filter(d => d.owner !== fromId); return n - this.list.length; }
  expire() { const t = this.now(); const n = this.list.length; this.list = this.list.filter(d => t - d.born < LIFE_MS); return n - this.list.length; }
  mine(ownerId) { return this.list.filter(d => d.owner === ownerId); }
  at(d, pool) { return position(d.seed, this.now() - d.born, pool); }
}
const api = { MAX_DUCKS, PER_PERSON, LIFE_MS, fold, position, clean, Flock };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DuckSync = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
