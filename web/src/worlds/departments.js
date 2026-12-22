// THE DEPARTMENTS: Chapter 7, The Scope of Architectural Characteristics.
// Through a door off the Measures Floor is an office half-way through a
// reorganisation nobody finished: four new departments with new signs, and
// everything else falling apart around them. Three keystones:
//   quantum   The board wants Payments moved upstairs on its own, and the
//             removals man can't do it: every department reads and writes the
//             same Central Records. Give each department its own drawers, and
//             one office becomes four things that can each move by themselves.
//   scope     Every notice board still carries one company-wide memo of
//             characteristics, and every department pays for all of them. Pin
//             up each department's own short list instead.
//   dynamic   The fire drill switches the Warehouse off, and anyone on the phone
//             to it freezes too. Swap the calls that don't need an answer for
//             notes in an in-tray, and keep the one that does.
// Once all three are earned the floor is tidied up, and the tidy-up shows the
// structure, not sameness: each department gets its own signs, lights, carpet
// and (correct) clock, and the only cables left run in neat trays where one
// department talks to another.
import * as THREE from 'three';
import { box, boxGeo, mat, glow } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halo, halos, floor, tubes, poster, LOW } from '../look.js';
import { flutter } from '../audio.js';
import { dress, prop } from '../props.js';

// ── The four departments. s: which side of the central aisle; north: which end ──
const WINGS = {
  shop: { name: 'Shopfront', s: -1, north: true, head: 'Juno', model: 'seller', look: { body: 0x2a9d8f, skin: 0xf0c8a8 }, color: 0x3fd0b8 },
  pay: { name: 'Payments', s: 1, north: true, head: 'Fenwick', model: 'cashier', look: { body: 0x30363e, skin: 0xc89070 }, color: 0xffc94a },
  ware: { name: 'Warehouse', s: -1, north: false, head: 'Okafor', model: 'storeman', look: { body: 0x8a6d2e, skin: 0x7a4e34 }, color: 0xff9a4a },
  rep: { name: 'Reports', s: 1, north: false, head: 'Sable', model: 'analyst', look: { body: 0x5e7fa8, skin: 0xe6b896 }, color: 0x9ab8ff },
};
const IDS = Object.keys(WINGS);
for (const id of IDS) {
  const w = WINGS[id];
  w.id = id;
  w.poss = w.name.endsWith('s') ? `${w.name}'` : `${w.name}'s`;   // Payments' board, Shopfront's board
  w.zE = w.north ? -16 : 4;                       // the doorway in from the central aisle
  w.zMid = w.north ? -16 : 4;
  w.cab = [w.s * 6.2, w.zE - 5];                  // the department's own records cabinet
  w.hub = new THREE.Vector3(w.s * 6.2, 2.7, w.zE - 5);   // where its cables arrive
  w.headAt = [w.s * 8.2, w.zE - 1.2];
  w.board = [w.s * 6.2, w.zE + 3.5];
  w.z0 = w.north ? -24 : -4; w.z1 = w.north ? -8 : 12;
}

// ── The Central Records: five drawers everyone reads and writes ──
const DRAWERS = [
  { id: 'orders', name: 'Baskets and orders', owner: 'shop', users: ['shop', 'ware', 'rep'] },
  { id: 'customers', name: 'Customer details', owner: 'shop', users: ['shop', 'pay', 'ware'] },
  { id: 'cards', name: 'Card payments and refunds', owner: 'pay', users: ['pay', 'rep'] },
  { id: 'stock', name: 'Stock and deliveries', owner: 'ware', users: ['ware', 'shop'] },
  { id: 'figures', name: 'Monthly figures', owner: 'rep', users: ['rep'] },
];
const WRONG = {
  'customers:ware': 'We need addresses for the parcels, but customers change them in the Shopfront. Let the Shopfront keep them, and send us the address with each order.',
  'customers:pay': 'We only need the card holder\'s name, and that comes with each payment. Customers change their details in the Shopfront.',
  'orders:ware': 'We pack the orders, but the Shopfront makes them. They should keep the drawer, and send us a copy of each order to pack.',
  'orders:rep': 'We count orders, we don\'t make them. Send us the totals and keep the drawer where the orders are made.',
  'cards:rep': 'We add up the payments, but Payments makes them. Let them keep the drawer and send us the totals.',
  'stock:shop': 'We show stock on our pages, but the Warehouse is the one counting it. They should own that drawer.',
};
const RX = 0, RZ = -22.5;                          // the Central Records
const drawerX = (i) => -1.16 + i * 0.58;

// ── What each department really needs ──
const CH = {
  elastic: 'Elasticity: grows for a rush',
  fast: 'Performance: answers quickly',
  up: 'Availability: always on',
  secure: 'Security: locked down tight',
  audit: 'Auditability: every change on record',
  exact: 'Data integrity: never a figure wrong',
};
const CH_SHORT = { elastic: 'elasticity', fast: 'performance', up: 'availability', secure: 'security', audit: 'auditability', exact: 'data integrity' };
const NEEDS = {
  shop: { want: ['elastic', 'fast', 'up'], why: {
    elastic: 'Sale day brings ten times the shoppers, for one afternoon.',
    fast: 'If a page takes more than a couple of seconds, they leave.',
    up: 'If we\'re down, they buy somewhere else.',
    secure: 'We never see a card number. Payments does. Locking every page down like a vault just makes every page slower.',
    audit: 'Nobody audits a shopping basket. Recording every change to one fills the disks for nothing.',
    exact: 'A basket that\'s a second out of date is fine. It\'s all checked again at the till.',
  }, ask: [
    'The memo says every department must be everything at once. So every page checks three locks and writes an audit record, and on sale day it crawls.',
    'Here\'s what we actually need. When the sale starts, ten times the shoppers turn up for one afternoon. Pages have to come back in a blink or people leave. And if we\'re down, they buy elsewhere.',
  ] },
  pay: { want: ['secure', 'audit', 'exact'], why: {
    elastic: 'Most visitors only browse. Just the ones who buy reach us, and that\'s a steady queue we can size for.',
    fast: 'A card payment can take a second or two. People expect a little pause at the till.',
    up: 'On our own, we could stop for a minute at night and nothing would be lost. The payment is simply tried again.',
    secure: 'We hold card details. A leak here closes the company.',
    audit: 'The regulator reads every refund we\'ve ever made.',
    exact: 'A penny out, and the bank is on the phone.',
  }, ask: [
    'We hold card details, so if anything leaks, we\'re finished. The regulator reads every refund we\'ve ever made. And a penny out means a phone call from the bank.',
    'Meanwhile the memo has us paying for servers that grow tenfold on sale day. For what? Only the shoppers who actually buy reach us, and that\'s a steady queue.',
  ] },
  ware: { want: ['up', 'exact'], why: {
    elastic: 'Lorries arrive on a timetable. The loading bay never gets a sudden rush.',
    fast: 'A scanner that takes half a second to beep is fine. Nobody on the bay is in a hurry the way a shopper is.',
    up: 'The scanners on the loading bay run all night. If they stop, the lorries leave empty.',
    secure: 'Stock counts aren\'t a secret. Ordinary locks are enough.',
    audit: 'We count everything twice a year anyway. Nobody wants a record of every scan.',
    exact: 'If the stock count is wrong, the Shopfront sells things we haven\'t got.',
  }, ask: [
    'The scanners on the loading bay run all night. If they stop, the lorries leave empty. And the stock count has to be right, or the Shopfront sells things we haven\'t got.',
    'Lorries come on a timetable. Nobody ever rushes us. But the memo has us paying for "grows for a rush" like everyone else.',
  ] },
  rep: { want: ['secure', 'exact'], why: {
    elastic: 'The reports run once a night. Nobody is queuing for them.',
    fast: 'If tonight\'s run takes an hour instead of ten minutes, nobody minds.',
    up: 'If we\'re down at lunchtime, nobody notices until tomorrow.',
    secure: 'The figures are confidential until the board publishes them.',
    audit: 'The board signs the final figures. Nobody needs a record of every draft.',
    exact: 'The board\'s figures have to add up to the penny.',
  }, ask: [
    'We run once a night. Nobody\'s waiting for us, and if it takes an hour, so what?',
    'But the board\'s figures must add up to the penny, and they\'re confidential until they\'re published. And the memo has us paying for "always on" and for rushes we\'ll never see.',
  ] },
};

// ── The phone lines between departments (stage three) ──
const LINKS = [
  { id: 'sw', from: 'shop', to: 'ware', ask: 'Reserve the stock for this order.', at: [-8.5, -6], tray: 'In-tray: leave the order in the Warehouse\'s tray and carry on' },
  { id: 'wr', from: 'rep', to: 'ware', ask: 'How many parcels went out today?', at: [0, 2], tray: 'In-tray: the Warehouse drops each day\'s dispatch notes in Reports\' tray' },
  { id: 'sp', from: 'shop', to: 'pay', ask: 'Charge this card.', at: [0, -11.5], tray: 'In-tray: leave the card details in Payments\' tray and carry on', needsAnswer: true },
];
const DRILL = { dark0: 2.5, dark1: 9, end: 12 };   // seconds: the Warehouse goes dark, comes back, the drill ends
const STEP = 0.05;

