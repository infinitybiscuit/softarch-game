// Little sounds, all made in code with the Web Audio API (nothing to download).
//   music(world) a quiet electro-synth backing track, a little different in each world
//   flutter()    a pitch wobble in the music, when a fluorescent tube catches
//   sting()      a short synth arpeggio when a keystone appears
//   chime()      a two-note lift chime when you change world
//   horn()       a ship's horn, some way off
// Browsers only allow sound after a tap or click, so unlock() is called from Play,
// and again on any later tap in case the phone paused the sound (a call, or
// switching apps). On iPhone the game asks to be treated as playback, so the
// silent switch doesn't mute it: use Sound off on the title screen instead.
let ac = null, master = null, noise = null;
let muted = false;

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.05);
}
export const isMuted = () => muted;

function wake() {
  if (ac && ac.state !== 'running' && !document.hidden) ac.resume?.().catch(() => {});
}

export function unlock() {
  if (ac) { wake(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older Safari */ }
  try { ac = new AC(); } catch { return; }
  // Safari only really starts a context once something plays inside the tap.
  const silent = ac.createBufferSource();
  silent.buffer = ac.createBuffer(1, 1, 22050);
  silent.connect(ac.destination);
  silent.start(0);
  wake();
  for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, wake, { passive: true });
  // No music from a background tab, to save battery.
  document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend?.(); else wake(); });
  master = ac.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setupMusic();
}

