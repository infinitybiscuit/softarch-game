// Little sounds, all made in code with the Web Audio API (nothing to download).
//   music(world) a quiet lo-fi backing track, a little different in each world
//   flutter()    a tape wobble in the music, when a fluorescent tube catches
//   sting()      a short synth arpeggio when a keystone appears
//   chime()      a two-note lift chime when you change world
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
// Four chords, one bar each, at an easy tempo: soft electric-piano chords
// through a slightly wobbly low-pass (like an old tape), a round bass, brushed
// drums, a few lazy melody notes, and the crackle of a worn record. Each world
// has its own chords, tempo and colour. Notes are MIDI numbers (60 = middle C).
const MOODS = {
  hub: { bpm: 72, wob: 6, bright: 1500, drums: 1, mel: 0.22,
    chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64], [55, 59, 60, 64], [52, 57, 59, 62]], bass: [45, 41, 48, 40] },
  observatory: { bpm: 66, wob: 4, bright: 2200, drums: 0.6, mel: 0.3,
    chords: [[54, 57, 61, 64], [54, 57, 59, 62], [55, 59, 62, 66], [57, 59, 62, 66]], bass: [38, 47, 43, 45] },
  caverns: { bpm: 68, wob: 7, bright: 1100, drums: 0.9, mel: 0.18,
    chords: [[55, 59, 62, 66], [55, 59, 60, 64], [55, 57, 60, 64], [54, 57, 59, 63]], bass: [40, 36, 45, 47] },
  bazaar: { bpm: 80, wob: 5, bright: 1800, drums: 1.1, mel: 0.26, swing: 0.62,
    chords: [[57, 60, 64, 65], [57, 60, 62, 65], [55, 58, 62, 65], [55, 58, 60, 64]], bass: [41, 38, 43, 48] },
  backrooms: { bpm: 64, wob: 14, bright: 1200, drums: 0.7, mel: 0.16,
    chords: [[53, 57, 61, 62], [53, 57, 58, 62], [55, 58, 62, 64], [55, 57, 61, 58]], bass: [38, 46, 43, 45] },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

let bus = null, keysBus = null, keysLP = null, wow = null;
let mood = null, moodName = null, step = 0, nextT = 0, timer = 0;

function setupMusic() {
  bus = ac.createGain(); bus.gain.value = 0; bus.connect(master);
  // Keys go through a low-pass, and their pitch wobbles a touch, like tape.
  keysLP = ac.createBiquadFilter(); keysLP.type = 'lowpass'; keysLP.frequency.value = 1500; keysLP.Q.value = 0.4;
  keysBus = ac.createGain(); keysBus.gain.value = 0.55;
  keysBus.connect(keysLP); keysLP.connect(bus);
  wow = ac.createGain(); wow.gain.value = 6;   // cents of wobble
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.4;
  lfo.connect(wow); lfo.start();
  // Record crackle: a looped couple of seconds of sparse clicks and faint hiss.
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const c = buf.getChannelData(0);
  for (let i = 0; i < c.length; i++) c[i] = (Math.random() < 0.0006 ? Math.random() * 2 - 1 : 0) + (Math.random() * 2 - 1) * 0.004;
  const crackle = ac.createBufferSource(); crackle.buffer = buf; crackle.loop = true;
  const cf = ac.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 3000; cf.Q.value = 0.5;
  const cg = ac.createGain(); cg.gain.value = 0.18;
  crackle.connect(cf); cf.connect(cg); cg.connect(bus); crackle.start();
  if (moodName) music(moodName, true);
}

// Fade the music over to a world's mood (or out, for a world with none).
export function music(name, force = false) {
  if (name === moodName && !force) return;
  moodName = name;
  mood = MOODS[name] || null;
  if (!bus) return;
  const t = ac.currentTime;
  bus.gain.setTargetAtTime(mood ? 1.2 : 0, t, mood ? 1.2 : 0.4);
  if (!mood) return;
  keysLP.frequency.setTargetAtTime(mood.bright, t, 0.5);
  wow.gain.setTargetAtTime(mood.wob, t, 0.5);
  step = 0;
  nextT = t + 0.3;
  if (!timer) timer = setInterval(tick, 60);
}

