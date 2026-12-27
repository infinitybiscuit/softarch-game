// Small helpers for building worlds out of boxes.
// A "solid" is anything the player can stand on or bump into: a mesh plus
// its axis-aligned bounding box, and how far it moved this frame (delta),
// so the player can ride along on moving platforms.
import * as THREE from 'three';
import { halo, surface } from './look.js';

// Materials and box shapes are shared, so a world with a hundred racks
// asks the GPU to switch materials a handful of times, not a hundred.
// Don't change a shared material's colour or opacity in place: make your own.
const mats = new Map();
//   opts.surface: 'paint' (old paint), 'wood' (grain) or 'none'. Left out, timber colours get
//   grain and everything else gets old paint. See-through things are left plain.
const hsl = {};
const isWood = (c) => {   // art/props.py uses the same rule
  const { h, s, l } = new THREE.Color(c).getHSL(hsl, THREE.SRGBColorSpace), v = l + s * Math.min(l, 1 - l), sv = v ? 2 * (1 - l / v) : 0;
  return h >= 21 / 360 && h <= 41 / 360 && sv >= 0.26 && sv <= 0.66 && l < 0.66;
};
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) {
    const { surface: want, ...rest } = opts;
    const kind = want || (rest.transparent ? 'none' : isWood(color) ? 'wood' : 'paint');
    const maps = kind === 'none' ? {} : surface(kind, { relief: kind === 'wood' ? 0.8 : 0.7 });
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...maps, ...rest });
    if (maps.roughnessMap) m.roughness = Math.min(1, m.roughness * 1.35);   // the picture averages about 0.65
    mats.set(key, m);
  }
  return mats.get(key);
}
const glows = new Map();
export function glow(color, intensity = 1.4) {
  const key = color + ':' + intensity;
  if (!glows.has(key)) glows.set(key, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.6 }));
  return glows.get(key);
}

// Box shapes with a little shading baked in: darker at the bottom, as if
// light struggles to reach the floor. Cheap stand-in for ambient occlusion.
const boxes = new Map();
export function boxGeo(w, h, d) {
  const key = `${w},${h},${d}`;
  if (boxes.has(key)) return boxes.get(key);
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const dark = Math.min(0.45, 0.12 * h);   // tall things get more shading than thin slabs
  for (let i = 0; i < p.count; i++) {
    const k = 1 - dark * (0.5 - p.getY(i) / h);   // 1 at the top, (1 - dark) at the bottom
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // Texture coordinates in metres, so stone and grain are the same size on everything.
  // The plain 0 to 1 ones move to the second set, for things drawn to fit a face.
  const uv = g.attributes.uv;
  g.setAttribute('uv1', uv.clone());
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = faces[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b);
  }
  boxes.set(key, g);
  return g;
}

// A box whose TOP surface is at `top`. Returns a solid.
export function box(group, { x = 0, z = 0, top = 0, w = 1, h = 1, d = 1, color = 0x445566, material, shadow = true, solid = true, look = {} }) {
  const mesh = new THREE.Mesh(boxGeo(w, h, d), material || mat(color, { vertexColors: true, ...look }));
  mesh.position.set(x, top - h / 2, z);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  group.add(mesh);
  const s = { mesh, half: new THREE.Vector3(w / 2, h / 2, d / 2), box: new THREE.Box3(), delta: new THREE.Vector3(), solid };
  refresh(s);
  return s;
}

// Recompute a solid's bounding box from its mesh position.
export function refresh(s) {
  s.box.min.copy(s.mesh.position).sub(s.half);
  s.box.max.copy(s.mesh.position).add(s.half);
}

// Move a solid to a new position and remember how far it went.
export function moveTo(s, x, y, z) {
  s.delta.set(x - s.mesh.position.x, y - s.mesh.position.y, z - s.mesh.position.z);
  s.mesh.position.set(x, y, z);
  refresh(s);
}

// The top centre of a solid, handy for labels.
export const topOf = (s, out = new THREE.Vector3()) => out.set(s.mesh.position.x, s.box.max.y, s.mesh.position.z);

// A spinning golden keystone the player walks into to collect.
export function keystoneMesh() {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0xffa800, emissiveIntensity: 0.9, flatShading: true, metalness: 0.4, roughness: 0.3 }));
  gem.scale.y = 1.4;
  g.add(gem);
  // A halo instead of a real light: adding lights mid-game makes three.js
  // rebuild its shaders, which shows up as a stutter on phones.
  g.add(halo(0xffc94a, 3.2, 0.9));
  return g;
}

// A simple stand-in person made of a few shapes.
export function person({ body = 0x3f6fb5, skin = 0xe8b996, hat = null, beard = null }) {
  const g = new THREE.Group();
  const legs = new THREE.Group();
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.25), mat(0x2b3240));
  const legR = legL.clone();
  legL.position.set(-0.14, 0.35, 0); legR.position.set(0.14, 0.35, 0);
  legs.add(legL, legR);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.36), mat(body));
  torso.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mat(skin));
  head.position.y = 1.62;
  const eyeMat = mat(0x111111);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), eyeMat);
  eyeL.position.set(-0.1, 1.66, -0.215);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.1;
  g.add(legs, torso, head, eyeL, eyeR);
  if (hat) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.18, 8), mat(hat));
    h.position.y = 1.9;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.2), mat(hat));
    brim.position.set(0, 1.83, -0.27);
    g.add(h, brim);
  }
  if (beard) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.08), mat(beard));
    b.position.set(0, 1.47, -0.2);
    g.add(b);
  }
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.2), mat(body));
  armL.position.set(-0.4, 1.05, 0);
  const armR = armL.clone(); armR.position.x = 0.4;
  g.add(armL, armR);
  g.userData = { legL, legR, armL, armR };
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