// ── The backing track ──────────────────────────────────────────
// A quiet electro-synth track, made up as it plays: warm detuned saw pads
// through a resonant filter that opens and closes each bar, a sequenced
// square-wave bass, a drum machine (kick, clap, ticking hats), a little
// arpeggio, and now and then a lead note. A trace of tape hiss underneath.
// Each world has its own chords, tempo and colour. Notes are MIDI numbers
// (60 = middle C); bassline steps are semitones above the chord's root.
const MOODS = {
  hub: { bpm: 100, bright: 1400, drums: 1, mel: 0.12, arp: [1, 3],
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64], [52, 56, 59, 62]], bass: [45, 41, 43, 40],
    line: [0, 0, 12, 0, 7, 0, 12, 10] },
  observatory: { bpm: 92, bright: 2000, drums: 0.6, mel: 0.18, arp: [0, 1, 2, 3],
    chords: [[54, 57, 61, 64], [54, 57, 59, 62], [55, 59, 62, 66], [57, 61, 64, 66]], bass: [38, 47, 43, 45],
    line: [0, 12, 0, 12, 0, 12, 7, 12] },
  caverns: { bpm: 96, bright: 1000, drums: 0.9, mel: 0.1, arp: [3],
    chords: [[55, 59, 62, 64], [55, 60, 64, 67], [57, 60, 64, 69], [54, 57, 59, 63]], bass: [40, 36, 45, 47],
    line: [0, 0, 0, 12, 0, 0, 10, 12] },
  bazaar: { bpm: 108, bright: 1700, drums: 1.1, mel: 0.14, arp: [0, 2],
    chords: [[57, 60, 64, 65], [57, 60, 62, 65], [55, 58, 62, 65], [55, 58, 60, 64]], bass: [41, 38, 43, 48],
    line: [0, 12, 7, 12, 0, 12, 10, 12] },
  backrooms: { bpm: 88, bright: 1100, drums: 0.7, mel: 0.08, arp: [1, 3], wob: 12,
    chords: [[53, 57, 61, 62], [53, 57, 58, 62], [55, 58, 62, 64], [55, 57, 61, 58]], bass: [38, 46, 43, 45],
    line: [0, 0, 1, 0, 0, 12, 0, 1] },
  // The Measures Floor: tight and machine-like, an arpeggio on every bar, the bass ticking in octaves like a counter.
  measures: { bpm: 112, bright: 2300, drums: 0.85, mel: 0.05, arp: [0, 1, 2, 3], wob: 2,
    chords: [[60, 63, 67, 70], [56, 60, 63, 67], [58, 62, 65, 68], [55, 59, 62, 65]], bass: [48, 44, 46, 43],
    line: [0, 12, 0, 12, 0, 12, 7, 12] },
  // The Departments: a little off, like the building. Minor chords that lean on a
  // flat second, a lurching bassline, and a lot of tape wobble.
  departments: { bpm: 96, bright: 1300, drums: 0.95, mel: 0.1, arp: [0, 3], wob: 16,
    chords: [[57, 60, 64, 65], [58, 62, 65, 69], [55, 58, 62, 63], [56, 59, 63, 66]], bass: [45, 46, 43, 44],
    line: [0, 0, 12, 1, 0, 7, 0, 13] },
  // The same floor once it's tidy: the same key, but the chords resolve, the wobble is gone, and it moves along briskly.
  departmentsTidy: { bpm: 104, bright: 2100, drums: 0.9, mel: 0.12, arp: [0, 1, 2, 3], wob: 2,
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 64]], bass: [45, 41, 43, 40],
    line: [0, 12, 7, 12, 0, 12, 10, 12] },
  // The Workshop: a plodding, slightly wistful tune, as if for a programme about an ordinary place of work.
  workshop: { bpm: 84, bright: 1300, drums: 0.6, mel: 0.16, arp: [3], wob: 6,
    chords: [[55, 59, 62, 67], [54, 57, 62, 66], [52, 55, 59, 64], [55, 60, 64, 67]], bass: [43, 42, 40, 36],
    line: [0, 0, 7, 0, 12, 0, 7, 0] },
  // Finished: the same tune, a little quicker and brighter.
  workshopDone: { bpm: 96, bright: 2200, drums: 0.8, mel: 0.18, arp: [1, 3], wob: 2,
    chords: [[55, 59, 62, 67], [54, 57, 62, 66], [52, 55, 59, 64], [55, 60, 64, 67]], bass: [43, 42, 40, 36],
    line: [0, 12, 7, 12, 0, 12, 7, 12] },
  // The Ferry Terminal: slow and wide, a long swell under it, and not much you can see.
  terminal: { bpm: 80, bright: 900, drums: 0.45, mel: 0.12, arp: [2], wob: 9,
    chords: [[50, 57, 60, 65], [48, 55, 60, 64], [46, 53, 58, 62], [48, 55, 58, 62]], bass: [38, 36, 34, 36],
    line: [0, 0, 0, 7, 0, 0, 12, 7] },
  // The fog has lifted: the same chords, opened out, and under way.
  terminalClear: { bpm: 104, bright: 2300, drums: 0.85, mel: 0.18, arp: [0, 1, 2, 3], wob: 2,
    chords: [[53, 57, 60, 64], [48, 55, 60, 64], [50, 57, 62, 65], [46, 53, 58, 62]], bass: [41, 36, 38, 34],
    line: [0, 12, 7, 12, 0, 12, 7, 14] },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

let bus = null, padBus = null, padLP = null, synthBus = null, wow = null;
let mood = null, moodName = null, step = 0, nextT = 0, timer = 0;

function setupMusic() {
  bus = ac.createGain(); bus.gain.value = 0; bus.connect(master);
  // Pads go through one resonant low-pass that sweeps open and shut each bar.
  padLP = ac.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 1400; padLP.Q.value = 5;
  padBus = ac.createGain(); padBus.gain.value = 0.5;
  padBus.connect(padLP); padLP.connect(bus);
  // Bass, arpeggio and lead share a filter too, a little brighter, with a short echo.
  const synthLP = ac.createBiquadFilter(); synthLP.type = 'lowpass'; synthLP.frequency.value = 2400; synthLP.Q.value = 2;
  synthBus = ac.createGain(); synthBus.gain.value = 0.6;
  synthBus.connect(synthLP); synthLP.connect(bus);
  const echo = ac.createDelay(1); echo.delayTime.value = 0.45;
  const fb = ac.createGain(); fb.gain.value = 0.28;
  const wet = ac.createGain(); wet.gain.value = 0.22;
  synthLP.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(bus);
  wow = ac.createGain(); wow.gain.value = 3;   // cents of slow pitch drift
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.3;
  lfo.connect(wow); lfo.start();
  // The faintest tape hiss, so silence never sounds dead.
  const hiss = ac.createBufferSource(); hiss.buffer = noise; hiss.loop = true;
  const hf = ac.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 5000; hf.Q.value = 0.4;
  const hg = ac.createGain(); hg.gain.value = 0.006;
  hiss.connect(hf); hf.connect(hg); hg.connect(bus); hiss.start();
  if (moodName) music(moodName, true);
}

