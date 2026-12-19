// Wires everything together: renderer, camera, the game loop, saving,
// keystones, and switching between worlds.
import * as THREE from 'three';
import * as input from './input.js';
import * as ui from './ui.js';
import { Player } from './player.js';
import { LESSONS } from './lessons.js';
import { keystoneMesh } from './build.js';
import * as hub from './worlds/hub.js';
import * as caverns from './worlds/caverns.js';

const WORLDS = { hub, caverns };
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
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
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
const cam = { yaw: 0, pitch: 0.42, dist: 8, target: new THREE.Vector3() };

// ── Worlds ──
let world = null;
let worldName = '';
const pickups = [];

function goto(name, spawnName = 'start') {
  if (world) { scene.remove(world.group); world.dispose?.(); }
  ui.clearLabels();
  pickups.length = 0;
  worldName = name;
  world = WORLDS[name].build(ctx);
  scene.add(world.group);
  const sp = world.spawns[spawnName] || world.spawns.start;
  player.place(sp.pos, sp.facing ?? 0);
  cam.yaw = sp.facing ?? 0;
  cam.target.copy(sp.pos);
  ui.where(world.title, world.subtitle);
  state.flags.lastWorld = name;
  save();
}

// Put a keystone in the world for the player to walk into.
function spawnKeystone(id, pos) {
  if (state.keystones.has(id) || pickups.some((p) => p.id === id)) return;
  const mesh = keystoneMesh();
  mesh.position.copy(pos);
  world.group.add(mesh);
  pickups.push({ id, mesh, pos: pos.clone() });
  ui.toast('A keystone has appeared!', 'good');
}

async function award(id) {
  if (state.keystones.has(id)) return;
  state.keystones.add(id);
  save();
  await ui.lessonCard(LESSONS[id]);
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
const ctx = { touch: input.isTouch,  THREE, scene, ui, state, save, goto, spawnKeystone, award, addDebt, player, camera };

// ── The loop ──
const clock = new THREE.Timer();
let t = 0;
let playing = false;
const mv = new THREE.Vector3();
const tmp = new THREE.Vector3();
const ray = new THREE.Ray();
const hitPt = new THREE.Vector3();
let camDist = 8;

function frame() {
  clock.update();
  const dt = Math.min(0.05, clock.getDelta());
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

  ui.hud(state, world);
  ui.updateLabels(camera);
  renderer.render(scene, camera);
  input.endFrame();
  requestAnimationFrame(frame);
}

// ── Title screen ──
document.getElementById('btn-play').onclick = () => {
  document.getElementById('title').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  playing = true;
  document.body.classList.remove('on-title');
  if (!state.flags.metGilly) world.greet?.();
};
document.getElementById('btn-reset').onclick = () => {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  location.reload();
};
if (!state.keystones.size) document.getElementById('btn-reset').classList.add('hidden');

goto(state.flags.lastWorld && WORLDS[state.flags.lastWorld] ? state.flags.lastWorld : 'hub');
requestAnimationFrame(frame);

// For automated tests: window.__game.state, .player, .goto(...) etc.
window.__game = { state, player, goto, award, get world() { return world; }, get worldName() { return worldName; }, cam, input };
