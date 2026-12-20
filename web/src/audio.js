// Little sounds, all made in code with the Web Audio API (nothing to download).
//   hum(level)  the faint buzz of old fluorescent tubes, 0 to switch it off
//   sting()     a short synth arpeggio when a keystone appears
//   chime()     a two-note lift chime when you change world
// Browsers only allow sound after a tap or click, so unlock() is called from Play,
// and again on any later tap in case the phone paused the sound (a call, or
// switching apps). On iPhone the game asks to be treated as playback, so the
// silent switch doesn't mute it: use Sound off on the title screen instead.
let ac = null, master = null, humGain = null;
let muted = false;

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.05);
}
export const isMuted = () => muted;

function wake() {
  if (ac && ac.state !== 'running') ac.resume?.().catch(() => {});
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  master = ac.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ac.destination);
  // The hum: mains buzz at twice 50 Hz with its harmonics, and a slow wobble so
  // it never sounds like a test tone. Phone speakers can't play 100 Hz, so the
  // buzzy upper harmonics carry it there.
  humGain = ac.createGain();
  humGain.gain.value = 0;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2600;
  humGain.connect(lp); lp.connect(master);
  for (const [f, type, g] of [[100, 'sawtooth', 0.5], [200, 'sine', 0.35], [301, 'sine', 0.12], [600, 'sine', 0.1], [1200, 'sine', 0.05]]) {
    const o = ac.createOscillator();
    o.type = type; o.frequency.value = f;
    const og = ac.createGain(); og.gain.value = g;
    o.connect(og); og.connect(humGain); o.start();
  }
  const wob = ac.createOscillator(), wg = ac.createGain();
  wob.frequency.value = 0.23; wg.gain.value = 0.004;
  wob.connect(wg); wg.connect(humGain.gain); wob.start();
}

let humLevel = 0;
export function hum(level) {
  humLevel = level;
  if (humGain) humGain.gain.setTargetAtTime(level * 0.03, ac.currentTime, 0.6);
}
// A tube catching for a moment: the hum dips and comes back.
export function flutter() {
  if (!humGain || !humLevel) return;
  const t = ac.currentTime, g = humGain.gain;
  g.cancelScheduledValues(t);
  g.setValueAtTime(humLevel * 0.03, t);
  g.linearRampToValueAtTime(humLevel * 0.004, t + 0.04);
  g.linearRampToValueAtTime(humLevel * 0.03, t + 0.12);
  g.linearRampToValueAtTime(humLevel * 0.03, t + 0.3);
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
