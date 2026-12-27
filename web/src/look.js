// How the worlds look: sky, fog, lights, reflections and cheap glow.
// Surfaces and clouds are pictures painted by art/textures.py; the rest is drawn in code.
// See docs/adr/0001, 0002 and 0003 for why it works this way.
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

// ── Surfaces: painted pictures of stone, timber and old paint ──
// Made by art/textures.py. Each one is a colour, a relief (normal map) and a
// roughness picture that tile. Texture coordinates are in metres, so `size`
// is how many metres one tile covers. Shared by everything that uses them.
const SIZES = { paving: 4.6, planks: 1.7, wood: 1.0, paint: 2.4 };
const texLoader = new THREE.TextureLoader();
const waiting = [];
const texs = new Map();
export function tex(name, { srgb = false, size = 1, turn = 0 } = {}) {
  const key = `${name}:${size}:${turn}`;
  if (texs.has(key)) return texs.get(key);
  const url = `assets/textures/${name}.webp?v=1`;
  let t;
  waiting.push(new Promise((ok) => { t = texLoader.load(url, ok, undefined, () => { console.warn(`Texture ${name} could not load.`); ok(); }); }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / size, 1 / size);
  t.rotation = turn;
  t.anisotropy = TOUCH ? 4 : 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  texs.set(key, t);
  return t;
}
// The three pictures as material settings: new MeshStandardMaterial({ ...surface('paving') }).
export function surface(name, { size = SIZES[name], turn = 0, relief = 1 } = {}) {
  if (LOW) return {};
  return {
    map: tex(name, { srgb: true, size, turn }), normalMap: tex(`${name}_n`, { size, turn }), roughnessMap: tex(`${name}_r`, { size, turn }),
    normalScale: new THREE.Vector2(relief, relief),
  };
}
// Resolves once every picture asked for so far has arrived (main.js waits for this behind the fade).
export const texturesReady = () => Promise.all(waiting);
if (!LOW) { surface('paint'); surface('wood'); }

// ── Sky: a gradient from horizon to zenith, with real-looking clouds if asked for ──
// clouds.webp holds brightness and cover; they're tinted here with the world's own colours.
const cloudImg = LOW ? null : new Image();
if (cloudImg) {
  waiting.push(new Promise((ok) => { cloudImg.onload = cloudImg.onerror = ok; }));
  cloudImg.src = 'assets/textures/clouds.webp?v=1';
}
const mix = (a, b, t) => a + (b - a) * t;
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// Works the sky out as linear light, w x h, top row first. sun adds a glow round the light.
function paintSky(w, h, { sky, sun, clouds = 0, lamps = [], sunSize = 1 }, forLight) {
  const [top, hor, bot] = sky.map(lin);
  const out = new Float32Array(w * h * 3);
  let cover = null, ch = 0;
  if (clouds && cloudImg?.naturalWidth) {
    const c = document.createElement('canvas');
    ch = Math.round(w * cloudImg.naturalHeight / cloudImg.naturalWidth);
    c.width = w; c.height = ch;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(cloudImg, 0, 0, w, ch);
    cover = g.getImageData(0, 0, w, ch).data;
  }
  const s = new THREE.Vector3(...(sun?.pos || [0, 1, 0])).normalize();
  const sc = lin(sun?.color ?? 0xffffff), glow = (sun?.glow ?? 0.35);
  for (let j = 0; j < h; j++) {
    const el = (0.5 - (j + 0.5) / h) * Math.PI, y = Math.sin(el), r = Math.cos(el);
    const k = y > 0 ? Math.pow(y, 0.55) : Math.pow(-y, 0.4);
    const far = y > 0 ? top : bot;
    for (let i = 0; i < w; i++) {
      const az = ((i + 0.5) / w - 0.5) * 2 * Math.PI, x = Math.cos(az) * r, z = Math.sin(az) * r;
      const d = Math.max(0, x * s.x + y * s.y + z * s.z), o = (j * w + i) * 3;
      const near = Math.pow(d, 6) * glow * 0.5 + Math.pow(d, 60) * glow;
      const a = cover && j < ch ? cover[(j * w + i) * 4 + 1] / 255 * clouds : 0;
      const b = cover && j < ch ? cover[(j * w + i) * 4] / 255 : 0;
      for (let n = 0; n < 3; n++) {
        let c = mix(hor[n], far[n], k) + sc[n] * near * (y > -0.02 ? 1 : 0.25);
        if (a) c = mix(c, mix(hor[n], sc[n], 0.45) * (b * 2.3 - 0.45) * (0.8 + near * 1.5), a);
        if (forLight) c += sc[n] * (d > 1 - 0.012 * sunSize ? 14 * sunSize : 0);
        out[o + n] = Math.max(0, c);
      }
    }
  }
  if (forLight) for (const l of lamps) {   // bright patches that show up as highlights on metal, glass and wet stone
    const [x, y, z] = l.pos, c = lin(l.color);
    const u = (Math.atan2(z, x) / (2 * Math.PI) + 0.5) * w, v = (0.5 - Math.atan2(y, Math.hypot(x, z)) / Math.PI) * h;
    const lw = (l.w || 6) * w / 256, lh = (l.h || 2) * w / 256;
    for (let j = Math.max(0, Math.round(v - lh)); j < Math.min(h, v + lh); j++) for (let i = Math.round(u - lw); i < u + lw; i++) {
      const o = (j * w + ((i % w) + w) % w) * 3;
      for (let n = 0; n < 3; n++) out[o + n] = Math.max(out[o + n], c[n] * (l.power ?? 1.3));
    }
  }
  return out;
}

// What you see: a big sphere with the sky painted on it.
function skyDome(o) {
  const w = o.clouds ? 2048 : 256, h = w / 2, px = paintSky(w, h, o, false);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0, j = 0; i < px.length; i += 3, j += 4) {
    for (let n = 0; n < 3; n++) { const v = Math.min(1, px[i + n]); data[j + n] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) + ((i * 7 + n * 3) % 5) * 0.2; }
    data[j + 3] = 255;
  }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = -1;          // we're on the inside, looking out
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: !!o.clouds }));
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  owned.push(t);
  return dome;
}

