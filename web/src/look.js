// How the worlds look: sky, fog, lights, reflections and cheap glow.
// Everything here is drawn in code, so there is nothing extra to download.
// See docs/adr/0001-phone-first-graphics.md for why it works this way.
import * as THREE from 'three';

// ?fx=low in the address bar turns the extras off (headless tests, very old phones).
export const LOW = new URLSearchParams(location.search).get('fx') === 'low';
export const TOUCH = matchMedia('(pointer: coarse)').matches;
// Set when a device stays slow even at the lowest pixel density: reflections
// are the priciest extra per pixel, so they go first.
export const quality = { reflections: !LOW };

// ── A soft round glow, drawn once onto a small canvas ──
let haloTex = null;
export function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  return haloTex;
}

// One glowing halo, for things like keystones and portals. Stands in for bloom.
export function halo(color, size = 2, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  s.scale.set(size, size, 1);
  s.renderOrder = 2;
  return s;
}

// Many halos in one draw call. Each point has its own colour; set it to black to switch one off.
export function halos(positions, colors, size = 0.5) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size, map: haloTexture(), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  pts.renderOrder = 2;
  return pts;
}

// A soft dark disc that sits under a character, so you can judge jumps.
export function blobShadow(size = 1.1) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.7, 'rgba(0,0,0,0.25)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

// ── Sky: a big sphere that fades from horizon to zenith ──
function skyDome(top, horizon, bottom) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.6)) : mix(horizon, bottom, pow(-h, 0.5));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), mat);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

// ── Reflections: a tiny scene in the world's own colours, blurred into an environment map ──
let pmrem = null;
let envTarget = null;
function environment(renderer, { top, horizon, bottom, lamps = [] }) {
  pmrem ||= new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.add(skyDome(top, horizon, bottom));
  for (const l of lamps) {   // bright panels that show up as highlights on metal
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l.w || 6, l.h || 2), new THREE.MeshBasicMaterial({ color: l.color, side: THREE.DoubleSide }));
    m.position.set(...l.pos); m.lookAt(0, 0, 0);
    s.add(m);
  }
  envTarget?.dispose();
  envTarget = pmrem.fromScene(s, 0.04);
  s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return envTarget.texture;
}

// Set a world's whole mood in one go. Returns the lights so the world can tweak them.
//   sky:     [top, horizon, bottom] colours
//   fog:     [near, far] (fog takes the horizon colour)
//   hemi:    [skyColour, groundColour, intensity]
//   sun:     { color, intensity, pos, shadow: half-size of the shadow box }
//   rim:     { color, intensity, pos } a light from behind, so characters stand out
//   lamps:   bright panels seen in reflections
//   envIntensity: how strongly materials reflect the surroundings
export function atmosphere(ctx, group, o) {
  const [top, horizon, bottom] = o.sky;
  ctx.scene.background = new THREE.Color(horizon);
  ctx.scene.fog = new THREE.Fog(horizon, o.fog[0], o.fog[1]);
  if (!LOW) group.add(skyDome(top, horizon, bottom));
  ctx.scene.environment = quality.reflections ? environment(ctx.renderer, o) : null;
  ctx.scene.environmentIntensity = o.envIntensity ?? 0.6;

  const hemi = new THREE.HemisphereLight(o.hemi[0], o.hemi[1], o.hemi[2]);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(o.sun.color, o.sun.intensity);
  sun.position.set(...o.sun.pos);
  sun.castShadow = true;
  const size = TOUCH || LOW ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  const r = o.sun.shadow || 30;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: 100 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  group.add(sun);
  let rim = null;
  if (o.rim) {
    rim = new THREE.DirectionalLight(o.rim.color, o.rim.intensity);
    rim.position.set(...o.rim.pos);
    group.add(rim);
  }
  return { hemi, sun, rim };
}

// Floating specks of dust in one draw call. Call the returned function every frame.
export function dust(group, { count = 160, box = [40, 10, 40], centre = [0, 4, 0], color = 0xbcd7ff, size = 0.12 } = {}) {
  if (LOW) return () => {};
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = centre[0] + (Math.random() - 0.5) * box[0];
    pos[i * 3 + 1] = centre[1] + (Math.random() - 0.5) * box[1];
    pos[i * 3 + 2] = centre[2] + (Math.random() - 0.5) * box[2];
    seed[i] = Math.random() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    color, size, map: haloTexture(), transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  group.add(pts);
  const base = pos.slice();
  return (t) => {
    for (let i = 0; i < count; i++) {
      const s = seed[i];
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.13 + s) * 0.8;
      pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.21 + s * 2) * 0.5;
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.11 + s) * 0.8;
    }
    geo.attributes.position.needsUpdate = true;
  };
}
