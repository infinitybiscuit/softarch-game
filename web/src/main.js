// Wires everything together: renderer, camera, the game loop, saving,
// keystones, and switching between worlds.
import * as THREE from 'three';
import * as input from './input.js';
import * as ui from './ui.js';
import { Player } from './player.js';
import { LESSONS } from './lessons.js';
import { keystoneMesh } from './build.js';
import { LOW, quality, texturesReady } from './look.js';
import { createRenderer, frameStats } from './renderer.js';
import * as perf from './perf.js';
import * as audio from './audio.js';
import * as hub from './worlds/hub.js';
import * as caverns from './worlds/caverns.js';
import * as observatory from './worlds/observatory.js';
import * as bazaar from './worlds/bazaar.js';
import * as backrooms from './worlds/backrooms.js';
import * as measures from './worlds/measures.js';
import * as departments from './worlds/departments.js';
import * as workshop from './worlds/workshop.js';
import * as terminal from './worlds/terminal.js';

const WORLDS = { hub, observatory, caverns, bazaar, backrooms, measures, departments, workshop, terminal };
// The level select's list, in book order. Add each new world here. Every level can be
// played on its own: none of them needs a keystone from an earlier one.
const LEVELS = [
  ['hub', 1, 'The Old Data Centre'], ['observatory', 2, 'The Observatory'], ['caverns', 3, 'Cable Caverns'],
  ['bazaar', 4, 'The -ilities Bazaar'], ['backrooms', 5, 'The Back Rooms'], ['measures', 6, 'The Measures Floor'],
  ['departments', 7, 'The Departments'], ['workshop', 8, 'The Workshop'], ['terminal', 9, 'The Ferry Terminal'],
];
const SAVE_KEY = 'softarch-keystone-v1';

// ── Saved progress ──
function load() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; }
}
const saved = load();
export const state = {
  keystones: new Set(saved.keystones || []),
  techDebt: saved.techDebt || 0,
  flags: saved.flags || {},
  lens: false,
};
export function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ keystones: [...state.keystones], techDebt: state.techDebt, flags: state.flags }));
  } catch { /* storage blocked: progress lasts until the tab closes */ }
}

// ── Renderer, scene, camera ──
// WebGL by default; ?renderer=webgpu tries the WebGPU renderer (see renderer.js).
const view = await createRenderer();
const renderer = view.renderer;
// Pixel density adapts to the phone: start sharp, get softer if frames run slow.
const MAX_PR = Math.min(devicePixelRatio, LOW ? 1 : 2);
const HOLD = new URLSearchParams(location.search).get('fx') === 'high';   // ?fx=high never drops quality (for screenshots)
let pixelRatio = MAX_PR;
let perfT = 0, perfN = 0, calm = 0, warm = 1;   // see adapt() below
renderer.setPixelRatio(pixelRatio);
document.getElementById('view').append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 78 : 60;   // see more of the world on a phone held upright
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
input.attachLook(renderer.domElement);
if (input.isTouch) input.setupTouch();

const player = new Player(scene);
// A soft light from the camera's side, so the player and the people you meet
// never turn into silhouettes against a dark cave.
const fill = new THREE.DirectionalLight(0xfff4e6, 0.7);
scene.add(fill, fill.target);
const cam = { yaw: 0, pitch: 0.42, dist: 8, target: new THREE.Vector3() };
// A world can take the camera for a moment (looking through a telescope, say): set view.on.
const view3 = { on: false, pos: new THREE.Vector3(), look: new THREE.Vector3() };

// ── Worlds ──
let world = null;
let worldName = '';
const pickups = [];

// note: what the fade says while the new world loads (default: the lift).
function goto(name, spawnName = 'start', note = null) {
  const moving = !!world;
  if (world) { scene.remove(world.group); world.dispose?.(); }
  ui.clearLabels();
  pickups.length = 0;
  worldName = name;
  warm = 1;
  world = WORLDS[name].build(ctx);
  scene.add(world.group);
  const sp = world.spawns[spawnName] || world.spawns.start;
  player.place(sp.pos, sp.facing ?? 0);
  cam.yaw = sp.facing ?? 0;
  cam.target.copy(sp.pos);
  ui.where(world.title, world.subtitle);
  state.flags.lastWorld = name;
  save();
  audio.music(world.mood || name);
  if (moving) audio.chime();
  fadeText.textContent = note ?? (moving ? `Lift to ${world.title}` : '');
  prepare();
}

// Get the GPU ready for a new world before showing it. Every new kind of
// material needs a shader built for it, and doing that while you're walking
// shows up as a stutter (very noticeable on WebGPU). So hold the frame behind
// a short fade until they're all built.
let preparing = false;
const fade = document.getElementById('fade');
const fadeText = document.getElementById('fade-text');
function prepare() {
  preparing = true;
  fade.classList.add('on');
  const done = () => { preparing = false; fade.classList.remove('on'); };
  texturesReady().then(() => renderer.compileAsync?.(scene, camera)).catch(() => {}).then(done);
  setTimeout(done, 6000);   // never hold the game for long, even if compiling stalls
}