// Fade the music over to a world's mood (or out, for a world with none).
export function music(name, force = false) {
  if (name === moodName && !force) return;
  moodName = name;
  mood = MOODS[name] || null;
  if (!bus) return;
  const t = ac.currentTime;
  bus.gain.setTargetAtTime(mood ? 1.1 : 0, t, mood ? 1.2 : 0.4);
  if (!mood) return;
  wow.gain.setTargetAtTime(mood.wob || 3, t, 0.5);
  step = 0;
  nextT = t + 0.3;
  if (!timer) timer = setInterval(tick, 50);
}

// Schedule a little ahead of time, one sixteenth note at a time, dead straight like a sequencer.
function tick() {
  if (!mood || ac.state !== 'running') return;
  if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.25) {
    const sixteenth = 15 / mood.bpm;
    if (!muted) play(step, nextT, sixteenth);
    nextT += sixteenth;
    step++;
  }
}

function play(s, t, six) {
  const m = mood;
  const bar = Math.floor(s / 16), e = s % 16, ci = bar % 4;
  const chord = m.chords[ci], root = m.bass[ci];
  const beat = six * 4;
  // Pads: the chord held for the bar, the filter sweeping open then closing.
  if (e === 0) {
    chord.forEach((n) => pad(n, t, beat * 3.9));
    padLP.frequency.setValueAtTime(m.bright * 0.35, t);
    padLP.frequency.linearRampToValueAtTime(m.bright, t + beat * 1.5);
    padLP.frequency.linearRampToValueAtTime(m.bright * 0.45, t + beat * 4);
  }
  // Sequenced bass on the eighths.
  if (e % 2 === 0) seqBass(root + m.line[e / 2], t, six * 1.6);
  // Drum machine. It drops out for the last bar of every sixteen.
  if (bar % 16 !== 15) {
    if (e === 0 || e === 8 || (e === 10 && bar % 2)) kick(t, m.drums);
    if (e === 4 || e === 12) clap(t, m.drums);
    if (e % 2 === 0) hat(t, (e % 4 === 2 ? 1 : 0.55) * m.drums);
  }
  // Arpeggio up and down the chord in sixteenths, on some bars of each four.
  if (m.arp.includes(ci) && bar % 8 < 6) {
    const up = [0, 1, 2, 3, 2, 1];
    arp(chord[up[e % 6]] + 12, t, six * 0.8);
  }
  // Now and then a held lead note, an octave up.
  if (e % 4 === 0 && Math.random() < m.mel) lead(chord[Math.floor(Math.random() * chord.length)] + 12, t, beat * (Math.random() < 0.5 ? 1 : 2));
}

function env(g, t, peak, len, attack = 0.01) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
}

function osc(f, type, detune, t, len, g, drift) {
  const o = ac.createOscillator();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  if (drift) { wow.connect(o.detune); o.onended = () => wow.disconnect(o.detune); }
  o.connect(g);
  o.start(t); o.stop(t + len + 0.05);
}

// Two saws a few cents apart: the classic warm, slightly chorused synth pad.
function pad(n, t, len) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.03, t + 0.25);
  g.gain.setValueAtTime(0.03, t + len - 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + len);
  g.connect(padBus);
  osc(hz(n), 'sawtooth', -7, t, len, g, true);
  osc(hz(n), 'sawtooth', 7, t, len, g, true);
}