// Schedule a little ahead of time, one swung eighth note at a time.
function tick() {
  if (!mood || ac.state !== 'running') return;
  if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.3) {
    const beat = 60 / mood.bpm, swing = mood.swing || 0.58;
    if (!muted) play(step, nextT, beat);
    nextT += (step % 2 === 0 ? swing : 1 - swing) * beat;
    step++;
  }
}

function play(s, t, beat) {
  const m = mood;
  const bar = Math.floor(s / 8), e = s % 8, ci = bar % 4;
  const chord = m.chords[ci];
  // Keys: a soft strummed chord on the one, and a lighter stab now and then.
  if (e === 0) chord.forEach((n, i) => keys(n, t + i * 0.025, beat * 3.6, 0.07));
  if (e === 3 && bar % 2 === 1) chord.slice(1).forEach((n, i) => keys(n, t + i * 0.02, beat * 1.2, 0.035));
  // Bass on the one and the "and" of three.
  if (e === 0) bass(m.bass[ci], t, beat * 1.8);
  if (e === 5) bass(m.bass[ci] + (bar % 2 ? 7 : 0), t, beat * 1.2);
  // Drums: kick, a brushed snare and quiet hats. They drop out for the last bar of every sixteen.
  if (bar % 16 !== 15) {
    if (e === 0 || e === 5) kick(t, m.drums);
    if (e === 2 || e === 6) snare(t, m.drums);
    hat(t, (e % 2 ? 0.5 : 1) * m.drums);
  }
  // Melody: now and then a note from the chord, an octave up.
  if (Math.random() < m.mel) {
    const n = chord[Math.floor(Math.random() * chord.length)] + 12;
    lead(n, t, beat * (Math.random() < 0.5 ? 1 : 2));
  }
  // Every eighth bar, a tidy little machine arpeggio closes the phrase.
  if (bar % 8 === 7 && e >= 4) lead(chord[(e - 4) % chord.length] + 24, t, beat * 0.4, 'square', 0.016);
}

function env(g, t, peak, len, attack = 0.01) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
}

function tone(n, t, len, type, vol, out, attack, wobble) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = n;
  if (wobble) { wow.connect(o.detune); o.onended = () => wow.disconnect(o.detune); }
  env(g, t, vol, len, attack);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + len + 0.05);
}

function keys(n, t, len, vol) {
  tone(hz(n), t, len, 'triangle', vol, keysBus, 0.015, true);
  tone(hz(n) * 2, t, len * 0.6, 'sine', vol * 0.25, keysBus, 0.015, true);
}

// A round low note, plus its octave so phone speakers can carry it.
function bass(n, t, len) {
  tone(hz(n), t, len, 'sine', 0.16, bus, 0.02, false);
  tone(hz(n) * 2, t, len, 'triangle', 0.05, bus, 0.02, false);
}

function kick(t, k) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.14);
  env(g, t, 0.22 * k, 0.28, 0.003);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + 0.3);
}

function noiseHit(t, type, freq, vol, len) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise;
  f.type = type; f.frequency.value = freq; f.Q.value = 0.7;
  env(g, t, vol, len, 0.004);
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
const snare = (t, k) => noiseHit(t, 'bandpass', 1700, 0.09 * k, 0.2);
const hat = (t, k) => noiseHit(t, 'highpass', 7500, 0.025 * k, 0.05);

const lead = (n, t, len, type = 'sine', vol = 0.035) => tone(hz(n), t, len, type, vol, keysBus, 0.02, true);

// A tube catching: the music sags and wobbles for a moment, like a stretched tape.
export function flutter() {
  if (!bus || !mood || muted) return;
  const t = ac.currentTime;
  keysLP.frequency.cancelScheduledValues(t);
  keysLP.frequency.setValueAtTime(mood.bright, t);
  keysLP.frequency.linearRampToValueAtTime(mood.bright * 0.4, t + 0.15);
  keysLP.frequency.linearRampToValueAtTime(mood.bright, t + 0.8);
  wow.gain.cancelScheduledValues(t);
  wow.gain.setValueAtTime(mood.wob * 5, t);
  wow.gain.linearRampToValueAtTime(mood.wob, t + 0.9);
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
