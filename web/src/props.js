// Modelled props (racks, door frames, platforms, crates), built by
// art/props.py and loaded from one glTF file per pack. Worlds keep their plain box
// collision shapes; dress() swaps a box's look for the model once it arrives,
// so nothing waits on the download and nothing moves.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Bump a pack's number when art/props.py changes it. Act 2's props are only downloaded when you first go there.
const VERSIONS = { props: 11, act2: 1 };
const packs = {};
const load = (pack) => (packs[pack] ||= new GLTFLoader().loadAsync(`assets/models/${pack}.glb?v=${VERSIONS[pack]}`).then((gltf) => {
  const out = {};
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.material.vertexColors = true;
    o.material.flatShading = true;
    out[o.name] = { geometry: o.geometry, material: o.material };
  });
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
