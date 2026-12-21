// How the worlds look: sky, fog, lights, reflections and cheap glow.
// Everything here is drawn in code, so there is nothing extra to download.
// See docs/adr/0001-phone-first-graphics.md for why it works this way.
import * as THREE from 'three';

// ?fx=low in the address bar turns the extras off (headless tests, very old phones).
export const LOW = new URLSearchParams(location.search).get('fx') === 'low';
export const TOUCH = matchMedia('(pointer: coarse)').matches;
// Set when a device stays slow even at the lowest pixel density: reflections
// are the priciest extra per pixel, so they go first.
export const quality = { reflections: !LOW, bloom: false };   // bloom: set by renderer.js on the WebGPU path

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
  // WebGPU can only draw 1-pixel points, and real bloom does this job there anyway.
  pts.visible = !quality.bloom;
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

// The same sky as an equirectangular image (for the WebGPU renderer).
const gradTex = [];
function gradientSky(top, horizon, bottom, lamps = []) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const css = (h) => '#' + new THREE.Color(h).getHexString(THREE.SRGBColorSpace);
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, css(top)); grd.addColorStop(0.5, css(horizon)); grd.addColorStop(1, css(bottom));
  g.fillStyle = grd; g.fillRect(0, 0, 256, 128);
  for (const l of lamps) {   // bright patches that show up as highlights on metal
    const [x, y, z] = l.pos;
    const u = (Math.atan2(x, -z) / (2 * Math.PI) + 0.5) * 256;
    const v = (0.5 - Math.atan2(y, Math.hypot(x, z)) / Math.PI) * 128;
    g.fillStyle = css(l.color);
    g.fillRect(u - (l.w || 6), v - (l.h || 2), 2 * (l.w || 6), 2 * (l.h || 2));
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  gradTex.push(t);
  return t;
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
  if (ctx.renderer.isWebGPURenderer) {
    // The WebGPU renderer can't run the sky's hand-written shader, so the sky
    // and reflections come from a gradient image instead.
    // Plain gradient for what you see; the lamps only show up in reflections.
    for (const t of gradTex.splice(0)) t.dispose();
    if (!LOW) ctx.scene.background = gradientSky(top, horizon, bottom);
    ctx.scene.environment = quality.reflections ? gradientSky(top, horizon, bottom, o.lamps) : null;
  } else {
    if (!LOW) group.add(skyDome(top, horizon, bottom));
    ctx.scene.environment = quality.reflections ? environment(ctx.renderer, o) : null;
  }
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
    color, size, map: quality.bloom ? null : haloTexture(), transparent: true, opacity: 0.5,   // WebGPU points are 1 pixel, so no texture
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

// ── Floors: a tiled texture plus soft contact shadows baked at load ──
// A raised data-centre floor of 0.6 m tiles, with a perforated vent tile here
// and there. Drawn once onto a canvas; nothing to download.
function tileTexture({ base = '#5b6570', gap = '#2b3138', hi = 'rgba(255,255,255,0.06)', vent = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const T = 128;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * T, y = j * T;
    g.fillStyle = gap; g.fillRect(x, y, T, T);
    const shade = 0.94 + ((i * 7 + j * 3) % 5) * 0.025;   // tiles never quite match
    g.fillStyle = base; g.globalAlpha = 1; g.fillRect(x + 3, y + 3, T - 6, T - 6);
    g.fillStyle = `rgba(0,0,0,${(1 - shade).toFixed(3)})`; g.fillRect(x + 3, y + 3, T - 6, T - 6);
    g.fillStyle = hi; g.fillRect(x + 3, y + 3, T - 6, 3); g.fillRect(x + 3, y + 3, 3, T - 6);
    if (vent && i === 1 && j === 2) {   // a perforated airflow tile
      g.fillStyle = 'rgba(10,14,18,0.75)';
      for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) g.fillRect(x + 16 + a * 10, y + 16 + b * 10, 5, 5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Darken the floor softly wherever something stands on it, like light that
// can't reach under racks and walls. Worked out once when the world loads.
function contactShadows(floor, solids, px = 512) {
  const fb = floor.box;
  const W = fb.max.x - fb.min.x, D = fb.max.z - fb.min.z, top = fb.max.y;
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * D / W);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const sx = c.width / W, sz = c.height / D;
  g.filter = `blur(${Math.max(2, Math.round(sx * 0.35))}px)`;
  for (const s of solids) {
    if (s === floor || !s.mesh.visible && !s.keepShadow) continue;
    const b = s.box;
    if (b.min.y > top + 0.3 || b.max.y < top + 0.05) continue;   // only things resting on this floor
    if (b.max.x < fb.min.x || b.min.x > fb.max.x || b.max.z < fb.min.z || b.min.z > fb.max.z) continue;
    const k = Math.min(0.55, 0.18 + (b.max.y - top) * 0.08);
    g.fillStyle = `rgba(0,0,0,${k.toFixed(2)})`;
    const pad = 0.25;
    g.fillRect((b.min.x - pad - fb.min.x) * sx, (b.min.z - pad - fb.min.z) * sz, (b.max.x - b.min.x + 2 * pad) * sx, (b.max.z - b.min.z + 2 * pad) * sz);
  }
  const t = new THREE.CanvasTexture(c);
  // Canvas row 0 is the floor's far (-z) edge. A box's top face has v = 1 there,
  // which is where the default flipY puts row 0.
  return t;
}

// Give a floor solid the tiled look and baked contact shadows.
//   tile: metres per texture repeat (4 tiles)
export function floor(s, solids, opts = {}) {
  const fb = s.box;
  const W = fb.max.x - fb.min.x, D = fb.max.z - fb.min.z;
  const map = tileTexture(opts);
  const span = opts.tile || 2.4;
  map.repeat.set(W / span, D / span);
  const m = new THREE.MeshStandardMaterial({ map, roughness: opts.roughness ?? 0.7, metalness: opts.metalness ?? 0.25 });
  if (!LOW) { m.aoMap = contactShadows(s, solids); m.aoMapIntensity = 1; }
  s.mesh.material = m;
  return m;
}

// ── Fluorescent tubes on the walls ──
// Long pale strips in one draw call. Every so often one tube catches and
// flickers, the way old ones do. spots: [x, y, z, turn] for each tube.
// Call the returned function every frame; onFlicker runs as a flicker starts.
//   gap:  [shortest, extra random] seconds between flickers
//   dead: indexes of tubes that have given up and only glow faintly
export function tubes(group, spots, { color = 0xfff2c8, length = 1.8, onFlicker = null, gap = [6, 10], dead = [] } = {}) {
  const geo = new THREE.BoxGeometry(length, 0.09, 0.09);
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
  const mesh = new THREE.InstancedMesh(geo, m, spots.length);
  const base = new THREE.Color(color).multiplyScalar(1.6);
  const off = new THREE.Color(color).multiplyScalar(0.25);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  spots.forEach(([x, y, z, r], i) => {
    mesh.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromAxisAngle(up, r || 0), one));
    mesh.setColorAt(i, dead.includes(i) ? off : base);   // before the first frame, or WebGPU ignores instance colours
  });
  group.add(mesh);
  const hp = [], hc = [];
  const c = new THREE.Color(color);
  spots.forEach(([x, y, z], i) => { const k = dead.includes(i) ? 0.04 : 0.6; hp.push(x, y, z); hc.push(c.r * k, c.g * k, c.b * k); });
  const glowPts = halos(hp, hc, 1.4);
  group.add(glowPts);
  let who = -1, until = 0, next = 4 + Math.random() * 6;
  return (t) => {
    if (LOW || !spots.length) return;
    if (who < 0 && t > next) {
      who = Math.floor(Math.random() * spots.length);
      if (dead.includes(who)) { next = t + 0.5; who = -1; return; }
      until = t + 0.5 + Math.random() * 0.9;
      onFlicker?.();
    }
    if (who < 0) return;
    const done = t > until;
    const on = done || Math.sin(t * 61) + Math.sin(t * 23) > 0.4;
    mesh.setColorAt(who, on ? base : off);
    mesh.instanceColor.needsUpdate = true;
    const k = on ? 0.6 : 0.05;
    glowPts.geometry.attributes.color.setXYZ(who, c.r * k, c.g * k, c.b * k);
    glowPts.geometry.attributes.color.needsUpdate = true;
    if (done) { who = -1; next = t + gap[0] + Math.random() * gap[1]; }
  };
}

// A framed sign drawn onto a canvas: a few lines of text on a pale card.
export function poster(lines, { w = 2.4, h = 1.5, bg = '#e9ecdf', ink = '#1d3b36', small = '' } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = '#20262b'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = bg; g.fillRect(14, 14, c.width - 28, c.height - 28);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  const size = Math.min(46, (c.height - 90) / lines.length * 0.7);
  g.font = `600 ${size}px Georgia, 'Times New Roman', serif`;
  lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 - (lines.length - 1) * size * 0.65 + i * size * 1.3 - (small ? 14 : 0)));
  if (small) { g.font = `italic 22px Georgia, serif`; g.globalAlpha = 0.7; g.fillText(small, c.width / 2, c.height - 48); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
}
