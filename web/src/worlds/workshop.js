// THE WORKSHOP: Chapter 8, Component-Based Thinking.
// Through a door off the tidied Departments: a maker's workshop with a film
// crew in it, shooting a training film nobody asked for. The makers are building
// a system for the Town Tool Library. Three keystones:
//   components   The library's wants are cards on a wall. Nigel has a box for
//                every *thing* (Tool Manager...), and one box swallows the lot.
//                Group the cards by who wants something done instead.
//   partitioning The benches stand by trade: Screens, Rules, Records. Carry one
//                small change round all three, then regroup by business area. The
//                benches spring back until the teams move too (Conway's law).
//   granularity  Twelve jobs in boxes: six crammed into one, six on their own.
//                Repack them until no box is too full and few wires cross.
// Once all three are earned the floor becomes one bay per business area.
//
// The humour is a deadpan workplace mockumentary: awkward pauses, a manager who
// admires himself, petty bench rivalries, and asides to camera (see aside()).
// All the people and lines are original.
import * as THREE from 'three';
import { box, boxGeo, mat, glow, moveTo } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halo, haloTexture, floor, tubes, poster, LOW } from '../look.js';
import { flutter } from '../audio.js';
import { dress, prop } from '../props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const css = (c) => '#' + new THREE.Color(c).getHexString(THREE.SRGBColorSpace);

// ── The business areas (the components), and the trades (the technical layers) ──
const AREAS = {
  cat: { name: 'Catalogue', does: 'what we have to lend', color: 0x4fb0c8, x: -14.2 },
  loan: { name: 'Loans', does: 'lending it and getting it back', color: 0xf0a030, x: -4.8 },
  rep: { name: 'Repairs', does: 'mending it', color: 0x6fae5a, x: 4.8 },
  fee: { name: 'Fees', does: 'the money', color: 0xd06a7a, x: 14.2 },
};
const AREA_IDS = Object.keys(AREAS);
const TRADES = {
  screens: { name: 'Screens', does: 'what people see', color: 0x5fb0b8, at: [-13, -12], lead: 'rowena' },
  rules: { name: 'Rules', does: 'how it decides', color: 0xa07ab8, at: [13, -12], lead: 'odette' },
  records: { name: 'Records', does: 'what it remembers', color: 0xc8a850, at: [0, -20], lead: 'nigel' },
};
const TRADE_IDS = Object.keys(TRADES);

// ── The story cards, in the order they come off the wall ──
const WHO = { Borrower: 0xf5e27a, Librarian: 0x9fd0f6, Mender: 0xb8e0a0, Bookkeeper: 0xf0b0c0 };
const CARDS = [
  { id: 'reserve', area: 'loan', who: 'Borrower', want: 'reserve a ladder for Saturday', short: 'reserve a ladder' },
  { id: 'late', area: 'fee', who: 'Bookkeeper', want: 'charge a fee when a tool comes back late', short: 'charge a late fee' },
  { id: 'browse', area: 'cat', who: 'Borrower', want: 'see which drills you have', short: 'see the drills' },
  { id: 'broken', area: 'rep', who: 'Mender', want: 'get a list of the tools that are broken', short: 'list broken tools' },
  { id: 'add', area: 'cat', who: 'Librarian', want: 'add a new tool, with a photo', short: 'add a new tool' },
  { id: 'deposit', area: 'fee', who: 'Borrower', want: 'have my deposit back', short: 'return a deposit' },
  { id: 'back', area: 'loan', who: 'Librarian', want: 'check a tool back in', short: 'check a tool in' },
  { id: 'safe', area: 'rep', who: 'Mender', want: 'mark a tool as mended and safe', short: 'mark it safe' },
];
// Why two cards don't belong on one trestle.
const APART = {
  'cat+loan': 'One is looking. The other is borrowing. You can look all day and never borrow anything. My uncle does.',
  'cat+rep': 'One is showing people what we\'ve got. The other is a person with a spanner. They\'ve never met.',
  'cat+fee': 'One is a picture of a drill. The other is money. If those two ever change together, something has gone very wrong.',
  'loan+rep': 'Lending a tool and mending a tool. The mender doesn\'t care who had it. Well, he does. But not officially.',
  'fee+loan': 'The tool comes back whether or not there\'s money involved. The bookkeeper could change every fee tomorrow and lending would carry on.',
  'fee+rep': 'The mender fixes it. The bookkeeper charges for things. When they do talk, it\'s about parking.',
};
const NAMES = {
  cat: { opts: ['Tool Manager', 'Catalogue: showing what we have to lend', 'General Information'], ok: 1 },
  loan: { opts: ['Loans: lending tools and getting them back', 'Borrower Manager', 'Saturday Things'], ok: 0 },
  rep: { opts: ['Tool Manager (Broken)', 'Miscellaneous', 'Repairs: mending tools and passing them safe'], ok: 2 },
  fee: { opts: ['Money Manager', 'Fees: charging and paying back', 'Library Admin'], ok: 1 },
};
const TRESTLES = [[-13.2, 0.6], [-8.6, 0.6], [-13.2, 5.0], [-8.6, 5.0]];

// ── The twelve jobs for the boxes, and which ones need each other ──
const JOBS = {
  add: { name: 'Add a tool', area: 'cat' }, photos: { name: 'Photos', area: 'cat' }, search: { name: 'Search', area: 'cat' },
  reserve: { name: 'Reserve', area: 'loan' }, lend: { name: 'Lend out', area: 'loan' }, back: { name: 'Take back', area: 'loan' },
  report: { name: 'Report a fault', area: 'rep' }, mend: { name: 'Mending list', area: 'rep' }, safety: { name: 'Safety check', area: 'rep' },
  late: { name: 'Late fees', area: 'fee' }, receipts: { name: 'Receipts', area: 'fee' }, deposits: { name: 'Deposits', area: 'fee' },
};
const JOB_IDS = Object.keys(JOBS);
const WIRES = [
  ['add', 'photos'], ['photos', 'search'], ['search', 'reserve'], ['reserve', 'lend'], ['lend', 'back'], ['back', 'report'],
  ['report', 'mend'], ['mend', 'safety'], ['safety', 'search'], ['back', 'late'], ['late', 'receipts'], ['receipts', 'deposits'],
];
const MAX_JOBS = 3, MAX_WIRES = 4;   // only one packing meets both, and it's the four business areas
const LADDER = ['search', 'reserve', 'lend', 'back', 'late', 'receipts', 'deposits'];   // one ladder, borrowed and returned
const PALLETS = [[7, -0.4], [10.5, -0.4], [14, -0.4], [17.5, -0.4], [7, 4.4], [10.5, 4.4], [14, 4.4], [17.5, 4.4]];
const FIRST_BOXES = [['add', 'photos', 'search', 'reserve', 'lend', 'back'], ['mend'], ['late'], ['deposits'], ['receipts'], ['report'], ['safety'], []];

const SET = V(0, 0, 46);   // the interview corner, well away from the workshop

