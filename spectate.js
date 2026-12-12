// Spectator mode for the two-player games (owner, 2026-11-05 playtest). A spectator is not part of the match: the players do not wait for them,
// they hold no slot, and nothing they send is ever read as a move or a score. The only things that flow are
//   spectator -> player:  'watch' / 'unwatch'
//   player -> spectator:  'snap' (the match so far, sent once on 'watch'), 'ev' (that player's own score, finish or move) and 'end'
// and a spectator accepts 'snap' / 'ev' / 'end' only from the two players of the match it asked to watch. The games themselves are
// deterministic races or turn-by-turn, so what a spectator needs is each player's score and result (and the board for Latte Drop).
(function (root) {
'use strict';
const GAMES = ['latte', 'flappy', 'beat', 'ddr', 'duck', 'pinball', 'comet'], KINDS = ['watch', 'unwatch', 'snap', 'ev', 'end'], MAX_SPECTATORS = 6;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, MID = /^[a-z0-9]{1,16}$/;
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || 0)), str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').slice(0, n);
const COLS = 7, ROWS = 6;
// What a message may contain; anything else is dropped. null when it is not a spectate message at all.
function clean(p) {
  if (!p || typeof p !== 'object' || !KINDS.includes(p.k) || !GAMES.includes(p.game) || !MID.test(String(p.mid))) return null;
  const out = { k: p.k, game: p.game, mid: String(p.mid) };
  if (p.k === 'snap') {
    const players = (Array.isArray(p.players) ? p.players : []).slice(0, 2).filter(x => x && UUID.test(String(x.id))).map(x => ({ id: String(x.id), name: str(x.name, 40) || 'Someone' }));
    if (players.length !== 2 || players[0].id === players[1].id) return null;
    out.players = players; out.first = UUID.test(String(p.first)) ? String(p.first) : '';
    out.scores = {}; for (const pl of players) out.scores[pl.id] = int(p.scores && p.scores[pl.id], 0, 1e6);
    out.done = (Array.isArray(p.done) ? p.done : []).filter(id => players.some(x => x.id === id));
    out.moves = (Array.isArray(p.moves) ? p.moves : []).slice(0, COLS * ROWS).filter(m => m && players.some(x => x.id === m.by)).map(m => ({ by: String(m.by), col: int(m.col, 0, COLS - 1) }));
  } else if (p.k === 'ev') {
    if (!['score', 'done', 'move', 'next'].includes(p.what)) return null;
    out.what = p.what; out.v = p.what === 'move' ? int(p.v, 0, COLS - 1) : int(p.v, 0, 1e6);
  } else if (p.k === 'end') out.why = p.why === 'left' ? 'left' : 'done';
  return out;
}
// Connect-four board from the moves so far: board[row][col] holds the mover's id, row 0 at the top.
function board(moves) {
  const b = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  for (const m of moves) { for (let r = ROWS - 1; r >= 0; r--) if (!b[r][m.col]) { b[r][m.col] = m.by; break; } }
  return b;
}
function winner(b) {
  const at = (r, c) => (r >= 0 && c >= 0 && r < ROWS && c < COLS ? b[r][c] : null);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const who = at(r, c); if (!who) continue;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) if ([1, 2, 3].every(k => at(r + dr * k, c + dc * k) === who)) return who; }
  return null;
}
// A spectator's view of one match. players are the two ids it asked to watch; messages from anyone else are ignored.
class Watch {
  constructor(mid, game, players) { this.mid = mid; this.game = game; this.players = players.map(x => ({ id: x.id, name: x.name, score: 0, done: false })); this.first = ''; this.moves = []; this.ended = false; this.why = ''; this.synced = false; }
  who(id) { return this.players.find(p => p.id === id); }
  apply(msg, fromId) {
    const m = clean(msg); if (!m || m.mid !== this.mid || m.game !== this.game || !this.who(fromId)) return false;
    if (m.k === 'snap') { for (const p of m.players) { const q = this.who(p.id); if (!q) return false; } // the same two players
      for (const p of this.players) { p.score = Math.max(p.score, m.scores[p.id] || 0); p.done = p.done || m.done.includes(p.id); }
      if (this.moves.length < m.moves.length) this.moves = m.moves; if (m.first) this.first = m.first; this.synced = true; return true; }
    if (m.k === 'ev') { const p = this.who(fromId); // a player reports only their own play
      if (m.what === 'score') p.score = Math.max(p.score, m.v); else if (m.what === 'done') { p.done = true; p.score = Math.max(p.score, m.v); }
      else if (m.what === 'move' && this.game === 'latte' && !this.finished()) this.moves.push({ by: fromId, col: m.v });
      return true; }
    if (m.k === 'end') { this.ended = true; this.why = m.why; return true; }
    return false;
  }
  finished() { return this.game === 'latte' ? !!winner(board(this.moves)) || this.moves.length >= COLS * ROWS : this.players.every(p => p.done); }
  // {text, winnerId}: where the match stands
  result() {
    if (this.game === 'latte') { const w = winner(board(this.moves)); if (w) return { text: `${this.who(w).name} won`, winnerId: w }; if (this.moves.length >= COLS * ROWS) return { text: 'A draw', winnerId: null }; }
    else if (this.finished()) { const [a, b] = this.players; return a.score === b.score ? { text: 'A draw', winnerId: null } : { text: `${(a.score > b.score ? a : b).name} won`, winnerId: (a.score > b.score ? a : b).id }; }
    if (this.ended) return { text: this.why === 'left' ? 'A player left. The match is over.' : 'The match is over.', winnerId: null };
    return { text: 'Live', winnerId: null };
  }
}
const api = { GAMES, KINDS, MAX_SPECTATORS, COLS, ROWS, clean, board, winner, Watch };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BlipSpectate = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
