// Animated characters, modelled in Blender by art/characters.py and loaded
// as glTF. Until a model has loaded (or if it can't load), a simple box
// person from build.js stands in, so the game never waits on a download.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { person } from './build.js';
import { LOW } from './look.js';

const VERSION = 8;   // bump when the models change, so phones fetch the new files
const loader = new GLTFLoader();
const cache = new Map();
function load(id) {
  if (!cache.has(id)) {
    cache.set(id, loader.loadAsync(`assets/models/${id}.glb?v=${VERSION}`).catch((e) => {
      console.warn(`Model ${id} could not load, keeping the box version.`, e);
      return null;
    }));
  }
  return cache.get(id);
}
// Start downloading straight away.
export const ready = Promise.all(['engineer', 'gilly'].map(load));

// An actor: a group you can place in the world, which plays named animations
// (Idle, Run, Jump, Fall, Talk, Wave) once its model arrives.
//   fallback: the person() look to show until then
//   shadow:   whether it casts a real shadow (the player uses a blob instead)
export function actor(id, fallback, { shadow = true } = {}) {
  const group = new THREE.Group();
  const box = person(fallback);
  if (!shadow) box.traverse((o) => { o.castShadow = false; });
  group.add(box);
  const a = { group, box, model: null, mixer: null, actions: {}, current: null, speed: 1, loaded: false };

  a.play = (name, fade = 0.2) => {
    a.want = name;
    if (!a.mixer || a.current === name) return;
    const next = a.actions[name] || a.actions.Idle;
    if (!next) return;
    const prev = a.current && a.actions[a.current];
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, fade, false);
    a.current = name;
  };
  a.update = (dt) => { if (a.mixer) a.mixer.update(dt * a.speed); };

  load(id).then((gltf) => {
    if (!gltf) return;
    const model = clone(gltf.scene);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = shadow;
        o.receiveShadow = !LOW;
        o.material.color.setScalar(1.5);   // lift people a little out of the scene, so faces read on a small screen
        o.frustumCulled = false;   // skinned meshes can be culled wrongly as they animate
      }
    });
    a.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const act = a.mixer.clipAction(clip);
      if (clip.name === 'Jump') { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
      a.actions[clip.name] = act;
    }
    group.remove(box);
    group.add(model);
    a.model = model;
    a.loaded = true;
    a.play(a.want || 'Idle', 0);
  });
  return a;
}