export function build(ctx) {
  const { ui, state, save, player } = ctx;
  const group = new THREE.Group();
  const solids = [];
  const interactables = [];
  const lensLabels = [];
  const add = (o) => { const s = box(group, o); solids.push(s); return s; };
  const f = state.flags;
  f.wCards ||= 0;          // 0 not met Clive, 1 met, 2 Nigel's boxes have burst, 3 every card sorted
  f.wTables ||= [[], [], [], []];   // card ids on each trestle
  f.wNamed ||= [null, null, null, null];   // the area each trestle turned out to be
  f.wPlan ||= 0;           // 0 not started, 1 first job by trade, 2 lever is live, 3 sprang back, 4 teams moved, 5 second job, 6 the book, 7 done
  f.wStops ||= [];         // where the job in hand has been
  f.wLayout ||= 'trade';
  f.wSize ||= 0;           // 0 not started, 1 repacking, 2 done
  f.wBoxes ||= FIRST_BOXES.map((b) => [...b]);
  const has = (k) => state.keystones.has(k);
  const done = ['components', 'partitioning', 'granularity'].every(has);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), one = V(1, 1, 1), at = V(0, 0, 0), sc = V(1, 1, 1);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const place = (name, x, y, z, rotY = 0) => prop(name).then((p) => {
    if (!p) return null;
    const m = new THREE.Mesh(p.geometry, p.material);
    m.position.set(x, y, z); m.rotation.y = rotY;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  });
  // One conversation at a time, even across the pauses.
  let talking = 0;
  const act = (fn) => async (...a) => { if (talking) return; talking++; try { return await fn(...a); } finally { talking--; } };
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  function wrap(g, text, x, y, max, lh) {
    let line = '';
    for (const w of text.split(' ')) {
      if (line && g.measureText(`${line} ${w}`).width > max) { g.fillText(line, x, y); y += lh; line = w; } else line = line ? `${line} ${w}` : w;
    }
    g.fillText(line, x, y);
    return y + lh;
  }

  // ── Atmosphere: sawdust under tired tubes, then daylight once it's done ──
  atmosphere(ctx, group, done ? {
    sky: [0x3a5068, 0x6f8494, 0x2a2620],
    fog: [45, 130],
    hemi: [0xfff6e6, 0x5a4a38, 1.25],
    sun: { color: 0xffe8c0, intensity: 2.1, pos: [10, 26, -20], shadow: 28 },
    rim: { color: 0xcfe4ff, intensity: 0.5, pos: [-14, 10, 18] },
    lamps: [{ color: 0xfff0d0, pos: [0, 8, -20], w: 22, h: 4 }, { color: 0xffe0a8, pos: [0, 6, 8], w: 12, h: 3 }],
    envIntensity: 0.55,
  } : {
    sky: [0x15110c, 0x2f281c, 0x0f0c08],
    fog: [32, 100],
    hemi: [0xf4e6c4, 0x3e3020, 1.05],
    sun: { color: 0xffedc4, intensity: 1.5, pos: [6, 28, 10], shadow: 28 },
    rim: { color: 0xc8d8a0, intensity: 0.5, pos: [-18, 10, -24] },
    lamps: [{ color: 0xfff0b8, pos: [-10, 6, -8], w: 14, h: 3 }, { color: 0xfff0b8, pos: [10, 6, -8], w: 14, h: 3 }],
    envIntensity: 0.4,
  });
  const drift = dust(group, { count: done ? 60 : 130, box: [38, 4, 32], centre: [0, 2, -7], color: 0xffdfa8, size: 0.07 });   // sawdust

  // ── The room ──
  const WALL = done ? 0xe6dfd0 : 0xb8ab8c, TRIM = 0x4a3826;
  const ground = add({ x: 0, z: -7, top: 0, w: 40, h: 1, d: 34, color: 0x6e5a40 });   // x -20..20, z -24..10
  add({ x: 0, z: -24.2, top: 3.8, w: 40.8, h: 3.8, d: 0.4, color: WALL });
  add({ x: -20.2, z: -7, top: 3.8, w: 0.4, h: 3.8, d: 34.8, color: WALL });
  add({ x: 20.2, z: -7, top: 3.8, w: 0.4, h: 3.8, d: 34.8, color: WALL });
  add({ x: -10.9, z: 10.2, top: 3.8, w: 18.6, h: 3.8, d: 0.4, color: WALL });
  add({ x: 10.9, z: 10.2, top: 3.8, w: 18.6, h: 3.8, d: 0.4, color: WALL });
  const hall = add({ x: 0, z: 15.2, top: 0, w: 3.2, h: 1, d: 10.4, color: 0x7a6c54 });   // z 10..20.4
  add({ x: -1.8, z: 15.2, top: 3.4, w: 0.4, h: 3.4, d: 10.4, color: WALL });
  add({ x: 1.8, z: 15.2, top: 3.4, w: 0.4, h: 3.4, d: 10.4, color: WALL });
  add({ x: 0, z: 20.6, top: 3.4, w: 4, h: 3.4, d: 0.4, color: WALL });
  for (const [x, z, w, d] of [[0, -23.97, 40, 0.06], [-19.97, -7, 0.06, 34], [19.97, -7, 0.06, 34], [-10.9, 9.97, 18.6, 0.06], [10.9, 9.97, 18.6, 0.06]]) {
    const rail = new THREE.Mesh(boxGeo(w, 0.2, d), mat(TRIM));
    rail.position.set(x, 0.1, z);
    group.add(rail);
  }
  const tubeSpots = [];
  if (!done) for (const x of [-17, -10.5, -4, 4, 10.5, 17]) tubeSpots.push([x, 3.3, -23.88, 0]);
  for (const x of [-16, -9, 9, 16]) tubeSpots.push([x, 3.3, 9.88, 0]);
  for (const z of [-20, -13, -6, 1, 7]) tubeSpots.push([-19.88, 3.3, z, Math.PI / 2], [19.88, 3.3, z, Math.PI / 2]);
  for (const z of [12, 17]) tubeSpots.push([-1.58, 2.7, z, Math.PI / 2]);
  const flicker = tubes(group, tubeSpots, done ? { color: 0xfff6e4, gap: [1e9, 0] } : { onFlicker: flutter, gap: [4, 7], dead: [3, 11] });

  // The door back to the Departments, and a lift home.
  {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.08), mat(0x8a6a42, { roughness: 0.9 }));
    door.position.set(0, 1.05, 20.37);
    group.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x8a8f96, { metalness: 0.8, roughness: 0.3 }));
    knob.position.set(0.35, 1.0, 20.3);
    group.add(knob);
    ui.label('Back to the Departments', 'sign', V(0, 2.5, 20.1)).maxDist = 12;
    interactables.push({ pos: V(0, 0, 19.4), radius: 1.6, actions: { KeyE: { label: 'Go back to the Departments', btn: 'Go', fn: () => ctx.goto('departments', 'workshop') } } });
    const LZ = 12.6;
    const frame = new THREE.Mesh(boxGeo(2.0, 2.6, 0.2), mat(0x8a8f96, { vertexColors: true, metalness: 0.7, roughness: 0.35 }));
    frame.position.set(1.62, 1.3, LZ); frame.rotation.y = -Math.PI / 2;
    group.add(frame);
    for (const dz of [-0.42, 0.42]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.2, 0.8), mat(0xb8bcc0, { metalness: 0.8, roughness: 0.3 }));
      d.position.set(1.5, 1.12, LZ + dz);
      group.add(d);
    }
    ui.label('Lift to the Old Data Centre', 'sign', V(1.3, 3.1, LZ)).maxDist = 11;
    interactables.push({ pos: V(0.7, 0, LZ), radius: 1.4, actions: { KeyE: { label: 'Take the lift to the Old Data Centre', btn: 'Go', fn: () => ctx.goto('hub', 'bazaar') } } });
  }

  // ── Posters. Clive had them printed himself. ──
  const hang = (lines, small, x, y, z, ry) => {
    const p = poster(lines, { small, w: 1.9, h: 1.2 });
    p.position.set(x, y, z); p.rotation.y = ry;
    group.add(p);
  };
  hang(['Measure twice.', 'Then ask why', 'you\'re measuring.'], 'Founder\'s Handbook, page 9', -1.58, 1.9, 15, Math.PI / 2);
  hang(['There is no I', 'in TEAM.', 'There is in CLIVE.'], 'C. Purbright', -6, 2.1, 9.97, Math.PI);
  hang(['My door is', 'always open.'], '(it sticks)', 6, 2.1, 9.97, Math.PI);
  hang(['NIGEL\'S CLAMPS', 'Count: 14', 'I will know.'], '', done ? 19.97 : 9, 1.9, done ? -14 : -23.97, done ? -Math.PI / 2 : 0);
  hang(['Your opinion', 'matters.'], 'the suggestions box is full', 19.97, 2.0, -3.5, -Math.PI / 2);
  // Racks of timber along the walls. In the finished workshop most of it has been used.
  for (const [x, z, r] of done ? [[-19.4, -7.5, Math.PI / 2]] : [[-19.4, -7.5, Math.PI / 2], [-19.4, -17, Math.PI / 2], [19.4, -9, -Math.PI / 2], [19.4, -18, -Math.PI / 2], [-9, -23.4, 0], [16.5, -23.4, 0]]) {
    const s = add({ x, z, top: 2.4, w: r ? 0.8 : 3, h: 2.4, d: r ? 3 : 0.8 });
    s.mesh.visible = false; s.keepShadow = true;
    place('TimberRack', x, 1.2, z, r);
  }

  // Crates nobody has unpacked, offcuts, and drifts of sawdust.
  if (!done) {
    const spots = [[-18.9, -4.6], [-18.6, -11.6], [-18.8, -13.0], [18.8, -5.9], [18.7, -12.6], [-3.2, -23.2], [3.6, -23.1], [12.2, -23.2], [18.8, 8.6], [-18.8, 8.7], [-17.4, 9.0], [-2.7, 8.9]];
    const crates = new THREE.InstancedMesh(boxGeo(1.1, 1.0, 1.1), mat(0xa9825a, { vertexColors: true }), spots.length + 4);
    const put = (i, x, y, z, r, k) => crates.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromEuler(e3.set(0, r, 0)), sc.setScalar(k)));
    spots.forEach(([x, z], i) => {
      const k = 0.7 + rnd() * 0.35;
      put(i, x, k / 2, z, (rnd() - 0.5) * 0.5, k);
      if (i % 3 === 0) put(spots.length + i / 3, x, k + 0.28, z, rnd(), 0.55);
      const s = add({ x, z, top: k, w: 1.1 * k, h: k, d: 1.1 * k });
      s.mesh.visible = false; s.keepShadow = true;
    });
    crates.castShadow = true; crates.receiveShadow = true;
    dress(crates, 'Crate');
    group.add(crates);
    const n = LOW ? 40 : 170;
    const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.03, 0.07), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), n);
    const tone = [0xc9a878, 0xa9825a, 0xe0c898, 0x8a6a48].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      bits.setMatrixAt(i, m4.compose(at.set((rnd() - 0.5) * 38, 0.016, -23.4 + rnd() * 32.6), q.setFromEuler(e3.set(0, rnd() * 6.28, 0)), sc.set(0.4 + rnd() * 1.3, 1, 0.6 + rnd())));
      bits.setColorAt(i, tone[i % 4]);
    }
    bits.receiveShadow = true;
    group.add(bits);
  }

  // ════════════════════════════════════════════
  // The film crew, and the interview corner
  // ════════════════════════════════════════════
  {
    const s = add({ x: 4.2, z: 7.6, top: 1.6, w: 0.7, h: 1.6, d: 0.7 });
    s.mesh.visible = false; s.keepShadow = true;
    place('FilmCamera', 4.2, 0.8, 7.6, Math.PI - 0.35);
    interactables.push({ pos: V(4.2, 0, 6.4), radius: 1.3, actions: { KeyE: { label: 'The film crew\'s camera', btn: 'Look', fn: act(async () => {
      await ui.dialog('You', ['You look into the camera.', '…', 'You don\'t say anything. It felt right.']);
    }) } } });
    // The corner itself: a wall, a slatted blind, a plant that has given up.
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), mat(0x9aa08c));
    wall.position.copy(SET).add(V(0, 2, -1.6));
    group.add(wall);
    const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.07, 0.03), mat(0xd8d4c4), 22);
    for (let i = 0; i < 22; i++) slats.setMatrixAt(i, m4.compose(at.set(SET.x + 1.1, 0.95 + i * 0.1, SET.z - 1.5), q.setFromEuler(e3.set(0.5, 0, i === 7 ? 0.05 : 0)), one));
    group.add(slats);
    const glowPane = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.2), new THREE.MeshBasicMaterial({ color: 0xcfdce0 }));
    glowPane.position.set(SET.x + 1.1, 2.0, SET.z - 1.57);
    group.add(glowPane);
    place(done ? 'PlantGreen' : 'Plant', SET.x - 1.05, 1.0, SET.z - 0.9);
    const stand = new THREE.Mesh(boxGeo(0.6, 0.5, 0.6), mat(0x5a4a38, { vertexColors: true }));
    stand.position.set(SET.x - 1.05, 0.2, SET.z - 0.9);
    group.add(stand);
  }
  // People step out of the scene and talk to the camera.
  async function aside(n, lines) {
    const g = n.a.group;
    const home = g.position.clone(), rot = g.rotation.y;
    n.filming = true;
    g.position.copy(SET); g.rotation.y = Math.PI;
    const tall = innerWidth < innerHeight;
    ctx.view.pos.copy(SET).add(V(0.25, 1.62, tall ? 1.55 : 2.0));
    ctx.view.look.copy(SET).add(V(0.05, tall ? 1.05 : 1.25, 0));
    ctx.view.on = true;
    document.body.classList.add('filming');
    try { await ui.dialog(`${n.name}, to camera`, lines); } finally {
      g.position.copy(home); g.rotation.y = rot;
      n.filming = false;
      ctx.view.on = false;
      document.body.classList.remove('filming');
    }
  }

  // ── The people ──
  const npcs = {};
  function npc(key, id, look, name, title) {
    const a = actor(id, look);
    group.add(a.group);
    const lbl = ui.label(title, 'sign', V(0, 2.5, 0));
    lbl.maxDist = 16;
    npcs[key] = { a, name, lbl, face: 0, filming: false, wants: () => false };
    return npcs[key];
  }
  const clive = npc('clive', 'manager', { body: 0x3d4a5c, skin: 0xeab898 }, 'Clive', 'Clive, Workshop Manager');
  const rowena = npc('rowena', 'screens', { body: 0x4f8f9a, skin: 0xf0c6a6 }, 'Rowena', 'Rowena, Screens');
  const nigel = npc('nigel', 'records', { body: 0x8a7a4e, skin: 0xe6bfa0 }, 'Nigel', 'Nigel, Records');
  const odette = npc('odette', 'rules', { body: 0x7a5a86, skin: 0x9a684a }, 'Odette', 'Odette, Rules');
  // Where everyone stands depends on what's going on. face: 0 looks down the room, PI looks at the door.
  function seat() {
    const put = (n, x, z, face = Math.PI) => { n.a.group.position.set(x, 0, z); n.face = face; n.lbl.pos.set(x, 2.5, z); };
    put(clive, 2.4, 1.2);
    if (f.wLayout === 'area') { put(rowena, AREAS.cat.x, -13.2); put(odette, AREAS.loan.x, -13.2); put(nigel, AREAS.fee.x, -13.2); }
    else { put(rowena, -13, -7.6); put(odette, 13, -7.6); put(nigel, 0, -15.6); }
    const by = f.wLayout === 'area';
    rowena.lbl.set(`Rowena, ${by ? 'Catalogue' : 'Screens'}`); odette.lbl.set(`Odette, ${by ? 'Loans' : 'Rules'}`); nigel.lbl.set(`Nigel, ${by ? 'Fees' : 'Records'}`);
    if (!has('components')) put(nigel, -5.6, -2.4);
    else if (has('partitioning') && !done) { put(rowena, 4.6, 3.0, -Math.PI / 2); put(nigel, 12.2, -2.6); }
  }

  // ════════════════════════════════════════════
  // One: the wall of wants, Nigel's boxes, and four trestles
  // ════════════════════════════════════════════
  const WALLX = -19.75, WALLZ = 3.4;
  {
    const cork = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 6.6), mat(0xb88a52, { roughness: 1 }));
    cork.position.set(WALLX, 1.75, WALLZ);
    group.add(cork);
    ui.label('What the Town Tool Library wants', 'sign', V(WALLX + 0.2, 3.2, WALLZ)).maxDist = 18;
  }
  const cardGeo = new THREE.BoxGeometry(1.15, 0.8, 0.02);
  const cards = CARDS.map((c, i) => {
    const map = canvasTex(256, 178, (g) => {
      g.fillStyle = css(WHO[c.who]); g.fillRect(0, 0, 256, 178);
      g.fillStyle = 'rgba(0,0,0,0.75)'; g.font = '700 24px Helvetica, Arial, sans-serif';
      g.fillText(c.who, 16, 36);
      g.font = '23px Georgia, serif';
      wrap(g, `"I want to ${c.want}."`, 16, 72, 226, 29);
    });
    const m = new THREE.Mesh(cardGeo, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    m.castShadow = true;
    group.add(m);
    return { ...c, i, m, from: V(0, 0, 0), to: V(0, 0, 0), qf: new THREE.Quaternion(), qt: new THREE.Quaternion(), k: 1 };
  });
  const card = (id) => cards.find((c) => c.id === id);
  let carryCard = null;
  const tableOf = (id) => f.wTables.findIndex((t) => t.includes(id));
  const onWall = () => cards.filter((c) => tableOf(c.id) < 0 && c !== carryCard);
  const lyingFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const pinned = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
  function cardSpot(c, pos, quat) {
    const t = tableOf(c.id);
    if (t >= 0) {
      const k = f.wTables[t].indexOf(c.id);
      pos.set(TRESTLES[t][0] - 0.5 + k * 1.02, 0.9, TRESTLES[t][1]);
      quat.copy(lyingFlat);
    } else { pos.set(WALLX + 0.08, 2.25 - (c.i % 2) * 0.98, WALLZ + 2.3 - Math.floor(c.i / 2) * 1.52); quat.copy(pinned); }
  }
  function sendCard(c, pos, quat, delay = 0) {
    c.from.copy(c.m.position); c.qf.copy(c.m.quaternion); c.to.copy(pos); c.qt.copy(quat); c.k = -delay;
  }
  function cardsHome(now = false) {
    for (const c of cards) {
      if (c === carryCard) continue;
      const p = V(0, 0, 0), r = new THREE.Quaternion();
      cardSpot(c, p, r);
      c.m.scale.setScalar(1);
      if (now) { c.m.position.copy(p); c.m.quaternion.copy(r); c.k = 1; } else sendCard(c, p, r, c.i * 0.05);
    }
  }
  const trestles = TRESTLES.map(([x, z], i) => {
    const s = add({ x, z, top: 0.85, w: 2.0, h: 0.85, d: 1.1, color: 0xa9825a });
    dress(s.mesh, 'Trestle');
    const lbl = ui.label('', 'sign', V(x, 1.75, z));
    lbl.maxDist = 13;
    interactables.push({
      pos: V(x, 0, z), radius: 2.2, get enabled() { return !!carryCard; },
      actions: { KeyE: { label: () => `Lay the card on ${f.wTables[i].length ? 'this trestle' : 'an empty trestle'}`, btn: 'Lay', fn: act(() => layCard(i)) } },
    });
    return { lbl };
  });
  function refreshTrestles() {
    trestles.forEach((t, i) => {
      const a = f.wNamed[i];
      t.lbl.show = f.wCards >= 2;
      t.lbl.set(a ? `${AREAS[a].name}<br><small class="good">${AREAS[a].does}</small>` : f.wTables[i].length ? `${card(f.wTables[i][0]).short}, and…` : 'Empty trestle');
    });
  }
  // Nigel's boxes: one for every thing the library owns.
  const NB = [['Tool Manager', -15.4], ['Member Manager', -12.2], ['Form Manager', -9.0]];
  const nigelBoxes = f.wCards < 2 ? NB.map(([name, x]) => {
    const s = add({ x, z: -3.4, top: 1.0, w: 1.1, h: 1.0, d: 1.1, color: 0xa9825a });
    dress(s.mesh, 'Crate');
    const lbl = ui.label(name, 'sign', V(x, 1.7, -3.4));
    lbl.maxDist = 16;
    return { name, s, lbl, n: 0, grow: 1, want: 1 };
  }) : [];
  let burst = null;

  async function nigelSorts() {
    let t = 0, m = 0;
    for (const c of cards) {
      const b = c.id === 'deposit' ? nigelBoxes[1] : nigelBoxes[0];
      const n = c.id === 'deposit' ? ++m : ++t;
      setTimeout(() => sendCard(c, b.s.mesh.position.clone().setY(1.0 * b.want + 0.2), lyingFlat), c.i * 330);
      setTimeout(() => {
        c.m.scale.setScalar(0.01);
        b.n = n; b.want = 1 + (n - 1) * 0.17;
        b.lbl.set(`${b.name}<br><small class="${n > 4 ? 'bad' : ''}">${n} card${n > 1 ? 's' : ''}</small>`);
      }, c.i * 330 + 950);
    }
    nigelBoxes[2].lbl.set('Form Manager<br><small>0 cards</small>');
    await wait(3900);
    await ui.dialog('Nigel', ['Seven in Tool Manager. One in Member Manager. Form Manager is resting.', 'So that\'s working.', '…']);
    burst = { t: 0 };
    flutter();
    await wait(500);
    cardsHome();
    await wait(1300);
    f.wCards = 2; save();
    for (const b of nigelBoxes) { b.s.solid = false; b.s.mesh.visible = false; b.lbl.show = false; }
    refreshTrestles();
    await ui.dialog('Nigel', ['That\'s within tolerance.']);
    await aside(rowena, ['He laminated the labels.', '…', 'Before he had the boxes.']);
    await ui.dialog('Gilly, over the radio', [
      'You\'ve seen a server called MISC that ended up running payroll. Same trouble. Nigel made a box for each thing the library owns, and in a tool library, everything is about tools. So one box gets nearly everything, and its name tells you nothing about what it does.',
      'Read the cards again. Who is asking, and what are they trying to get done? Cards that are part of the same piece of work go on the same trestle.',
      'Take them off the wall one at a time. There are four empty trestles.',
    ]);
  }
  interactables.push({
    pos: V(-18.6, 0, WALLZ), radius: 2.6, get enabled() { return f.wCards >= 1 && f.wCards < 3; },
    actions: { KeyE: {
      label: () => (f.wCards < 2 ? 'Read the wall of wants' : carryCard ? 'Pin the card back up' : 'Take a card off the wall'),
      btn: () => (f.wCards < 2 ? 'Read' : carryCard ? 'Pin' : 'Take'),
      fn: act(async () => {
        if (f.wCards < 2) return ui.dialog('The wall of wants', ['Eight cards. Each one says who is asking, and what they want to get done.', 'Someone has added a ninth, in pen: "As Clive, I want to be asked how I am." It has been taken down and put back up several times.']);
        if (carryCard) { carryCard = null; cardsHome(); return; }
        const next = onWall()[0];
        if (!next) return;
        carryCard = next; next.k = 1;
        ui.toast(`${next.who}: "I want to ${next.want}."`, '', 5500);
      }),
    } },
  });
  async function layCard(i) {
    const c = carryCard, mates = f.wTables[i];
    if (mates.length) {
      const o = card(mates[0]);
      if (o.area !== c.area) {
        return ui.dialog('Rowena', [`"${c.short[0].toUpperCase()}${c.short.slice(1)}", next to "${o.short}"?`, APART[[c.area, o.area].sort().join('+')], 'Try another trestle.']);
      }
    } else {
      const twin = f.wTables.findIndex((t) => t.length && card(t[0]).area === c.area);
      if (twin >= 0) return ui.dialog('Rowena', [`There's already a trestle doing that sort of work. It's the one with "${card(f.wTables[twin][0]).short}" on it.`]);
    }
    carryCard = null;
    mates.push(c.id); save();
    cardsHome(); refreshTrestles();
    if (mates.length === 2) await nameTrestle(i, c.area);
    if (f.wNamed.every(Boolean)) await cardsDone();
  }
  let managerJoke = false;
  async function nameTrestle(i, area) {
    const { opts, ok } = NAMES[area];
    for (;;) {
      const pick = await ui.dialog('Name this trestle', [`"${card(f.wTables[i][0]).short}" and "${card(f.wTables[i][1]).short}". What is this part of the system for?`], opts);
      if (pick === ok) break;
      if (opts[pick].includes('Manager')) {
        await ui.dialog('Nigel', ['Finally. A proper name.']);
        if (!managerJoke) {
          managerJoke = true;
          await ui.dialog('Rowena', ['What does it do?']);
          await ui.dialog('Nigel', ['It manages.']);
          await ui.dialog('Rowena', ['…', 'Say what it does, not what it\'s near.']);
        } else await ui.dialog('Rowena', ['No.']);
      } else await ui.dialog('Rowena', [`"${opts[pick]}". So where would you put something that wasn't that?`, '…', 'Exactly. If anything could go in it, it isn\'t a name.']);
    }
    f.wNamed[i] = area; save();
    flutter(); refreshTrestles();
    ui.toast(`${AREAS[area].name}: ${AREAS[area].does}.`, 'good');
  }
  async function cardsDone() {
    f.wCards = 3; save();
    await ui.dialog('Clive', ['Four trestles. Catalogue, Loans, Repairs, Fees. You could explain that to anyone. You could explain it to Nigel.', 'It\'s actually what I\'ve been saying for years, in my own way. By not saying it. Letting people find it.']);
    await ui.dialog('Gilly, over the radio', [
      'Those four trestles are logical components: the main building blocks of a system, each named for the work it does. No servers, no code, no databases yet. Just what the system does, and where.',
      'You found them by asking who acts and what they\'re trying to do. The book calls that the actor/action approach. Another good way is to follow one piece of work from start to finish.',
      'What Nigel did also has a name, the entity trap: one component for each thing in the database. It feels tidy, and it tells you nothing.',
      'It\'s a first guess, mind. New wants will turn up, and the boxes will move.',
    ]);
    ctx.spawnKeystone('components', KS.components);
  }
  const KS = { components: V(-10.9, 1.4, 3.4), partitioning: V(-0.4, 1.4, -4.4), granularity: V(12.2, 1.4, 2.0) };

  // ════════════════════════════════════════════
  // Two: twelve benches, by trade or by business area
  // ════════════════════════════════════════════
  const benches = [];
  TRADE_IDS.forEach((t) => AREA_IDS.forEach((a, k) => {
    const [cx, cz] = TRADES[t].at;
    const trade = V(cx + (k % 2 ? 1.7 : -1.7), 0, cz + (k < 2 ? -1.6 : 1.6));
    const ti = TRADE_IDS.indexOf(t);
    const area = V(AREAS[a].x + [0, -2.1, 2.1][ti], 0, ti ? -16.9 : -20.7);
    const p = f.wLayout === 'area' ? area : trade;
    const s = add({ x: p.x, z: p.z, top: 0.95, w: 2.4, h: 0.95, d: 1.0 });
    s.mesh.visible = false; s.keepShadow = true;
    const body = add({ x: p.x, z: p.z + 0.86, top: 1.7, w: 0.6, h: 1.7, d: 0.5 });   // whoever works there
    body.mesh.visible = false;
    benches.push({ t, a, trade, area, s, body, phase: rnd() * 6 });
  }));
  const inst = (name, w, h, d, color, n) => {
    const m = new THREE.InstancedMesh(boxGeo(w, h, d), mat(color, { vertexColors: true }), n);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    dress(m, name);
    group.add(m);
    return m;
  };
  const benchMesh = inst('Workbench', 2.4, 0.95, 1.0, 0xa9825a, 12);
  const bodyMesh = inst('WorkerBody', 0.4, 1.7, 0.4, 0xd8a88a, 12);
  const coatMesh = inst('WorkerCoat', 0.56, 0.72, 0.36, 0xffffff, 12);
  benches.forEach((b, i) => coatMesh.setColorAt(i, new THREE.Color(TRADES[b.t].color)));
  let planK = f.wLayout === 'area' ? 1 : 0;     // 0 by trade, 1 by business area
  let move = null;                               // { to, back, t }
  let settle = 2;                                // frames left to zero the benches' movement
  function layBenches(t) {
    benches.forEach((b, i) => {
      const k = THREE.MathUtils.smoothstep(planK, 0, 1);
      const x = b.trade.x + (b.area.x - b.trade.x) * k, z = b.trade.z + (b.area.z - b.trade.z) * k;
      if (move || settle > 0) { moveTo(b.s, x, 0.475, z); moveTo(b.body, x, 0.85, z + 0.86); }
      if (move || settle > 0) benchMesh.setMatrixAt(i, m4.makeTranslation(x, 0.475, z));
      // The makers fidget at their benches: a small sway and a bob, each to their own beat.
      const s = Math.sin(t * 2.1 + b.phase);
      m4.compose(at.set(x, 0.85 + Math.abs(s) * 0.012, z + 0.86), q.setFromEuler(e3.set(0, Math.PI + s * 0.07, 0)), one);
      bodyMesh.setMatrixAt(i, m4); coatMesh.setMatrixAt(i, m4);
    });
    if (move || settle > 0) benchMesh.instanceMatrix.needsUpdate = true;
    bodyMesh.instanceMatrix.needsUpdate = coatMesh.instanceMatrix.needsUpdate = true;
    if (!move && settle > 0) settle--;
  }
  layBenches(0);
  // Tape on the floor round each group, a sign over it, and the paths worn between them.
  const byTrade = new THREE.Group(), byArea = new THREE.Group();
  group.add(byTrade, byArea);
  const tape = (g, x0, z0, x1, z1, color) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (const [x, z, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, 0.09], [(x0 + x1) / 2, z1, x1 - x0, 0.09], [x0, (z0 + z1) / 2, 0.09, z1 - z0], [x1, (z0 + z1) / 2, 0.09, z1 - z0]]) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m);
      s.position.set(x, 0.012, z);
      g.add(s);
    }
  };
  const signs = { trade: [], area: [] };
  for (const t of TRADE_IDS) {
    const T = TRADES[t], [x, z] = T.at;
    tape(byTrade, x - 3.5, z - 2.8, x + 3.5, z + 3.1, T.color);
    const l = ui.label(`${T.name}<br><small>${T.does}</small>`, 'sign', V(x, 3.1, z));
    l.maxDist = 40; signs.trade.push(l);
  }
  for (const a of AREA_IDS) {
    const A = AREAS[a];
    tape(byArea, A.x - 4.2, -22.4, A.x + 4.2, -14.5, A.color);
    const l = ui.label(`${A.name}<br><small>${A.does}</small>`, 'sign', V(A.x, 3.1, -18));
    l.maxDist = 40; signs.area.push(l);
  }
  {   // footprints: every job walks to every trade and back
    const steps = [];
    const route = [[1.4, -1.5], [-10.5, -8.4], [10.5, -8.4], [2.6, -16.4], [1.4, -1.5]];
    for (let i = 1; i < route.length; i++) {
      const [x0, z0] = route[i - 1], [x1, z1] = route[i];
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.42), r = Math.atan2(x1 - x0, z1 - z0);
      for (let k = 0; k < n; k++) {
        const side = k % 2 ? 0.13 : -0.13;
        steps.push([x0 + (x1 - x0) * k / n + Math.cos(r) * side, z0 + (z1 - z0) * k / n - Math.sin(r) * side, r]);
      }
    }
    const feet = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 8).scale(0.7, 1.5, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xd8c090, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), steps.length);
    steps.forEach(([x, z, r], i) => feet.setMatrixAt(i, m4.compose(at.set(x, 0.011, z), q.setFromEuler(e3.set(0, r, 0)), one)));
    byTrade.add(feet);
  }
  const lensTrade = ui.label('Grouped by trade.<br><span class="bad">Every job visits all three.</span>', 'lens', V(0, 2.2, -11));
  const lensArea = ui.label('Grouped by business area.<br>Most jobs stay in one bay.', 'lens', V(0, 2.2, -12.4));
  function refreshPlan() {
    const a = f.wLayout === 'area';
    byTrade.visible = !a; byArea.visible = a;
    for (const l of signs.trade) l.show = !a;
    for (const l of signs.area) l.show = a && !done;
    lensTrade.show = state.lens && !a; lensArea.show = state.lens && a;
  }
  // Slide the benches: all the way, or most of the way and then back.
  function slide(to, back = false) {
    return new Promise((resolve) => {
      move = { from: planK, to, back, t: 0, resolve };
      // High enough to see every bench. A phone held upright sees less from side to side, so go higher.
      if (innerWidth < innerHeight) { ctx.view.pos.set(0, 34, 12); ctx.view.look.set(0, 0, -10); }
      else { ctx.view.pos.set(0, 17, 5); ctx.view.look.set(0, 0, -14); }
      ctx.view.on = true;
      document.body.classList.add('wide');
      byTrade.visible = byArea.visible = false;
      for (const l of [...signs.trade, ...signs.area]) l.show = false;
      flutter();
    });
  }
  // The job in your hands, on a tray.
  const tray = new THREE.Group();
  {
    const base = new THREE.Mesh(boxGeo(0.6, 0.06, 0.45), mat(0x8a6a42, { vertexColors: true }));
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.32), mat(0xf7f2e4));
    sheet.position.y = 0.05; sheet.rotation.y = 0.12;
    tray.add(base, sheet);
    group.add(tray);
  }
  const trayLbl = ui.label('', '', V(0, 0, 0));
  const JOB = { late: 'First day late is free', green: 'Every screen goes green' };
  const jobNow = () => (f.wPlan === 1 || f.wPlan === 4 ? 'late' : f.wPlan === 5 ? 'green' : null);
  const stopsLeft = () => {
    const want = f.wPlan === 1 ? TRADE_IDS : f.wPlan === 4 ? ['fee'] : f.wPlan === 5 ? AREA_IDS : [];
    return want.filter((s) => !f.wStops.includes(s));
  };
  // A bobbing marker over each place the job still has to go.
  const markers = Object.fromEntries([...TRADE_IDS.map((t) => [t, V(TRADES[t].at[0], 3.6, TRADES[t].at[1] + 3.4)]), ...AREA_IDS.map((a) => [a, V(AREAS[a].x, 3.6, -13.2)]), ['clive', V(2.4, 3.3, 1.2)]].map(([k, p]) => {
    const h = halo(0xffc94a, 1.6, 0.9);
    h.position.copy(p); h.visible = false;
    group.add(h);
    return [k, h];
  }));
  function refreshJob() {
    const j = jobNow();
    tray.visible = !!j; trayLbl.show = !!j;
    if (j) trayLbl.set(`${JOB[j]}<br><small>${f.wStops.length ? `been to ${f.wStops.length}` : 'just started'}</small>`);
    const left = stopsLeft();
    for (const [k, h] of Object.entries(markers)) h.visible = k === 'clive' ? !!j && !left.length : left.includes(k) && f.wPlan !== 4;
  }
  async function stopAt(k, lines) {
    f.wStops.push(k); save();
    refreshJob();
    for (const [n, l] of lines) await (typeof n === 'string' ? ui.dialog(n, l) : aside(n, l));
    if (!stopsLeft().length) ui.toast('That\'s everyone. Take it back to Clive.', 'good');
  }
  const TRADE_TALK = {
    screens: () => [
      ['Rowena, Screens', ['"First day late is free." I can put that on the screen. I can\'t make it true, that\'s Rules. And I can\'t remember it, that\'s Records.', 'There are two jobs ahead of yours. One is a photo page. The other is Clive\'s birthday page.', '…', 'It\'s in March.', 'There. That\'s my third of it. Day three.']],
    ],
    rules: () => [
      ['Odette, Rules', ['…', 'Right.', '…', 'I don\'t know what a late fee is. I just do the rules.', '…', 'Done. Day five.']],
      [odette, ['People ask if I find it interesting.', '…', '…', 'They do ask.']],
    ],
    records: () => [
      ['Nigel, Records', ['You can\'t just turn up. You need a form.', 'No, that\'s the form for requesting the form.', '…', 'I\'ll let it go this once. I\'ve written down that I let it go.', 'One new column in the records. Day nine.']],
    ],
  };
  const GREEN_TALK = {
    cat: () => [['Rowena, Catalogue', ['Green. All right. What green?', '…', 'He didn\'t say, did he.', 'Done. It\'s a sort of sage.']]],
    loan: () => [['Odette, Loans', ['Green.', '…', 'Done. It\'s dark.']]],
    rep: () => [['The Repairs bay', ['Somebody in a green coat of paint waves you through. The screens are green. So is the kettle.']]],
    fee: () => [['Nigel, Fees', ['I\'ve gone for regulation green. I\'d like it noted that nobody else has.', 'You\'ve now got four greens. I\'m not saying anything.']]],
  };
  async function visit(k) {
    const left = stopsLeft();
    if (!left.includes(k)) {
      if (f.wPlan === 4 && k !== 'fee') return ui.dialog(AREAS[k].name, [`Late fees? Not us. This is ${AREAS[k].name}: ${AREAS[k].does}. We don't even need to know.`]);
      return ui.dialog(AREAS[k]?.name || TRADES[k].name, ['You\'ve been here already with that one.']);
    }
    if (f.wPlan === 1) return stopAt(k, TRADE_TALK[k]());
    if (f.wPlan === 4) return stopAt('fee', [
      ['Nigel, Fees', ['First day late is free. Hold on.', 'Our screens person has changed the screen. Our rules person has changed the rule. I\'ve added the column. We didn\'t have to stand up.', '…', 'I stood up anyway. Day one.']],
      [nigel, ['I\'ve been put in Fees. I\'ve marked out my part of the bay with tape.', 'It\'s two metres forty. Rowena\'s is two metres thirty.', '…', 'I\'m not going to say anything. She\'ll find out.']],
    ]);
    return stopAt(k, GREEN_TALK[k]());
  }
  for (const a of AREA_IDS) {
    interactables.push({
      pos: V(AREAS[a].x, 0, -12.2), radius: 2.4, get enabled() { return !!jobNow() && f.wLayout === 'area' && !move; },
      actions: { KeyE: { label: () => `Take the job to ${AREAS[a].name}`, btn: 'Hand over', fn: act(() => visit(a)) } },
    });
  }
  // The floor-plan lever.
  const LX = -2.6, LZ = -5.4;
  {
    const s = add({ x: LX, z: LZ, top: 1.1, w: 0.4, h: 1.1, d: 0.4, color: 0x8a6a42 });
    s.keepShadow = true;
    ui.label('Floor-plan lever', 'sign', V(LX, 2.1, LZ)).maxDist = 12;
  }
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 0.07).translate(0, 0.35, 0), mat(0xb8402a));
  handle.position.set(LX, 1.05, LZ);
  group.add(handle);
  const leverHalo = halo(0xffc94a, 1.1, 0.7);
  leverHalo.position.set(LX, 1.6, LZ);
  group.add(leverHalo);
  const pullLever = act(async () => {
    if (done || f.wPlan >= 4) return ui.dialog('Floor-plan lever', ['The benches are staying where they are. Clive has asked for the lever to be named after him.']);
    if (f.wPlan < 2) return ui.dialog('Floor-plan lever', ['A lever that slides the whole workshop round. Two settings: BY TRADE and BY BUSINESS AREA. The second one still has the plastic film on it.']);
    const pick = await ui.dialog('Floor-plan lever', [f.wPlan === 3 ? 'The teams are still sitting by trade. Pull it again anyway?' : 'Slide the benches into one bay for each business area: Catalogue, Loans, Repairs, Fees?'], ['Pull it', 'Not yet']);
    if (pick !== 0) return;
    await slide(0.8, true);
    const first = f.wPlan === 2;
    f.wPlan = 3; save(); refreshPlan();
    if (!first) return ui.dialog('Rowena', ['…', 'Same people, same corners. It\'s going to keep doing that.']);
    await ui.dialog('Clive', ['Lovely. And then it all came back. Which is also lovely.', 'I\'ve kept the teams as they were, you see. Screens with Screens, Rules with Rules. For morale. They sit together, they have lunch together, they stop talking when I come in together.']);
    await ui.dialog('Gilly, over the radio', [
      'Watch the benches: they went back to where the people are. That\'s Conway\'s law. Organisations end up building systems shaped like the way they talk to each other. Three teams split by trade will always give you a system in three slabs.',
      'You\'ve lived it. Separate network, storage and server teams, and one new service means three tickets in three queues.',
      'If you want a different shape of system, change the shape of the teams first. Have a word with Clive.',
    ]);
  });
  interactables.push({ pos: V(LX, 0, LZ + 0.9), radius: 1.5, get enabled() { return !move && !jobNow(); }, actions: { KeyE: { label: 'The floor-plan lever', btn: () => (f.wPlan >= 2 && f.wPlan < 4 ? 'Pull' : 'Look'), fn: pullLever } } });

  async function moveTeams() {
    const pick = await ui.dialog('Clive', ['The benches won\'t stay put, and I\'ve told them how disappointed I am. What do you want me to do with the teams?'], [
      'Leave them as they are, and pull the lever harder',
      'One from each trade in every bay: a screens person, a rules person and a records person',
      'One big team of twelve, called Clive',
    ]);
    if (pick === 0) return ui.dialog('Rowena', ['…', 'Harder.']);
    if (pick === 2) {
      await ui.dialog('Clive', ['I didn\'t want to be the one to say it.', '…', 'Rowena\'s shaking her head. She\'s overcome.']);
      return ui.dialog('Rowena', ['Twelve people round every job isn\'t a team. It\'s a queue with a name.']);
    }
    await ui.dialog('Clive', ['Break up the trades. Right. They\'ll be devastated. I\'ll tell them gently.', 'EVERYBODY MOVE.']);
    f.wLayout = 'area'; f.wPlan = 4; f.wStops = []; save();
    await slide(1);
    seat(); refreshPlan(); refreshJob();
    await aside(clive, ['It\'s hard, breaking up a team. You\'re not just a boss to them. You\'re a friend, a father figure, a…', '…', 'It took eleven seconds. Nobody looked back.']);
    await ui.dialog('Clive', ['The benches are staying put. So let\'s try that same job again. "First day late is free." Off you go. You work out which bay.']);
  }
  async function readBook() {
    if (f.wPlan < 6) return ui.dialog('The request book', ['Everything the Town Tool Library asked for last year. It has a ribbon in it.', 'Clive has signed every page, though it isn\'t that sort of book.']);
    if (f.wPlan > 6) return ui.dialog('The request book', ['Sixteen changes to one area. Three to every screen. One bell. The benches are laid out for the sixteen.']);
    const pick = await ui.dialog('The request book', [
      'Last year\'s twenty requests. Sixteen changed one part of the library: a fee, a loan rule, how repairs are logged.',
      'Three changed every screen at once, like the green. The last one is from Clive, and asks for a bell.',
      'So which way should the workshop be laid out?',
    ], [
      'By trade. The green job would only have needed one bench',
      'By business area. There\'s no downside to it',
      'By business area. Most requests stay in one bay, and we accept that a few will visit all four',
    ]);
    if (pick === 0) return ui.dialog('Rowena', ['It would. Three times a year. And the other sixteen would each go round the whole building.', 'If the book were mostly greens, I\'d be with you.']);
    if (pick === 1) return ui.dialog('Rowena', ['…', 'We have four greens.']);
    f.wPlan = 7; save();
    await ui.dialog('Clive', ['And the bell?']);
    await ui.dialog('Rowena', ['No.']);
    await ui.dialog('Gilly, over the radio', [
      'Laying a system out by trade is called technical partitioning: a screens layer, a rules layer, a records layer. Laying it out by business area is domain partitioning. It\'s one of the first big choices an architect makes.',
      'Neither is right by nature. By trade keeps each kind of skill together, and a change to one whole layer is easy. But a business change smears across every layer. By business area, a business change stays in one place, and you pay with some repetition. Four greens.',
      'What decides it is which kind of change turns up most. You looked in the book. Good.',
    ]);
    ctx.spawnKeystone('partitioning', KS.partitioning);
  }
  {
    const s = add({ x: -2.6, z: 1.2, top: 1.2, w: 0.6, h: 1.2, d: 0.5, color: 0x8a6a42 });
    dress(s.mesh, 'Lectern');
    ui.label('Request book', 'sign', V(-2.6, 1.9, 1.2)).maxDist = 11;
    interactables.push({ pos: V(-2.6, 0, 2.2), radius: 1.4, get enabled() { return !jobNow(); }, actions: { KeyE: { label: 'Read the request book', btn: 'Read', fn: act(readBook) } } });
  }

  // ════════════════════════════════════════════
  // Three: twelve jobs in boxes, too big and too small
  // ════════════════════════════════════════════
  const BS = 0.62;
  const blocks = Object.fromEntries(JOB_IDS.map((id) => {
    const map = canvasTex(128, 128, (g) => {
      g.fillStyle = '#c9a878'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#8a6a42'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120);
      g.fillStyle = '#2a1e12'; g.font = '700 25px Helvetica, Arial, sans-serif'; g.textAlign = 'center';
      const words = JOBS[id].name.split(' ');
      const rows = words.length > 2 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : words;
      rows.forEach((w, i) => g.fillText(w, 64, 72 - (rows.length - 1) * 15 + i * 31, 108));
    });
    const mm = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(BS, BS, BS), mm);
    m.castShadow = true;
    group.add(m);
    return [id, { id, m, to: V(0, 0, 0) }];
  }));
  const pallets = PALLETS.map(([x, z], i) => {
    const s = add({ x, z, top: 0.16, w: 2.3, h: 0.16, d: 1.7, color: 0xa9825a });
    dress(s.mesh, 'Pallet');
    const wallM = new THREE.MeshStandardMaterial({ color: 0xffc94a, transparent: true, opacity: 0.16, depthWrite: false, roughness: 0.4 });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wallM);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shell.geometry), new THREE.LineBasicMaterial({ color: 0xffc94a }));
    shell.add(edges);
    group.add(shell);
    const stop = add({ x, z, top: 1.6, w: 2.2, h: 1.6, d: 1.5 });
    stop.mesh.visible = false; stop.solid = false;
    const lbl = ui.label('', 'sign', V(x, 2.1, z));
    lbl.maxDist = 12;
    interactables.push({
      pos: V(x, 0, z), radius: 2.3, get enabled() { return f.wSize === 1 && !run && (!!carryJob || f.wBoxes[i].length > 0); },
      actions: { KeyE: {
        label: () => (carryJob ? `Put "${JOBS[carryJob].name}" ${f.wBoxes[i].length ? 'in this box' : 'on the empty pallet'}` : `Take a job out of this box (${f.wBoxes[i].length} inside)`),
        btn: () => (carryJob ? 'Put' : 'Take'), fn: act(() => useBox(i)),
      } },
    });
    return { x, z, shell, wallM, edges, stop, lbl };
  });
  let carryJob = null, run = null;
  const wireMats = { near: new THREE.MeshStandardMaterial({ color: 0x5be37d, emissive: 0x2fa050, emissiveIntensity: 0.7 }), far: new THREE.MeshStandardMaterial({ color: 0xff8a3d, emissive: 0xe05a10, emissiveIntensity: 0.9 }) };
  const wires = WIRES.map(([a, b]) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), wireMats.near); group.add(m); return { a, b, m }; });
  const boxOf = (id) => f.wBoxes.findIndex((b) => b.includes(id));
  const crosses = (a, b) => boxOf(a) !== boxOf(b);
  const biggest = () => Math.max(...f.wBoxes.map((b) => b.length));
  const wireCount = () => WIRES.filter(([a, b]) => crosses(a, b)).length;
  const gauge = ui.label('', 'sign', V(12.2, 3.5, 2.0));
  gauge.maxDist = 26;
  function layBoxes(now = false) {
    f.wBoxes.forEach((b, i) => {
      const P = pallets[i];
      b.forEach((id, k) => {
        const n = b.length, row = Math.floor(k / 3), inRow = Math.min(3, n - row * 3);
        blocks[id].to.set(P.x + (k % 3 - (inRow - 1) / 2) * 0.68, 0.16 + BS / 2 + row * (BS + 0.03), P.z);
        if (now) blocks[id].m.position.copy(blocks[id].to);
      });
      const rows = Math.ceil(b.length / 3), h = rows * (BS + 0.03) + 0.12;
      P.shell.visible = b.length > 0;
      P.shell.scale.set(Math.min(3, b.length) * 0.68 + 0.14, h, BS + 0.22);
      P.shell.position.set(P.x, 0.16 + h / 2, P.z);
      const same = b.length === 3 && b.every((id) => JOBS[id].area === JOBS[b[0]].area) ? AREAS[JOBS[b[0]].area] : null;
      const col = f.wSize === 2 && same ? same.color : b.length > MAX_JOBS ? 0xff5030 : 0xffc94a;
      P.wallM.color.set(col); P.edges.material.color.set(col);
      P.stop.solid = b.length > 0;
      P.stop.box.max.y = 0.16 + h;
      P.lbl.pos.y = 0.6 + h;
      P.lbl.set(!b.length ? 'Empty pallet' : f.wSize === 2 && same ? `${same.name}<br><small class="good">3 jobs</small>` : `${b.length} job${b.length > 1 ? 's' : ''}${b.length > MAX_JOBS ? '<br><small class="bad">too full to test in a day</small>' : ''}`);
      P.lbl.show = f.wSize > 0;
    });
    for (const w of wires) {
      if (carryJob === w.a || carryJob === w.b) { w.m.visible = false; continue; }
      w.m.visible = true;
      const A = blocks[w.a].to.clone(), B = blocks[w.b].to.clone(), far = crosses(w.a, w.b);
      A.y += BS / 2; B.y += BS / 2;
      const mid = A.clone().lerp(B, 0.5);
      mid.y = Math.max(A.y, B.y) + (far ? 1.3 : 0.4);
      w.m.geometry.dispose();
      w.m.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, mid, B), 18, far ? 0.035 : 0.025, 5);
      w.m.material = far ? wireMats.far : wireMats.near;
    }
    const n = biggest(), x = wireCount();
    gauge.show = f.wSize > 0 && !done;
    gauge.set(carryJob ? 'Repacking…' : `Fullest box: <span class="${n > MAX_JOBS ? 'bad' : 'good'}">${n} jobs</span> <small>(${MAX_JOBS} or fewer)</small><br>Wires between boxes: <span class="${x > MAX_WIRES ? 'bad' : 'good'}">${x}</span> <small>(${MAX_WIRES} or fewer)</small>`);
  }
  async function useBox(i) {
    const b = f.wBoxes[i];
    if (carryJob) {
      const id = carryJob;
      carryJob = null;
      f.wBoxes[boxOf(id)].splice(f.wBoxes[boxOf(id)].indexOf(id), 1);
      b.push(id); save();
      layBoxes();
      if (biggest() <= MAX_JOBS && wireCount() <= MAX_WIRES) ui.toast('Both gauges are happy. Send a ladder through.', 'good', 4500);
      return;
    }
    let pick = 0;
    if (b.length > 1) {
      pick = await ui.dialog('Open the box', ['Which job comes out?'], [...b.map((id) => JOBS[id].name), 'Leave it']);
      if (pick < 0 || pick >= b.length) return;
    }
    carryJob = b[pick];
    layBoxes();
    ui.toast(`Carrying "${JOBS[carryJob].name}". Which box does it work with?`);
  }
  // Send one ladder through: borrowed, brought back, paid for.
  const RX = 4.4, RZ = -1.0;
  {
    const s = add({ x: RX, z: RZ, top: 1.0, w: 0.5, h: 1.0, d: 0.4, color: 0x4a6a8a });
    s.keepShadow = true;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd8b040, { metalness: 0.8, roughness: 0.3 }));
    bell.position.set(RX, 1.0, RZ);
    group.add(bell);
    ui.label('Send a ladder through', 'sign', V(RX, 1.7, RZ)).maxDist = 11;
  }
  const parcel = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glow(0xfff0c0, 2));
  parcel.add(halo(0xffe0a0, 1.2, 0.9));
  parcel.visible = false;
  group.add(parcel);
  let simSpeed = 1;
  const ladder = act(async () => {
    if (f.wSize < 1) return ui.dialog('A brass bell on a post', ['A small sign says "Ring to send a ladder through". Underneath, in pen: "NOT a bell for Clive".']);
    if (f.wSize === 2) return ui.dialog('The bell', ['Ding. One ladder, out and back, two notes passed between boxes. Nobody had to stand up.']);
    if (carryJob) return ui.toast('Put down the job you\'re carrying first.');
    let notes = 0;
    await new Promise((resolve) => { run = { t: 0, i: 0, resolve }; parcel.visible = true; });
    for (let k = 1; k < LADDER.length; k++) if (crosses(LADDER[k - 1], LADDER[k])) notes++;
    const n = biggest(), x = wireCount();
    if (n > MAX_JOBS) {
      const b = f.wBoxes.find((o) => o.length === n);
      await ui.dialog('Rowena', [`The ladder got there. But "${JOBS[b[0]].name}" needed a tiny fix on the way, and it's in a box with ${n - 1} other jobs. So we opened the box, and had to test all ${n}.`, 'Clive calls it "the family box".', ...(x > MAX_WIRES ? [`And there are still ${x} wires running between boxes.`] : [])]);
      return;
    }
    if (x > MAX_WIRES) {
      await ui.dialog('Rowena', [`One ladder, out and back, and ${notes} notes passed between boxes. ${x} wires in all. Every wire is something that can go missing, and something two boxes have to agree on.`, 'Nigel filed the notes. He\'s got a folder for the folders.']);
      return;
    }
    f.wSize = 2; save();
    layBoxes();
    await ui.dialog('Rowena', ['Two notes. No box with more than three jobs in it.', '…', 'That\'s it, then. It just works.']);
    await ui.dialog('Clive', ['I\'d like to think that, in a way, I was the box.']);
    await ui.dialog('Gilly, over the radio', [
      'That\'s granularity: how big to make each component. Too big, and every small change means opening and retesting the lot. Too small, and nothing gets done without a pile of messages.',
      'You could feel it both ways. One giant VM running everything, or a separate VM for every cron job. Neither is a nice Monday.',
      'And look which boxes you ended up with. Catalogue, Loans, Repairs, Fees. The jobs that change together and need each other were the ones that belonged together all along.',
      'It won\'t stay right for ever. If Search gets hammered every Saturday morning, it may need to be split out so it can grow on its own. You go round again: find the components, hand out the work, check the characteristics, adjust.',
    ]);
    ctx.spawnKeystone('granularity', KS.granularity);
  });
  interactables.push({ pos: V(RX, 0, RZ + 0.9), radius: 1.2, get enabled() { return !run && has('partitioning'); }, actions: { KeyE: { label: 'Ring the bell: send a ladder through', btn: 'Ring', fn: ladder } } });
  function hint() {
    const mixed = f.wBoxes.find((b) => new Set(b.map((id) => JOBS[id].area)).size > 1);
    if (mixed) {
      const a = mixed[0], b = mixed.find((id) => JOBS[id].area !== JOBS[a].area);
      return `"${JOBS[a].name}" and "${JOBS[b].name}" are sharing a box. If one of them changed, would the other one care?`;
    }
    const [a, b] = WIRES.find(([x, y]) => JOBS[x].area === JOBS[y].area && crosses(x, y)) || [];
    return a ? `"${JOBS[a].name}" can't do much without "${JOBS[b].name}". They're in different boxes. That's a wire you don't need.` : 'That looks right to me. Ring the bell.';
  }

  // ════════════════════════════════════════════
  // Conversations
  // ════════════════════════════════════════════
  const talkClive = async () => {
    if (f.wCards < 1) {
      await ui.dialog('Clive, Workshop Manager', [
        'Come in, come in. Clive Purbright, Workshop Manager. Some of them call me a mentor.',
        '…',
        'I\'ve asked them to.',
        'Ignore the camera. They\'re making a training film about good working practice, and they came to me. Well, they came to the building.',
      ]);
      await aside(clive, ['People say, "Clive, what\'s your secret?" And I say, "To what?"', 'And they say, "No, it\'s just that Nigel said you had one."', '…', 'So that\'s the sort of place it is.']);
      f.wCards = 1; save();
      return ui.dialog('Clive', ['Anyway. The Town Tool Library wants a new system. You borrow a drill, you bring it back, that sort of thing. What they want is all on cards on the wall over there, to your left.', 'We need to decide what the main pieces of it are. Nigel\'s already started. He\'s by his boxes. You can\'t miss him. We\'ve tried.']);
    }
    if (f.wCards < 3) return ui.dialog('Clive', [f.wCards < 2 ? 'Nigel\'s by his boxes, over by the wall of cards. He\'s very keen.' : 'Cards, trestles, off you go. I\'d help, but I\'m more of a big-picture person. I did the poster.']);
    if (!has('components')) return ui.dialog('Clive', ['There\'s something glowing by your trestles. I\'m going to say that was me.']);
    if (f.wPlan === 0) {
      await ui.dialog('Clive', [
        'Now we know the pieces, we build them. And this is a well-oiled machine. All the Screens people sit together, all the Rules people, all the Records people. Everyone\'s with their own kind.',
        '…',
        'I\'ve been asked not to put it like that.',
        'Here\'s a nice small job. The library wants the first day late to be free. One sentence. Take the tray round to Screens, Rules and Records, and bring it back to me.',
      ]);
      f.wPlan = 1; f.wStops = []; save(); refreshJob();
      return;
    }
    if (f.wPlan === 1) {
      if (stopsLeft().length) return ui.dialog('Clive', [`Still needs ${stopsLeft().map((t) => TRADES[t].name).join(' and ')}. Follow the footprints. Everybody does.`]);
      f.wPlan = 2; f.wStops = []; save(); refreshJob();
      await ui.dialog('Clive', ['Nine days, three queues, and a form about a form. For one sentence.', 'That\'s teamwork. That\'s three teams\' worth of teamwork.']);
      await ui.dialog('Rowena', ['…']);
      return ui.dialog('Gilly, over the radio', [
        'Everyone did their bit well. The trouble is the shape of the room. The benches are grouped by what people are good at, so every change the library asks for has to visit all of them.',
        'There\'s a floor-plan lever by the aisle. See what happens if each business area gets its own bay instead.',
      ]);
    }
    if (f.wPlan === 2) return ui.dialog('Clive', ['The lever\'s just there. I\'ve never pulled it. I didn\'t want to upset the footprints.']);
    if (f.wPlan === 3) return moveTeams();
    if (f.wPlan === 4) {
      if (stopsLeft().length) return ui.dialog('Clive', ['"First day late is free." Which bay is that, then? I know. I want to see if you know.']);
      f.wPlan = 5; f.wStops = []; save(); refreshJob();
      return ui.dialog('Clive', ['One bay, one day. It was nine. I\'m going to round that up to a triumph.', 'Next one. The library would like every screen to be green. All of them. Should be quick, now we\'re so good.']);
    }
    if (f.wPlan === 5) {
      if (stopsLeft().length) return ui.dialog('Clive', [`Still to go green: ${stopsLeft().map((a) => AREAS[a].name).join(', ')}.`]);
      f.wPlan = 6; f.wStops = []; save(); refreshJob();
      return ui.dialog('Clive', ['All four bays. And four different greens, I\'m told. I call that a range.', 'So one job went better this way, and one went worse. Have a look in the request book, and tell me how we should stay.']);
    }
    if (f.wPlan === 6) return ui.dialog('Clive', ['The request book\'s on the stand, just there. My signature\'s in it, if you\'re interested. Every page.']);
    if (!has('partitioning')) return ui.dialog('Clive', ['There\'s another one of those glowing things by the lever.']);
    if (f.wSize < 2) return ui.dialog('Clive', ['The boxes? I packed the big one. I said, "Why have lots of boxes when you can have one box that really cares?"', 'Rowena\'s over there with it now. She\'s speechless.']);
    if (!done) return ui.dialog('Clive', ['Go and pick up your shiny thing. I\'ve got a few words prepared for afterwards.']);
    return ui.dialog('Clive', ['Four bays. Each one knows what it\'s for. You could walk a new starter round it in five minutes. I do. I\'ve walked two of them round twice.', '…', 'It\'s nice, isn\'t it? When you can see what everything is for.']);
  };
  const talkNigel = async () => {
    if (f.wCards < 1) return ui.dialog('Nigel', ['Have you spoken to Clive? You have to speak to Clive first. It\'s a process.']);
    if (f.wCards === 1) {
      const pick = await ui.dialog('Nigel Stroud, Records', [
        'Nigel Stroud. Records bench, and Acting Fire Warden for this half of the room.',
        'I\'ve listed everything the library owns. Tools, members, forms. One box for each: Tool Manager, Member Manager, Form Manager. It\'s a system.',
        'Shall I put the cards in?',
      ], ['Go on then', 'Let me read the wall first']);
      return pick === 0 ? nigelSorts() : undefined;
    }
    if (!has('components')) return ui.dialog('Nigel', ['I\'m not sulking. I\'m doing an inventory.']);
    if (f.wPlan === 1 || (f.wPlan >= 4 && f.wPlan < 6)) return visit(f.wLayout === 'area' ? 'fee' : 'records');
    if (has('partitioning') && !done) return ui.dialog('Nigel', ['The small boxes are mine. One job per box. No contamination.', 'Every box has a form that goes with it, and every form has a box. It\'s nearly all forms now.']);
    if (done) {
      await ui.dialog('Nigel, Fees', ['I run Fees now. Screen, rules, records, all in one bay. When somebody asks what I do, I can actually say.', '…', 'They haven\'t asked.']);
      return;
    }
    return ui.dialog('Nigel', ['You\'re standing on my tape.']);
  };
  const talkRowena = async () => {
    if (!has('components')) return ui.dialog('Rowena', [f.wCards < 1 ? 'Hello. Clive\'s in the middle. He\'ll have heard you come in. He\'ll be pretending he hasn\'t.' : 'I do screens. If you want to know what a thing is for, ask who\'s asking for it.']);
    if (f.wPlan === 1 || (f.wPlan >= 4 && f.wPlan < 6)) return visit(f.wLayout === 'area' ? 'cat' : 'screens');
    if (has('partitioning') && f.wSize === 0) {
      f.wSize = 1; save(); layBoxes();
      return ui.dialog('Rowena', [
        'These are the library\'s twelve jobs, ready to be built. Clive packed the first six into one box. He said boxes shouldn\'t have borders.',
        'Nigel did the other six. One each.',
        '…',
        'So that\'s where we are.',
        'The wires show which jobs need each other. Green stays inside a box, orange runs between two. Repack them so no box holds more than three jobs, and no more than four wires run between boxes. Ring the bell when you want to try it.',
      ]);
    }
    if (has('partitioning') && f.wSize === 1) return ui.dialog('Rowena', [hint()]);
    if (done) return ui.dialog('Rowena, Catalogue', ['There\'s a window. It was behind the timber.', '…', 'Eleven years.']);
    return ui.dialog('Rowena', ['…', 'Sorry. Force of habit. I thought the camera was on.']);
  };
  const talkOdette = async () => {
    if (f.wPlan === 1 || (f.wPlan >= 4 && f.wPlan < 6)) return visit(f.wLayout === 'area' ? 'loan' : 'rules');
    if (done) return ui.dialog('Odette, Loans', ['I do Loans now. All of it.', '…', 'It turns out I know quite a lot about ladders.']);
    return ui.dialog('Odette', ['…', 'Hello.', '…']);
  };
  for (const [n, fn] of [[clive, talkClive], [nigel, talkNigel], [rowena, talkRowena], [odette, talkOdette]]) {
    interactables.push({ pos: n.a.group.position, radius: 2.1, get enabled() { return !move; }, actions: { KeyE: {
      label: () => (stopsLeft().length && n !== clive ? `Show ${n.name} the job` : `Talk to ${n.name}`), btn: 'Talk', fn: act(fn) } } });
  }
  clive.wants = () => f.wCards < 1 || (has('components') && f.wPlan === 0) || f.wPlan === 3 || (!!jobNow() && !stopsLeft().length);
  nigel.wants = () => f.wCards === 1;
  rowena.wants = () => has('partitioning') && f.wSize === 0;

  // ════════════════════════════════════════════
  // The finished workshop: a bay for each business area
  // ════════════════════════════════════════════
  if (done) {
    for (const a of AREA_IDS) {
      const A = AREAS[a];
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(8.3, 7.8).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(A.color).multiplyScalar(0.55), roughness: 0.95, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      rug.position.set(A.x, 0.006, -18.45); rug.receiveShadow = true;
      group.add(rug);
      // A hanging sign that says what the bay is for, and what's in it.
      const map = canvasTex(768, 160, (g) => {
        g.fillStyle = '#2a2018'; g.fillRect(0, 0, 768, 160);
        g.fillStyle = css(A.color); g.fillRect(0, 0, 22, 160);
        g.fillStyle = '#f7f0e0'; g.font = '700 66px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle';
        g.fillText(A.name, 50, 58);
        g.fillStyle = css(A.color); g.font = '30px Helvetica, Arial, sans-serif';
        g.fillText(JOB_IDS.filter((j) => JOBS[j].area === a).map((j) => JOBS[j].name).join(' · '), 50, 120);
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.92), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
      sign.position.set(A.x, 2.75, -14.5);
      group.add(sign);
      for (const dx of [-2.3, 2.3]) {
        const post = new THREE.Mesh(boxGeo(0.09, 3.2, 0.09), mat(TRIM, { vertexColors: true }));
        post.position.set(A.x + dx, 1.6, -14.5);
        group.add(post);
      }
      place('Pendant', A.x - 2.1, 3.1, -17.4); place('Pendant', A.x + 2.1, 3.1, -17.4);
      for (const dx of [-2.1, 2.1]) { const h = halo(0xffe0a0, 1.5, 0.5); h.position.set(A.x + dx, 2.5, -17.4); group.add(h); }
      // A window behind every bay. They were always there, behind the timber.
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.9), new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (g) => {
        const s = g.createLinearGradient(0, 0, 0, 128);
        s.addColorStop(0, '#9cc6e4'); s.addColorStop(0.62, '#f6e6c4'); s.addColorStop(0.64, '#8aa878'); s.addColorStop(1, '#5f8258');
        g.fillStyle = s; g.fillRect(0, 0, 256, 128);
        g.fillStyle = 'rgba(255,255,255,0.6)'; for (const [x, y, w] of [[40, 26, 50], [62, 20, 40], [170, 38, 56]]) g.fillRect(x, y, w, 9);
      }) }));
      pane.position.set(A.x, 2.3, -23.97);
      group.add(pane);
      for (const [dx, dy, w, h] of [[0, 1.0, 4.9, 0.14], [0, -1.0, 4.9, 0.14], [-2.35, 0, 0.14, 2.0], [2.35, 0, 0.14, 2.0], [0, 0, 0.08, 1.9], [0, 0, 4.6, 0.08]]) {
        const bar = new THREE.Mesh(boxGeo(w, h, 0.1), mat(0xf0e8d8));
        bar.position.set(A.x + dx, 2.3 + dy, -23.92);
        group.add(bar);
      }
      const sunpool = new THREE.Mesh(new THREE.PlaneGeometry(6, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTexture(), color: 0xffdfa0, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
      sunpool.position.set(A.x - 0.6, 0.03, -20);
      group.add(sunpool);
    }
    for (const x of [-9.5, 0, 9.5]) for (const z of [-22.6, -14.6]) place('PlantGreen', x, 0.55, z);
    // The only links between bays are the four real ones, in a neat rail overhead.
    const links = [['cat', 'loan', 3.5], ['loan', 'rep', 3.5], ['rep', 'cat', 3.75], ['loan', 'fee', 4.0]];
    for (const [a, b, y] of links) {
      const x0 = AREAS[a].x, x1 = AREAS[b].x, len = Math.abs(x1 - x0);
      const bar = new THREE.Mesh(boxGeo(len, 0.07, 0.07), wireMats.far);
      bar.position.set((x0 + x1) / 2, y, -14.5);
      group.add(bar);
      for (const x of [x0, x1]) {
        const dropBar = new THREE.Mesh(boxGeo(0.05, y - 3.2, 0.05), wireMats.far);
        dropBar.position.set(x + (y - 3.5), (y + 3.2) / 2, -14.5);
        group.add(dropBar);
      }
    }
  }

  floor(ground, solids, { base: '#6c5d4a', gap: '#4e4234', hi: 'rgba(255,230,180,0.05)', vent: false, tile: 4.8, metalness: 0.02, roughness: 0.9 });
  floor(hall, solids, { base: '#7c6e54', gap: '#665a42', hi: 'rgba(255,240,200,0.03)', vent: false, tile: 2.4, metalness: 0.02, roughness: 0.95 });

  function setLens(on) {
    for (const l of lensLabels) l.show = on;
    refreshPlan();
  }
  seat(); cardsHome(true); refreshTrestles(); refreshPlan(); refreshJob(); layBoxes(true);
  setLens(state.lens);

  // ── Every frame ──
  const hold = V(0, 0, 0);
  function update(dt, t) {
    drift(t);
    flicker(t);
    for (const n of Object.values(npcs)) {
      const g = n.a.group;
      if (n.filming) { n.a.play('Idle', 0.2); n.a.update(dt); continue; }
      const px = player.pos.x - g.position.x, pz = player.pos.z - g.position.z;
      const close = Math.hypot(px, pz) < 6;
      const want = close ? Math.atan2(px, pz) + Math.PI : n.face;   // the models face -z
      let dr = want - g.rotation.y;
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      g.rotation.y += dr * Math.min(1, dt * 4);
      n.a.play(talking && Math.hypot(px, pz) < 3 && ui.isBusy() ? 'Talk' : close && n.wants() ? 'Wave' : 'Idle', 0.3);
      n.a.update(dt);
    }
    // Cards in flight, in hand, or lying still.
    hold.set(player.pos.x, player.pos.y + 2.35, player.pos.z);
    for (const c of cards) {
      if (c === carryCard) { c.m.position.copy(hold); c.m.quaternion.copy(ctx.camera.quaternion); continue; }
      if (c.k >= 1) continue;
      c.k = Math.min(1, c.k + dt * 1.25);
      const u = THREE.MathUtils.smoothstep(Math.max(0, c.k), 0, 1);
      c.m.position.lerpVectors(c.from, c.to, u).y += Math.sin(u * Math.PI) * 1.4;
      c.m.quaternion.slerpQuaternions(c.qf, c.qt, u);
    }
    // Nigel's boxes swell as the cards go in, and then one of them gives up.
    for (const b of nigelBoxes) {
      if (!b.s.mesh.visible) continue;
      b.grow += (b.want - b.grow) * Math.min(1, dt * 6);
      let k = b.grow;
      if (b === nigelBoxes[0] && b.n > 4) k *= 1 + Math.sin(t * 38) * 0.012;
      if (burst && b === nigelBoxes[0]) { burst.t += dt; k *= burst.t < 0.35 ? 1 + burst.t * 0.8 : Math.max(0.01, 1.28 - (burst.t - 0.35) * 5); }
      b.s.mesh.scale.setScalar(k);
      b.s.mesh.position.y = 0.5 * k;
      b.lbl.pos.y = k + 0.6;
    }
    // The benches on the move.
    if (move) {
      move.t += dt * simSpeed;
      const u = Math.min(1, move.t / 2.4);
      if (!move.back) planK = move.from + (move.to - move.from) * u;
      else planK = move.t < 2.4 ? move.to * u : move.t < 3.2 ? move.to + Math.sin(move.t * 50) * 0.006 : Math.max(0, move.to * (1 - (move.t - 3.2) / 1.1));
      if (move.t > (move.back ? 4.7 : 3.0)) {
        planK = move.back ? 0 : move.to;
        const r = move.resolve;
        move = null; settle = 2;
        ctx.view.on = false;
        document.body.classList.remove('wide');
        r();
      }
    }
    layBenches(t);
    handle.rotation.z = -0.6 + planK * 1.2;
    leverHalo.visible = f.wPlan === 2 && !move;
    leverHalo.material.opacity = 0.5 + Math.sin(t * 4) * 0.3;
    if (tray.visible) { tray.position.copy(hold); tray.rotation.y = player.facing; trayLbl.pos.copy(hold).y += 0.35; }
    for (const h of Object.values(markers)) if (h.visible) h.material.opacity = 0.6 + Math.sin(t * 4) * 0.3;
    // Jobs settle into their boxes.
    for (const b of Object.values(blocks)) {
      if (b.id === carryJob) { b.m.position.copy(hold); continue; }
      b.m.position.lerp(b.to, Math.min(1, dt * 9));
    }
    // One ladder, hopping from job to job. Quick inside a box, slow between two.
    if (run) {
      const a = blocks[LADDER[run.i]].to, b = blocks[LADDER[run.i + 1]].to, far = crosses(LADDER[run.i], LADDER[run.i + 1]);
      run.t += dt * simSpeed / (far ? 1.1 : 0.4);
      const u = Math.min(1, run.t);
      parcel.position.lerpVectors(a, b, u).y += BS / 2 + 0.2 + Math.sin(u * Math.PI) * (far ? 1.1 : 0.35);
      if (run.t >= 1) {
        run.t = 0; run.i++;
        if (run.i >= LADDER.length - 1) { const r = run.resolve; run = null; parcel.visible = false; r(); }
      }
    }
  }

  // Put back anything earned but not collected, and set the scene.
  queueMicrotask(() => {
    if (f.wCards >= 3) ctx.spawnKeystone('components', KS.components);
    if (f.wPlan >= 7) ctx.spawnKeystone('partitioning', KS.partitioning);
    if (f.wSize >= 2) ctx.spawnKeystone('granularity', KS.granularity);
    if (done && !f.wTidy) {
      f.wTidy = true; save();
      act(async () => {
        await ui.dialog('Clive', ['So that\'s my few words.', '…', 'It was forty minutes. They used the time to move the timber.']);
        await ui.dialog('Gilly, over the radio', [
          'Look at what changed. Four bays, one for each thing the library does. Each has its own screens, its own rules and its own records, so most jobs come in and go out of one bay.',
          'And look up. Four links between bays, and no more. Each one is there because two areas really do need to talk.',
          'That\'s Act 1 finished. You can think like an architect, judge how a system hangs together, name what matters about it, measure it, and find its pieces. Next come the styles: the well-known ways of arranging those pieces. Come back and see me when you\'re ready.',
        ]);
        await aside(clive, ['Did I fix the workshop? That\'s not for me to say.', '…', '…', 'Yes.']);
      })();
    } else if (!f.wIntro) {
      f.wIntro = true; save();
      act(() => ui.dialog('Gilly, over the radio', [
        'The Workshop. This is where they build the insides of things. You know how to tell one quantum from another now. Here you find the pieces inside one.',
        'There\'s a film crew in, I\'m told. Ignore them. Clive, in the middle, is the manager. He won\'t be able to.',
      ]))();
    }
  });

  return {
    group, solids, interactables, update, setLens,
    title: 'The Workshop',
    subtitle: 'Chapter 8 · Component-Based Thinking',
    mood: done ? 'workshopDone' : 'workshop',
    spawns: { start: { pos: V(0, 0, 17), facing: 0 }, here: { pos: V(0, 0, 5.5), facing: 0 } },
    onKeystone: act(async (id) => {
      seat();
      if (id === 'components') ui.toast('Clive has a small job for you.', '', 4000);
      if (id === 'partitioning') ui.toast('Rowena is by the boxes, on the right as you came in.', '', 4500);
      if (id === 'granularity') {
        await ui.dialog('Clive', ['Everyone! Gather round. I\'d just like to say a few words.']);
        await aside(rowena, ['…', '…', '…']);
        ctx.goto('workshop', 'here', 'Clive says a few words…');
      }
    }),
    dispose() { ctx.view.on = false; document.body.classList.remove('filming', 'wide'); },
    // For tests.
    sim: { set speed(v) { simSpeed = v; }, get moving() { return !!move; }, get running() { return !!run; }, get carryCard() { return carryCard; }, get carryJob() { return carryJob; }, aside, npcs, trestles: TRESTLES, pallets: PALLETS, JOBS, CARDS },
  };
}
