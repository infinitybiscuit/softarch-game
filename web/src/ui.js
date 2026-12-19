// Everything drawn in HTML on top of the 3D view: HUD, prompts, toasts,
// dialogue, lesson cards and floating labels.
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
let busy = false;
export const isBusy = () => busy;
// While a dialogue or card is open, hide the touch controls so they can't cover its buttons.
function setBusy(b) { busy = b; document.body.classList.toggle('busy', b); }

// ── HUD ──
export function hud(state, world) {
  $('hud-keys').textContent = state.keystones.size;
  $('hud-debt').textContent = state.techDebt;
  const m = world?.metrics?.();
  $('hud-cost-row').classList.toggle('hidden', !m);
  $('hud-blast-row').classList.toggle('hidden', !m);
  if (m) {
    $('hud-cost').textContent = `${m.changeCost.toFixed(1)} (goal ≤ ${m.target})`;
    $('hud-blast').textContent = `${Math.round(m.blast * 100)}%`;
  }
  const lens = $('hud-lens');
  lens.textContent = `Lens ${state.lens ? 'on' : 'off'}${touch ? '' : ' (Q)'}`;
  lens.classList.toggle('on', state.lens);
}
export function where(title, sub) {
  $('where').innerHTML = '';
  $('where').append(title);
  if (sub) { const s = document.createElement('small'); s.textContent = sub; $('where').append(s); }
  $('where').classList.remove('hidden');
}

// ── Prompt: "E Talk · F Socket" ──
// Just says what's here and what Use will do. The buttons themselves show the options.
let lastPrompt = '';
export function prompt(text) {
  if ((text || '') === lastPrompt) return;
  lastPrompt = text || '';
  $('prompt').textContent = lastPrompt;
  $('prompt').classList.toggle('hidden', !lastPrompt);
}
const touch = document.body.classList.contains('touch') || matchMedia('(pointer: coarse)').matches;

// ── Toasts ──
export function toast(text, kind = '', ms = 3800) {
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = text;
  $('toasts').append(t);
  setTimeout(() => t.remove(), ms);
}

// ── Dialogue ──
// lines: array of strings. choices: optional array of strings for the last line.
// Resolves with the chosen index (or -1 when there were no choices).
export function dialog(who, lines, choices = null) {
  setBusy(true);
  const box = $('dialog');
  box.classList.remove('hidden');
  $('dlg-who').textContent = who;
  return new Promise((resolve) => {
    let i = 0;
    const show = () => {
      $('dlg-text').textContent = lines[i];
      const last = i === lines.length - 1;
      const wrap = $('dlg-choices');
      wrap.innerHTML = '';
      if (last && choices) {
        choices.forEach((c, n) => {
          const b = document.createElement('button');
          b.textContent = `${n + 1}. ${c}`;
          b.onclick = (e) => { e.stopPropagation(); finish(n); };
          wrap.append(b);
        });
        $('dlg-next').textContent = 'Tap an answer';
      } else {
        $('dlg-next').textContent = touch ? 'Tap to continue' : 'Tap, E or Space to continue';
      }
    };
    const next = () => {
      if (i === lines.length - 1 && choices) return;
      if (i < lines.length - 1) { i++; show(); } else finish(-1);
    };
    const onKey = (e) => {
      if (['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); next(); }
      const n = Number(e.key) - 1;
      if (choices && i === lines.length - 1 && n >= 0 && n < choices.length) finish(n);
    };
    const onClick = () => next();
    function finish(n) {
      removeEventListener('keydown', onKey);
      box.removeEventListener('click', onClick);
      box.classList.add('hidden');
      setTimeout(() => setBusy(false), 50);
      resolve(n);
    }
    addEventListener('keydown', onKey);
    box.addEventListener('click', onClick);
    show();
  });
}

// ── Lesson card, shown when a keystone is earned ──
export function lessonCard(l) {
  setBusy(true);
  $('card-tag').textContent = `◆ Keystone · ${l.chapter}`;
  $('card-title').textContent = l.name;
  $('card-body').textContent = l.body;
  $('card-twin').textContent = `Infrastructure twin: ${l.twin}`;
  $('card-code-wrap').classList.toggle('hidden', !l.code);
  $('card-code-wrap').open = false;
  $('card-code').textContent = l.code || '';
  $('card-code-note').textContent = l.codeNote || '';
  $('card').classList.remove('hidden');
  return new Promise((resolve) => {
    const close = () => {
      $('card').classList.add('hidden');
      $('card-ok').onclick = null;
      removeEventListener('keydown', onKey);
      setTimeout(() => setBusy(false), 50);
      resolve();
    };
    const onKey = (e) => { if (e.code === 'Enter' || e.code === 'Escape') close(); };
    $('card-ok').onclick = close;
    addEventListener('keydown', onKey);
    setTimeout(() => $('card-ok').focus(), 50);
  });
}

// ── Floating labels that follow 3D points ──
const labels = new Set();
export function label(html, cls = '', pos = new THREE.Vector3()) {
  const el = document.createElement('div');
  el.className = `lbl ${cls}`;
  el.innerHTML = html;
  $('labels').append(el);
  const l = { el, pos, show: true, maxDist: 40, set(h) { if (h !== this._h) { this._h = h; el.innerHTML = h; } } };
  labels.add(l);
  return l;
}
export function clearLabels() { for (const l of labels) l.el.remove(); labels.clear(); }
const v = new THREE.Vector3();
export function updateLabels(camera) {
  const w = innerWidth, h = innerHeight;
  for (const l of labels) {
    v.copy(l.pos);
    const dist = v.distanceTo(camera.position);
    v.project(camera);
    const vis = l.show && v.z < 1 && dist < l.maxDist && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
    l.el.style.display = vis ? '' : 'none';
    if (vis) l.el.style.left = `${(v.x + 1) / 2 * w}px`, l.el.style.top = `${(1 - v.y) / 2 * h}px`;
  }
}
