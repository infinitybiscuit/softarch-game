// THE OBSERVATORY: Chapter 2, Architectural Thinking.
// A stone tower on a hilltop terrace above a fog-covered model of the estate.
// Four keystones:
//   breadth      a slow checkout. From the roof, the only fix you can see is a
//                bigger server. Each telescope clears the fog over a district
//                and adds an option you didn't know existed.
//   archdesign   sort a pile of decisions between the architect's table and the
//                developers' bench, by how hard each one is to undo.
//   tradeoffs    load a giant balance with the strengths of one-to-one queues
//                and of a broadcast topic, then let the context tip it.
//   drivers      a shopkeeper needs the shop to be "fast". Ask the right
//                questions to find out which kind of fast.
import * as THREE from 'three';
import { box, boxGeo, mat, glow, moveTo } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halo, halos, LOW, floor } from '../look.js';
import { dress, prop } from '../props.js';

// ── The estate below, hidden by fog until a telescope looks at it ──
const DISTRICTS = [
  { id: 'queue', name: 'Queue Docks', what: 'hand slow work to a queue, finish it later', x: -40, z: -14, scope: { x: -3.2, z: -8 } },
  { id: 'cache', name: 'Cache Gardens', what: 'keep answers you have already worked out', x: 0, z: -50, scope: { x: 0, z: -11.2 } },
  { id: 'split', name: 'Service Quarter', what: 'split one big app into separate services', x: 40, z: -18, scope: { x: 3.2, z: -6.6 } },
];

// The fixes for the slow checkout. need = the district you must have seen first.
const FIXES = [
  { id: 'server', text: 'Buy a bigger server for the shop.' },
  { id: 'queue', need: 'queue', text: 'Put the invoice job on a queue. Say thanks straight away and send the invoice a minute later.' },
  { id: 'cache', need: 'cache', text: 'Cache the invoices, so each one is only made once.' },
  { id: 'split', need: 'split', text: 'Split the whole shop into separate services.' },
];

// Decisions to sort. arch = true when it belongs on the architect's table.
const DECISIONS = [
  { id: 'd1', text: 'Split the shop into services', arch: true, undo: 'months, and every team' },
  { id: 'd2', text: 'One shared database, or one each', arch: true, undo: 'months of data moves' },
  { id: 'd3', text: 'Orders must survive losing a site', arch: true, undo: 'a new hosting design' },
  { id: 'd4', text: 'Wording on the Pay button', arch: false, undo: 'five minutes' },
  { id: 'd5', text: 'How to sort the product list', arch: false, undo: 'an afternoon' },
  { id: 'd6', text: 'Classes inside Payments', arch: false, undo: 'a day, one team' },
];

// Weights for the balance. side = which pan the strength belongs to.
const WEIGHTS = [
  { id: 'w1', text: 'Add a new reader without touching Orders', side: 'topic' },
  { id: 'w2', text: 'Orders sends each message once', side: 'topic' },
  { id: 'w3', text: 'Orders needn\'t know who is listening', side: 'topic' },
  { id: 'w4', text: 'Control exactly who reads each order', side: 'queue', key: true },
  { id: 'w5', text: 'Each reader gets its own message format', side: 'queue' },
  { id: 'w6', text: 'Watch and scale each reader on its own', side: 'queue' },
];

