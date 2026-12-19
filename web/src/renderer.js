// Picks and sets up the renderer. WebGL is the default. Add ?renderer=webgpu
// to the address to try three.js's newer WebGPU renderer, with real bloom
// (glow) on bright things. That's the trial from ADR 0002: the same game,
// two renderers, compared on a real phone. The WebGPU code is only downloaded
// when asked for, so the default game doesn't get any bigger.
import * as THREE from 'three';
import { LOW, quality } from './look.js';

const params = new URLSearchParams(location.search);
// ?renderer=webgpu-gl runs the same WebGPU renderer on its WebGL 2 backend:
// handy for headless tests, whose software GPU can't keep a WebGPU device alive.
const choice = params.get('renderer');
export const WANT_WEBGPU = choice === 'webgpu' || choice === 'webgpu-gl';

function common(r) {
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping rolls off bright glows softly but keeps their hue,
  // which matters because cable colours carry meaning in the puzzles.
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 1.15;
  r.info.autoReset = false;   // main.js resets it once per frame, so post-processing passes count too
}

async function webgpu() {
  const W = await import('three/webgpu');
  const { pass } = await import('three/tsl');
  const { bloom } = await import('three/addons/tsl/display/BloomNode.js');
  const r = new W.WebGPURenderer({ antialias: true, powerPreference: 'high-performance', forceWebGL: choice === 'webgpu-gl' });
  await r.init();
  common(r);
  quality.bloom = !LOW;   // real bloom replaces the cheap halo point clouds
  const backend = r.backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL 2 (WebGPU fallback)';
  let pipe = null;
  return {
    renderer: r,
    kind: backend,
    render(scene, camera) {
      if (LOW) return r.render(scene, camera);
      if (!pipe) {
        const Pipe = W.RenderPipeline || W.PostProcessing;
        pipe = new Pipe(r);
        const scenePass = pass(scene, camera, { samples: 4 });
        const color = scenePass.getTextureNode('output');
        pipe.outputNode = color.add(bloom(color, 0.45, 0.3, 0.9));
      }
      pipe.render();
    },
  };
}

function webgl() {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  common(r);
  return { renderer: r, kind: 'WebGL', render: (scene, camera) => r.render(scene, camera) };
}

export async function createRenderer() {
  if (WANT_WEBGPU) {
    try { return await webgpu(); } catch (e) { console.warn('WebGPU renderer failed to start; using WebGL.', e); }
  }
  return webgl();
}

// Draw calls and triangles for the last frame, whichever renderer is in use.
export function frameStats(r) {
  const i = r.info.render;
  return { calls: i.drawCalls ?? i.calls ?? 0, tris: i.triangles ?? 0 };
}