// Put a keystone in the world for the player to walk into.
function spawnKeystone(id, pos) {
  if (state.keystones.has(id) || pickups.some((p) => p.id === id)) return;
  const mesh = keystoneMesh();
  mesh.position.copy(pos);
  world.group.add(mesh);
  pickups.push({ id, mesh, pos: pos.clone() });
  ui.toast('A keystone has appeared!', 'good');
  audio.sting();
}

async function award(id) {
  if (state.keystones.has(id)) return;
  state.keystones.add(id);
  save();
  await ui.lessonCard(LESSONS[id]);
  ui.toast(`Your progress has been noted. Estate ${ui.refined(state)}% refined.`, '', 3000);
  world.onKeystone?.(id);
}

function addDebt(n, why) {
  state.techDebt = Math.max(0, state.techDebt + n);
  save();
  if (why) ui.toast(`${n > 0 ? '+' : ''}${n} tech debt: ${why}`, n > 0 ? 'bad' : 'good', 5000);
}

const touchBtns = [...document.querySelectorAll('#tbtns button')]
  .filter((b) => ['KeyE', 'KeyF', 'KeyX'].includes(b.dataset.key))
  .map((b) => { b.dataset.text = b.textContent; return [b.dataset.key, b]; });
const ctx = { touch: input.isTouch, THREE, renderer, scene, ui, state, save, goto, spawnKeystone, award, addDebt, player, camera, cam, view: view3 };

// ── The loop ──
const clock = new THREE.Timer();
let t = 0;
let playing = false;
const mv = new THREE.Vector3();
const tmp = new THREE.Vector3();
const ray = new THREE.Ray();
const hitPt = new THREE.Vector3();
let camDist = 8;

// Adaptive resolution, a bit like autoscaling: watch the average frame time
// and step the pixel density down when it's slow, back up when it's easy.
function adapt(raw) {
  if (HOLD) return;
  if (raw > 0.5) return;            // back from a hidden tab: not a real frame
  perfT += raw; perfN++;
  if (perfT < 2) return;
  const avg = perfT / perfN;
  perfT = 0; perfN = 0;
  if (warm > 0) { warm--; return; }  // the first seconds of a world include shader compiling
  if (avg > 1 / 45 && pixelRatio <= 1 && quality.reflections) {
    quality.reflections = false;   // still slow at the lowest density: drop reflections
    scene.environment = null;
    return;
  }
  if (avg > 1 / 45 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.25); calm = 0; }
  else if (avg < 1 / 58 && pixelRatio < MAX_PR && ++calm >= 3) { pixelRatio = Math.min(MAX_PR, pixelRatio + 0.25); calm = 0; }
  else return;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
}
let skip = false, carry = 0;