// ── Reflections: the same sky as real light levels, so the sun and lamps glint ──
const owned = [];         // this world's own textures, thrown away when the next world is built
let pmrem = null;
let envTarget = null;
function environment(renderer, o) {
  const w = 256, h = 128, px = paintSky(w, h, o, true);
  const data = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const from = ((h - 1 - j) * w + i) * 3, to = (j * w + i) * 4;   // data textures start at the bottom row
    for (let n = 0; n < 3; n++) data[to + n] = THREE.DataUtils.toHalfFloat(Math.min(60, px[from + n]));
    data[to + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  if (renderer.isWebGPURenderer) { owned.push(t); return t; }   // that renderer blurs it by itself
  pmrem ||= new THREE.PMREMGenerator(renderer);
  envTarget?.dispose();
  envTarget = pmrem.fromEquirectangular(t);
  t.dispose();
  return envTarget.texture;
}

// Set a world's whole mood in one go. Returns the lights so the world can tweak them.
//   sky:     [top, horizon, bottom] colours
//   fog:     [near, far] (fog takes the horizon colour)
//   hemi:    [skyColour, groundColour, intensity]
//   sun:     { color, intensity, pos, shadow: half-size of the shadow box }
//   rim:     { color, intensity, pos } a light from behind, so characters stand out
//   lamps:   bright panels seen in reflections
//   clouds:  0 (none, the default) to 1 (a full sky of cloud)
//   envIntensity: how strongly materials reflect the surroundings
export function atmosphere(ctx, group, o) {
  const horizon = o.sky[1];
  ctx.scene.background = new THREE.Color(horizon);
  ctx.scene.fog = new THREE.Fog(horizon, o.fog[0], o.fog[1]);
  for (const t of owned.splice(0)) t.dispose();
  if (!LOW) group.add(skyDome(o));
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
  sun.shadow.radius = o.sun.soft ?? 2;   // blur the edge of shadows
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
  // Scuffs and grime over the top, so it isn't spotless.
  const old = LOW ? null : tex('paint', { srgb: true, size: SIZES.paint }).image;
  if (old?.width) { g.globalCompositeOperation = 'multiply'; g.drawImage(old, 0, 0, 512, 512); g.globalCompositeOperation = 'source-over'; }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = TOUCH ? 4 : 8;
  return t;
}

// The relief for those tiles: bevelled edges, so light catches every joint.
let tileN = null;
function tileRelief() {
  if (tileN) return tileN;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#8080ff'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 128, y = j * 128;
    g.fillStyle = '#4080dd'; g.fillRect(x + 2, y + 2, 3, 124);
    g.fillStyle = '#c080dd'; g.fillRect(x + 123, y + 2, 3, 124);
    g.fillStyle = '#80c0dd'; g.fillRect(x + 2, y + 2, 124, 3);
    g.fillStyle = '#8040dd'; g.fillRect(x + 2, y + 123, 124, 3);
  }
  tileN = new THREE.CanvasTexture(c);
  tileN.wrapS = tileN.wrapT = THREE.RepeatWrapping;
  tileN.anisotropy = TOUCH ? 4 : 8;
  return tileN;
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
  // Broad, faint patches, so a repeating texture doesn't look like one.
  for (let i = 0; i < W * D / 9; i++) {
    const x = Math.random() * c.width, y = Math.random() * c.height, r = (1.2 + Math.random() * 3) * c.width / W;
    const p = g.createRadialGradient(x, y, 0, x, y, r);
    p.addColorStop(0, 'rgba(60,58,50,0.13)'); p.addColorStop(1, 'rgba(60,58,50,0)');
    g.fillStyle = p; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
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

// Give a floor solid a real surface and baked contact shadows.
//   surface: 'paving' or 'planks' (from art/textures.py), or leave it out for data-centre floor tiles
//   tile:    metres per texture repeat; turn: rotate it, in radians; tint: a colour to multiply by
export function floor(s, solids, opts = {}) {
  let m;
  if (opts.surface && !LOW) {
    m = new THREE.MeshStandardMaterial({ ...surface(opts.surface, { size: opts.tile || SIZES[opts.surface], turn: opts.turn || 0, relief: opts.relief ?? 1 }), color: opts.tint ?? 0xffffff, metalness: 0 });
  } else {
    const map = tileTexture(opts);
    const span = opts.tile || 2.4;
    map.repeat.set(1 / span, 1 / span);
    m = new THREE.MeshStandardMaterial({ map, roughness: opts.roughness ?? 0.7, metalness: opts.metalness ?? 0.25 });
    if (!LOW) {
      m.normalMap = tileRelief().clone(); m.normalMap.repeat.copy(map.repeat);
      m.roughnessMap = tex('paint_r', { size: SIZES.paint }); m.roughness = Math.min(1, m.roughness * 1.35);
    }
  }
  // The box's second set of texture coordinates runs 0 to 1 across each face.
  if (!LOW) { m.aoMap = contactShadows(s, solids); m.aoMap.channel = 1; m.aoMapIntensity = 1; }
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