// Short, plucky square-wave bass, plus a saw an octave up so phone speakers carry it.
function seqBass(n, t, len) {
  const g = ac.createGain();
  env(g, t, 0.09, len, 0.005);
  g.connect(synthBus);
  osc(hz(n), 'square', 0, t, len, g, false);
  const g2 = ac.createGain();
  env(g2, t, 0.025, len, 0.005);
  g2.connect(synthBus);
  osc(hz(n) * 2, 'sawtooth', 0, t, len, g2, false);
}

function arp(n, t, len) {
  const g = ac.createGain();
  env(g, t, 0.022, len, 0.003);
  g.connect(synthBus);
  osc(hz(n), 'square', 0, t, len, g, false);
}

function lead(n, t, len) {
  const g = ac.createGain();
  env(g, t, 0.03, len, 0.03);
  g.connect(synthBus);
  osc(hz(n), 'triangle', 0, t, len, g, true);
  osc(hz(n) * 2, 'sine', 4, t, len, g, true);
}

function kick(t, k) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  env(g, t, 0.26 * k, 0.25, 0.002);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + 0.3);
}

function noiseHit(t, type, freq, vol, len, q = 0.7) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise;
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  env(g, t, vol, len, 0.002);
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
// A drum-machine clap: three quick bursts and a short tail.
function clap(t, k) {
  for (const d of [0, 0.011, 0.022]) noiseHit(t + d, 'bandpass', 1300, 0.07 * k, 0.03, 1.5);
  noiseHit(t + 0.03, 'bandpass', 1300, 0.05 * k, 0.16, 1.5);
}
const hat = (t, k) => noiseHit(t, 'highpass', 8000, 0.03 * k, 0.035);

// A tube catching: the music sags and wobbles for a moment, like a stretched tape.
export function flutter() {
  if (!bus || !mood || muted) return;
  const t = ac.currentTime, w = mood.wob || 3;
  wow.gain.cancelScheduledValues(t);
  wow.gain.setValueAtTime(w * 8, t);
  wow.gain.linearRampToValueAtTime(w, t + 0.9);
}

function note(freq, at, len, { type = 'square', vol = 0.06, cutoff = 2400 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
  o.type = type; o.frequency.value = freq;
  f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, at); f.frequency.exponentialRampToValueAtTime(400, at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(f); f.connect(g); g.connect(master);
  o.start(at); o.stop(at + len + 0.05);
  return g;
}

// A tidy, mechanical little sequence on a square-wave synth, with an echo.
export function sting() {
  if (!ac || muted) return;
  const t = ac.currentTime + 0.02, step = 0.11;
  const echo = ac.createDelay(); echo.delayTime.value = step * 1.5;
  const fb = ac.createGain(); fb.gain.value = 0.3;
  echo.connect(fb); fb.connect(echo); echo.connect(master);
  [392, 523.3, 659.3, 523.3, 784, 659.3].forEach((f, i) => note(f, t + i * step, 0.16).connect(echo));
  note(196, t, step * 6, { type: 'triangle', vol: 0.05, cutoff: 900 });
  setTimeout(() => { echo.disconnect(); fb.disconnect(); }, 3000);
}

export function chime() {
  if (!ac || muted) return;
  const t = ac.currentTime + 0.02;
  note(880, t, 0.9, { type: 'sine', vol: 0.09, cutoff: 3000 });
  note(659.3, t + 0.28, 1.2, { type: 'sine', vol: 0.09, cutoff: 3000 });
}

export function horn() {
  if (!ac || muted) return;
  const t = ac.currentTime + 0.02;
  // Low enough to sound like a ship, with enough up top for a phone's speaker.
  note(110, t, 2.6, { type: 'sawtooth', vol: 0.07, cutoff: 1100 });
  note(165, t, 2.6, { type: 'sawtooth', vol: 0.05, cutoff: 1100 });
  note(221, t, 2.4, { type: 'triangle', vol: 0.05, cutoff: 1400 });
}
