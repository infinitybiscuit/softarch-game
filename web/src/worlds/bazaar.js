// THE -ILITIES BAZAAR: Chapter 4, Architecture Characteristics Defined.
// A night market square. Four stalls each trade one family of qualities a
// whole system can have; a porter's cart brings in the town's wish lists.
// Two keystones:
//   characteristics  stock the stalls. Each crate is one thing a shop owner
//                    needs. Qualities go to the stall for their family
//                    (operational, structural, cloud, cross-cutting). Plain
//                    features belong on the developers' feature list instead.
//   leastworst       Tamsin wants "the best of everything". Build every
//                    quality into her system on the plinth and watch it fall
//                    under its own weight. Then build only the few she needs.
// Once both are earned, the door at the north end opens on the Back Rooms (Chapter 5).
import * as THREE from 'three';
import { box, boxGeo, mat, glow } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halo, halos, floor } from '../look.js';
import { dress, prop } from '../props.js';

// The four families of characteristic, one stall each.
const KINDS = {
  op: { name: 'Operational', what: 'how it runs', prop: 'MarketStallOp', color: 0xe67e22, x: -12, z: -6 },
  struct: { name: 'Structural', what: 'how the code is built', prop: 'MarketStallStruct', color: 0x3b7bd4, x: -12, z: 4 },
  cloud: { name: 'Cloud', what: 'how it lives in the cloud', prop: 'MarketStallCloud', color: 0x7fc4e8, x: 12, z: -6 },
  cross: { name: 'Cross-cutting', what: 'concerns that touch every part', prop: 'MarketStallCross', color: 0x2e9e6a, x: 12, z: 4 },
};

// What the town's shop owners asked for. kind 'feature' means it's something
// the shop does, not a quality of the whole system.
//   cost: how much complexity supporting it adds, and why (for the plinth)
const CRATES = [
  { id: 'avail', kind: 'op', term: 'Availability', text: 'Stay open all night, every night', cost: 3, why: 'spare servers, failover and health checks' },
  { id: 'scale', kind: 'op', term: 'Scalability', text: 'Cope with ten times the customers', cost: 3, why: 'many copies sharing the work, and state kept somewhere they can all reach' },
  { id: 'perf', kind: 'op', term: 'Performance', text: 'Answer every tap in under a second', cost: 2, why: 'caches, tuning and constant measuring' },
  { id: 'maint', kind: 'struct', term: 'Maintainability', text: 'Easy for a newcomer to change safely', cost: 2, why: 'tests, clear modules and the discipline to keep them clear' },
  { id: 'ext', kind: 'struct', term: 'Extensibility', text: 'Add new ways to pay without a rewrite', cost: 2, why: 'plug-in points and interfaces everywhere something might change' },
  { id: 'elastic', kind: 'cloud', term: 'Elasticity', text: 'Grow and shrink with demand, minute by minute', cost: 3, why: 'autoscaling rules, warm-up time and alarms on the bill' },
  { id: 'zones', kind: 'cloud', term: 'Zone availability', text: 'Keep going if one cloud zone goes dark', cost: 3, why: 'a copy in every zone and data kept in sync between them' },
  { id: 'secure', kind: 'cross', term: 'Security', text: 'Keep card numbers secret', cost: 3, why: 'encryption, keys, audits and a check on every single call' },
  { id: 'access', kind: 'cross', term: 'Accessibility', text: 'Usable with a screen reader', cost: 1, why: 'labels, contrast and testing with assistive tools' },
  { id: 'euros', kind: 'feature', text: 'Show prices in euros as well as pounds' },
  { id: 'receipt', kind: 'feature', text: 'Email a receipt after every order' },
];
// Pairs that pull against each other: having both costs one more.
const CLASHES = [
  ['perf', 'secure', 'every security check adds a little time'],
  ['perf', 'ext', 'plug-in points add a hop to every call'],
  ['elastic', 'perf', 'new copies start cold and slow'],
  ['scale', 'maint', 'more moving parts for one person to understand'],
  ['zones', 'maint', 'keeping data in sync across zones is hard to change safely'],
];
const HOLDS = 10;    // the most complexity the plinth can carry without creaking
const BREAKS = 14;   // past this, it falls
// What Tamsin really needs, once she's watched everything fall.
const NEEDS = {
  secure: 'Card payments have to be safe.',
  maint: 'My nephew Joss looks after it at weekends, so it has to be easy for him to change.',
  avail: 'And it can\'t be down on a Sunday morning. That\'s when half my orders come in.',
};

