// Everything drawn in HTML on top of the 3D view: HUD, prompts, toasts,
// dialogue, lesson cards and floating labels.
import * as THREE from 'three';
import { LESSONS } from './lessons.js';

// How much of the estate is refined: keystones earned out of every keystone in the game so far.
const TOTAL = Object.keys(LESSONS).length;
export const refined = (state) => Math.round(state.keystones.size / TOTAL * 100);

const $ = (id) => document.getElementById(id);
let busy = false;
export const isBusy = () => busy;
// While a dialogue or card is open, hide the touch controls so they can't cover its buttons.
// Closing one waits a moment before letting go, so the same tap can't also walk or use something;
// if another opens in that moment, the wait is called off and the screen stays busy.
let letGo = 0;
function setBusy(b) { clearTimeout(letGo); busy = b; document.body.classList.toggle('busy', b); }

// ── HUD ──
export function hud(state, world) {
  $('hud-keys').textContent = state.keystones.size;
  $('hud-debt').textContent = state.techDebt;
  $('hud-refined').textContent = `${refined(state)}%`;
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
  const go = document.createElement('span'); go.className = 'go'; go.textContent = 'Levels'; $('where').append(go);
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
      letGo = setTimeout(() => setBusy(false), 50);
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
      letGo = setTimeout(() => setBusy(false), 50);
      resolve();
    };
    const onKey = (e) => { if (e.code === 'Enter' || e.code === 'Escape') close(); };
    $('card-ok').onclick = close;
    addEventListener('keydown', onKey);
    setTimeout(() => $('card-ok').focus(), 50);
  });
}

// ── Level select ──
// levels: [{ id, chapter, name, got, of }]. Resolves with the chosen id, or null if it was closed.
export function pickLevel(levels, here) {
  setBusy(true);
  const list = $('levels-list');
  list.innerHTML = '';
  return new Promise((resolve) => {
    const finish = (id) => {
      $('levels').classList.add('hidden');
      removeEventListener('keydown', onKey);
      $('levels-close').onclick = null;
      document.activeElement?.blur();        // or Space would press the button again instead of jumping
      letGo = setTimeout(() => setBusy(false), 50);
      resolve(id);
    };
    const onKey = (e) => { if (e.code === 'Escape') finish(null); };
    for (const l of levels) {
      const b = document.createElement('button');
      const ch = document.createElement('small'), name = document.createElement('b'), got = document.createElement('span');
      ch.textContent = l.id === here ? `${l.chapter} · you're here` : l.chapter;
      name.textContent = l.name;
      got.textContent = `◆ ${l.got} of ${l.of}`;
      got.setAttribute('aria-label', `${l.got} of ${l.of} keystones`);
      got.className = `got${l.got === l.of ? ' all' : ''}`;
      b.className = l.id === here ? 'here' : '';
      b.append(ch, name, got);
      b.onclick = () => finish(l.id);
      list.append(b);
    }
    $('levels-close').onclick = () => finish(null);
    addEventListener('keydown', onKey);
    $('levels').classList.remove('hidden');
    list.querySelector('.here')?.scrollIntoView({ block: 'nearest' });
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

// Labels are placed nearest first. One that would cover a label already
// placed is hidden, so a busy scene shows a few readable labels instead of a
// pile. Far labels shrink and fade. Labels you've asked for (the Lens ones)
// win over ordinary signs.
const v = new THREE.Vector3();
const placed = [];
const shown = [];
export function updateLabels(camera) {
  const w = innerWidth, h = innerHeight;
  shown.length = 0;
  for (const l of labels) {
    v.copy(l.pos);
    l.dist = v.distanceTo(camera.position);
    v.project(camera);
    const vis = l.show && v.z < 1 && l.dist < l.maxDist && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
    if (!vis) { if (l.on !== false) { l.el.style.display = 'none'; l.on = false; } continue; }
    l.sx = (v.x + 1) / 2 * w; l.sy = (1 - v.y) / 2 * h;
    shown.push(l);
  }
  const lens = (l) => (l.el.classList.contains('lens') ? 0 : 1);
  shown.sort((a, b) => lens(a) - lens(b) || a.dist - b.dist);
  placed.length = 0;
  for (const l of shown) {
    if (l.on !== true) { l.el.style.display = ''; l.on = true; }
    if (l._mh !== l._h || !l.w) { l.w = l.el.offsetWidth; l.ht = l.el.offsetHeight; l._mh = l._h; }
    const k = Math.max(0.82, Math.min(1, 1.15 - l.dist / 40));
    const bw = l.w * k / 2 + 3, bh = l.ht * k + 3;
    const r = { x0: l.sx - bw, x1: l.sx + bw, y0: l.sy - bh, y1: l.sy };
    const hit = placed.some((p) => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0);
    if (hit) { l.el.style.opacity = '0'; continue; }
    placed.push(r);
    const fade = Math.min(1, (l.maxDist - l.dist) / (l.maxDist * 0.25));
    l.el.style.opacity = fade.toFixed(2);
    l.el.style.transform = `translate(${l.sx.toFixed(1)}px, ${l.sy.toFixed(1)}px) translate(-50%, -100%) scale(${k.toFixed(2)})`;
  }
}
