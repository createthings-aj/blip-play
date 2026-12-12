// Shared Club playback timing (owner, 2026-11-05 playtest, "Club music"). The person running The Club sends the song, the queue and how far
// into the song it is. Earlier versions sent the song's start as a wall-clock time, so a listener whose computer clock was a few seconds off
// heard the song a few seconds off. Now the position travels as "ms into the song when sent" and each listener lays it on their own
// monotonic clock, so only the (small) delivery delay is left; old builds that send only startedAt are still understood. The runner also
// repeats its state every HEARTBEAT_MS, so a listener who missed a change, joined late or lost the connection catches up on its own.
(function (root) {
'use strict';
const HEARTBEAT_MS = 10000, ADOPT_MS = 2000, RESEEK_MS = 5000, MAX_POS = 12 * 60 * 1000;
// In-place re-sync (owner, 2026-11-06, "i want the music sync"): the clock above can be right while the PLAYER is not (it buffered, stalled or was paused for a
// while), so every DRIFT_CHECK_MS the listener compares where its player actually is with where the song should be and seeks the player back.
const DRIFT_CHECK_MS = 2000, DRIFT_OK_MS = 400, DRIFT_JUMP_MS = 3000, DRIFT_GRACE_MS = 2500, SEEK_LEAD_MS = 250, END_GUARD_MS = 1500;
// Where the song's start sits on the listener's own performance.now() clock.
function startFor(msg, perfNow, wallNow) {
  const pos = Number(msg && msg.pos);
  if (msg && msg.pos != null && Number.isFinite(pos) && pos >= 0 && pos <= MAX_POS) return perfNow - pos;
  const at = Number(msg && msg.startedAt);
  return Number.isFinite(at) ? perfNow - (wallNow - at) : perfNow;
}
// What to do with a repeat of state for the song already playing: nothing, adopt the runner's timing, or re-seek the player as well.
function correction(currentStart, newStart) {
  const d = Math.abs(newStart - currentStart);
  return d >= RESEEK_MS ? 'reseek' : d >= ADOPT_MS ? 'adopt' : 'keep';
}
// What to do about the player's position. Small drift (0.4 s to 3 s) must be seen twice in a row before it is corrected (one slow reading is not drift);
// a big one (3 s or more) is corrected at once. Nothing happens while the player is not playing, with no reading, just after a seek (it needs time to
// settle), or near the song's end. The seek aims a little ahead (SEEK_LEAD_MS) because the seek itself takes a moment.
// in: { wantMs, haveMs, playing, now, lastSeekAt, strikes, durMs }   out: { act: 'none' | 'wait' | 'seek', toMs, big, strikes }
function driftAction(s) {
  const none = { act: 'none', strikes: 0 };
  if (!s || !s.playing || !Number.isFinite(s.haveMs) || !Number.isFinite(s.wantMs) || s.wantMs < 0) return none;
  if (s.lastSeekAt != null && s.now - s.lastSeekAt < DRIFT_GRACE_MS) return none;
  if (Number.isFinite(s.durMs) && s.durMs > 0 && s.wantMs > s.durMs - END_GUARD_MS) return none;
  const drift = s.haveMs - s.wantMs, abs = Math.abs(drift);
  if (abs < DRIFT_OK_MS) return none;
  const big = abs >= DRIFT_JUMP_MS, strikes = (s.strikes || 0) + 1;
  if (!big && strikes < 2) return { act: 'wait', strikes };
  let toMs = s.wantMs + SEEK_LEAD_MS;
  if (Number.isFinite(s.durMs) && s.durMs > 0) toMs = Math.min(toMs, s.durMs - END_GUARD_MS);
  return { act: 'seek', toMs: Math.max(0, Math.round(toMs)), big, strikes: 0 };
}
// The Club's default tracks (owner, 2026-11-06): when nobody has queued anything, everyone in The Club hears these YouTube videos, one after the other, back to
// the start when the list ends. (The first mix link the owner tried, GEpPESk5bxI, has embedding turned off, so YouTube refuses to play it inside Blip.)
// Each default is a track whose id carries its running number ("mix3-123456"), so every listener works out which video it is from the id alone and nothing
// else has to travel. A song someone queues cuts in over it (world.js cutIn) and the defaults carry on with the next one afterwards.
const MIXES = [
  { id: 'E5i8DPSdD9M', at: 0, title: 'NAPALM (FT. ORNO) [OFFICIAL MUSIC VIDEO]', artist: 'PURJ' },
  { id: 'Z3SJdE9HUH8', at: 0, title: 'TELL THEM [OFFICIAL MUSIC VIDEO]', artist: 'PURJ' },
], MIX_SEG_MS = 600000;      // a track on the wire is capped at 10 minutes
const mixOf = tr => !!tr && !!tr.src && tr.src.kind === 'youtube' && /^mix\d+-/.test(String(tr.id || '')) ? MIXES.find(m => m.id === tr.src.id) || null : null;
const isMix = tr => !!mixOf(tr);
// Seconds into the YouTube video where this track starts (0 for any other track).
const mixAt = tr => { const m = mixOf(tr); return m ? m.at : 0; };
// Default number n: the video it plays (they alternate).
const mixFor = n => MIXES[((Number(n) || 0) % MIXES.length + MIXES.length) % MIXES.length];
// How long this track plays: what is left of the video once YouTube has said how long it is, never more than 10 minutes.
const mixPieceMs = (tr, videoMs) => { if (!(videoMs > 0)) return MIX_SEG_MS; return Math.max(10000, Math.min(MIX_SEG_MS, Math.round(videoMs - mixAt(tr) * 1000 + 1500))); };
// What may be shared to the room (owner, 2026-11-06: "just show youtube and soundcloud, keep it simple"). Only these two play in time for everyone, because
// Blip can move their players; Spotify and Apple Music's players can't be moved, so they say so and ask for a YouTube or SoundCloud link instead.
const YT_LINK = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
const SC_LINK = /^https?:\/\/(?:www\.|m\.)?soundcloud\.com\/[A-Za-z0-9_-]{1,100}\/(?:sets\/)?[A-Za-z0-9_-]{1,200}/;
const SHARE_HINT = 'Paste a YouTube or SoundCloud link.';
function linkVerdict(raw) {
  const url = String(raw || '').trim();
  if (!url) return { ok: false, msg: '' };
  if (YT_LINK.test(url)) return { ok: true, kind: 'youtube' };
  if (SC_LINK.test(url)) return { ok: true, kind: 'soundcloud' };
  if (/^https?:\/\/(?:[a-z0-9-]+\.)*spotify\.com\//i.test(url) || /^spotify:/i.test(url)) return { ok: false, msg: 'Spotify can’t play in time for everyone. Paste a YouTube or SoundCloud link of the song instead.' };
  if (/^https?:\/\/(?:[a-z0-9-]+\.)*(?:music\.apple|itunes\.apple)\.com\//i.test(url) || /^https?:\/\/(?:[a-z0-9-]+\.)*apple\.com\/.*\/(?:album|song|playlist)\//i.test(url)) return { ok: false, msg: 'Apple Music can’t play in time for everyone. Paste a YouTube or SoundCloud link of the song instead.' };
  return { ok: false, msg: SHARE_HINT };
}
// The Club's wall screens (Milkdrop): every listener shows the SAME preset at the same moment. The song's own clock is cut into 30-second slots
// and the preset for a slot is a fixed function of the track id and the slot number, so nothing has to travel and nobody's own random timer is used.
const SCREEN_SLOT_MS = 30000;
const screenSlot = posMs => Math.max(0, Math.floor((Number(posMs) || 0) / SCREEN_SLOT_MS));
const screenPreset = (trackId, slot, n) => { n = Math.floor(Number(n)); if (!(n > 0)) return 0; let h = 2166136261; for (const ch of String(trackId) + ':' + Math.floor(Number(slot) || 0)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
// The runner repeats its state only while someone else is in The Club.
const heartbeatDue = (lastAt, now, others) => !!others && now - lastAt >= HEARTBEAT_MS;
const api = { HEARTBEAT_MS, ADOPT_MS, RESEEK_MS, DRIFT_CHECK_MS, DRIFT_OK_MS, DRIFT_JUMP_MS, DRIFT_GRACE_MS, SEEK_LEAD_MS, startFor, correction, heartbeatDue, driftAction, MIXES, MIX_SEG_MS, isMix, mixAt, mixFor, mixPieceMs, SHARE_HINT, linkVerdict, SCREEN_SLOT_MS, screenSlot, screenPreset };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ClubSync = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