function frame() {
  clock.update();
  if (preparing) { clock.getDelta(); requestAnimationFrame(frame); return; }
  const raw = clock.getDelta() + carry;
  carry = 0;
  // While a dialog or lesson card is up, draw every other frame to save battery.
  if (ui.isBusy() && (skip = !skip)) { carry = raw; requestAnimationFrame(frame); return; }
  if (!ui.isBusy() && playing) adapt(raw); else { perfT = 0; perfN = 0; }
  const dt = Math.min(0.05, raw);
  t += dt;
  const busy = ui.isBusy() || !playing;

  world.update(dt, t);

  // Walk relative to where the camera is looking.
  mv.set(0, 0, 0);
  if (!busy) {
    const a = input.moveAxes();
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    mv.set(fx * a.y + Math.cos(cam.yaw) * a.x, 0, fz * a.y - Math.sin(cam.yaw) * a.x);
  }
  player.update(dt, mv, !busy && (input.pressed('Space') || input.pressed('KeyJ')), world.solids);

  // Keystones to collect.
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.mesh.rotation.y += dt * 2;
    p.mesh.position.y = p.pos.y + Math.sin(t * 2.5) * 0.15;
    tmp.copy(player.pos); tmp.y += 0.9;
    if (tmp.distanceTo(p.mesh.position) < 1.3) {
      world.group.remove(p.mesh);
      pickups.splice(i, 1);
      award(p.id);
    }
  }

  // The nearest thing we can use.
  let best = null, bestD = Infinity;
  if (!busy) {
    for (const it of world.interactables) {
      if (it.enabled === false) continue;
      const d = it.pos.distanceTo(player.pos);
      if (d < (it.radius || 2) && d < bestD) { best = it; bestD = d; }
    }
  }
  // The prompt says what's here; only the buttons that do something here are shown.
  const val = (v) => (typeof v === 'function' ? v() : v);
  ui.prompt(best ? val(best.actions.KeyE?.label || Object.values(best.actions)[0].label) : null);
  for (const [code, btn] of touchBtns) {
    const a = best?.actions[code];
    btn.classList.toggle('hidden', !a);
    if (a) btn.textContent = val(a.btn) || btn.dataset.text;
  }
  if (best) for (const [code, a] of Object.entries(best.actions)) if (input.pressed(code)) { a.fn(); break; }

  if (!busy && input.pressed('KeyQ')) { state.lens = !state.lens; world.setLens?.(state.lens); }

  // Camera: orbit behind the player, drag to look around.
  cam.yaw -= input.look.dx * 0.006;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch + input.look.dy * 0.004, 0.05, 1.25);
  if (input.look.zoom) { cam.dist = THREE.MathUtils.clamp(cam.dist + input.look.zoom * 0.8, 4, 16); input.look.zoom = 0; }
  if (!busy && (input.held('KeyZ') || input.held('Comma'))) cam.yaw += dt * 2;
  if (!busy && (input.held('KeyC') || input.held('Period'))) cam.yaw -= dt * 2;
  tmp.copy(player.pos); tmp.y += 1.4;
  cam.target.lerp(tmp, Math.min(1, dt * 10));
  // Pull the camera in if a wall is between it and the player.
  ray.origin.copy(cam.target);
  ray.direction.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  let dist = cam.dist;
  for (const s of world.solids) {
    if (!s.solid || s.box.containsPoint(ray.origin)) continue;
    const hit = ray.intersectBox(s.box, hitPt);
    if (hit) dist = Math.min(dist, Math.max(1.2, hit.distanceTo(ray.origin) - 0.3));
  }
  camDist += (dist - camDist) * Math.min(1, dt * (dist < camDist ? 20 : 4));
  camera.position.copy(ray.direction).multiplyScalar(camDist).add(cam.target);
  camera.lookAt(cam.target);
  if (view3.on) { camera.position.copy(view3.pos); camera.lookAt(view3.look); }
  fill.position.copy(camera.position).addScaledVector(camera.up, 3);
  fill.target.position.copy(cam.target);

  ui.hud(state, world);
  ui.updateLabels(camera);
  renderer.info.reset();
  view.render(scene, camera);
  perf.tick(raw, () => ({ kind: view.kind, pr: pixelRatio, reflections: quality.reflections, ...frameStats(renderer) }));
  input.endFrame();
  requestAnimationFrame(frame);
}

// ── Title screen ──
function play() {
  document.getElementById('title').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  playing = true;
  audio.unlock();
  audio.music(world.mood || worldName);
  audio.chime();   // so you know straight away that sound is on
  document.body.classList.remove('on-title');
  if (!state.flags.metGilly) world.greet?.();
}
document.getElementById('btn-play').onclick = play;

// ── Level select ──
async function levels() {
  // Not while someone is talking, or while a level has borrowed the camera to show something.
  if (ui.isBusy() || view3.on || document.body.classList.contains('filming')) return;
  const id = await ui.pickLevel(LEVELS.map(([w, n, name]) => {
    const keys = Object.keys(LESSONS).filter((k) => LESSONS[k].chapter.startsWith(`Chapter ${n} `));
    return { id: w, chapter: w === 'hub' ? 'Prologue · Chapter 1' : `Chapter ${n}`, name, got: keys.filter((k) => state.keystones.has(k)).length, of: keys.length };
  }), worldName);
  if (!id) return;
  audio.unlock();   // iPhones only allow sound to start during the tap itself
  while (!world || preparing) await new Promise((r) => setTimeout(r, 50));   // let the level behind finish loading first
  if (id !== worldName) goto(id);
  if (!playing) play();
  else if (id === 'hub' && !state.flags.metGilly) world.greet?.();
}
document.getElementById('btn-levels').onclick = levels;
document.getElementById('where').onclick = levels;
document.getElementById('btn-reset').onclick = () => {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  location.reload();
};
if (!state.keystones.size) document.getElementById('btn-reset').classList.add('hidden');
const soundBtn = document.getElementById('btn-sound');
const showSound = () => { soundBtn.textContent = `Sound ${state.flags.mute ? 'off' : 'on'}`; audio.setMuted(!!state.flags.mute); };
soundBtn.onclick = () => { state.flags.mute = !state.flags.mute; save(); showSound(); if (!state.flags.mute) { audio.unlock(); audio.chime(); } };
showSound();

await texturesReady();   // floors and skies are painted from these when a world is built
goto(state.flags.lastWorld && WORLDS[state.flags.lastWorld] ? state.flags.lastWorld : 'hub');
requestAnimationFrame(frame);

// For automated tests: window.__game.state, .player, .goto(...) etc.
window.__game = { state, player, goto, renderer, scene, rendererKind: view.kind, get pixelRatio() { return pixelRatio; }, award, audio, get world() { return world; }, get worldName() { return worldName; }, cam, input };