export function build(ctx) {
  const { ui, state, save, player } = ctx;
  const group = new THREE.Group();
  const solids = [];
  const interactables = [];
  const lensLabels = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (o) => { const s = box(group, o); solids.push(s); return s; };
  const f = state.flags;
  f.seen ||= {};
  f.decisions ||= [];
  f.weights ||= [];
  // Place a modelled prop that isn't centred on a collision box (see art/props.py).
  const place = (name, x, y, z, rotY = 0, onLoad) => prop(name).then((p) => {
    if (!p) return;
    const m = new THREE.Mesh(p.geometry, p.material);
    m.position.set(x, y, z); m.rotation.y = rotY;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    onLoad?.(m);
  });

  // ── Atmosphere: dusk on a hilltop, warm sky low down, deep blue overhead ──
  atmosphere(ctx, group, {
    sky: [0x14213f, 0xd98a6a, 0x2a2238],
    clouds: 0.55,
    fog: [45, 170],
    hemi: [0xa8b8e8, 0x4a3328, 1.0],
    sun: { color: 0xffc08a, intensity: 2.2, pos: [-22, 18, 14], shadow: 24 },
    rim: { color: 0x7f9cff, intensity: 0.8, pos: [18, 10, -24] },
    lamps: [
      { color: 0xffb07a, pos: [-40, 4, 10], w: 30, h: 5 },
      { color: 0x6f7fd0, pos: [20, 30, -20], w: 20, h: 8 },
    ],
    envIntensity: 0.55,
  });
  const drift = dust(group, { count: 120, box: [36, 10, 36], centre: [0, 4, -2], color: 0xffe2c0, size: 0.08 });

  // ── The hilltop terrace: paving on a rock mesa ──
  const terrace = add({ x: 0, z: -2, top: 0, w: 32, h: 1, d: 32, color: 0x6d655b });   // x -16..16, z -18..14
  const rockGeo = new THREE.CylinderGeometry(23.5, 15, 16, 9, 3);
  const rp = rockGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {   // knock the cylinder about so it reads as rock
    const y = rp.getY(i);
    if (y > 7.9) continue;
    const k = 1 + Math.sin(i * 12.9898) * 0.08;
    rp.setXYZ(i, rp.getX(i) * k, y + Math.sin(i * 78.233) * 0.6, rp.getZ(i) * k);
  }
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(rockGeo, mat(0x4a3f3a, { roughness: 1 }));
  rock.position.set(0, -9.05, -2);
  rock.receiveShadow = true;
  group.add(rock);
  // Terrace walls: four long collision boxes, drawn as a row of modelled wall sections.
  const wallRuns = [
    { x: 0, z: -17.8, w: 32, d: 0.4 }, { x: 0, z: 13.8, w: 32, d: 0.4 },
    { x: -15.8, z: -2, w: 0.4, d: 32 }, { x: 15.8, z: -2, w: 0.4, d: 32 },
  ];
  const wallSpots = [];
  for (const r of wallRuns) {
    const s = add({ x: r.x, z: r.z, top: 0.8, w: r.w, h: 0.8, d: r.d, color: 0x7a7166 });
    s.mesh.visible = false; s.keepShadow = true;
    const along = r.w > r.d;
    const n = Math.round((along ? r.w : r.d) / 2);
    for (let i = 0; i < n; i++) {
      const u = -((n - 1) / 2) + i;
      wallSpots.push(along ? [r.x + u * 2, r.z, 0] : [r.x, r.z + u * 2, Math.PI / 2]);
    }
  }
  const walls = new THREE.InstancedMesh(boxGeo(2, 0.8, 0.4), mat(0x7a7166, { vertexColors: true }), wallSpots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  const UPY = new THREE.Vector3(0, 1, 0);
  wallSpots.forEach(([x, z, r], i) => walls.setMatrixAt(i, m4.compose(at.set(x, 0.4, z), q.setFromAxisAngle(UPY, r), sc.set(1, 1, 1))));
  walls.castShadow = true; walls.receiveShadow = true;
  dress(walls, 'Parapet');
  group.add(walls);
  // Lanterns along the walls, with warm halos.
  const lampSpots = [];
  for (let x = -14; x <= 14; x += 7) lampSpots.push([x, -17.8], [x, 13.8]);
  for (let z = -11; z <= 7; z += 9) lampSpots.push([-15.8, z], [15.8, z]);
  const lanterns = new THREE.InstancedMesh(boxGeo(0.3, 1.6, 0.3), mat(0x2e3238, { vertexColors: true }), lampSpots.length);
  const lampGlow = [], lampCol = [];
  lampSpots.forEach(([x, z], i) => {
    lanterns.setMatrixAt(i, m4.makeTranslation(x, 0.8 + 0.8, z));
    lampGlow.push(x, 2.2, z); lampCol.push(1, 0.72, 0.4);
  });
  dress(lanterns, 'Lantern');
  group.add(lanterns);
  group.add(halos(lampGlow, lampCol, 1.6));

  // ── The tower ──
  const towerBody = add({ x: 0, z: -8, top: 4, w: 8, h: 4, d: 8, color: 0x7a7166 });   // x -4..4, z -12..-4
  towerBody.mesh.visible = false; towerBody.keepShadow = true;
  // The roof parapet, with a gap on the east side where the stair arrives (z -10.9 .. -9.1).
  const roofWalls = [
    add({ x: 0, z: -11.85, top: 4.7, w: 8, h: 0.7, d: 0.3 }),
    add({ x: 0, z: -4.15, top: 4.7, w: 8, h: 0.7, d: 0.3 }),
    add({ x: -3.85, z: -8, top: 4.7, w: 0.3, h: 0.7, d: 8 }),
    add({ x: 3.85, z: -6.6, top: 4.7, w: 0.3, h: 0.7, d: 5.2 }),
    add({ x: 3.85, z: -11.5, top: 4.7, w: 0.3, h: 0.7, d: 1 }),
  ];
  for (const w of roofWalls) w.mesh.visible = false;
  place('Tower', 0, 2, -8, 0);
  // If the model can't load, show the plain boxes instead.
  prop('Tower').then((p) => { if (!p) { towerBody.mesh.visible = true; for (const w of roofWalls) w.mesh.visible = true; } });
  // The domed room in the middle of the roof.
  const domeBox = add({ x: 0, z: -8, top: 7, w: 2.9, h: 3, d: 2.9, color: 0x9fb3c4 });
  domeBox.mesh.visible = false;
  place('Dome', 0, 4, -8, 0);
  // The outside stair: 13 steps up the east face, then a landing beside the roof.
  const RISE = 4 / 13, RUN = 0.65;
  for (let i = 0; i < 13; i++) {
    const depth = i < 12 ? RUN : 1.6;
    const z0 = -1.5 - i * RUN;
    const s = add({ x: 5, z: z0 - depth / 2, top: (i + 1) * RISE, w: 1.6, h: (i + 1) * RISE, d: depth, color: 0x958b7e });
    s.mesh.visible = false; s.keepShadow = true;
  }
  place('Stair', 5, 0, -1.5, 0);
  ui.label('Stairs to the roof', 'sign', V(5, 1.6, -1.2));

  // ── The estate below, and its fog ──
  const below = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat(0x3b4a3c, { roughness: 1 }));
  below.rotation.x = -Math.PI / 2; below.position.y = -16;
  below.receiveShadow = false;
  group.add(below);
  // Roads between the districts, so it reads as one estate.
  for (const d of DISTRICTS) {
    const len = Math.hypot(d.x, d.z + 2);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(2.4, len), mat(0x5d5a55, { roughness: 1 }));
    road.rotation.x = -Math.PI / 2; road.rotation.z = Math.atan2(-d.x, -(d.z + 2));
    road.position.set(d.x / 2, -15.95, (d.z - 2) / 2);
    group.add(road);
  }
  // The district you can always see: the server farm, which is what you already know.
  const farm = { x: -26, z: 34 };
  const districtMesh = (spots, geo, colors) => {
    const im = new THREE.InstancedMesh(geo, mat(0xffffff), spots.length);
    spots.forEach((s, i) => {
      im.setMatrixAt(i, m4.compose(at.set(s[0], -16 + s[4] / 2, s[1]), q.setFromAxisAngle(UPY, s[5] || 0), sc.set(s[2], s[4], s[3])));
      im.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    });
    im.castShadow = false;
    return im;
  };
  const rnd = (i, k = 1) => (Math.sin(i * 91.7 + k * 13.3) * 0.5 + 0.5);
  {
    const spots = [];
    for (let i = 0; i < 12; i++) spots.push([farm.x - 7 + (i % 4) * 4.5, farm.z - 3 + Math.floor(i / 4) * 4, 3.4, 2, 2.6]);
    group.add(districtMesh(spots, new THREE.BoxGeometry(1, 1, 1), [0x2a313a, 0x353d48]));
    const blink = [], col = [];
    for (const s of spots) { blink.push(s[0], -13, s[1]); col.push(0.3, 0.9, 0.5); }
    group.add(halos(blink, col, 2.2));
  }
  const farmLbl = ui.label('The Server Farm<br><small>what you already know: bigger servers</small>', 'sign', V(farm.x, -9, farm.z));
  farmLbl.maxDist = 120;
  const districts = new Map();
  const cloudTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    for (let i = 0; i < 9; i++) {   // a lumpy cloud from a few soft blobs
      const x = 64 + Math.cos(i * 2.4) * 26 * (i % 3) / 2, y = 64 + Math.sin(i * 2.4) * 18 * (i % 3) / 2, r = 40 - (i % 3) * 8;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  for (const d of DISTRICTS) {
    const g = new THREE.Group();
    const spots = [];
    let geo, colors;
    if (d.id === 'queue') {           // a quay with a long, orderly line of containers and two cranes
      for (let i = 0; i < 14; i++) spots.push([d.x - 9 + (i % 7) * 3, d.z - 1 + Math.floor(i / 7) * 3.2, 2.6, 1.3, 1.3]);
      spots.push([d.x - 12, d.z + 6, 1, 1, 9], [d.x + 10, d.z + 6, 1, 1, 9]);   // cranes
      for (let i = 0; i < 3; i++) spots.push([d.x - 6 + i * 6, d.z - 7, 5, 1.8, 1.2]);   // boats waiting
      geo = new THREE.BoxGeometry(1, 1, 1);
      colors = [0xc0392b, 0x3b7bd4, 0xf2c230, 0x2e9e6a, 0xe67e22, 0x8e44ad, 0xc0392b];
    } else if (d.id === 'cache') {    // hedged gardens with little stores of ready-made answers
      for (let i = 0; i < 16; i++) spots.push([d.x - 9 + (i % 4) * 6, d.z - 9 + Math.floor(i / 4) * 6, 4.5, 4.5, 1.2]);
      for (let i = 0; i < 6; i++) spots.push([d.x - 6 + (i % 3) * 6, d.z - 3 + Math.floor(i / 3) * 6, 2, 2, 2.4]);
      geo = new THREE.BoxGeometry(1, 1, 1);
      colors = [0x2f6b3a, 0x3c8a48, 0x2f6b3a, 0x3c8a48, 0xe9dcc0];
    } else {                          // lots of small separate buildings, each with its own roof colour
      for (let i = 0; i < 20; i++) spots.push([d.x - 10 + (i % 5) * 5 + rnd(i) * 1.2, d.z - 8 + Math.floor(i / 5) * 5, 2.4, 2.4, 1.6 + rnd(i, 2) * 2.6, rnd(i, 3)]);
      geo = new THREE.BoxGeometry(1, 1, 1);
      colors = [0xd35400, 0x2980b9, 0x27ae60, 0x8e44ad, 0xc0392b, 0x16a085, 0xf39c12];
    }
    g.add(districtMesh(spots, geo, colors));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), mat({ queue: 0x6c7480, cache: 0x5f8a4a, split: 0xb9a27e }[d.id], { roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(d.x, -15.9, d.z);
    g.add(ground);
    g.visible = !!f.seen[d.id];
    group.add(g);
    // The fog: a few big soft cloud sprites, normal blending so they hide what's under them.
    const clouds = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xf2d6c8, transparent: true, opacity: f.seen[d.id] ? 0 : 0.95, depthWrite: false, fog: false }));
      const s = 22 + (i % 3) * 6;
      sp.scale.set(s, s * 0.6, 1);
      sp.position.set(d.x + Math.cos(i * 2.1) * 8, -10 + (i % 2) * 3, d.z + Math.sin(i * 2.1) * 6);
      sp.visible = !f.seen[d.id];
      group.add(sp);
      clouds.push(sp);
    }
    const lbl = ui.label(`${d.name}<br><small>${d.what}</small>`, 'sign', V(d.x, -6, d.z));
    lbl.maxDist = 130; lbl.show = !!f.seen[d.id];
    const lensLbl = ui.label('? something you don\'t know you don\'t know', 'lens', V(d.x, -4, d.z));
    lensLbl.maxDist = 130;
    districts.set(d.id, { ...d, g, clouds, lbl, lensLbl, fade: f.seen[d.id] ? 1 : 0 });
  }
  // Rolling fog everywhere else, so the estate feels bigger than what you can see.
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + 0.3;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xe8c8bc, transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
    sp.scale.set(40, 18, 1);
    sp.position.set(Math.cos(a) * 70, -11, -2 + Math.sin(a) * 70);
    group.add(sp);
  }

  // ── Telescopes on the roof, one for each district ──
  for (const d of districts.values()) {
    const s = add({ x: d.scope.x, z: d.scope.z, top: 4 + 1.7, w: 0.9, h: 1.7, d: 0.9, color: 0xc9a24a });
    dress(s.mesh, 'Telescope');
    s.mesh.rotation.y = Math.atan2(-(d.z - d.scope.z), d.x - d.scope.x);
    const stand = V(d.scope.x + (d.scope.x === 0 ? 0 : -Math.sign(d.scope.x) * 1.1), 4, d.scope.z + (d.scope.x === 0 ? 1.1 : 0));
    interactables.push({
      pos: stand, radius: 1.6,
      actions: { KeyE: { label: () => (f.seen[d.id] ? `Telescope · ${d.name}` : 'Look through the telescope'), btn: 'Look', fn: () => look(d) } },
    });
  }
  const LOOKS = {
    queue: [
      'Through the fog you make out a harbour. Ships drop their crates on the quay and sail straight off again.',
      'Nobody makes the ships wait while the crates are unpacked. The crates wait in a neat line, and dock workers deal with them one at a time.',
      'A sign on the quay says: Queue Docks. Leave it with us, we\'ll get to it.',
    ],
    cache: [
      'The fog lifts over walled gardens. Gardeners keep baskets of things they have already picked, so when someone asks for the same again, it\'s handed straight over.',
      'Handy when people keep asking for the same thing. Less handy when every request is different.',
    ],
    split: [
      'Below is a quarter of small buildings, each with its own roof and its own front door. Each one does a single job, and they send messengers to each other.',
      'Every building can be rebuilt without touching the others. It must have taken years to move everyone in.',
    ],
  };
  async function look(d) {
    // Look through the eyepiece: the view zooms out over the district, and aims
    // a little below it so the district shows above the dialog box.
    const dx = d.x - d.scope.x, dz = d.z - d.scope.z, len = Math.hypot(dx, dz);
    if (ctx.view) {
      ctx.view.pos.set(d.x - dx / len * 16, 4, d.z - dz / len * 16);
      ctx.view.look.set(d.x, -27, d.z);
      ctx.view.on = true;
    }
    if (ctx.cam) { ctx.cam.yaw = Math.atan2(-(d.x - player.pos.x), -(d.z - player.pos.z)); ctx.cam.pitch = 0.3; }
    const first = !f.seen[d.id];
    f.seen[d.id] = true; save();
    d.g.visible = true;
    d.lbl.show = true;
    await ui.dialog(`Telescope · ${d.name}`, LOOKS[d.id]);
    if (ctx.view) ctx.view.on = false;
    if (first) ui.toast(`New option on the ticket board: ${d.name}.`, 'good');
    const n = Object.keys(f.seen).length;
    if (first && n === DISTRICTS.length) ui.toast('That\'s the whole estate. Back to the ticket board.', 'good');
  }

  // ── The ticket board (breadth) ──
  const boardS = add({ x: 0, z: -4.7, top: 4 + 2.2, w: 2.4, h: 2.2, d: 0.2, color: 0xa77b4f });
  dress(boardS.mesh, 'FixBoard');
  boardS.mesh.rotation.y = Math.PI;   // the notes face the roof, not the drop
  ui.label('Ticket board', 'sign', V(0, 6.6, -4.9));
  const boardLens = ui.label('', 'lens', V(0, 5.4, -5.2));
  boardLens.maxDist = 12;
  lensLabels.push(boardLens);
  const fixesKnown = () => FIXES.filter((x) => !x.need || f.seen[x.need]);
  interactables.push({ pos: V(0, 4, -5.6), radius: 1.8, actions: { KeyE: { label: 'Read the ticket board', btn: 'Read', fn: board } } });
  async function board() {
    if (f.boardSolved) return ui.toast('The checkout ticket is closed. Invoices go out on a queue now.');
    const known = fixesKnown();
    const pick = await ui.dialog('Ticket board', [
      'TICKET 5120: "Checkout takes nine seconds. Customers give up halfway through."',
      'The notes underneath say most of that wait is the shop making a PDF invoice and emailing it, before it tells the customer "thanks".',
      known.length === 1 ? 'From up here, through the fog, you can only think of one fix.' : `You can see ${known.length} possible fixes now.`,
    ], [...known.map((x) => x.text), 'Not yet. I\'ll look around first.']);
    const fix = known[pick];
    if (!fix) return;
    if (fix.id === 'server') {
      ctx.addDebt(1, 'checkout now takes seven seconds and the hosting bill has doubled. The customer still waits for the PDF.');
      if (!f.boardHint) {
        f.boardHint = true; save();
        await ui.dialog('Gilly, over the radio', [
          'A bigger box is what you know best, so it\'s the first thing you reach for. I\'d do the same.',
          'But the trouble isn\'t power, it\'s that the customer waits for a job they don\'t need to wait for. You can\'t see much from up here in this fog. Try the telescopes.',
        ]);
      }
    } else if (fix.id === 'cache') {
      ui.toast('No change. Every invoice is different, so there\'s nothing to reuse. A cache only helps when the same answer is asked for again.', 'bad', 6000);
    } else if (fix.id === 'split') {
      ctx.addDebt(2, 'a year of rebuilding, and the new checkout service still waits for the new invoice service.');
    } else {
      f.boardSolved = true; save();
      await ui.dialog('Ticket board', [
        'Checkout now answers in under a second. The invoice lands in the customer\'s inbox a minute later, and nobody minds.',
        'You didn\'t need to know how to build a queue. You needed to know queues exist, and roughly what they cost. That only came from looking around.',
      ]);
      ctx.spawnKeystone('breadth', V(0, 5.3, -6.2));
    }
  }

  // ── Architecture or design: sort the decisions (archdesign) ──
  let carrying = null;
  const pileAt = V(-8.5, 0, 3);
  ui.label('Decisions to sort', 'sign', V(-8.5, 2.3, 3));
  const tableS = add({ x: -12.5, z: -3.5, top: 1.2, w: 2.0, h: 1.2, d: 1.1, color: 0x5e3e22 });
  dress(tableS.mesh, 'DraftTable');
  ui.label('Architect\'s table<br><small>hard to undo</small>', 'sign', V(-12.5, 2.4, -3.5));
  const benchS = add({ x: -12.5, z: 8, top: 0.95, w: 2.4, h: 0.95, d: 1.0, color: 0x8a5f38 });
  dress(benchS.mesh, 'Workbench');
  benchS.mesh.rotation.y = Math.PI;   // the vice and laptop face the terrace
  ui.label('Developers\' bench<br><small>easy to change</small>', 'sign', V(-12.5, 2.2, 8));
  const spots = { arch: [], dev: [] };
  const decisions = DECISIONS.map((c, i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.12), mat(0x3a4048));
    mesh.castShadow = true;
    dress(mesh, 'Tablet');
    group.add(mesh);
    const lbl = ui.label(c.text, '', V()); lbl.maxDist = 13;
    const lens = ui.label(`undo: ${c.undo}`, 'lens', V()); lens.maxDist = 9;
    lensLabels.push(lens);
    const home = V(pileAt.x - 1.4 + (i % 3) * 1.4, 0.4, pileAt.z - 0.5 + Math.floor(i / 3) * 1.2);
    const d = { ...c, mesh, lbl, lens, home, done: f.decisions.includes(c.id) };
    mesh.position.copy(home);
    return d;
  });
  function seatDecisions() {
    let a = 0, b = 0;
    for (const d of decisions) {
      if (!d.done) continue;
      if (d.arch) { d.mesh.position.set(-13.2 + (a % 3) * 0.7, 1.6, -3.5); d.mesh.rotation.set(-0.35, 0, 0); a++; }
      else { d.mesh.position.set(-13.2 + (b % 3) * 0.7, 1.35, 8); d.mesh.rotation.set(0, 0, 0); b++; }
    }
  }
  seatDecisions();
  for (const d of decisions) {
    interactables.push({
      get pos() { return d.mesh.position; }, radius: 1.4,
      get enabled() { return !d.done && !carrying; },
      actions: { KeyE: { label: `Pick up "${d.text}"`, btn: 'Pick up', fn: () => { carrying = d; } } },
    });
  }
  const dropAt = (where, pos, name) => interactables.push({
    pos, radius: 2.2,
    get enabled() { return !!carrying && !!carrying.text && 'arch' in carrying; },
    actions: { KeyE: { label: () => `Put "${carrying?.text}" on the ${name}`, btn: 'Put down', fn: () => sortDecision(where) } },
  });
  dropAt('arch', V(-12.5, 0, -2.4), 'architect\'s table');
  dropAt('dev', V(-12.5, 0, 6.9), 'developers\' bench');
  function sortDecision(where) {
    const d = carrying; carrying = null;
    if ((where === 'arch') !== d.arch) {
      d.mesh.position.copy(d.home);
      ui.toast(d.arch
        ? `"${d.text}" would take ${d.undo} to undo. That's a decision for the architect's table.`
        : `"${d.text}" takes ${d.undo} to change. Leave it to the people building it.`, 'bad', 5500);
      return;
    }
    d.done = true; f.decisions.push(d.id); save();
    seatDecisions();
    if (decisions.every((k) => k.done)) {
      ui.toast('Every decision is with the people best placed to make it.', 'good');
      ctx.spawnKeystone('archdesign', V(-10.5, 1.3, 2.2));
    }
  }

  // ── The trade-off balance (tradeoffs) ──
  const SX = 10, SZ = 1.5, PIVOT = 3.4, ARM = 2.5;
  const standS = add({ x: SX, z: SZ, top: 0.6, w: 2.0, h: 0.6, d: 1.2, color: 0x5a534b });
  standS.mesh.visible = false; standS.keepShadow = true;
  const pillar = add({ x: SX, z: SZ, top: 3.2, w: 0.4, h: 2.6, d: 0.4, color: 0x8a6a2a });
  pillar.mesh.visible = false;
  place('ScaleStand', SX, 0, SZ, 0);
  const beam = new THREE.Group();
  beam.position.set(SX, PIVOT, SZ);
  group.add(beam);
  prop('ScaleBeam').then((p) => { if (p) beam.add(new THREE.Mesh(p.geometry, p.material)); else beam.add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 0.2), mat(0xc9a24a))); });
  const pans = {};
  for (const [side, sx, name] of [['queue', -1, 'Queues · one to one'], ['topic', 1, 'Topic · broadcast to many']]) {
    const pan = new THREE.Group();
    group.add(pan);
    prop('ScalePan').then((p) => {
      const m = p ? new THREE.Mesh(p.geometry, p.material) : new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.6, 0.16, 16), mat(0xc9a24a));
      if (!p) m.position.y = -1.86;
      m.castShadow = true;
      pan.add(m);
    });
    const lbl = ui.label(name, 'sign', V());
    pans[side] = { pan, sx, lbl, load: [] };
  }
  ui.label('The trade-off scales', 'sign', V(SX, 5.1, SZ));
  const leverS = add({ x: SX, z: SZ - 2.6, top: 1.2, w: 0.8, h: 1.2, d: 0.6, color: 0x7a7166 });
  dress(leverS.mesh, 'Lever');
  leverS.mesh.rotation.y = Math.PI;
  ui.label('Decision lever', 'sign', V(SX, 2.0, SZ - 2.6));
  const wPile = V(13, 0, 8.5);
  ui.label('Weights', 'sign', V(13, 1.9, 8.5));
  const weights = WEIGHTS.map((c, i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), mat(0x3a3f46));
    mesh.castShadow = true;
    dress(mesh, 'Weight');
    group.add(mesh);
    const lbl = ui.label(c.text, '', V()); lbl.maxDist = 12;
    const home = V(wPile.x - 1.3 + (i % 3) * 1.3, 0.25, wPile.z - 0.6 + Math.floor(i / 3) * 1.2);
    mesh.position.copy(home);
    const w = { ...c, mesh, lbl, home, done: f.weights.includes(c.id) };
    if (w.done) pans[w.side].load.push(w);
    return w;
  });
  for (const w of weights) {
    interactables.push({
      get pos() { return w.mesh.position; }, radius: 1.4,
      get enabled() { return !w.done && !carrying; },
      actions: { KeyE: { label: `Pick up "${w.text}"`, btn: 'Pick up', fn: () => { carrying = w; } } },
    });
  }
  for (const side of ['queue', 'topic']) {
    interactables.push({
      pos: V(SX + pans[side].sx * ARM, 0, SZ), radius: 2.0,
      get enabled() { return !!carrying && 'side' in carrying; },
      actions: { KeyE: { label: () => `Put "${carrying?.text}" on the ${side === 'queue' ? 'queues' : 'topic'} pan`, btn: 'Put down', fn: () => loadPan(side) } },
    });
  }
  function loadPan(side) {
    const w = carrying; carrying = null;
    if (w.side !== side) {
      w.mesh.position.copy(w.home);
      ui.toast(side === 'queue'
        ? `"${w.text}" is something a broadcast topic does well. It belongs on the other pan.`
        : `"${w.text}" is a strength of one-to-one queues. It belongs on the other pan.`, 'bad', 5500);
      return;
    }
    w.done = true; f.weights.push(w.id); save();
    pans[side].load.push(w);
    if (weights.every((k) => k.done)) {
      ui.dialog('Gilly, over the radio', [
        'Three strengths each side, and the scales sit dead level. That\'s the honest answer most of the time: neither is better in general.',
        'What tips it is this system and what matters here. Go and read the brief on the decision lever.',
      ]);
    }
  }
  // How far the beam leans. Positive tips the topic side down.
  let tilt = 0;
  const weightOf = (w) => (w.key && f.scaleChosen ? 3 : 1);
  function wantTilt() {
    const sum = (side) => pans[side].load.reduce((n, w) => n + weightOf(w), 0);
    return THREE.MathUtils.clamp((sum('topic') - sum('queue')) * 0.09, -0.26, 0.26);
  }
  interactables.push({ pos: V(SX, 0, SZ - 3.6), radius: 1.6, actions: { KeyE: { label: 'Read the brief on the decision lever', btn: 'Read', fn: useLever } } });
  async function useLever() {
    if (f.scaleChosen) return ui.toast('You chose queues, and you named what it cost.');
    if (!weights.every((k) => k.done)) {
      return ui.dialog('Decision lever', [
        'BRIEF: "When an order is placed, Orders has to tell Payments, the Warehouse and the Fraud team."',
        'Load every weight onto the pan it belongs to first, so you can see what each choice is good at.',
      ]);
    }
    const pick = await ui.dialog('Decision lever', [
      'BRIEF: "When an order is placed, Orders has to tell Payments, the Warehouse and the Fraud team."',
      '"Each message carries the customer\'s card details and home address. A new team asks to read orders about once a year."',
      'Pull the lever towards one pan. What tips it?',
    ], [
      'Topic. Adding readers easily is always worth having.',
      'Queues. With card details on board, control over who reads each order matters more than easy new readers.',
      'Either. The scales are level, so it doesn\'t matter.',
    ]);
    if (pick === 1) {
      f.scaleChosen = true; save();
      await ui.dialog('Decision lever', [
        'The control weight glows and grows heavier. The scales tip towards queues.',
        'What you gave up: when the next team wants to read orders, someone has to change Orders to add their queue. Once a year, you can live with that.',
        'Same scales, a different system, and the answer flips. Trade-offs are only settled by the context.',
      ]);
      ctx.spawnKeystone('tradeoffs', V(SX, 1.4, SZ - 1.2));
    } else if (pick === 0) {
      ctx.addDebt(1, 'anyone who subscribes to the topic now sees every card number. Easy new readers weren\'t what this system needed.');
    } else if (pick === 2) {
      ui.toast('Level in general, but not for this system. Read the brief again: what is in each message?', 'bad', 5000);
    }
  }

  // ── The lamp seller (drivers) ──
  const stallS = add({ x: -5, z: 12, top: 1.1, w: 3, h: 1.1, d: 1.2, color: 0x8a5f38 });
  stallS.mesh.visible = false; stallS.keepShadow = true;
  place('Stall', -5, 0, 12, Math.PI);   // the counter's front faces north, towards the terrace
  const stallLamps = [], stallCols = [];
  for (let i = 0; i < 5; i++) { stallLamps.push(-6.2 + i * 0.6, 1.92, 11.25); stallCols.push(1, 0.75, 0.4); }
  group.add(halos(stallLamps, stallCols, 0.8));
  const pell = actor('merchant', { body: 0x2f8f83, skin: 0x8d5a3b, beard: null });
  pell.group.position.set(-5, 0, 13.2);
  group.add(pell.group);
  ui.label('Pell, the lamp seller', 'sign', V(-5, 3.5, 12.6));
  let talking = 0;
  interactables.push({ pos: V(-5, 0, 10.6), radius: 2.2, actions: { KeyE: { label: 'Talk to Pell', btn: 'Talk', fn: async () => { talking++; try { await talkPell(); } finally { talking--; } } } } });
  async function talkPell() {
    if (f.pellDone) {
      return ui.dialog('Pell', ['Two releases this week, and nothing broke. My rival across the square has noticed, I can tell you.']);
    }
    // Step 1: what does "fast" mean?
    if (!f.pellStage) {
      const a = await ui.dialog('Pell', [
        'Ah, you\'re the new owner! Good. My shop runs on your old systems, and I need it to be fast. Can you make it fast?',
      ], [
        'Sure. I\'ll add caching and more servers.',
        'Fast how? What happened that made you ask?',
        'How fast? Give me a number in milliseconds.',
      ]);
      if (a === 0) {
        ctx.addDebt(1, 'the pages already loaded in under a second. You fixed a problem nobody had.');
        return ui.dialog('Pell', ['Well... the pages were never slow, to be honest. That\'s not really what I meant.']);
      }
      if (a === 2) return ui.dialog('Pell', ['Milliseconds? I sell lamps. I don\'t know about milliseconds. Ask me what\'s going wrong.']);
      if (a !== 1) return;
      f.pellStage = 1; save();
    }
    // Step 2: listen to the story.
    if (f.pellStage === 1) {
      const b = await ui.dialog('Pell', [
        'What happened? Last month my rival across the square started selling gift cards. We decided to do the same in March.',
        'It\'s still not live. Every little change takes months, and every release breaks something else.',
      ], [
        'So the pages are loading slowly?',
        'So when you say fast, you mean getting new things out quickly.',
        'Then you need a faster database.',
      ]);
      if (b === 0) return ui.dialog('Pell', ['No, no, the pages are fine. It\'s the waiting for anything new that hurts.']);
      if (b === 2) return ui.dialog('Pell', ['Is a database why the gift cards are four months late? I don\'t think it is.']);
      if (b !== 1) return;
      f.pellStage = 2; save();
    }
    // Step 3: pick the fix that matches what they meant.
    const c = await ui.dialog('Pell', [
      'Exactly! Fast to change, fast to launch. So what do we do?',
    ], [
      'Add caching and bigger servers.',
      'Make small changes safe and quick to release: automated tests, and a pipeline so each part can ship on its own.',
      'Rewrite the whole shop from scratch in a new language.',
    ]);
    if (c === 0) return ctx.addDebt(1, 'the shop got quicker to load and no quicker to change. The gift cards are still stuck.');
    if (c === 2) return ctx.addDebt(2, 'a year with no new features at all while the rewrite happens. Pell is not impressed.');
    if (c !== 1) return;
    f.pellDone = true; save();
    await ui.dialog('Pell', [
      'So if a release can\'t break everything, we can release more often. And the gift cards could go live in weeks, not months?',
      'That\'s what I meant by fast all along. Thank you for asking instead of guessing.',
    ]);
    ctx.spawnKeystone('drivers', V(-5, 1.4, 9.6));
  }

  // ── The way home ──
  const portal = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 8, 24), glow(0xffc98a, 1.2));
  portal.position.set(10, 1.8, 12.6); group.add(portal);
  portal.add(halo(0xffc98a, 4.5, 0.5));
  ui.label('Back to the hub', 'sign', V(10, 3.7, 12.6));
  interactables.push({ pos: V(10, 0, 12.2), radius: 2.2, actions: { KeyE: { label: 'Return to the Old Data Centre', fn: () => ctx.goto('hub', 'observatory') } } });

  floor(terrace, solids, { base: '#8a7f72', gap: '#4a443d', hi: 'rgba(255,240,220,0.08)', vent: false, tile: 3.2, metalness: 0.05, roughness: 0.9 });

  function setLens(on) {
    for (const l of lensLabels) l.show = on;
    for (const d of districts.values()) d.lensLbl.show = on && !f.seen[d.id];
  }
  setLens(state.lens);

  // ── Every frame ──
  function update(dt, t) {
    drift(t);
    // Fog lifts over a district once a telescope has looked at it.
    for (const d of districts.values()) {
      if (!f.seen[d.id] || d.fade >= 1) continue;
      d.fade = Math.min(1, d.fade + dt / 2.5);
      for (const c of d.clouds) { c.material.opacity = 0.95 * (1 - d.fade); c.position.y += dt * 2; c.visible = d.fade < 1; }
      d.lensLbl.show = false;
    }
    // The estate's labels only make sense from up on the roof.
    const onRoof = player.pos.y > 3;
    farmLbl.show = onRoof;
    for (const d of districts.values()) {
      d.lbl.show = onRoof && !!f.seen[d.id];
      d.lensLbl.show = onRoof && state.lens && !f.seen[d.id];
    }
    if (state.lens) {
      const k = fixesKnown().length;
      boardLens.set(`You know ${k} fix${k === 1 ? '' : 'es'}${k < FIXES.length ? ` · ${FIXES.length - k} still hidden in the fog` : ''}`);
    }
    // The balance leans towards its heavier pan; the pans hang straight down from the beam ends.
    tilt += (wantTilt() - tilt) * Math.min(1, dt * 2);
    const wobble = Math.sin(t * 1.3) * 0.006;
    beam.rotation.z = -(tilt + wobble);
    for (const p of Object.values(pans)) {
      const a = tilt + wobble;
      const hx = SX + p.sx * ARM * Math.cos(a), hy = PIVOT - p.sx * ARM * Math.sin(a);
      p.pan.position.set(hx, hy, SZ);
      p.lbl.pos.set(hx, hy + 0.7, SZ);
      p.load.forEach((w, i) => {
        const ang = i / 3 * Math.PI * 2 + 0.5;
        const big = w.key && f.scaleChosen ? 1.35 : 1;
        w.mesh.scale.setScalar(big);
        w.mesh.position.set(hx + Math.cos(ang) * 0.42, hy - 1.78 + 0.25 * big, SZ + Math.sin(ang) * 0.42);
      });
    }
    // Anything carried floats above the player's head.
    if (carrying) carrying.mesh.position.set(player.pos.x, player.pos.y + 2.4, player.pos.z);
    for (const d of decisions) {
      d.lbl.pos.set(d.mesh.position.x, d.mesh.position.y + 0.65, d.mesh.position.z);
      d.lens.pos.set(d.mesh.position.x, d.mesh.position.y - 0.2, d.mesh.position.z + 0.3);
      d.lbl.show = !d.done || carrying === d;
      d.lens.show = state.lens && !d.done;
    }
    for (const w of weights) {
      w.lbl.pos.set(w.mesh.position.x, w.mesh.position.y + 0.55, w.mesh.position.z);
      w.lbl.show = !w.done || carrying === w;
    }
    // Pell turns to face you and gestures while talking.
    const dx = player.pos.x - pell.group.position.x, dz = player.pos.z - pell.group.position.z;
    const close = Math.hypot(dx, dz) < 6;
    const want = close || talking ? Math.atan2(dx, dz) + Math.PI : Math.sin(t * 0.5) * 0.3;
    let dr = want - pell.group.rotation.y;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    pell.group.rotation.y += dr * Math.min(1, dt * 4);
    pell.play(talking ? 'Talk' : close && !f.pellStage ? 'Wave' : 'Idle', 0.3);
    pell.update(dt);
    portal.rotation.z = t;
  }

  // Put back any keystones earned but not yet collected (e.g. after a reload).
  queueMicrotask(() => {
    if (f.boardSolved) ctx.spawnKeystone('breadth', V(0, 5.3, -6.2));
    if (decisions.every((k) => k.done)) ctx.spawnKeystone('archdesign', V(-10.5, 1.3, 2.2));
    if (f.scaleChosen) ctx.spawnKeystone('tradeoffs', V(SX, 1.4, SZ - 1.2));
    if (f.pellDone) ctx.spawnKeystone('drivers', V(-5, 1.4, 9.6));
    if (!f.obsIntro) {
      f.obsIntro = true; save();
      ui.dialog('Gilly, over the radio', [
        'Welcome to the Observatory. Think about the best engineers you\'ve worked with on a big estate.',
        'They weren\'t the ones who knew one storage array inside out. They knew a bit about every platform, so they knew which one fit, and who to call.',
        'Architects work the same way. Climb the stairs on the east side of the tower. There\'s a ticket on the roof, and telescopes that look out over the whole estate. Or they would, if it weren\'t for this fog.',
        'While you\'re here: there are decisions to sort on the west terrace, a set of scales on the east one, and Pell at the lamp stall keeps saying everything has to be "fast".',
      ]);
    }
  });

  return {
    group, solids, interactables, update, setLens,
    title: 'The Observatory',
    subtitle: 'Chapter 2 · Architectural Thinking',
    spawns: { start: { pos: V(4, 0, 8), facing: 0 } },
  };
}
