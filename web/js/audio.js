// Retro sound effects and a looping tune, made live with the Web Audio API.
// No audio files, nothing to license.
//
//   audio.unlock()        call from a tap or key press (browsers require it)
//   audio.sfx('coin')     play an effect: see SFX below, add your own
//   audio.music(true)     start or stop the tune (TUNE below)
//   audio.setOn(false)    mute everything (saved between visits)
import { load, save } from './storage.js';

let ctx = null;
let master = null;
let on = load('sound', true);
let musicWanted = false;
let musicTimer = 0;
let keepAlive = null;

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = on ? 0.5 : 0;
  master.connect(ctx.destination);
  return true;
}

// iPhones treat Web Audio as a ringer sound, so it is silent when the phone's
// silent switch is on. Playing a silent <audio> loop from a tap moves the page
// into "media playback" mode, which is heard even on silent.
function silentWav() {
  const n = 800;
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const str = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, n, true);
  b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}

export function unlock() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* unsupported */ }
  if (!init()) return;
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  if (!keepAlive && typeof Audio !== 'undefined') {
    keepAlive = new Audio(silentWav());
    keepAlive.loop = true;
    keepAlive.setAttribute('playsinline', '');
  }
  if (keepAlive?.paused && !document.hidden) keepAlive.play().catch(() => {});
  if (musicWanted && !musicTimer) startMusic();
}

// Pause sound while the tab or app is in the background.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { keepAlive?.pause(); ctx.suspend().catch(() => {}); }
  else ctx.resume().catch(() => {});
});

export const isOn = () => on;
export function setOn(v) {
  on = v;
  save('sound', v);
  if (master) master.gain.value = v ? 0.5 : 0;
}

// One beep: wave is 'square', 'triangle', 'sawtooth' or 'sine'.
function tone({ wave = 'square', f = 440, f2 = null, t = 0, dur = 0.1, vol = 0.2 }) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const at = ctx.currentTime + t;
  o.type = wave;
  o.frequency.setValueAtTime(f, at);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + dur);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(g).connect(master);
  o.start(at); o.stop(at + dur + 0.02);
}

function noise({ t = 0, dur = 0.2, vol = 0.3 }) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = vol;
  s.buffer = buf; s.connect(g).connect(master);
  s.start(ctx.currentTime + t);
}

// Add new effects here. Keep them short (under half a second).
const SFX = {
  coin: () => { tone({ f: 988, dur: 0.06, vol: 0.15 }); tone({ f: 1319, t: 0.06, dur: 0.12, vol: 0.15 }); },
  jump: () => tone({ f: 300, f2: 700, dur: 0.15, vol: 0.15 }),
  hit: () => { noise({ dur: 0.25, vol: 0.35 }); tone({ wave: 'triangle', f: 160, f2: 50, dur: 0.25, vol: 0.4 }); },
  start: () => [523, 659, 784, 1047].forEach((f, i) => tone({ f, t: i * 0.07, dur: 0.1, vol: 0.12 })),
  over: () => [392, 330, 262, 196].forEach((f, i) => tone({ wave: 'triangle', f, t: i * 0.14, dur: 0.18, vol: 0.3 })),
  click: () => tone({ f: 600, dur: 0.03, vol: 0.1 }),
  // A sparkly run of high notes for golden things.
  gold: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, t: i * 0.05, dur: 0.1, vol: 0.12 })),
  // A rising "whoop" when you grab a shield, and a pop when it blocks a hit.
  shield: () => tone({ wave: 'sine', f: 400, f2: 1200, dur: 0.25, vol: 0.25 }),
  pop: () => { noise({ dur: 0.08, vol: 0.25 }); tone({ wave: 'sine', f: 900, f2: 300, dur: 0.12, vol: 0.2 }); },
  // The referee's whistle: two quick high blasts (a level up in the football theme).
  whistle: () => { tone({ wave: 'sine', f: 2600, f2: 2500, dur: 0.15, vol: 0.2 }); tone({ wave: 'sine', f: 2600, f2: 2400, t: 0.2, dur: 0.35, vol: 0.2 }); },
  // Kong's roar: a low growl that slides down (a level up in the Kong theme).
  roar: () => { noise({ dur: 0.5, vol: 0.3 }); tone({ wave: 'sawtooth', f: 140, f2: 60, dur: 0.5, vol: 0.3 }); },
};

export function sfx(name) {
  if (!ctx || !on || ctx.state !== 'running' || !SFX[name]) return;
  SFX[name]();
}

// An original tune: [note, length in beats]. null is a rest. Change freely.
const TUNE = {
  bpm: 132,
  lead: [['E5', 1], ['G5', 1], ['A5', 2], ['G5', 1], ['E5', 1], ['D5', 2], ['C5', 1], ['D5', 1], ['E5', 1], ['G5', 1], ['E5', 2], [null, 2]],
  bass: [['C3', 2], ['C3', 2], ['F3', 2], ['F3', 2], ['A2', 2], ['A2', 2], ['G2', 2], ['G2', 2]],
};
const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(name) {
  const m = name.match(/^([A-G])(#|b)?(\d)$/);
  const semi = NOTES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((semi - 69) / 12);
}
function scheduleLoop() {
  const beat = 60 / TUNE.bpm;
  let len = 0;
  for (const [part, wave, vol] of [['lead', 'square', 0.06], ['bass', 'triangle', 0.18]]) {
    let t = 0;
    for (const [n, beats] of TUNE[part]) {
      if (n) tone({ wave, f: freq(n), t, dur: beats * beat * 0.9, vol });
      t += beats * beat;
    }
    len = Math.max(len, t);
  }
  return len;
}
function startMusic() {
  if (!ctx || ctx.state !== 'running') return;
  const play = () => { musicTimer = setTimeout(play, scheduleLoop() * 1000); };
  play();
}
export function music(wanted) {
  musicWanted = wanted;
  clearTimeout(musicTimer); musicTimer = 0;
  if (wanted) startMusic();
}