export function build(ctx) {
  const { ui, state, save, player } = ctx;
  const group = new THREE.Group();
  const solids = [];
  const interactables = [];
  const lensLabels = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (o) => { const s = box(group, o); solids.push(s); return s; };
  const f = state.flags;
  f.stock ||= [];     // crates delivered to a stall or the feature list
  f.tower ||= [];     // characteristics built into Tamsin's system, bottom first
  f.tamStage ||= 0;   // 0 not met, 1 asked for everything, 2 after the fall, 3 done
  const place = (name, x, y, z, rotY = 0) => prop(name).then((p) => {
    if (!p) return null;
    const m = new THREE.Mesh(p.geometry, p.material);
    m.position.set(x, y, z); m.rotation.y = rotY;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  const UPY = new THREE.Vector3(0, 1, 0);

  // ── Atmosphere: a warm night market under a violet sky ──
  atmosphere(ctx, group, {
    sky: [0x120c26, 0x4a2a4a, 0x1a1020],
    fog: [40, 130],
    hemi: [0x8f86d8, 0x4a3020, 1.0],
    sun: { color: 0xc8c0ff, intensity: 1.3, pos: [-14, 26, 10], shadow: 24 },
    rim: { color: 0xff9a5a, intensity: 0.8, pos: [16, 8, -22] },
    lamps: [
      { color: 0xffb46a, pos: [0, 6, 0], w: 30, h: 3 },
      { color: 0x8a6fd0, pos: [0, 30, -10], w: 30, h: 10 },
    ],
    envIntensity: 0.5,
  });
  const drift = dust(group, { count: 110, box: [34, 8, 30], centre: [0, 3, -1], color: 0xffd8a0, size: 0.08 });

  // ── The square: cobbles, a low wall, and the town's houses all round ──
  const square = add({ x: 0, z: -1, top: 0, w: 34, h: 1, d: 32, color: 0x6b5d52 });   // x -17..17, z -17..15
  const wallRuns = [
    { x: 0, z: -16.8, w: 34, d: 0.4 },
    { x: -10.5, z: 14.8, w: 13, d: 0.4 }, { x: 10.5, z: 14.8, w: 13, d: 0.4 },   // gap for the gateway
    { x: -16.8, z: -1, w: 0.4, d: 32 }, { x: 16.8, z: -1, w: 0.4, d: 32 },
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
  wallSpots.forEach(([x, z, r], i) => walls.setMatrixAt(i, m4.compose(at.set(x, 0.4, z), q.setFromAxisAngle(UPY, r), sc.set(1, 1, 1))));
  walls.castShadow = true; walls.receiveShadow = true;
  dress(walls, 'Parapet');
  group.add(walls);
  // Houses round the square: one instanced mesh for the walls, one for the roofs, lit windows as halos.
  {
    const spots = [];
    const rnd = (i, k = 1) => Math.sin(i * 91.7 + k * 13.3) * 0.5 + 0.5;
    let n = 0;
    const row = (x0, z0, dx, dz, count, rot) => {
      for (let i = 0; i < count; i++, n++) spots.push({ x: x0 + dx * i, z: z0 + dz * i, w: 3.6 + rnd(n) * 1.2, h: 4 + rnd(n, 2) * 3.5, rot, n });
    };
    row(-16, -20.5, 4.4, 0, 8, 0);
    row(-20.5, -14, 0, 4.4, 7, Math.PI / 2);
    row(20.5, -14, 0, 4.4, 7, Math.PI / 2);
    row(-16, 19.5, 4.4, 0, 3, 0);
    row(7.2, 19.5, 4.4, 0, 3, 0);
    const COLS = [0xb07a5a, 0xc9a77a, 0x8a6a5a, 0xa88a9a, 0x9a8a6a, 0xd0b090].map((c) => new THREE.Color(c));
    const walls2 = new THREE.InstancedMesh(boxGeo(1, 1, 1), mat(0xffffff, { vertexColors: true }), spots.length);
    const roofs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0, 0.75, 1, 4, 1).rotateY(Math.PI / 4), mat(0x5a3a3a), spots.length);
    const win = [], winCol = [];
    spots.forEach((s, i) => {
      walls2.setMatrixAt(i, m4.compose(at.set(s.x, s.h / 2, s.z), q.setFromAxisAngle(UPY, s.rot), sc.set(s.w, s.h, 3.4)));
      walls2.setColorAt(i, COLS[i % COLS.length]);
      roofs.setMatrixAt(i, m4.compose(at.set(s.x, s.h + 0.9, s.z), q.setFromAxisAngle(UPY, s.rot), sc.set(s.w * 1.05, 1.8, 3.6)));
      // Two lit windows on the side facing the square.
      const fx = s.rot ? -Math.sign(s.x) : 0, fz = s.rot ? 0 : -Math.sign(s.z);
      for (const u of [-0.9, 0.9]) {
        if (rnd(s.n, 5 + u) < 0.3) continue;
        const wx = s.x + (s.rot ? 0 : u) + fx * 1.75, wz = s.z + (s.rot ? u : 0) + fz * 1.75;
        win.push(wx, s.h * 0.62, wz); winCol.push(1, 0.7, 0.35);
      }
    });
    walls2.receiveShadow = true;
    group.add(walls2, roofs);
    group.add(halos(win, winCol, 1.1));
    const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 0.8), glow(0xffb46a, 1.2), win.length / 3);
    for (let i = 0; i < win.length / 3; i++) {
      const x = win[i * 3], z = win[i * 3 + 2];
      const side = Math.abs(x) > 18.5 ? -Math.sign(x) * Math.PI / 2 : z > 0 ? Math.PI : 0;
      panes.setMatrixAt(i, m4.compose(at.set(x, win[i * 3 + 1], z), q.setFromAxisAngle(UPY, side), sc.set(1, 1, 1)));
    }
    group.add(panes);
  }

  // ── Strings of lights across the square ──
  {
    const posts = [], bulbs = [], bulbCol = [];
    const PAL = [[1, 0.7, 0.35], [1, 0.45, 0.4], [0.5, 0.8, 1], [0.6, 1, 0.6]];
    for (const z of [-11, -1, 9]) {
      posts.push([-15.8, z], [15.8, z]);
      for (let i = 0; i <= 20; i++) {
        const u = i / 20, x = -15.8 + u * 31.6;
        bulbs.push(x, 5.2 - Math.sin(u * Math.PI) * 1.4, z);
        bulbCol.push(...PAL[i % PAL.length]);
      }
    }
    const postMesh = new THREE.InstancedMesh(boxGeo(0.18, 5.4, 0.18), mat(0x2e3238, { vertexColors: true }), posts.length);
    posts.forEach(([x, z], i) => postMesh.setMatrixAt(i, m4.makeTranslation(x, 2.7, z)));
    postMesh.castShadow = true;
    group.add(postMesh);
    const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), glow(0xffffff, 1.6), bulbs.length / 3);
    for (let i = 0; i < bulbs.length / 3; i++) {
      bulbMesh.setMatrixAt(i, m4.makeTranslation(bulbs[i * 3], bulbs[i * 3 + 1], bulbs[i * 3 + 2]));
      bulbMesh.setColorAt(i, new THREE.Color(...bulbCol.slice(i * 3, i * 3 + 3)));
    }
    group.add(bulbMesh);
    group.add(halos(bulbs, bulbCol, 0.45));
  }

  // ── The gateway ──
  for (const sx of [-1, 1]) {
    const pillar = add({ x: sx * 3, z: 14.8, top: 4.2, w: 0.8, h: 4.2, d: 0.8, color: 0x7a7166 });
    pillar.mesh.visible = false; pillar.keepShadow = true;
  }
  place('Arch', 0, 0, 14.8, Math.PI);   // the lamps and name board face into the square
  ui.label('The -ilities Bazaar', 'sign', V(0, 5.6, 14.6)).maxDist = 30;
  group.add(halos([-3, 3, 14.28, 3, 3, 14.28], [1, 0.7, 0.35, 1, 0.7, 0.35], 1.4));
  add({ x: 0, z: 15.6, top: 3, w: 9, h: 3, d: 0.4 }).mesh.visible = false;   // the way you came in stays behind you

  // ── The stalls ──
  const stalls = {};
  for (const [id, k] of Object.entries(KINDS)) {
    const east = k.x > 0;
    const s = add({ x: k.x, z: k.z, top: 1.1, w: 1.2, h: 1.1, d: 3, color: 0x8a5f38 });
    s.mesh.visible = false; s.keepShadow = true;
    place(k.prop, k.x, 0, k.z, east ? -Math.PI / 2 : Math.PI / 2);   // counters face the middle of the square
    const front = V(k.x + (east ? -1.9 : 1.9), 0, k.z);
    const sign = ui.label('', 'sign', V(k.x + (east ? -0.95 : 0.95), 3.2, k.z));
    sign.maxDist = 30;
    const want = CRATES.filter((c) => c.kind === id).length;
    stalls[id] = { ...k, id, front, sign, want, east };
  }
  const stocked = (kind) => CRATES.filter((c) => c.kind === kind && f.stock.includes(c.id));
  const allStocked = () => CRATES.every((c) => f.stock.includes(c.id));
  function refreshSigns() {
    for (const st of Object.values(stalls)) {
      const n = stocked(st.id).length;
      st.sign.set(`${n === st.want ? '✓ ' : ''}${st.name}<br><small>${st.what} · ${n} of ${st.want}</small>`);
    }
  }

  // ── The feature list, for the developers ──
  const boardS = add({ x: 0, z: -14.6, top: 2.2, w: 2.4, h: 2.2, d: 0.2, color: 0xa77b4f });
  dress(boardS.mesh, 'FixBoard');
  const featLbl = ui.label('', 'sign', V(0, 3, -14.4));
  const featAt = V(0, 0, -13.2);
  function refreshFeatures() {
    const n = CRATES.filter((c) => c.kind === 'feature' && f.stock.includes(c.id)).length;
    featLbl.set(`Feature list<br><small>what the shops do · for the developers · ${n} of 2</small>`);
  }

  // ── The porter's cart and the crates ──
  const cartS = add({ x: -4, z: 9, top: 0.9, w: 2.2, h: 0.9, d: 1.4, color: 0x8a5f38 });
  cartS.mesh.visible = false; cartS.keepShadow = true;
  place('Cart', -4, 0.45, 9, 0);
  ui.label('Wish lists from the town', 'sign', V(-4, 2.6, 9)).maxDist = 18;
  let carrying = null;
  const crates = CRATES.map((c, i) => {
    const mesh = new THREE.Mesh(boxGeo(0.6, 0.6, 0.6), mat(0xa8784a, { vertexColors: true }));
    mesh.castShadow = true;
    dress(mesh, 'Crate');
    group.add(mesh);
    // Six on the cart, the rest stacked on the cobbles beside it.
    const home = i < 6
      ? V(-4.7 + (i % 3) * 0.7, 1.2, 8.65 + Math.floor(i / 3) * 0.7)
      : V(-1.9 + ((i - 6) % 3) * 0.75, 0.3, 8.6 + Math.floor((i - 6) / 3) * 0.8);
    mesh.position.copy(home);
    mesh.rotation.y = Math.sin(i * 3.1) * 0.25;
    const lbl = ui.label(c.text, '', V()); lbl.maxDist = 11;
    const lens = ui.label(c.kind === 'feature' ? 'a feature: what it does' : `${c.term} · ${KINDS[c.kind].name.toLowerCase()}`, 'lens', V());
    lens.maxDist = 9;
    lensLabels.push(lens);
    return { ...c, mesh, home, lbl, lens };
  });
  const isDone = (c) => f.stock.includes(c.id);
  function seatCrates() {
    const n = { op: 0, struct: 0, cloud: 0, cross: 0, feature: 0 };
    for (const c of crates) {
      if (!isDone(c) || carrying === c) continue;
      const i = n[c.kind]++;
      if (c.kind === 'feature') { c.mesh.position.set(-0.4 + i * 0.8, 0.3, -13.9); c.mesh.rotation.y = 0; continue; }
      const st = stalls[c.kind];
      c.mesh.position.set(st.x + (st.east ? -0.15 : 0.15), 1.4, st.z - 1 + i * 1);
      c.mesh.rotation.y = 0;
    }
  }
  for (const c of crates) {
    interactables.push({
      get pos() { return c.mesh.position; }, radius: 1.9,   // the cart is waist high, so reach a little further
      get enabled() { return !isDone(c) && !carrying; },
      actions: { KeyE: { label: `Pick up "${c.text}"`, btn: 'Pick up', fn: () => { carrying = c; } } },
    });
  }
  function deliver(where) {
    const c = carrying; carrying = null;
    if (where === 'feature') {
      if (c.kind !== 'feature') {
        c.mesh.position.copy(c.home);
        return ui.toast(`"${c.text}" isn't one thing the shop does. It's a quality the whole system needs, and it changes how everything is built. Find its stall.`, 'bad', 6500);
      }
    } else if (c.kind === 'feature') {
      c.mesh.position.copy(c.home);
      return ui.toast(`"${c.text}" is something the shop does, not how well the whole system does it. No stall sells that. It goes on the feature list.`, 'bad', 6500);
    } else if (c.kind !== where) {
      c.mesh.position.copy(c.home);
      const hint = { op: 'how the system runs', struct: 'how the code is built', cloud: 'how it uses the cloud', cross: 'a concern that touches every part' }[c.kind];
      return ui.toast(`The ${KINDS[where].name} stall won't take it. "${c.text}" is about ${hint}.`, 'bad', 6000);
    }
    f.stock.push(c.id); save();
    seatCrates(); refreshSigns(); refreshFeatures();
    if (c.kind === 'feature') ui.toast(`On the list. The developers will build it as a feature, in one place.`, 'good');
    else {
      ui.toast(`${c.term}: ${KINDS[c.kind].name.toLowerCase()}.`, 'good');
      if (stocked(c.kind).length === stalls[c.kind].want) ui.toast(`The ${KINDS[c.kind].name} stall is fully stocked.`, 'good', 4500);
    }
    if (allStocked()) {
      ui.dialog('Gilly, over the radio', [
        'Every stall is stocked, and the features are on the developers\' list. Did you notice the difference?',
        'A feature lives in one place: one screen, one function. A quality like "keep card numbers secret" lives everywhere at once. It changes how the whole thing is built, so it\'s the architect\'s job.',
        'Those qualities have a name. Grab the keystone by the cart.',
      ]).then(() => ctx.spawnKeystone('characteristics', V(-4, 1.4, 6.8)));
    }
  }
  for (const st of Object.values(stalls)) {
    interactables.push({
      pos: st.front, radius: 2.1,
      actions: {
        KeyE: {
          label: () => (carrying ? `Put "${carrying.text}" on the ${st.name} stall` : canBuy() ? `${st.name} stall · build something in` : `${st.name} stall · ${st.what}`),
          btn: () => (carrying ? 'Put down' : canBuy() ? 'Buy' : 'Look'),
          fn: () => (carrying ? deliver(st.id) : canBuy() ? buy(st) : ui.toast(`The ${st.name} stall trades in qualities: ${st.what}. Bring it the crates that belong here.`)),
        },
      },
    });
  }
  interactables.push({
    pos: featAt, radius: 2.2,
    get enabled() { return !!carrying; },
    actions: { KeyE: { label: () => `Put "${carrying?.text}" on the feature list`, btn: 'Put down', fn: () => deliver('feature') } },
  });
  seatCrates(); refreshSigns(); refreshFeatures();

  // ── Rafi, the porter ──
  const rafi = actor('porter', { body: 0x4c6b3a, skin: 0x6b4630, hat: 0x9a6b3c });
  rafi.group.position.set(-6.4, 0, 9.2);
  group.add(rafi.group);
  ui.label('Rafi, the porter', 'sign', V(-6.4, 2.5, 9.2)).maxDist = 18;
  let talking = 0;
  const chatting = (fn) => async () => { talking++; try { await fn(); } finally { talking--; } };
  interactables.push({ pos: V(-6.4, 0, 10.4), radius: 2, actions: { KeyE: { label: 'Talk to Rafi', btn: 'Talk', fn: chatting(talkRafi) } } });
  async function talkRafi() {
    if (allStocked()) return ui.dialog('Rafi', ['Cart\'s empty. Tamsin\'s over by the plinth in the middle, waving her purse about. Go and see her.']);
    await ui.dialog('Rafi', [
      'Evening! Every shop in town sent me their wish list for their new websites. One wish per crate.',
      'Some wishes are about what the shop does. Those go on the feature list at the north end, for the developers.',
      'The rest are about how well the whole thing has to work. The four stalls take those, one family each. Read the sign on each stall.',
      `${CRATES.length - f.stock.length} crates still to go.`,
    ]);
  }

  // ── The plinth and Tamsin's system ──
  const PX = 0, PZ = -3;
  const plinthS = add({ x: PX, z: PZ, top: 0.8, w: 4, h: 0.8, d: 4, color: 0x7a7166 });
  dress(plinthS.mesh, 'Plinth');
  const towerLbl = ui.label('', 'sign', V(PX, 2, PZ));
  towerLbl.maxDist = 24;
  const clashLbl = ui.label('', 'lens', V(PX, 1.4, PZ + 2.2));
  clashLbl.maxDist = 14;
  const blockMeshes = {};
  for (const c of CRATES) {
    if (c.kind === 'feature') continue;
    const m = new THREE.Mesh(boxGeo(1.4, 0.6, 1.4), mat(KINDS[c.kind].color, { vertexColors: true }));
    m.castShadow = true; m.visible = false;
    dress(m, 'Block' + c.kind[0].toUpperCase() + c.kind.slice(1));
    group.add(m);
    const lbl = ui.label(c.term, '', V()); lbl.maxDist = 14; lbl.show = false;
    const lens = ui.label(`+${c.cost}: ${c.why}`, 'lens', V()); lens.maxDist = 10; lens.show = false;
    blockMeshes[c.id] = { m, lbl, lens, vel: V(), spin: V() };
  }
  const byId = Object.fromEntries(CRATES.map((c) => [c.id, c]));
  const clashes = () => CLASHES.filter(([a, b]) => f.tower.includes(a) && f.tower.includes(b));
  const complexity = () => f.tower.reduce((n, id) => n + byId[id].cost, 0) + clashes().length;
  let falling = 0;   // seconds since the tower started to fall, 0 when standing
  const canBuy = () => allStocked() && f.tamStage >= 1 && f.tamStage < 3 && !falling;

  async function buy(st) {
    const items = stocked(st.id).filter((c) => !f.tower.includes(c.id));
    if (!items.length) return ui.toast(`Everything from the ${st.name} stall is already in Tamsin's system.`);
    const pick = await ui.dialog(`${st.name} stall`, [
      `Build one of these into Tamsin's system? Each adds to what the plinth has to hold up.`,
    ], [...items.map((c) => `${c.term}: "${c.text}" (complexity +${c.cost})`), 'Nothing for now']);
    const c = items[pick];
    if (!c) return;
    f.tower.push(c.id); save();
    const now = complexity();
    const fresh = clashes().filter(([a, b]) => a === c.id || b === c.id);
    ui.toast(`${c.term} built in: ${c.why}.${fresh.length ? ` It also pulls against ${fresh.map(([a, b]) => byId[a === c.id ? b : a].term.toLowerCase()).join(' and ')} (+${fresh.length}).` : ''}`, now > HOLDS ? "bad" : "", 5000);
    if (now > BREAKS) collapse();
    else if (now > HOLDS) ui.toast('The plinth is creaking.', 'bad');
  }

  function collapse() {
    falling = 0.001;
    f.tower.forEach((id, i) => {
      const b = blockMeshes[id];
      const a = i * 2.4 + 0.7;
      b.vel.set(Math.cos(a) * (2 + i * 0.4), 2 + i * 0.6, Math.sin(a) * (2 + i * 0.4));
      b.spin.set(Math.sin(a) * 3, Math.cos(a) * 2, Math.sin(a * 2) * 3);
    });
  }
  async function afterCollapse() {
    f.tower = []; f.tamStage = 2; f.fell = true; save();
    for (const b of Object.values(blockMeshes)) { b.m.visible = false; b.m.rotation.set(0, 0, 0); }
    falling = 0;
    talking++;
    try {
      await ui.dialog('Tamsin', [
        'Oh no. Oh no no no. Every one of those was a good thing! How can good things fall down?',
      ]);
      await ui.dialog('Gilly, over the radio', [
        'Seen it a hundred times. Every quality you support costs something: more parts, more to test, more that can go wrong. And some of them pull against each other.',
        'It\'s like asking for every server to be active-active, multi-site, encrypted and five nines. Each tier is sensible on its own. All of them, everywhere, and nobody can afford it or run it.',
        'Ask her what the shop actually needs. Not what would be nice. What it would fail without.',
      ]);
    } finally { talking--; }
  }

  // ── Tamsin, the florist ──
  const tam = actor('florist', { body: 0xd0527a, skin: 0xf0c4a0 });
  tam.group.position.set(PX + 3, 0, PZ + 1.4);
  group.add(tam.group);
  ui.label('Tamsin, the florist', 'sign', V(PX + 3, 2.5, PZ + 1.4)).maxDist = 20;
  interactables.push({
    pos: V(PX + 3, 0, PZ + 2.6), radius: 2,
    actions: { KeyE: { label: 'Talk to Tamsin', btn: 'Talk', fn: chatting(talkTamsin) } },
  });
  interactables.push({
    pos: V(PX, 0, PZ + 2.6), radius: 1.6,
    get enabled() { return f.tower.length > 0 && !falling && f.tamStage < 3; },
    actions: { KeyX: { label: 'Take a block back off the plinth', btn: 'Take back', fn: takeBack } },
  });
  async function takeBack() {
    const pick = await ui.dialog('The plinth', ['Which one comes out?'], [...f.tower.map((id) => byId[id].term), 'Leave it']);
    if (pick < 0 || pick >= f.tower.length) return;
    const id = f.tower[pick];
    f.tower.splice(pick, 1); save();
    blockMeshes[id].m.visible = false;
    ui.toast(`${byId[id].term} taken out. Complexity ${complexity()}.`);
  }
  async function talkTamsin() {
    if (f.tamStage >= 3) return ui.dialog('Tamsin', ['Joss changed the opening hours on his own last weekend, and nothing broke. And not one wobble on Sunday morning.']);
    if (!allStocked()) {
      return ui.dialog('Tamsin', [
        'I\'m opening the town\'s first online flower shop, and I want the very best of everything. But the stalls are still empty.',
        'Help Rafi unload his cart, would you? Then come back and we\'ll go shopping.',
      ]);
    }
    if (f.tamStage === 0) {
      f.tamStage = 1; save();
      return ui.dialog('Tamsin', [
        'The stalls are open! Right. I want the best website any florist has ever had.',
        'Fast, always up, secure, scales to the moon, easy to change, all of it. Go to every stall and build one of everything into my system, here on the plinth. Money\'s no object.',
      ]);
    }
    if (f.tamStage === 1) {
      return ui.dialog('Tamsin', [f.tower.length ? 'Lovely, lovely. Keep going. One of everything, I said!' : 'One of everything from every stall, please. Build it right here on the plinth.']);
    }
    // Stage 2: she knows what she needs now.
    if (!f.tower.length) {
      return ui.dialog('Tamsin', [
        'All right, what does the shop actually need? Let me think...',
        ...Object.values(NEEDS),
        'That\'s it, really. Build me that, and only that.',
      ]);
    }
    const missing = Object.keys(NEEDS).filter((id) => !f.tower.includes(id));
    const extra = f.tower.filter((id) => !NEEDS[id]);
    if (missing.length) {
      return ui.dialog('Tamsin', ['It looks nice, but something I need isn\'t in it.', `Remember: ${NEEDS[missing[0]].replace(/^And /, '')}`]);
    }
    if (extra.length) {
      return ui.dialog('Tamsin', [
        `Everything I asked for is there. But what's ${byId[extra[0]].term.toLowerCase()} doing in it? I never needed that.`,
        `You said it costs me ${byId[extra[0]].why}. Take it back off the plinth, please. Every extra is one more thing to break.`,
      ]);
    }
    f.tamStage = 3; save();
    await ui.dialog('Tamsin', [
      'Three blocks, and it stands as solid as a rock.',
      'It isn\'t perfect, is it? It won\'t grow and shrink by the minute, it won\'t survive a whole cloud zone going dark, and the pages won\'t be the fastest in the land.',
      'But those aren\'t what my shop lives or dies by. This is what I need, and nothing I\'ll have to pay for and never use.',
    ]);
    await ui.dialog('Gilly, over the radio', [
      'There\'s no best architecture. There\'s only the least-worst one for this shop, built from the few qualities it can\'t do without.',
      'And it\'s simple enough that when Tamsin\'s needs change, Joss can change it too.',
    ]);
    ctx.spawnKeystone('leastworst', V(PX, 1.3, PZ + 3.2));
  }

  // ── The door to the back rooms (Chapter 5), at the north end ──
  const backOpen = () => state.keystones.has('characteristics') && state.keystones.has('leastworst');
  place('DoorFrame', 10, 2.3, -16.6, 0);
  const backDoor = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4), new THREE.MeshBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0.5 }));
  backDoor.position.set(10, 2, -16.15);
  const backDark = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4), mat(0x1a0f0a));   // the passage beyond, so the houses don't show through
  backDark.position.set(10, 2, -16.25);
  group.add(backDark, backDoor);
  ui.label('The Back Rooms<br><small>Ch 5 · Identifying Characteristics</small>', 'sign', V(10, 5.4, -16)).maxDist = 40;
  interactables.push({ pos: V(10, 0, -14.9), radius: 2.2, actions: { KeyE: {
    label: 'Enter the Back Rooms', btn: 'Enter',
    fn: () => (backOpen() ? ctx.goto('backrooms') : ui.toast(`Locked. Earn both of the Bazaar's keystones first (${['characteristics', 'leastworst'].filter((k) => state.keystones.has(k)).length} of 2).`, 'bad')),
  } } });

  // ── The way home ──
  const portal = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 8, 24), glow(0xffc98a, 1.2));
  portal.position.set(9, 1.8, 12.4); group.add(portal);
  portal.add(halo(0xffc98a, 4.5, 0.5));
  ui.label('Back to the hub', 'sign', V(9, 3.7, 12.4));
  interactables.push({ pos: V(9, 0, 12), radius: 2.2, actions: { KeyE: { label: 'Return to the Old Data Centre', fn: () => ctx.goto('hub', 'bazaar') } } });

  floor(square, solids, { base: '#7a6a5c', gap: '#3e352e', hi: 'rgba(255,230,200,0.07)', vent: false, tile: 2.4, metalness: 0.05, roughness: 0.9 });

  function setLens(on) { for (const l of lensLabels) l.show = on; }
  setLens(state.lens);

  // ── Every frame ──
  function update(dt, t) {
    drift(t);
    if (carrying) carrying.mesh.position.set(player.pos.x, player.pos.y + 2.4, player.pos.z);
    for (const c of crates) {
      c.lbl.pos.set(c.mesh.position.x, c.mesh.position.y + 0.55, c.mesh.position.z);
      c.lbl.show = !isDone(c) || carrying === c;
      c.lens.pos.set(c.mesh.position.x, c.mesh.position.y - 0.1, c.mesh.position.z + 0.35);
      c.lens.show = state.lens && !isDone(c);
    }
    // The system on the plinth: blocks stacked bottom up, swaying more the heavier it gets.
    const cx = complexity();
    const top = 0.8 + 0.3;
    if (falling) {
      falling += dt;
      for (const id of f.tower) {
        const b = blockMeshes[id];
        b.vel.y -= 14 * dt;
        b.m.position.addScaledVector(b.vel, dt);
        if (b.m.position.y < 0.3) { b.m.position.y = 0.3; b.vel.multiplyScalar(0.4); b.vel.y = Math.abs(b.vel.y) * 0.3; b.spin.multiplyScalar(0.5); }
        b.m.rotation.x += b.spin.x * dt; b.m.rotation.y += b.spin.y * dt; b.m.rotation.z += b.spin.z * dt;
        b.lbl.show = false; b.lens.show = false;
      }
      if (falling > 2.6) afterCollapse();
    } else {
      const sway = Math.max(0, cx - 5) * 0.004 * (cx > HOLDS ? 2.2 : 1);
      f.tower.forEach((id, i) => {
        const b = blockMeshes[id];
        const lean = Math.sin(t * (cx > HOLDS ? 3.1 : 1.4)) * sway * (i + 1);
        b.m.visible = true;
        b.m.position.set(PX + lean * (i + 1) * 0.6, top + i * 0.62, PZ + Math.cos(t * 1.1) * sway * (i + 1) * 0.3);
        b.m.rotation.set(0, i * 0.35, -lean);
        b.lbl.pos.set(b.m.position.x + (i % 2 ? 1.2 : -1.2), b.m.position.y, PZ + 0.8);
        b.lbl.show = true;
        b.lens.pos.set(b.m.position.x, b.m.position.y - 0.15, PZ + 0.8);
        b.lens.show = state.lens;
      });
    }
    towerLbl.pos.set(PX, top + f.tower.length * 0.62 + 0.5, PZ);
    towerLbl.set(f.tamStage >= 3 ? 'Tamsin\'s shop<br><small>least-worst, and standing</small>'
      : `Tamsin's system<br><small>complexity ${cx} · holds ${HOLDS}${cx > HOLDS ? ' · creaking!' : ''}</small>`);
    towerLbl.show = allStocked() && f.tamStage >= 1;
    const cl = clashes();
    clashLbl.set(cl.length ? cl.map(([a, b, why]) => `${byId[a].term} vs ${byId[b].term.toLowerCase()}: ${why}`).join('<br>') : 'nothing pulling against anything');
    clashLbl.show = state.lens && f.tower.length > 0 && !falling;
    // Rafi and Tamsin turn to face you, and gesture while talking.
    for (const [a, wave] of [[rafi, !allStocked()], [tam, f.tamStage < 1]]) {
      const g = a.group;
      const dx = player.pos.x - g.position.x, dz = player.pos.z - g.position.z;
      const close = Math.hypot(dx, dz) < 6;
      const want = close || talking ? Math.atan2(dx, dz) + Math.PI : Math.sin(t * 0.5) * 0.3;
      let dr = want - g.rotation.y;
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      g.rotation.y += dr * Math.min(1, dt * 4);
      a.play(talking && close ? 'Talk' : close && wave ? 'Wave' : 'Idle', 0.3);
      a.update(dt);
    }
    portal.rotation.z = t;
    backDoor.material.opacity = backOpen() ? 0.5 + Math.sin(t * 3) * 0.15 : 0.12;
  }

  // Put back any keystones earned but not yet collected (e.g. after a reload).
  queueMicrotask(() => {
    if (allStocked()) ctx.spawnKeystone('characteristics', V(-4, 1.4, 6.8));
    if (f.tamStage >= 3) ctx.spawnKeystone('leastworst', V(PX, 1.3, PZ + 3.2));
    if (!f.bazIntro) {
      f.bazIntro = true; save();
      ui.dialog('Gilly, over the radio', [
        'Welcome to the Bazaar. Think back to the last service contract you signed for a platform.',
        'It had two halves. One said what the service does. The other was the SLA: uptime, recovery point, recovery time, response times. And the SLA was the half that decided how many nodes and sites you built.',
        'Software has the same two halves. Rafi the porter has a cart full of wishes from the town by the gate. Help him sort them, and see which half each one belongs to.',
      ]);
    }
  });

  return {
    group, solids, interactables, update, setLens,
    title: 'The -ilities Bazaar',
    subtitle: 'Chapter 4 · Architecture Characteristics Defined',
    spawns: { start: { pos: V(0, 0, 12), facing: 0 }, backrooms: { pos: V(10, 0, -13.4), facing: Math.PI } },
    onKeystone() {
      if (backOpen()) ui.toast('A door has opened at the north end of the square: the Back Rooms.', 'good', 5000);
    },
  };
}
