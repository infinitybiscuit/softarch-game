// Modelled props (racks, door frames, platforms, crates), built by
// art/props.py and loaded from one glTF file per pack. Worlds keep their plain box
// collision shapes; dress() swaps a box's look for the model once it arrives,
// so nothing waits on the download and nothing moves.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from './look.js';

// Bump a pack's number when art/props.py changes it. Act 2's props are only downloaded when you first go there.
const VERSIONS = { props: 12, act2: 2 };
const packs = {};

// What each face is made of, looked up through the second set of texture
// coordinates: paint, steel, dark iron, glass. Green is roughness, blue is metal.
const KINDS = new THREE.DataTexture(new Uint8Array([255, 150, 0, 255, 255, 84, 235, 255, 255, 120, 170, 255, 255, 22, 40, 255]), 4, 1);
KINDS.channel = 1;
KINDS.needsUpdate = true;
function skin(from) {
  const wood = from.name.endsWith('Wood');
  const maps = surface(wood ? 'wood' : 'paint', { relief: wood ? 0.8 : 0.55 });
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...maps });
  if (!wood) { m.roughnessMap = m.metalnessMap = KINDS; m.metalness = 1; }
  return m;
}

const load = (pack) => (packs[pack] ||= new GLTFLoader().loadAsync(`assets/models/${pack}.glb?v=${VERSIONS[pack]}`).then((gltf) => {
  const out = {};
  // A prop is one mesh, or two if it has timber in it (then it arrives as a
  // group of a painted part and a wooden part, and we join them back up).
  for (const node of gltf.scene.children) {
    const parts = node.isMesh ? [node] : node.children.filter((c) => c.isMesh);
    if (!parts.length) continue;
    for (const p of parts) {   // glTF counts texture rows from the top; our pictures count from the bottom
      const uv = p.geometry.attributes.uv;
      if (uv) for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    }
    const looks = parts.map((p) => skin(p.material));
    const geometry = parts.length > 1 ? mergeGeometries(parts.map((p) => p.geometry), true) : parts[0].geometry;
    out[node.name] = { geometry, material: looks.length > 1 ? looks : looks[0] };
  }
  return out;
}).catch((e) => { console.warn('Props could not load; keeping plain boxes.', e); return {}; }));
load('props');

// Resolves to { geometry, material } for a prop, or null if it isn't available.
export const prop = (name, pack = 'props') => load(pack).then((p) => p[name] || null);

// Give a mesh (or instanced mesh) the prop's shape and material.
export function dress(mesh, name, pack = 'props') {
  prop(name, pack).then((p) => {
    if (!p) return;
    mesh.geometry = p.geometry;
    mesh.material = p.material;
  });
}