export function build(ctx) {
  const { ui, state, save, player } = ctx;
  const group = new THREE.Group();
  const solids = [];
  const interactables = [];
  const lensLabels = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (o) => { const s = box(group, o); solids.push(s); return s; };
  const f = state.flags;
  f.dq ||= 0;            // 0 not met Hollis, 1 met, 2 the first move failed, 3 every drawer filed
  f.dFiled ||= [];       // drawers filed in their own department
  f.dSet ||= {};         // department -> its own characteristics, once pinned up
  f.dLinks ||= { sw: 'phone', wr: 'phone', sp: 'phone' };
  f.dDrill ||= 0;        // 0 not run, 1 run and something froze, 2 passed
  const has = (k) => state.keystones.has(k);
  const tidy = ['quantum', 'scope', 'dynamic'].every(has);
  const place = (name, x, y, z, rotY = 0, extra = null) => prop(name).then((p) => {
    if (!p) return null;
    const m = new THREE.Mesh(p.geometry, p.material);
    m.position.set(x, y, z); m.rotation.y = rotY;
    if (extra) extra(m);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  // A cheap, repeatable shuffle, so the mess is the same mess every visit.
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const jitter = (a) => { const r = (rnd() - 0.5) * 2 * a; return tidy ? 0 : r; };   // once tidy, everything lines up
  let talking = 0;
  const chatting = (fn) => async (...a) => { talking++; try { return await fn(...a); } finally { talking--; } };

  // ── Atmosphere: tired yellow tubes, and the power isn't quite right ──
  const lights = atmosphere(ctx, group, tidy ? {
    sky: [0x161c22, 0x34404a, 0x101418],
    fog: [40, 120],
    hemi: [0xf4f8ff, 0x44484c, 1.2],
    sun: { color: 0xffffff, intensity: 1.55, pos: [6, 28, 8], shadow: 28 },
    rim: { color: 0xc8e0ff, intensity: 0.6, pos: [-18, 10, -24] },
    lamps: [
      { color: 0xf4f8ff, pos: [-10, 6, -8], w: 14, h: 3 },
      { color: 0xf4f8ff, pos: [10, 6, -8], w: 14, h: 3 },
      { color: 0xffffff, pos: [0, 4, 20], w: 4, h: 3 },
    ],
    envIntensity: 0.5,
  } : {
    sky: [0x14120c, 0x2e2a1e, 0x0e0d09],
    fog: [30, 100],
    hemi: [0xf0eac0, 0x3a3224, 1.0],
    sun: { color: 0xfff1c8, intensity: 1.35, pos: [6, 28, 8], shadow: 28 },
    rim: { color: 0xd8e8a0, intensity: 0.6, pos: [-18, 10, -24] },
    lamps: [
      { color: 0xfff0b0, pos: [-10, 6, -8], w: 14, h: 3 },
      { color: 0xfff0b0, pos: [10, 6, -8], w: 14, h: 3 },
      { color: 0xffd080, pos: [0, 4, 20], w: 4, h: 3 },
    ],
    envIntensity: 0.4,
  });
  const base = { hemi: lights.hemi.intensity, sun: lights.sun.intensity };
  const drift = dust(group, { count: tidy ? 30 : 110, box: [42, 4, 34], centre: [0, 2, -6], color: 0xfff0d0, size: 0.07 });

  // ── The room: grubby walls, worn carpet ──
  const WALL = tidy ? 0xe4e3dc : 0xcdc6ae, PAPERY = tidy ? 0xd6d2c4 : 0xbfae6a;
  const ground = add({ x: 0, z: -6, top: 0, w: 44, h: 1, d: 36, color: tidy ? 0x4a4e52 : 0x5a5648 });   // x -22..22, z -24..12
  add({ x: 0, z: -24.2, top: 3.4, w: 44.8, h: 3.4, d: 0.4, color: WALL });
  add({ x: -22.2, z: -6, top: 3.4, w: 0.4, h: 3.4, d: 36.8, color: WALL });
  add({ x: 22.2, z: -6, top: 3.4, w: 0.4, h: 3.4, d: 36.8, color: WALL });
  add({ x: -11.9, z: 12.2, top: 3.4, w: 20.6, h: 3.4, d: 0.4, color: WALL });
  add({ x: 11.9, z: 12.2, top: 3.4, w: 20.6, h: 3.4, d: 0.4, color: WALL });
  // The way in: a corridor from the Measures Floor, its wallpaper peeling.
  const hall = add({ x: 0, z: 18.2, top: 0, w: 3.2, h: 1, d: 12.4, color: 0x7a6c44 });   // z 12..24.4
  add({ x: -1.8, z: 18.2, top: 3.4, w: 0.4, h: 3.4, d: 12.4, color: PAPERY });
  add({ x: 1.8, z: 18.2, top: 3.4, w: 0.4, h: 3.4, d: 12.4, color: PAPERY });
  add({ x: 0, z: 24.6, top: 3.4, w: 4, h: 3.4, d: 0.4, color: PAPERY });
  // A skirting of dark wood, coming away in places.
  {
    const runs = [[-22, -24, 22, -24], [-22, 12, -1.6, 12], [1.6, 12, 22, 12], [-22, -24, -22, 12], [22, -24, 22, 12]];
    const spots = [];
    for (const [x0, z0, x1, z1] of runs) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2);
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.12 && !tidy) continue;   // a missing length
        const u = (i + 0.5) / n;
        spots.push([x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, (x0 === x1 ? Math.PI / 2 : 0) + jitter(0.06), len / n]);
      }
    }
    const sk = new THREE.InstancedMesh(boxGeo(1, 0.16, 0.06), mat(0x3a3328), spots.length);
    spots.forEach(([x, z, r, l], i) => sk.setMatrixAt(i, m4.compose(at.set(x, 0.08, z), q.setFromAxisAngle(V(0, 1, 0), r), sc.set(l, 1, 1))));
    group.add(sk);
  }

  // Tubes on every wall, and most of them are not well.
  const tubeSpots = [];
  for (const x of [-19, -13, -7, 0, 7, 13, 19]) tubeSpots.push([x, 3.0, -23.88, 0]);
  for (const x of [-19, -13, -7, 7, 13, 19]) tubeSpots.push([x, 3.0, 11.88, 0]);
  for (const z of [-20, -14, -8, -2, 4, 10]) tubeSpots.push([-21.88, 3.0, z, Math.PI / 2], [21.88, 3.0, z + 1, Math.PI / 2]);
  for (const z of [14, 18, 22]) tubeSpots.push([-1.58, 2.6, z, Math.PI / 2], [1.58, 2.6, z + 1.5, Math.PI / 2]);
  let flicker;
  if (tidy) {
    // Every tube works, and each department's are tinted its own colour.
    const groups = { none: [] };
    for (const id of IDS) groups[id] = [];
    for (const sp of tubeSpots) {
      const [x, , z] = sp;
      const id = Math.abs(x) < 2 ? 'none' : IDS.find((k) => Math.sign(x) === WINGS[k].s && (WINGS[k].north ? z < -6 : z >= -6));
      groups[id || 'none'].push(sp);
    }
    const fl = Object.entries(groups).map(([id, spots]) => {
      const c = new THREE.Color(0xffffff);
      if (id !== 'none') c.lerp(new THREE.Color(WINGS[id].color), 0.35);
      return tubes(group, spots, { color: c.getHex(), length: 1.5, gap: [1e9, 0] });
    });
    flicker = (t) => { for (const fn of fl) fn(t); };
  } else flicker = tubes(group, tubeSpots, { onFlicker: () => { flutter(); dip = Math.max(dip, 0.25); }, length: 1.5, gap: [1.2, 3], dead: [2, 9, 15, 22, 30] });
  let dip = 0;                                         // a brief sag in the lights as a tube catches
  let brownout = { next: 10 + rnd() * 8, until: 0 };   // and now and then the whole floor sags
  // Three tubes have come away at one end and hang from their chains, buzzing.
  const danglers = (tidy ? [] : [[-14, -23.7, 0.8, 0], [21.7, -1, -0.9, Math.PI / 2], [-21.7, 7, 0.7, Math.PI / 2]]).map(([x, z, tilt, r], i) => {
    const g = new THREE.Group();
    g.position.set(x, 3.3, z);
    g.rotation.y = r;
    const pivot = new THREE.Group();
    g.add(pivot);
    const tm = new THREE.MeshBasicMaterial({ color: 0xfff2c8 });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.09).translate(0.75, 0, 0), tm);
    tube.position.set(-0.75, -0.25, 0);
    pivot.add(tube);
    const chain = new THREE.Mesh(boxGeo(0.02, 0.3, 0.02), mat(0x6a6e74, { metalness: 0.7 }));
    chain.position.set(-0.75, -0.12, 0);
    pivot.add(chain);
    const h = halo(0xfff2c8, 1.6, 0.5);
    h.position.set(0.6, 0, 0);
    tube.add(h);
    pivot.rotation.z = -tilt;
    group.add(g);
    return { pivot, tube, tm, h, tilt, phase: i * 2.1, on: true, next: 0 };
  });

  // The staff door back to the Measures Floor, at the end of the corridor.
  {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.08), mat(0xb9a86a, { roughness: 0.9 }));
    door.position.set(0, 1.05, 24.37);
    door.rotation.z = 0.015;
    group.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x8a8f96, { metalness: 0.8, roughness: 0.3 }));
    knob.position.set(0.35, 1.0, 24.3);
    group.add(knob);
    ui.label('Back to the Measures Floor', 'sign', V(0, 2.5, 24.1)).maxDist = 12;
    interactables.push({ pos: V(0, 0, 23.4), radius: 1.6, actions: { KeyE: { label: 'Go back to the Measures Floor', btn: 'Go', fn: () => ctx.goto('measures', 'departments') } } });
  }
  // A lift home, in the corridor's side wall.
  {
    const LZ = 15;
    const frame = new THREE.Mesh(boxGeo(2.0, 2.6, 0.2), mat(0x8a8f96, { vertexColors: true, metalness: 0.7, roughness: 0.35 }));
    frame.position.set(1.62, 1.3, LZ); frame.rotation.y = -Math.PI / 2;
    group.add(frame);
    for (const dz of [-0.42, 0.42]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.2, 0.8), mat(0xb8bcc0, { metalness: 0.8, roughness: 0.3 }));
      d.position.set(1.5, 1.12, LZ + dz);
      group.add(d);
    }
    const lamp = halo(0xffe9a0, 1.2, 0.7);
    lamp.position.set(1.45, 2.75, LZ);
    group.add(lamp);
    ui.label('Lift to the Old Data Centre', 'sign', V(1.3, 3.2, LZ)).maxDist = 12;
    interactables.push({ pos: V(0.6, 0, LZ), radius: 1.5, actions: { KeyE: { label: 'Take the lift to the Old Data Centre', btn: 'Go', fn: () => ctx.goto('hub', 'bazaar') } } });
  }
  // At the east end of the cross-aisle: the way on to the Workshop, once this floor is in order.
  {
    const DX = 21.95, DZ = -6;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 1.0), mat(0x8a6a42, { roughness: 0.9 }));
    door.position.set(DX, 1.05, DZ);
    group.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x8a8f96, { metalness: 0.8, roughness: 0.3 }));
    knob.position.set(DX - 0.07, 1.0, DZ - 0.35);
    group.add(knob);
    ui.label('The Workshop', 'sign', V(DX - 0.3, 2.45, DZ)).maxDist = tidy ? 24 : 9;
    if (tidy) { const h = halo(0xffc070, 1.6, 0.6); h.position.set(DX - 0.15, 2.3, DZ); group.add(h); }
    interactables.push({ pos: V(DX - 1, 0, DZ), radius: 1.8, actions: { KeyE: { label: 'Open the door to the Workshop', btn: 'Open', fn: () => {
      flutter();
      if (tidy) return ctx.goto('workshop', 'start', 'Through to the Workshop');
      return ui.dialog('The Workshop', ['Sawing, then a long silence, then one person laughing at his own joke.', 'The door is stuck behind something. Perhaps once the Departments are in order.']);
    } } } });
  }
  // The Founder's motto, hung crooked in the corridor.
  {
    const a = poster(['Every department is a family.', 'Families share everything.'], { small: 'from the Founder\'s Handbook, page 8', w: 2.2, h: 1.3 });
    a.position.set(-1.58, 1.9, 18.5); a.rotation.set(0, Math.PI / 2, tidy ? 0 : 0.13);
    group.add(a);
    interactables.push({ pos: V(-0.8, 0, 18.5), radius: 1.3, actions: { KeyE: { label: 'Read the crooked motto', btn: 'Read', fn: () => ui.dialog('A crooked motto', ['"Every department is a family. Families share everything."', 'Someone has pencilled underneath: "even the filing?"']) } } });
  }

  // ════════════════════════════════════════════
  // The departments: cubicle screens, desks, and mess
  // ════════════════════════════════════════════
  // Cubicle screens around each department, with a doorway from the aisles.
  {
    const panels = [];
    const run = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        panels.push([x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, x0 === x1 ? Math.PI / 2 : 0]);
      }
    };
    for (const s of [-1, 1]) {
      run(s * 5, -24, s * 5, -18); run(s * 5, -14, s * 5, -8);     // north departments' aisle side
      run(s * 5, -4, s * 5, 2); run(s * 5, 6, s * 5, 12);          // south departments' aisle side
      run(s * 21, -8, s * 15, -8); run(s * 11, -8, s * 5, -8);     // north departments' cross-aisle side
      run(s * 21, -4, s * 15, -4); run(s * 11, -4, s * 5, -4);     // south departments' cross-aisle side
    }
    const fallen = tidy ? -1 : 13;   // this one has come down and lies flat on the carpet
    const inst = new THREE.InstancedMesh(boxGeo(2, 1.4, 0.08), mat(0x7f8a9a, { vertexColors: true }), panels.length);
    panels.forEach(([x, z, r], i) => {
      if (i === fallen) {
        inst.setMatrixAt(i, m4.compose(at.set(x + 0.7, 0.05, z + 0.7), q.setFromEuler(e3.set(-Math.PI / 2, 0, r + 0.3)), sc.set(1, 1, 1)));
        return;
      }
      const s = add({ x, z, top: 1.4, w: r ? 0.08 : 2, h: 1.4, d: r ? 2 : 0.08 });
      s.mesh.visible = false; s.keepShadow = true;
      // Nothing quite lines up: a little lean, a little twist.
      inst.setMatrixAt(i, m4.compose(at.set(x, 0.7, z), q.setFromEuler(e3.set(jitter(0.03), r + jitter(0.05), jitter(0.04))), sc.set(1, 1, 1)));
    });
    inst.castShadow = true; inst.receiveShadow = true;
    dress(inst, 'Screen');
    group.add(inst);
  }
  // Desks deep in each department, shoved about. Screens on, some of them.
  const deskSpots = [];
  for (const id of IDS) {
    const w = WINGS[id];
    const rows = w.north ? [-21.5, -17.6, -12.2] : [-0.8, 3.6, 8.6];
    for (const x of [11.5, 15.5, 19.4]) for (const z of rows) deskSpots.push([w.s * x + jitter(0.3), z + jitter(0.3), jitter(0.22), id]);
  }
  {
    const desks = new THREE.InstancedMesh(boxGeo(1.6, 1.2, 0.8), mat(0xd9d6cc, { vertexColors: true }), deskSpots.length);
    const hp = [], hc = [];
    deskSpots.forEach(([x, z, r], i) => {
      const s = add({ x, z, top: 1.2, w: 1.6, h: 1.2, d: 0.8, color: 0xd9d6cc });
      s.mesh.visible = false; s.keepShadow = true;
      desks.setMatrixAt(i, m4.compose(at.set(x, 0.6, z), q.setFromAxisAngle(V(0, 1, 0), r), sc.set(1, 1, 1)));
      if (rnd() < 0.7 || tidy) { hp.push(x - 0.1, 1.0, z + 0.2); const k = 0.5 + rnd() * 0.5; hc.push(0.25 * k, 0.8 * k, 0.45 * k); }
    });
    desks.castShadow = true; desks.receiveShadow = true;
    dress(desks, 'Desk');
    group.add(desks);
    if (hp.length) group.add(halos(hp, hc, 0.9));
  }
  // Chairs: some pushed in, some spun round, a few on their backs.
  {
    const spots = [];
    for (const [x, z] of deskSpots) spots.push([x + jitter(0.4), z + 0.85 + jitter(0.3)]);
    if (!tidy) for (let i = 0; i < 8; i++) spots.push([jitter(4), -20 + rnd() * 28]);   // strays in the aisle
    const chairs = new THREE.InstancedMesh(boxGeo(0.6, 1.0, 0.6), mat(0x7f8a9a, { vertexColors: true }), spots.length);
    spots.forEach(([x, z], i) => {
      const down = rnd() < 0.3;
      if (tidy) chairs.setMatrixAt(i, m4.compose(at.set(x, 0.5, z), q.setFromEuler(e3.set(0, Math.PI, 0)), sc.set(1, 1, 1)));   // tucked in, facing the desk
      else if (down) chairs.setMatrixAt(i, m4.compose(at.set(x, 0.3, z), q.setFromEuler(e3.set(Math.PI / 2 * (rnd() < 0.5 ? 1 : -1), rnd() * 6, 0)), sc.set(1, 1, 1)));
      else chairs.setMatrixAt(i, m4.compose(at.set(x, 0.5, z), q.setFromEuler(e3.set(0, rnd() * 6.28, 0)), sc.set(1, 1, 1)));
    });
    chairs.castShadow = true;
    dress(chairs, 'Chair');
    group.add(chairs);
  }
  // Paper everywhere, as if a window had been left open in a gale.
  if (!tidy) {
    const n = LOW ? 60 : 240;
    const pm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const papers = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.3).rotateX(-Math.PI / 2), pm, n);
    const tint = [new THREE.Color(0xf3ecd8), new THREE.Color(0xfaf6ea), new THREE.Color(0xf5e27a), new THREE.Color(0xe8dcc0), new THREE.Color(0xf0b8c0)];
    for (let i = 0; i < n; i++) {
      // Thicker drifts near the Central Records and the department doorways.
      const near = rnd() < 0.35;
      const x = near ? jitter(4) : jitter(21);
      const z = near ? RZ + 2 + rnd() * 10 : -23.5 + rnd() * 35;
      papers.setMatrixAt(i, m4.compose(at.set(x, 0.012 + i * 0.00002, z), q.setFromEuler(e3.set(jitter(0.06), rnd() * 6.28, jitter(0.06))), sc.set(1, 1, 1)));
      papers.setColorAt(i, tint[Math.floor(rnd() * tint.length)]);
    }
    papers.receiveShadow = true;
    group.add(papers);
  }
  // Ceiling tiles that have come down: flat on the carpet, or leaning on walls and screens.
  if (!tidy) {
    const spots = [];
    for (let i = 0; i < 10; i++) spots.push([jitter(20), 0.03, -23 + rnd() * 34, jitter(0.15), rnd() * 6, jitter(0.15)]);
    spots.push([-21.75, 0.6, -10, 0, Math.PI / 2, 1.15], [21.75, 0.6, 2.5, 0, Math.PI / 2, -1.15], [-4.7, 0.6, -21, 0, Math.PI / 2, -1.2], [8, 0.6, -23.75, -1.2, 0, 0], [-15, 0.6, 11.75, 1.2, 0, 0]);
    const tiles = new THREE.InstancedMesh(boxGeo(1.2, 0.025, 0.6), mat(0xd6d0bf, { vertexColors: true }), spots.length);
    spots.forEach(([x, y, z, rx, ry, rz], i) => tiles.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromEuler(e3.set(rx, ry, rz)), sc.set(1, 1, 1))));
    tiles.castShadow = true; tiles.receiveShadow = true;
    group.add(tiles);
  }
  // Archive boxes in leaning stacks.
  if (!tidy) {
    const spots = [];
    const stack = (x, z, n) => { let lean = 0; for (let k = 0; k < n; k++) { lean += jitter(0.12); spots.push([x + lean * 0.4, 0.15 + k * 0.3, z + jitter(0.05), rnd() * 0.5 - 0.25, lean]); } };
    stack(-3.8, -20.5, 4); stack(-3.2, -19.8, 2); stack(4.2, -22.8, 3); stack(-20.8, -6.5, 3); stack(20.6, -5.4, 4); stack(13, -5, 2);
    stack(-20.8, 10.8, 3); stack(20.8, -22.8, 5); stack(-3.9, 10.6, 2); stack(-12, -6.6, 2);
    spots.push([-3.4, 0.15, -18.4, 0.6, 1.4], [16, 0.15, -6.8, 1.2, -1.5]);   // two that fell off
    const boxes = new THREE.InstancedMesh(boxGeo(0.45, 0.3, 0.35), mat(0xc9a878, { vertexColors: true }), spots.length);
    spots.forEach(([x, y, z, ry, rz], i) => boxes.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromEuler(e3.set(0, ry, rz)), sc.set(1, 1, 1))));
    boxes.castShadow = true;
    dress(boxes, 'Archive');
    group.add(boxes);
  }
  // Pot plants nobody waters.
  {
    const spots = [[-21.3, -23.3], [21.3, -23.3], [-21.3, 11.3], [21.3, 11.3], [-4.4, 11.2], [4.4, -7.4], [-5.6, -4.6], [12.6, -7.4]];
    const plants = new THREE.InstancedMesh(boxGeo(0.5, 1.1, 0.5), mat(0xa65a3a, { vertexColors: true }), spots.length);   // watered, once tidy
    spots.forEach(([x, z], i) => plants.setMatrixAt(i, m4.compose(at.set(x, 0.55, z), q.setFromEuler(e3.set(jitter(0.08), rnd() * 6, jitter(0.08))), sc.set(1, 1, 1))));
    plants.castShadow = true;
    dress(plants, tidy ? 'PlantGreen' : 'Plant');
    group.add(plants);
  }
  // Two water coolers: one still standing, one knocked over in a puddle.
  place('Cooler', -20.9, 0.65, -2.2, 0.3);
  if (tidy) place('Cooler', 13.4, 0.65, -7.3, 0);
  else place('Cooler', 13.4, 0.2, -6.1, 0, (m) => { m.rotation.set(0, 0.5, Math.PI / 2); });
  if (!tidy) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a7a90, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    puddle.position.set(14.4, 0.014, -5.6); puddle.scale.set(1.3, 1, 0.8);
    group.add(puddle);
  }
  // Leftovers from a welcome party: bunting (one string snapped), and balloons gone soft.
  if (!tidy) {
    const strings = [
      { a: V(-5, 3.1, -19), b: V(5, 3.1, -18), sag: 0.7 },
      { a: V(-5, 3.0, -9.5), b: V(5, 2.6, -8.5), sag: 0.5 },
      { a: V(-5, 3.1, 0.5), b: V(-4.2, 0.05, 2.8), sag: 0.15 },   // snapped, trailing on the floor
      { a: V(5.2, 3.1, 8), b: V(21.8, 3.1, 8), sag: 1.2 },
    ];
    const flagGeo = new THREE.BufferGeometry();
    flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.14, 0, 0, 0.14, 0, 0, 0, -0.32, 0], 3));
    flagGeo.computeVertexNormals();
    const flags = [];
    const lineMat = mat(0xe8e0c8);
    for (const st of strings) {
      const mid = st.a.clone().lerp(st.b, 0.5); mid.y -= st.sag;
      const curve = new THREE.QuadraticBezierCurve3(st.a, mid, st.b);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.012, 4), lineMat));
      const n = Math.round(curve.getLength() / 0.45);
      for (let i = 1; i < n; i++) {
        if (rnd() < 0.12) continue;   // a flag missing
        const p = curve.getPoint(i / n);
        flags.push([p.x, p.y, p.z, Math.atan2(st.b.x - st.a.x, st.b.z - st.a.z) - Math.PI / 2, jitter(0.4)]);
      }
    }
    const fm = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 });
    const bunting = new THREE.InstancedMesh(flagGeo, fm, flags.length);
    const cols = [0xd94f4f, 0xf0c419, 0x3a8fd0, 0x6fae5a, 0xf0a0b0].map((c) => new THREE.Color(c));
    flags.forEach(([x, y, z, r, tw], i) => {
      bunting.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromEuler(e3.set(tw * 0.5, r, tw)), sc.set(1, 1, 1)));
      bunting.setColorAt(i, cols[i % cols.length]);
    });
    group.add(bunting);
    const bl = [];
    for (let i = 0; i < 12; i++) bl.push([jitter(20), -22 + rnd() * 32]);
    const balloons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), bl.length);
    bl.forEach(([x, z], i) => {
      balloons.setMatrixAt(i, m4.compose(at.set(x, 0.1, z), q.setFromEuler(e3.set(0, rnd() * 6, 0)), sc.set(1 + rnd() * 0.3, 0.45, 1)));
      balloons.setColorAt(i, cols[(i * 2) % cols.length]);
    });
    balloons.castShadow = true;
    group.add(balloons);
  }
  // A welcome banner across the aisle, hanging by one corner.
  if (!tidy) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#e8e0c8'; g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#b8402a'; g.font = '700 64px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('WELCOME TO THE NEW STRUCTURE!', 512, 66);
    g.fillStyle = 'rgba(90,70,30,0.25)'; g.fillRect(700, 0, 90, 128);   // a damp patch
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.9), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 }));
    banner.position.set(-0.2, 2.1, -3.6); banner.rotation.set(0.1, 0, -0.3);
    group.add(banner);
  }
  // Pictures on the walls, every one of them crooked. Each department's two
  // straighten up once it has its own characteristics.
  const frames = [];
  const hang = (lines, small, x, y, z, ry, tilt, wing = null) => {
    const p = poster(lines, { small, w: 1.9, h: 1.2 });
    if (tidy) tilt = 0;
    p.position.set(x, y, z); p.rotation.set(0, ry, tilt);
    group.add(p);
    frames.push({ p, tilt, wing });
  };
  hang(['Sale Day is', 'every day'], 'Shopfront', -21.97, 2.0, -19, Math.PI / 2, 0.22, 'shop');
  hang(['Have you smiled', 'at a basket today?'], '', -21.97, 1.8, -13.2, Math.PI / 2, -0.12, 'shop');
  hang(['Count twice.', 'Pay once.'], 'Payments', 21.97, 2.0, -19, -Math.PI / 2, -0.18, 'pay');
  hang(['Who touched', 'the ledger?'], '', 21.97, 1.7, -12.6, -Math.PI / 2, 0.28, 'pay');
  hang(['Lift with', 'your knees'], 'Warehouse', -21.97, 2.0, 1.5, Math.PI / 2, -0.25, 'ware');
  hang(['Days since a', 'lost pallet: 0'], '', -21.97, 1.8, 8.5, Math.PI / 2, 0.15, 'ware');
  hang(['Numbers', 'never lie*'], '*terms apply', 21.97, 2.0, 1, -Math.PI / 2, 0.2, 'rep');
  hang(['Tomorrow\'s figures,', 'today, probably'], '', 21.97, 1.7, 8, -Math.PI / 2, -0.3, 'rep');
  if (tidy) {
    hang(['Team building', 'Thursday, 3pm'], 'all four departments', -9.5, 2.2, -23.97, 0, 0);
    hang(['Four departments.', 'Four short lists.'], 'the Board', 3.6, 1.6, 11.97, Math.PI, 0);
  } else {
    hang(['Team building', 'is cancelled'], 'see Hollis', -9.5, 2.2, -23.97, 0, 0.35);
    hang(['One company.', 'One memo.'], 'the Board', 3.6, 1.6, 11.97, Math.PI, -0.2);
  }
  // Each department keeps its own time. None of them agree.
  const clocks = IDS.map((id, i) => {
    const w = WINGS[id];
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#2a2c30'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
    g.fillStyle = '#f3ecd8'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
    g.fillStyle = '#2a2c30';
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.fillRect(64 + Math.sin(a) * 46 - 2, 64 - Math.cos(a) * 46 - 2, 4, 4); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const cg = new THREE.Group();
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    cg.add(face);
    const handMat = mat(0x1a1b1e);
    const hourH = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.01).translate(0, 0.09, 0.01), handMat);
    const minH = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.01).translate(0, 0.14, 0.02), handMat);
    cg.add(hourH, minH);
    cg.position.set(w.s * 14, 2.7, w.north ? -23.97 : 11.97);
    cg.rotation.set(0, w.north ? 0 : Math.PI, tidy ? 0 : (i - 1.5) * 0.1);
    group.add(cg);
    // Shopfront's runs fast, Payments' keeps time, the Warehouse's runs backwards, Reports' has stopped.
    // Once tidy, each still has its own clock, and they all keep the right time.
    return { hourH, minH, rate: tidy ? 1 : [6, 1, -2, 0][i], t0: tidy ? 0 : i * 1.7 };
  });

  // Once tidy: each department marked out as its own place, with its own carpet,
  // a sign over its doorway, and a directory where the Central Records stood.
  if (tidy) {
    const css = (c) => '#' + new THREE.Color(c).getHexString(THREE.SRGBColorSpace);
    const CH_LIST = { shop: 'elasticity · performance · availability', pay: 'security · auditability · data integrity · availability', ware: 'availability · data integrity', rep: 'security · data integrity' };
    for (const id of IDS) {
      const w = WINGS[id];
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(16, w.z1 - w.z0 - 1).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(w.color).multiplyScalar(0.28), roughness: 0.95, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      rug.position.set(w.s * 13.5, 0.006, (w.z0 + w.z1) / 2);
      rug.receiveShadow = true;
      group.add(rug);
      // A header sign over the doorway from the aisle.
      const c = document.createElement('canvas');
      c.width = 512; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#1e2226'; g.fillRect(0, 0, 512, 128);
      g.fillStyle = css(w.color); g.fillRect(0, 0, 18, 128);
      g.fillStyle = '#f4f4f0'; g.font = '700 52px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle';
      g.fillText(w.name, 40, 50);
      g.fillStyle = css(w.color); g.font = '22px Helvetica, Arial, sans-serif';
      g.fillText(CH_LIST[id], 40, 98);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      for (const side of [-1, 1]) {   // readable from the aisle and from inside
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
        plate.position.set(w.s * 5 + side * 0.03, 2.25, w.zE);
        plate.rotation.y = side * Math.PI / 2;
        group.add(plate);
      }
      for (const dz of [-1.95, 1.95]) {   // two slim posts hold it up
        const post = new THREE.Mesh(boxGeo(0.08, 2.7, 0.08), mat(0x2a2e32, { vertexColors: true, metalness: 0.6 }));
        post.position.set(w.s * 5, 1.35, w.zE + dz);
        group.add(post);
      }
      const strip = halo(w.color, 2.4, 0.5);
      strip.position.set(w.s * 5, 2.85, w.zE);
      group.add(strip);
    }
    // The directory, where the Central Records used to stand.
    {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 512;
      const g = c.getContext('2d');
      g.fillStyle = '#1e2226'; g.fillRect(0, 0, 256, 512);
      g.fillStyle = '#f4f4f0'; g.font = '700 30px Helvetica, Arial, sans-serif'; g.textAlign = 'center';
      g.fillText('DIRECTORY', 128, 60);
      const rows = [['shop', '← Shopfront'], ['pay', 'Payments →'], ['ware', '← Warehouse'], ['rep', 'Reports →']];
      rows.forEach(([id, txt], i) => {
        g.fillStyle = css(WINGS[id].color); g.fillRect(28, 110 + i * 90, 200, 6);
        g.fillStyle = '#f4f4f0'; g.font = '26px Helvetica, Arial, sans-serif';
        g.fillText(txt, 128, 150 + i * 90);
      });
      g.fillStyle = '#9aa0a8'; g.font = 'italic 17px Helvetica, Arial, sans-serif';
      g.fillText('Each keeps its own records.', 128, 490);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      add({ x: RX, z: RZ + 0.4, top: 2.4, w: 1.2, h: 2.4, d: 0.3, color: 0x2a2e32 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
      face.position.set(RX, 1.2, RZ + 0.56);
      group.add(face);
      place('PlantGreen', RX - 1.4, 0.55, RZ + 0.4);
      place('PlantGreen', RX + 1.4, 0.55, RZ + 0.4);
    }
  }

  // Department name signs.
  for (const id of IDS) {
    const w = WINGS[id];
    ui.label(w.name, 'sign', V(w.s * 13.5, 3.9, (w.z0 + w.z1) / 2)).maxDist = 46;
  }

  // People who work here. They turn to face you when you come near.
  const npcs = [];
  function npc(id, look, x, z, face, name, title) {
    const a = actor(id, look);
    a.group.position.set(x, 0, z);
    a.group.rotation.y = face;
    group.add(a.group);
    const lbl = ui.label(title, 'sign', V(x, 2.5, z));
    lbl.maxDist = 16;
    const n = { a, face, name, lbl, greet: () => false };
    npcs.push(n);
    return n;
  }

  // ════════════════════════════════════════════
  // Stage one: the Central Records, and the move that can't happen
  // ════════════════════════════════════════════
  if (!tidy) {
    const records = add({ x: RX, z: RZ, top: 2.0, w: 3.0, h: 2.0, d: 0.8, color: 0xc9c1a6 });
    dress(records.mesh, 'Records');
    ui.label('Central Records', 'sign', V(RX, 2.7, RZ + 0.3)).maxDist = 18;
  }
  const drawers = DRAWERS.map((d, i) => {
    const m = new THREE.Mesh(boxGeo(0.5, 0.3, 0.7), mat(0xd6cfb6, { vertexColors: true }));
    m.castShadow = true;
    dress(m, 'Drawer');
    group.add(m);
    const lbl = ui.label(d.name, '', V(drawerX(i), 1.0, RZ + 0.5));
    lbl.maxDist = 6;
    const lens = ui.label(`used by ${d.users.map((u) => WINGS[u].name).join(', ')}`, 'lens', V(drawerX(i), 0.3, RZ + 0.6));
    lens.maxDist = 7;
    lensLabels.push(lens);
    return { ...d, i, m, lbl, lens };
  });
  const inRecords = () => drawers.filter((d) => !f.dFiled.includes(d.id));
  const attached = (id) => inRecords().some((d) => d.users.includes(id));
  // How many things could be moved on their own: each department that no longer reads
  // the Central Records, plus one for the cabinet and everyone still tied to it.
  const movable = () => IDS.filter((id) => !attached(id)).length + (IDS.some(attached) ? 1 : 0);
  function stackSpot(d) {
    const w = WINGS[d.owner];
    const mates = DRAWERS.filter((o) => o.owner === d.owner && f.dFiled.includes(o.id));
    const k = Math.max(0, mates.findIndex((o) => o.id === d.id));
    return V(w.cab[0], 1.45 + k * 0.31, w.cab[1] + 0.02);
  }
  function placeDrawers() {
    for (const d of drawers) {
      if (carrying === d) continue;
      if (f.dFiled.includes(d.id)) d.m.position.copy(stackSpot(d));
      else d.m.position.set(drawerX(d.i), 0.66, RZ + 0.05);
      d.lbl.pos.set(d.m.position.x, d.m.position.y + 0.35, d.m.position.z + 0.45);
      d.lens.show = state.lens && !f.dFiled.includes(d.id);
    }
  }
  // Each department's own records cabinet, with a riser where its cables land.
  for (const id of IDS) {
    const w = WINGS[id];
    const c = add({ x: w.cab[0], z: w.cab[1], top: 1.3, w: 0.6, h: 1.3, d: 0.7, color: 0xc9c1a6 });
    dress(c.mesh, 'Cabinet');
    const riser = new THREE.Mesh(boxGeo(0.12, 1.4, 0.12), mat(0x6a7078, { vertexColors: true, metalness: 0.5 }));
    riser.position.set(w.hub.x - 0.22, 2.0, w.hub.z + 0.25);
    group.add(riser);
    w.hub.set(w.hub.x - 0.22, 2.72, w.hub.z + 0.25);
    w.lamp = halo(w.color, 1.0, 0.85);
    w.lamp.position.copy(w.hub);
    group.add(w.lamp);
    w.recLbl = ui.label(`${w.poss} own records`, 'sign', V(w.cab[0], 2.0, w.cab[1]));
    w.recLbl.maxDist = 9;
  }
  // The heavy shared cables from the Central Records to every department.
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, emissive: 0xc87a2a, emissiveIntensity: 0.55, roughness: 0.6 });
  const cables = IDS.map((id, i) => {
    const w = WINGS[id];
    const a = V(RX + (i - 1.5) * 0.7, 2.0, RZ + 0.1);
    const mid = a.clone().lerp(w.hub, 0.5);
    mid.y = Math.min(a.y, w.hub.y) - (w.north ? 0.35 : 0.5);
    mid.y = Math.max(mid.y, 1.7);   // stay clear of the cubicle screens
    const curve = new THREE.QuadraticBezierCurve3(a, mid, w.hub.clone());
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.06, 6), cableMat);
    m.castShadow = true;
    group.add(m);
    const gone = !attached(id);
    m.visible = !gone;
    return { id, m, drop: gone ? 1 : 0, dropping: false };
  });
  const recLens = ui.label('Every department reads and writes these drawers.<br>Move one department, and the cabinet has to come too.', 'lens', V(RX, 3.4, RZ + 0.8));
  recLens.maxDist = 16;
  lensLabels.push(recLens);
  const countLbl = ui.label('', 'sign', V(0, 3.6, -14.5));
  countLbl.maxDist = 30;
  function refreshCount() {
    const n = movable();
    countLbl.set(`Departments on the signs: 4<br><small class="${n === 4 ? 'good' : n === 1 ? 'bad' : ''}">${has('quantum') || n === 4 ? 'Quanta' : 'Things that can move on their own'}: ${n}</small>`);
    for (const id of IDS) WINGS[id].recLbl.set(`${WINGS[id].poss} own records${attached(id) ? '<br><small class="bad">still reads the Central Records</small>' : '<br><small class="good">its own</small>'}`);
  }

  const hollis = npc('facilities', { body: 0xe07b22, skin: 0xd8a47c }, -2.6, 7.2, 0.3, 'Hollis', 'Hollis, facilities');
  hollis.greet = () => f.dq < 1;
  const dunmore = npc('mover', { body: 0x3a5f8a, skin: 0x9a6a48 }, 3.0, -17.6, -0.6, 'Dunmore', 'Dunmore, removals');
  dunmore.greet = () => f.dq === 1;
  const trolleyHome = V(3.4, 0.65, -15.4);
  let trolley = null, roll = null;
  if (!tidy) {   // the job's done, and the trolley has gone back to the van
    add({ x: trolleyHome.x, z: trolleyHome.z, top: 1.3, w: 1.2, h: 1.3, d: 0.8 }).mesh.visible = false;
    place('Trolley', trolleyHome.x, trolleyHome.y, trolleyHome.z, Math.PI / 2).then((m) => { trolley = m; });
  }

  let carrying = null;
  let shake = 0, blackout = 0;

  const talkHollis = chatting(async () => {
    if (f.dq < 1) {
      f.dq = 1; save();
      return ui.dialog('Hollis, facilities', [
        'Oh! A visitor. Mind the ceiling tiles, they come down when the printers start. Hollis, facilities. Such as they are.',
        'Last month the board reorganised us into four departments: Shopfront, Payments, Warehouse and Reports. New signs, new screens, new names on the doors. Nobody finished the job, as you can see.',
        'Now they want Payments moved upstairs to the secure floor, on its own. The removals man has been waiting all week. Have a word with Dunmore, by the trolley.',
      ]);
    }
    if (f.dq < 3) return ui.dialog('Hollis', [f.dq === 1 ? 'Dunmore\'s by the Central Records, with his trolley.' : 'Every department keeps its papers in that one big cabinet. It\'s always been that way. "Families share everything", the Founder said.']);
    if (!has('scope')) return ui.dialog('Hollis', ['Four departments that can each move on their own. Next the notice boards, I suppose. Every one of them still has the board\'s memo pinned to it.']);
    if (f.dDrill < 2) return ui.dialog('Hollis', [
      'The insurers want a fire drill: I switch the Warehouse\'s power off for a minute and see what happens. Last time, half the floor froze with it.',
      'The departments ring each other all day. There\'s a switchbox on each line, where you can change how they talk. Look at those first, then pull the drill lever by the aisle.',
    ]);
    if (tidy) return ui.dialog('Hollis', [
      'Look at it. Each department with its own signs, its own lights, its own clock that actually tells the time. And the only cables left are the ones where one department really talks to another, in proper trays where you can see them.',
      'Funny thing is, we didn\'t make everyone the same. We made it obvious where each one starts and stops.',
      'We even found the door to the Workshop, at the east end of the middle aisle. Clive runs it. He\'ll tell you that himself.',
    ]);
    return ui.dialog('Hollis', ['Warehouse off for a minute, and the tills never stopped. I may even put the team-building poster back up.']);
  });
  interactables.push({ pos: hollis.a.group.position, radius: 1.9, actions: { KeyE: { label: 'Talk to Hollis', btn: 'Talk', fn: talkHollis } } });

  const talkDunmore = chatting(async () => {
    if (f.dq < 1) return talkHollis();
    if (f.dq === 1) {
      const pick = await ui.dialog('Dunmore, removals', ['Dunmore, removals. One department, upstairs, on its own. Payments. Simple job. Shall I give it a go?'], ['Go on, move Payments', 'Not yet']);
      if (pick !== 0) return;
      f.dq = 2; save();
      shake = 1.2; blackout = 1.4; flutter();
      for (const c of cables) c.yank = 1;
      await new Promise((r) => setTimeout(r, 1300));
      await ui.dialog('Dunmore', [
        'Whoa. Stop, stop.',
        'Can\'t do it. Every desk in Payments is wired into that cabinet in the middle, the Central Records. So is every desk in every other department. If Payments goes, the cabinet has to go with it, and if the cabinet goes, everyone comes too.',
        'Four signs on four doors. But as far as my trolley is concerned, this whole floor is one thing.',
      ]);
      await ui.dialog('Gilly, over the radio', [
        'Look at the sign over the aisle: four departments, and one thing that can actually move.',
        'Have a look in the Central Records. Each drawer belongs to somebody: the department that changes it. File each one in its owner\'s own cabinet, and see what\'s still tying them together.',
        'Put your Lens on at the cabinet to see who uses each drawer.',
      ]);
      refreshCount();
      return;
    }
    if (f.dq === 2) {
      const left = inRecords().length;
      return ui.dialog('Dunmore', [left === DRAWERS.length
        ? 'Not till those drawers are out of the Central Records. Each department\'s records go in its own cabinet.'
        : `${left} drawer${left > 1 ? 's' : ''} still in the middle. While anyone still reads the Central Records, the cabinet goes wherever they go.`]);
    }
    if (!has('quantum') && f.dq === 3) return moveAgain();
    return ui.dialog('Dunmore', ['Payments went up and came back down again for the test, and nobody else so much as looked up. Best move I\'ve done all year.']);
  });
  async function moveAgain() {
    const pick = await ui.dialog('Dunmore', ['Every drawer\'s in its own department now. Shall I try Payments again?'], ['Go on, move Payments', 'Not yet']);
    if (pick !== 0) return;
    roll = { t: 0 };
    flutter();
    await new Promise((r) => setTimeout(r, 2600));
    await ui.dialog('Dunmore', ['Payments, its desks, and its own records, all on the trolley. Nobody else so much as looked up.', 'I\'ll bring it back down for now. But it could go any time.']);
    await ui.dialog('Gilly, over the radio', [
      'What Dunmore can move on its own has a name in the book: an architecture quantum. It\'s a part of the system you can deploy by itself, with everything it needs to run, including its data. It does one cohesive job.',
      'Four signs didn\'t make four quanta. While every department read and wrote one shared database, they could only move, change and fail together. Sharing a database is about as strong a tie as there is: change one drawer and everyone breaks.',
      'You know this one. Four VMs with their own names, all on one shared LUN: in a change window they\'re one system.',
      'Now there are four quanta. Have a look at the notice boards in each department.',
    ]);
    f.dMoved = true; save();
    ctx.spawnKeystone('quantum', V(RX, 1.4, RZ + 2.2));
  }
  interactables.push({ pos: dunmore.a.group.position, radius: 1.9, actions: { KeyE: { label: () => (f.dq === 1 || (f.dq === 3 && !has('quantum')) ? 'Ask Dunmore to move Payments' : 'Talk to Dunmore'), btn: 'Talk', fn: talkDunmore } } });

  // Taking a drawer out of the Central Records, and filing it.
  interactables.push({
    pos: V(RX, 0, RZ + 1.4), radius: 1.9,
    get enabled() { return f.dq >= 2 && (carrying || inRecords().length > 0); },
    actions: { KeyE: {
      label: () => (carrying ? `Put "${carrying.name}" back` : 'Take a drawer out of the Central Records'),
      btn: () => (carrying ? 'Put back' : 'Take'),
      fn: chatting(async () => {
        if (carrying) { carrying = null; placeDrawers(); return; }
        const left = inRecords();
        const pick = await ui.dialog('The Central Records', ['Five drawers, stuffed with everyone\'s papers. Which one will you take out?'], [...left.map((d) => d.name), 'Leave them']);
        if (pick < 0 || pick >= left.length) return;
        carrying = left[pick];
        ui.toast(`Carrying "${carrying.name}". Whose drawer is it?`);
      }),
    } },
  });
  async function fileIn(id) {
    const d = carrying, w = WINGS[id];
    if (d.owner !== id) {
      return ui.dialog(w.head, [WRONG[`${d.id}:${id}`] || `"${d.name}"? That's not ours to keep. Who changes it most? That's whose drawer it is.`]);
    }
    carrying = null;
    f.dFiled.push(d.id); save();
    flutter();
    placeDrawers();
    for (const c of cables) if (!attached(c.id) && !c.dropping && c.drop === 0) c.dropping = true;
    refreshCount();
    const freed = cables.filter((c) => c.dropping).map((c) => WINGS[c.id].name);
    ui.toast(freed.length ? `${freed.join(' and ')} no longer read${freed.length > 1 ? '' : 's'} the Central Records.` : `Filed in ${w.name}. Others still read the Central Records.`, freed.length ? 'good' : '', 4500);
    if (!inRecords().length) {
      f.dq = 3; save();
      await ui.dialog(w.head, ['That\'s the last of them. The Central Records are empty. Each of us keeps our own, and anyone else who needs something asks for it, or gets a copy with each order.']);
      ui.toast('Dunmore is ready to try again.', '', 4000);
    }
  }
  for (const id of IDS) {
    const w = WINGS[id];
    interactables.push({
      pos: V(w.cab[0], 0, w.cab[1] + 1.0), radius: 1.6,
      get enabled() { return !!carrying; },
      actions: { KeyE: { label: () => `File "${carrying?.name}" in ${w.poss} records`, btn: 'File', fn: chatting(() => fileIn(id)) } },
    });
  }

  // ════════════════════════════════════════════
  // Stage two: a notice board in each department
  // ════════════════════════════════════════════
  const MEMO = Object.keys(CH);
  const costOf = (id) => (f.dSet[id] ? f.dSet[id].length + (id === 'pay' && f.dDrill >= 2 ? 1 : 0) : MEMO.length);
  for (const id of IDS) {
    const w = WINGS[id];
    const [bx, bz] = w.board;
    const s = add({ x: bx, z: bz, top: 1.9, w: 0.3, h: 1.9, d: 1.6, color: 0xb88a52 });
    s.mesh.visible = false;
    place('Corkboard', bx, 0.95, bz, w.s * Math.PI / 2);
    w.boardLbl = ui.label('', 'sign', V(bx + w.s * 0.25, 2.3, bz));
    w.boardLbl.maxDist = 11;
    const headNpc = npc(w.model, w.look, w.headAt[0], w.headAt[1], -w.s * Math.PI / 2, w.head, `${w.head}, ${w.name}`);
    headNpc.greet = () => has('quantum') && !f.dSet[id];
    w.npc = headNpc;
    interactables.push({ pos: headNpc.a.group.position, radius: 1.9, actions: { KeyE: { label: `Talk to ${w.head}`, btn: 'Talk', fn: chatting(() => talkHead(id)) } } });
    interactables.push({ pos: V(bx + w.s * 1.0, 0, bz), radius: 1.5, actions: { KeyE: { label: `${w.poss} notice board`, btn: 'Look', fn: chatting(() => useBoard(id)) } } });
  }
  function refreshBoards() {
    let total = 0;
    for (const id of IDS) {
      const w = WINGS[id];
      const set = f.dSet[id];
      const n = costOf(id);
      total += n;
      if (!set) w.boardLbl.set(`<small>Memo from the Board: every department must have</small><br>all six characteristics<br><small class="bad">running cost ${n} units</small>`);
      else {
        const list = set.map((k) => CH_SHORT[k]);
        if (id === 'pay' && f.dDrill >= 2) list.push('availability<small> (the till waits on it)</small>');
        w.boardLbl.set(`${w.name}<br><small>${list.join(' · ')}</small><br><small class="good">running cost ${n} units</small>`);
      }
    }
    costLbl.set(`Floor running cost: ${total} units<br><small>${Object.keys(f.dSet).length === 4 ? 'each department pays for what it needs' : 'one memo for every department'}</small>`);
  }
  const costLbl = ui.label('', 'sign', V(0, 3.0, -6));
  costLbl.maxDist = 22;

  async function talkHead(id) {
    const w = WINGS[id];
    if (!has('quantum')) {
      const busy = {
        shop: 'Sorry, can\'t stop. The tills froze again when someone opened the Central Records for the month-end figures.',
        pay: 'We\'re meant to be moving upstairs. Apparently we can\'t, because of a filing cabinet.',
        ware: 'Every time somebody in Reports opens a drawer in the middle, my scanners go slow. Don\'t ask me why.',
        rep: 'Month-end. The whole floor waits while we read the Central Records. Everyone hates us for a week.',
      };
      return ui.dialog(`${w.head}, ${w.name}`, [busy[id]]);
    }
    if (!f.dSet[id]) return ui.dialog(`${w.head}, ${w.name}`, [...NEEDS[id].ask, 'Our notice board is right there. Pin up what we actually need, would you?']);
    if (has('scope') && f.dDrill < 2) {
      const lines = {
        shop: 'Every time the Warehouse has a wobble, my tills freeze. We phone them to reserve the stock for every order, and sit on hold until they answer.',
        pay: 'The Shopfront rings us for every card payment. They wait on the line for our answer, so we never put the phone down.',
        ware: 'Shopfront rings to reserve stock, Reports rings for the dispatch figures. If we stop, they wait. Nobody hangs up.',
        rep: 'We ring the Warehouse every hour for the dispatch figures. When they\'re down, our whole run stops and waits.',
      };
      return ui.dialog(`${w.head}, ${w.name}`, [lines[id]]);
    }
    const done = {
      shop: 'Sale day, and the pages fly. And the drill didn\'t stop a single till.',
      pay: f.dDrill >= 2 ? 'Locked down, on record, exact. And always on, now, because the till waits for us. That one I understand.' : 'Locked down, on record, never a penny out. That\'s us.',
      ware: 'Scanners on, counts right. And when we go dark, the notes just wait in the trays.',
      rep: 'Exact and confidential. We take our time, and nobody minds.',
    };
    return ui.dialog(`${w.head}, ${w.name}`, [done[id]]);
  }
  async function useBoard(id) {
    const w = WINGS[id];
    if (!has('quantum')) return ui.dialog('A memo from the Board', [
      'ALL DEPARTMENTS MUST BE: elastic, fast, always on, locked down, fully audited, and never a figure wrong.',
      'Someone has written underneath: "While we all share the Central Records, we all get the same memo anyway."',
    ]);
    if (f.dSet[id]) return ui.dialog(`${w.poss} notice board`, [`${w.name} needs: ${f.dSet[id].map((k) => CH_SHORT[k]).join(', ')}${id === 'pay' && f.dDrill >= 2 ? ', and availability, because the till waits on the phone for it' : ''}. Running cost ${costOf(id)} units, down from ${MEMO.length}.`]);
    const pick = new Set();
    for (;;) {
      const opts = MEMO.map((k) => `${pick.has(k) ? '✓' : '○'} ${CH[k]}`);
      const n = await ui.dialog(`${w.poss} notice board`, [`The Board's memo comes down. What does ${w.name} itself need? Pick what matters here, and only that.`], [...opts, 'Pin it up', 'Leave it for now']);
      if (n < 0 || n === MEMO.length + 1) return;
      if (n < MEMO.length) { const k = MEMO[n]; if (pick.has(k)) pick.delete(k); else pick.add(k); continue; }
      const need = NEEDS[id];
      const missing = need.want.filter((k) => !pick.has(k));
      const extra = [...pick].filter((k) => !need.want.includes(k));
      if (!missing.length && !extra.length) {
        f.dSet[id] = [...need.want]; save();
        flutter();
        refreshBoards();
        await ui.dialog(`${w.head}, ${w.name}`, [`That's us: ${need.want.map((k) => CH_SHORT[k]).join(', ')}, and nothing we don't need. Running cost down from ${MEMO.length} to ${need.want.length}.`]);
        if (Object.keys(f.dSet).length === 4) await scopeDone();
        return;
      }
      const lines = [];
      if (extra.length) lines.push(`Not ${CH_SHORT[extra[0]]}. ${need.why[extra[0]]}`);
      if (missing.length) lines.push(`${extra.length ? 'And you' : 'You'}'ve left something off. ${need.why[missing[0]]}`);
      if (pick.size > 3) lines.push('Every one you add, we pay for and have to look after. Keep it short.');
      await ui.dialog(`${w.head}, ${w.name}`, lines);
    }
  }
  async function scopeDone() {
    await ui.dialog('Gilly, over the radio', [
      'Twenty-four units of running cost down to ten, and every department happier for it.',
      'One list of characteristics for the whole system was wrong from the start. Characteristics belong to each quantum. Once a part can be deployed on its own, it can be scaled, secured and looked after on its own terms too.',
      'You\'ve done this with infrastructure. You keep the card-payment environment as small as you can, so the strictest controls only apply there, and the test lab doesn\'t pay for them.',
      'That\'s why the quantum matters to an architect: it\'s where characteristics live.',
    ]);
    ctx.spawnKeystone('scope', V(0, 1.4, -6));
  }

  // ════════════════════════════════════════════
  // Stage three: the phone lines and the fire drill
  // ════════════════════════════════════════════
  const lineOpen = () => has('scope');
  const PHONE = new THREE.Color(0xff5a3a), TRAY = new THREE.Color(0x5ab0ff);
  const links = LINKS.map((L) => {
    const A = WINGS[L.from].hub, B = WINGS[L.to].hub;
    const [sx, sz] = L.at;
    const top = V(sx, 1.5, sz);
    let curve;
    if (tidy) {
      // Neatly routed: straight up, along a tray at one height, down into the switchbox, and on.
      const TY = 2.95;
      const pts = [A.clone(), V(A.x, TY, A.z), V(A.x, TY, sz), V(sx, TY, sz), V(sx, 1.4, sz), V(sx, TY, sz), V(B.x, TY, sz), V(B.x, TY, B.z), B.clone()];
      curve = new THREE.CurvePath();
      for (let i = 1; i < pts.length; i++) if (!pts[i].equals(pts[i - 1])) curve.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        if (a.y !== TY || b.y !== TY || a.equals(b)) continue;
        const len = a.distanceTo(b);
        const tr = new THREE.Mesh(boxGeo(a.x === b.x ? 0.22 : len + 0.22, 0.06, a.x === b.x ? len + 0.22 : 0.22), mat(0x9aa0a8, { vertexColors: true, metalness: 0.6, roughness: 0.4 }));
        tr.position.set((a.x + b.x) / 2, TY - 0.07, (a.z + b.z) / 2);
        group.add(tr);
      }
    } else curve = new THREE.CatmullRomCurve3([A.clone(), V((A.x + sx) / 2, 2.3, (A.z + sz) / 2), top.clone().setY(2.0), V((B.x + sx) / 2, 2.3, (B.z + sz) / 2), B.clone()]);
    const lm = new THREE.MeshStandardMaterial({ color: 0x3a1a14, emissive: PHONE, emissiveIntensity: 0.9, roughness: 0.5 });
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, tidy ? 200 : 60, 0.03, 5), lm);
    group.add(line);
    const drop = new THREE.Mesh(boxGeo(0.03, 0.5, 0.03), lm);
    drop.position.set(sx, 1.75, sz);
    group.add(drop);
    const sw = add({ x: sx, z: sz, top: 1.3, w: 0.6, h: 1.3, d: 0.4, color: 0x8a8f96 });
    dress(sw.mesh, 'Switchbox');
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glow(0xffffff, 2));
    const ph = halo(0xffffff, 0.8, 0.8);
    pulse.add(ph);
    group.add(pulse);
    const lbl = ui.label('', 'sign', V(sx, 2.0, sz));
    lbl.maxDist = 10;
    const lens = ui.label('', 'lens', V(sx, 2.7, sz));
    lens.maxDist = 14;
    lensLabels.push(lens);
    return { ...L, curve, lm, line, drop, pulse, ph, lbl, lens, u: Math.random(), back: false, waiting: 0 };
  });
  const mode = (L) => f.dLinks[L.id];
  function refreshLinks() {
    for (const L of links) {
      const on = lineOpen();
      L.line.visible = L.pulse.visible = on;
      L.drop.visible = on && !tidy;
      const tray = mode(L) === 'tray';
      L.lm.emissive.copy(tray ? TRAY : PHONE);
      L.ph.material.color.copy(tray ? TRAY : PHONE);
      L.lbl.show = on;
      L.lbl.set(`${WINGS[L.from].name} → ${WINGS[L.to].name}<br><small>${tray ? 'in-tray' : 'phone'}${L.waiting ? ` · <span class="bad">${tray ? `${L.waiting} note${L.waiting > 1 ? 's' : ''} waiting` : 'on hold'}</span>` : ''}</small>`);
      L.lens.show = on && state.lens;
      L.lens.set(tray ? `In-tray: ${WINGS[L.from].name} leaves a note and carries on` : `Phone: ${WINGS[L.from].name} waits on the line for ${WINGS[L.to].name} to answer`);
    }
  }
  let toldSp = false;
  async function useSwitch(L) {
    if (!lineOpen()) return ui.dialog('A switchbox', ['A grey box with a phone on one side and an in-tray on the other. A label says "' + WINGS[L.from].name + ' → ' + WINGS[L.to].name + '". Hollis will know what it\'s for, once the notice boards are sorted.']);
    if (drill) return;
    const cur = mode(L);
    const pick = await ui.dialog(`${WINGS[L.from].name} → ${WINGS[L.to].name}`, [`"${L.ask}"`, `Right now this goes by ${cur === 'phone' ? 'phone: ' + WINGS[L.from].name + ' waits on the line until ' + WINGS[L.to].name + ' answers' : 'in-tray: ' + WINGS[L.from].name + ' leaves a note and gets on with its work'}. How should it go?`],
      [`Phone: wait on the line for an answer`, L.tray, 'Leave it']);
    if (pick < 0 || pick > 1) return;
    const next = pick === 0 ? 'phone' : 'tray';
    if (next === cur) return;
    if (L.needsAnswer && next === 'tray') {
      await ui.dialog('Juno, Shopfront', ['No, not that one! A customer standing at the till won\'t walk away without knowing whether their card went through. That has to be a phone call, answered there and then.']);
      if (!toldSp) {
        toldSp = true;
        await ui.dialog('Gilly, over the radio', ['She\'s right. Some calls genuinely need an answer before you can carry on, so they stay on the phone. Just know what it costs: while the Shopfront is waiting on the line, Payments has to be as available and as quick as the Shopfront is.']);
      }
      return;
    }
    f.dLinks[L.id] = next; save();
    flutter();
    refreshLinks();
  }
  for (const L of links) {
    interactables.push({ pos: V(L.at[0], 0, L.at[1] + 0.9), radius: 1.4, actions: { KeyE: { label: () => `Switchbox: ${WINGS[L.from].name} → ${WINGS[L.to].name}`, btn: 'Look', fn: chatting(() => useSwitch(L)) } } });
  }
  // The drill lever, on a post at the side of the aisle.
  const DX = 3.4, DZ = -6;
  const lever = add({ x: DX, z: DZ, top: 1.2, w: 0.3, h: 1.2, d: 0.3, color: 0xb8402a });
  const dLamp = halo(0xff4030, 1.0, 0.8);
  dLamp.position.set(DX, 1.45, DZ);
  group.add(dLamp);
  const leverLbl = ui.label('Fire drill', 'sign', V(DX, 1.95, DZ));
  leverLbl.maxDist = 12;
  // Darkness over a department, for the drill (and for the move that went wrong).
  const shades = {};
  for (const id of IDS) {
    const w = WINGS[id];
    const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.BoxGeometry(17, 3.6, w.z1 - w.z0), sm);
    m.position.set(w.s * 13.5, 1.8, (w.z0 + w.z1) / 2);
    m.renderOrder = 3; m.visible = false;
    group.add(m);
    const lbl = ui.label('', 'sign', V(w.s * 13.5, 2.6, (w.z0 + w.z1) / 2 + (w.north ? 4 : -4)));
    lbl.maxDist = 30; lbl.show = false;
    shades[id] = { m, sm, lbl, k: 0 };
  }
  let drill = null;
  let simSpeed = 1;
  function startDrill() {
    drill = { t: 0, acc: 0, froze: { shop: false, rep: false }, notes: { sw: 0, wr: 0 } };
    for (const L of links) L.waiting = 0;
    flutter();
  }
  const pullLever = chatting(async () => {
    if (!lineOpen()) return ui.dialog('Fire drill', ['A red lever under a sign: "Facilities only. Switches one department\'s power off for a minute, for the insurers." Hollis isn\'t ready for a drill yet.']);
    if (drill) return;
    const pick = await ui.dialog('Fire drill', ['Pull the lever? The Warehouse\'s power goes off for a minute, then comes back.'], ['Pull it', 'Not yet']);
    if (pick !== 0) return;
    startDrill();
    ui.toast('Fire drill! The Warehouse goes dark in a moment…', '', 3000);
  });
  interactables.push({ pos: V(DX - 0.9, 0, DZ), radius: 1.4, get enabled() { return !drill; }, actions: { KeyE: { label: 'Pull the fire-drill lever', btn: 'Pull', fn: pullLever } } });
  const wareDark = () => drill && drill.t >= DRILL.dark0 && drill.t < DRILL.dark1;
  const frozen = (id) => wareDark() && links.some((L) => L.from === id && L.to === 'ware' && mode(L) === 'phone');
  function stepDrill() {
    drill.t += STEP;
    if (wareDark()) {
      for (const id of ['shop', 'rep']) if (frozen(id)) drill.froze[id] = true;
      for (const L of links) if (L.to === 'ware') {
        if (mode(L) === 'phone') L.waiting = 1;
        else if (Math.floor(drill.t / 1.2) !== Math.floor((drill.t - STEP) / 1.2)) { L.waiting++; drill.notes[L.id]++; }
      }
    } else if (drill.t >= DRILL.dark1) for (const L of links) L.waiting = 0;
    if (drill.t >= DRILL.end) drill.done = true;
  }
  const drillOver = chatting(async () => {
    const r = drill;
    drill = null;
    refreshLinks();
    const froze = Object.keys(r.froze).filter((k) => r.froze[k]).map((k) => WINGS[k].name);
    if (froze.length) {
      f.dDrill = Math.max(f.dDrill, 1); save();
      await ui.dialog('Hollis', [`Well. The Warehouse went dark, as planned. And so did ${froze.join(' and ')}, which was not the plan.`]);
      await ui.dialog('Gilly, over the radio', [
        froze.length === 2 ? 'Look at who froze: everyone who was on the phone to the Warehouse when its lights went out.' : `Look at who froze: ${froze[0]} was still on the phone to the Warehouse when its lights went out.`,
        'While you wait on the line, you can\'t do anything else. Does every one of those calls really need an answer there and then? The switchboxes are on the lines.',
      ]);
      return;
    }
    const notes = r.notes.sw + r.notes.wr;
    f.dDrill = 2; save();
    refreshBoards();
    await ui.dialog('Hollis', [`The Warehouse was dark for a full minute, and the tills never stopped. ${notes} notes piled up in the trays, and the Warehouse worked through them as soon as the lights came back.`]);
    await ui.dialog('Gilly, over the radio', [
      'That\'s the last part of Chapter 7: how quanta talk to each other while the system runs. The book calls it dynamic coupling.',
      'A phone call, where you wait for the answer, is synchronous. For as long as the call lasts, the two quanta share characteristics: if the one you\'re calling is slow or down, so are you. A note in a tray is asynchronous. Each side works at its own pace, and one can stop without stopping the other.',
      'Neither is free. The Shopfront no longer hears straight away whether the stock was there, so it needs a plan for when it isn\'t. And the card payment stays a phone call, so Payments has to be always on as well. Look: its notice board has one more line.',
      'It\'s the difference between synchronous and asynchronous storage replication. Synchronous makes every write wait for the far site, so a slow link slows the primary down. Asynchronous lets the primary carry on and the copy catch up.',
    ]);
    ctx.spawnKeystone('dynamic', V(DX - 1.2, 1.4, DZ + 1.2));
  });

  floor(ground, solids, { base: '#5d5a4c', gap: '#4f4c40', hi: 'rgba(255,255,255,0.025)', vent: false, tile: 2.4, metalness: 0.02, roughness: 0.97 });
  floor(hall, solids, { base: '#7c6e46', gap: '#6a5e3a', hi: 'rgba(255,240,200,0.03)', vent: false, tile: 2.4, metalness: 0.02, roughness: 0.97 });

  function setLens(on) {
    for (const l of lensLabels) l.show = on;
    placeDrawers(); refreshLinks();
    recLens.show = on && inRecords().length > 0;
  }
  placeDrawers(); refreshCount(); refreshBoards(); refreshLinks();
  setLens(state.lens);

  // ── Every frame ──
  const lensPos = V();
  function update(dt, t) {
    drift(t);
    flicker(t);
    // The lights: a sag whenever a tube catches, and a proper brownout now and then.
    if (!LOW && !tidy) {
      if (t > brownout.next) { brownout.until = t + 0.5 + rnd() * 0.4; brownout.next = t + 14 + rnd() * 12; flutter(); }
      const bo = t < brownout.until ? (Math.sin(t * 47) > 0 ? 0.45 : 0.25) : 0;
      dip = Math.max(0, dip - dt * 1.5);
      const k = 1 - Math.max(bo, dip * (Math.sin(t * 53) > 0 ? 1 : 0.4), blackout > 0 ? 0.55 : 0);
      lights.hemi.intensity = base.hemi * k;
      lights.sun.intensity = base.sun * k;
      for (const d of danglers) {
        d.pivot.rotation.z = -d.tilt + Math.sin(t * 1.3 + d.phase) * 0.05;
        if (t > d.next) { d.on = !d.on; d.next = t + (d.on ? 0.3 + rnd() * 2.5 : 0.04 + rnd() * 0.15); }
        d.tm.color.setScalar(d.on ? 1.4 : 0.25);
        d.h.material.opacity = d.on ? 0.5 : 0.05;
      }
    }
    // Clocks that disagree.
    for (const c of clocks) {
      const tt = c.t0 + t * c.rate * 0.05;
      c.minH.rotation.z = -tt * Math.PI * 2;
      c.hourH.rotation.z = -tt * Math.PI * 2 / 12 - 1;
    }
    // People face you as you come near, and wave while you're new to them.
    for (const n of npcs) {
      const g = n.a.group;
      const px = player.pos.x - g.position.x, pz = player.pos.z - g.position.z;
      const close = Math.hypot(px, pz) < 6;
      const want = close ? Math.atan2(px, pz) : n.face;
      let dr = want + Math.PI - g.rotation.y;   // the models face -z
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      g.rotation.y += dr * Math.min(1, dt * 4);
      n.a.play(talking && close ? 'Talk' : close && n.greet() ? 'Wave' : 'Idle', 0.3);
      n.a.update(dt);
    }
    // The failed move: the floor shudders and every department dims.
    if (shake > 0) {
      shake = Math.max(0, shake - dt);
      group.position.set(Math.sin(t * 71) * 0.06 * shake, 0, Math.cos(t * 63) * 0.05 * shake);
      if (shake === 0) group.position.set(0, 0, 0);
    }
    blackout = Math.max(0, blackout - dt);
    // Shared cables: they snap taut on the failed move, and drop away once nobody needs them.
    for (const c of cables) {
      if (c.yank) { c.yank = Math.max(0, c.yank - dt); c.m.position.y = Math.sin(t * 40) * 0.05 * c.yank; }
      if (c.dropping) {
        c.drop = Math.min(1, c.drop + dt * 0.8);
        c.m.position.y = -c.drop * c.drop * 2.6;
        if (c.drop >= 1) { c.dropping = false; c.m.visible = false; }
      }
    }
    // The drawer you're carrying.
    if (carrying) {
      carrying.m.position.set(player.pos.x, player.pos.y + 2.25, player.pos.z);
      carrying.lbl.pos.copy(carrying.m.position).y += 0.4;
    }
    // The trolley trundles into Payments and back.
    if (roll && trolley) {
      roll.t += dt;
      const u = roll.t < 1.3 ? roll.t / 1.3 : Math.max(0, 1 - (roll.t - 1.3) / 1.3);
      trolley.position.set(trolleyHome.x + u * 4.5, trolleyHome.y, trolleyHome.z - u * 0.8);
      if (roll.t > 2.6) { roll = null; trolley.position.copy(trolleyHome); }
    }
    // Pictures straighten in a department once it has its own characteristics.
    for (const fr of frames) {
      const want = fr.wing && f.dSet[fr.wing] ? 0 : fr.tilt;
      fr.p.rotation.z += (want - fr.p.rotation.z) * Math.min(1, dt * 2);
    }
    // The fire drill, in fixed steps so every phone sees the same drill.
    if (drill && !drill.done) {
      drill.acc += dt * simSpeed;
      while (drill.acc >= STEP && !drill.done) { drill.acc -= STEP; stepDrill(); }
      refreshLinks();
      if (drill.done) drillOver();
    }
    // Light and dark over each department.
    for (const id of IDS) {
      const sh = shades[id];
      const want = (id === 'ware' && wareDark()) ? 0.68 : frozen(id) ? 0.5 : blackout > 0 ? 0.45 : 0;
      sh.k += (want - sh.k) * Math.min(1, dt * 6);
      sh.sm.opacity = sh.k;
      sh.m.visible = sh.k > 0.01;
      const w = WINGS[id];
      sh.lbl.show = !!drill && (want > 0.1);
      sh.lbl.set(id === 'ware' ? 'Warehouse: power off for the drill' : `<span class="bad">${w.name}: frozen, on hold to the Warehouse</span>`);
      w.lamp.material.opacity = sh.k > 0.3 ? (frozen(id) && Math.sin(t * 9) > 0 ? 0.9 : 0.08) : 0.85;
      w.lamp.material.color.set(frozen(id) ? 0xff3020 : w.color);
    }
    // Pulses along the phone lines: a call goes there and its answer comes back; a note only goes.
    if (lineOpen()) {
      for (const L of links) {
        const tray = mode(L) === 'tray';
        const stuck = wareDark() && L.to === 'ware';
        if (stuck && !tray) {
          L.u = Math.min(1, L.u + dt * 0.5);   // the call rings and rings
          L.back = false;
        } else if (stuck && tray) {
          L.u = Math.min(0.5, L.u + dt * 0.5);  // notes wait in the tray at the switchbox
          if (L.u >= 0.5) L.u = 0.05 + (t * 0.5) % 0.45;
        } else {
          L.u += dt * 0.35 * (L.back ? -1 : 1);
          if (L.u >= 1) { if (tray) L.u = 0; else { L.u = 1; L.back = true; } }
          if (L.u <= 0) { L.u = 0; L.back = false; }
        }
        L.curve.getPoint(Math.min(1, Math.max(0, L.u)), lensPos);
        L.pulse.position.copy(lensPos);
      }
    }
    dLamp.material.opacity = drill ? (Math.sin(t * 10) > 0 ? 1 : 0.2) : 0.6 + Math.sin(t * 2) * 0.2;
  }

  // Put back any keystones earned but not yet collected (e.g. after a reload).
  queueMicrotask(() => {
    if (f.dq >= 3 && !has('quantum') && f.dMoved) ctx.spawnKeystone('quantum', V(RX, 1.4, RZ + 2.2));
    if (Object.keys(f.dSet).length === 4) ctx.spawnKeystone('scope', V(0, 1.4, -6));
    if (f.dDrill >= 2) ctx.spawnKeystone('dynamic', V(DX - 1.2, 1.4, DZ + 1.2));
    if (tidy && !f.deptTidy) {
      f.deptTidy = true; save();
      ui.dialog('Gilly, over the radio', [
        'Now that\'s a different floor. But look at what Hollis actually tidied.',
        'He didn\'t knock it into one big uniform open-plan office. Each department has its own carpet, its own lights, its own clock and its own sign, with its own short list of characteristics on it. The boundaries are clearer than ever.',
        'And the cables: the tangle to the Central Records is gone, and the only lines left run in trays where one department genuinely talks to another. You can see every dependency at a glance.',
        'That\'s good architecture in this chapter\'s terms. Not everything the same: each quantum clear about where it starts and stops, and honest about what it needs from the others.',
        'And there\'s a door you couldn\'t get to before, at the east end of the middle aisle. The Workshop. Chapter 8.',
      ]);
    } else if (!f.deptIntro) {
      f.deptIntro = true; save();
      ui.dialog('Gilly, over the radio', [
        'Another door off the Measures Floor. Mind your step in here. They\'re half-way through a reorganisation, and it shows.',
        'So far you\'ve treated a system\'s characteristics as one list for the whole thing. This chapter asks whether one list really fits every part of it.',
        'Hollis looks after the building. Start there, just inside.',
      ]);
    }
  });

  return {
    group, solids, interactables, update, setLens,
    title: 'The Departments',
    subtitle: 'Chapter 7 · The Scope of Architectural Characteristics',
    mood: tidy ? 'departmentsTidy' : 'departments',
    // "here" is for the tidy-up: the floor is rebuilt around you, where you stand.
    spawns: { start: { pos: V(0, 0, 20.5), facing: 0 }, workshop: { pos: V(20.2, 0, -6), facing: Math.PI / 2 }, here: { pos: player.pos.clone(), facing: ctx.cam.yaw } },
    async onKeystone(id) {
      if (id === 'dynamic') {
        await ui.dialog('Hollis', [
          'Right. Everyone finally knows where their department starts and stops, who owns which records, and who they really need to talk to.',
          'Which means I can sort this place out at last. Give me a moment.',
        ]);
        ctx.goto('departments', 'here', 'Hollis tidies up…');
        return;
      }
      if (id === 'quantum') ui.toast('Each department\'s head is by their notice board.', '', 4000);
      if (id === 'scope') { refreshLinks(); ui.toast('Hollis has traced the phone lines between departments.', '', 4500); }
    },
    // For tests.
    sim: { set speed(v) { simSpeed = v; }, get drill() { return drill; }, links, drawers, get carrying() { return carrying; } },
  };
}
