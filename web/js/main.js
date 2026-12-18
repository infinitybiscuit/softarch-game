// Wires everything together: screen size, the game loop, menus, sound.
// Most changes happen in game.js, themes.js and config.js instead.
import { HINT, VIEW_W, VIEW_H, START_THEME } from './config.js';
import { THEMES, THEME_ORDER } from './themes.js';
import { input, setMapper } from './input.js';
import * as audio from './audio.js';
import { load, save } from './storage.js';
import * as game from './game.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');

// The game draws into a small buffer, which is scaled up to fit the window
// with sharp pixels and letterboxing.
const buffer = document.createElement('canvas');
buffer.width = VIEW_W; buffer.height = VIEW_H;
const bctx = buffer.getContext('2d');
let fit = { scale: 1, ox: 0, oy: 0 };

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  fit = { scale, ox: (canvas.width - VIEW_W * scale) / 2, oy: (canvas.height - VIEW_H * scale) / 2, dpr };
}
addEventListener('resize', resize);
resize();
setMapper((cx, cy) => ({ x: (cx * fit.dpr - fit.ox) / fit.scale, y: (cy * fit.dpr - fit.oy) / fit.scale }));

// ── Screens ──
let state = null;          // the current play-through (null on the title screen)
let paused = false;
let themeKey = THEMES[load('theme', START_THEME)] ? load('theme', START_THEME) : THEME_ORDER[0];
let preview = { ...game.newGame(themeKey), preview: true };   // what the title screen shows behind the menu
function show(id) {
  for (const s of ['screen-title', 'screen-pause', 'screen-over']) $(s).classList.toggle('hidden', s !== id);
  $('btn-pause').classList.toggle('hidden', !(state && !paused && !state.over));
}
function refreshTitle() {
  const theme = THEMES[themeKey];
  document.title = theme.name;
  $('title-name').textContent = theme.name;
  $('title-tagline').textContent = theme.tagline;
  $('btn-theme').textContent = `🎨 Theme: ${THEME_ORDER.indexOf(themeKey) + 1} of ${THEME_ORDER.length}`;
  document.documentElement.style.setProperty('--accent', theme.accent);
  document.documentElement.style.setProperty('--accent-dark', theme.accentDark);
  $('title-hint').textContent = HINT;
  const best = load(`best-${themeKey}`, 0);
  $('title-best').textContent = best ? `Best: ${best}` : '';
  $('btn-sound').textContent = audio.isOn() ? '🔊 Sound on' : '🔇 Sound off';
}
function start() {
  audio.unlock(); audio.sfx('start'); audio.music(true);
  state = game.newGame(themeKey); paused = false; show(null);
}
function toTitle() { state = null; paused = false; audio.music(false); refreshTitle(); show('screen-title'); }
function pause(p) { if (!state || state.over) return; paused = p; show(p ? 'screen-pause' : null); }
function gameOver() {
  audio.music(false); audio.sfx('over');
  const best = Math.max(load(`best-${themeKey}`, 0), state.score);
  save(`best-${themeKey}`, best);
  $('over-score').textContent = `Score ${state.score} · Best ${best}`;
  show('screen-over');
}

$('btn-play').onclick = start;
$('btn-again').onclick = start;
$('btn-menu').onclick = toTitle;
$('btn-resume').onclick = () => { audio.unlock(); pause(false); };
$('btn-quit').onclick = toTitle;
$('btn-pause').onclick = () => pause(true);
$('btn-theme').onclick = () => {
  audio.unlock(); audio.sfx('click');
  themeKey = THEME_ORDER[(THEME_ORDER.indexOf(themeKey) + 1) % THEME_ORDER.length];
  save('theme', themeKey); preview = { ...game.newGame(themeKey), preview: true }; refreshTitle();
};
$('btn-sound').onclick = () => { audio.unlock(); audio.setOn(!audio.isOn()); audio.sfx('click'); refreshTitle(); };
addEventListener('pointerdown', () => audio.unlock());
addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused);
  if ((e.code === 'Enter' || e.code === 'Space') && !state) start();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

// ── The loop: fixed 60 updates a second, draw every frame ──
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();
function frame(now) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  if (state && !paused && !state.over) {
    while (acc >= STEP) {
      game.update(state, STEP, input);
      input.endFrame();
      acc -= STEP;
      if (state.over) break;
    }
  } else { acc = 0; input.endFrame(); }
  if (state && state.over && !state.ended) { state.ended = true; gameOver(); }

  if (state) game.draw(bctx, state);
  else { preview.t = now / 1000; game.draw(bctx, preview); }
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(buffer, fit.ox, fit.oy, VIEW_W * fit.scale, VIEW_H * fit.scale);
  requestAnimationFrame(frame);
}
refreshTitle();
show('screen-title');
requestAnimationFrame(frame);

// For automated tests and the playtest skill: window.__game.state etc.
window.__game = { get state() { return state; }, get theme() { return themeKey; }, start, pause, toTitle, game };
