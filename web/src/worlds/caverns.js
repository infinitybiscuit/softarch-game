// CABLE CAVERNS: Chapter 3, Modularity.
// Platforms are modules. Cables are dependencies between them. Land on a
// platform and every platform wired to it sways, more strongly the tighter
// the coupling. Three keystones:
//   cohesion     sort the jobs from the "Utils" pile into the right rooms
//   coupling     at the patch panel, cut accidental cables and socket the real
//                ones until the change cost is low enough to open the exit
//   connascence  two lifts share one magic number; give each its own name
import * as THREE from 'three';
import { box, mat, glow, moveTo, refresh } from '../build.js';

// The modules (platforms). top = height of the platform's surface.
const MODULES = [
  { id: 'users', name: 'Users', x: 0, z: -6, top: 0.5 },
  { id: 'orders', name: 'Orders', x: 0, z: -12, top: 1 },
  { id: 'payments', name: 'Payments', x: 2.5, z: -18, top: 1.5 },
  { id: 'invoices', name: 'Invoices', x: 0, z: -24, top: 2 },
  { id: 'utils', name: 'Utils', x: -6, z: -13, top: 1 },
  { id: 'reports', name: 'Reports', x: 6, z: -10, top: 1.5 },
  { id: 'stock', name: 'Stock', x: 7.5, z: -23, top: 1 },
];

// The cables (dependencies). need = true when the first module really needs the second.
const CABLES = [
  { id: 'c1', from: 'orders', to: 'users', need: true, why: 'Orders needs to know who is buying.' },
  { id: 'c2', from: 'orders', to: 'payments', need: true, why: 'Orders has to take payment for every order.' },
  { id: 'c3', from: 'orders', to: 'stock', need: true, why: 'Orders reserves items from Stock.' },
  { id: 'c4', from: 'payments', to: 'invoices', need: true, why: 'Every payment produces an invoice.' },
  { id: 'c5', from: 'reports', to: 'orders', need: true, why: 'Reports summarise orders.' },
  { id: 'c6', from: 'utils', to: 'users', need: false, why: 'Users borrowed a date formatter from Utils years ago.' },
  { id: 'c7', from: 'utils', to: 'orders', need: false, why: 'Orders uses one string helper from Utils.' },
  { id: 'c8', from: 'utils', to: 'payments', need: false, why: 'Payments imports all of Utils for one rounding function.' },
  { id: 'c9', from: 'utils', to: 'invoices', need: false, why: 'Invoices copied a logging trick from Utils.' },
  { id: 'c10', from: 'reports', to: 'payments', need: false, why: 'Reports reads Payments\' private tables directly, instead of asking Orders.' },
  { id: 'c11', from: 'invoices', to: 'users', need: false, why: 'Invoices duplicated the user address code instead of being given the address.' },
  { id: 'c12', from: 'stock', to: 'invoices', need: false, why: 'Stock prints an invoice footer. Nobody remembers why.' },
];

const PLAIN = 0.75;    // how much sway passes along an ordinary cable
const SOCKET = 0.2;    // how much passes through a socket (an interface)
const TARGET = 1.0;    // change cost needed to open the exit

// Sorting jobs into cohesive rooms.
const CRATES = [
  { id: 'k1', text: 'place order', room: 'orders' },
  { id: 'k2', text: 'take payment', room: 'payments' },
  { id: 'k3', text: 'count stock', room: 'stock' },
  { id: 'k4', text: 'refund card', room: 'payments' },
  { id: 'k5', text: 'cancel order', room: 'orders' },
  { id: 'k6', text: 'reserve item', room: 'stock' },
];
const ROOMS = [
  { id: 'orders', name: 'Orders room', x: -8.2, color: 0x4fe0ff },
  { id: 'payments', name: 'Payments room', x: -5, color: 0x5be37d },
  { id: 'stock', name: 'Stock room', x: -1.8, color: 0xc38bff },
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
  f.cables ||= {};
  f.crates ||= [];

  // ── Atmosphere: a dark cave lit by glowing cables ──
  ctx.scene.background = new THREE.Color(0x05080d);
  ctx.scene.fog = new THREE.Fog(0x05080d, 18, 60);
  group.add(new THREE.HemisphereLight(0x5f86b8, 0x0a0806, 0.75));
  const key = new THREE.DirectionalLight(0xbcd7ff, 1.1);
  key.position.set(-10, 25, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 80 });
  group.add(key);
  for (let i = 0; i < 40; i++) {                       // stalactites
    const h = 2 + Math.random() * 6;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.4 + Math.random() * 0.9, h, 5), mat(0x1b2230));
    c.rotation.x = Math.PI;
    c.position.set((Math.random() - 0.5) * 50, 14 - h / 2 + 2, 10 - Math.random() * 55);
    group.add(c);
  }
  for (let i = 0; i < 18; i++) {                       // crystals far below
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.6 + Math.random()), glow([0x4fe0ff, 0x7a5cff][i % 2], 0.8));
    c.position.set((Math.random() - 0.5) * 40, -10 - Math.random() * 6, 8 - Math.random() * 50);
    group.add(c);
  }

  // ── The start floor and the exit floor ──
  add({ x: 0, z: 5, top: 0, w: 20, h: 1.2, d: 14, color: 0x2c3440 });            // x -10..10, z -2..12
  const exitFloor = add({ x: 0, z: -33.8, top: 2, w: 12, h: 1.2, d: 12.4, color: 0x2c3440 });
  const barrier = add({ x: 0, z: -28.1, top: 7, w: 12, h: 5, d: 0.4, material: new THREE.MeshStandardMaterial({ color: 0xff8a3d, emissive: 0xff5a1f, emissiveIntensity: 0.8, transparent: true, opacity: 0.45 }) });
  barrier.mesh.castShadow = false;
  ui.label('Exit · shut until change cost ≤ 1<br><small>Fix the cables at the patch panel, back at the start</small>', 'sign', V(0, 7.6, -28));
  const portal = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.18, 8, 24), glow(0x4fe0ff, 1.2));
  portal.position.set(0, 3.8, -38.5); group.add(portal);
  ui.label('Back to the hub', 'sign', V(0, 5.8, -38.5));
  interactables.push({ pos: V(0, 2, -38.2), radius: 2.4, actions: { KeyE: { label: 'Return to the Old Data Centre', fn: () => ctx.goto('hub', 'caverns') } } });

  // ── Module platforms ──
  const mods = new Map();
  for (const m of MODULES) {
    const s = add({ x: m.x, z: m.z, top: m.top, w: 3.6, h: 0.8, d: 3.6, color: 0x46566a });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.76, 0.1, 3.76), glow(0x4fe0ff, 0.5));
    trim.position.y = 0.3; s.mesh.add(trim);
    const lbl = ui.label(m.name, 'sign', V());
    mods.set(m.id, { ...m, s, base: s.mesh.position.clone(), amp: 0, ph: Math.random() * 6, lbl, inf: 0 });
  }

  // ── Cables ──
  const cylGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 6);
  cylGeo.translate(0, 0.5, 0); cylGeo.rotateX(Math.PI / 2);   // unit length along +z, from the origin
  const cableMats = {
    plain: glow(0xbfe9ff, 0.7), need: glow(0x4fe0ff, 1.3), acc: glow(0xff8a3d, 1.3), socket: glow(0x8a7a50, 0.5),
  };
  const cables = CABLES.map((c) => {
    const segs = [new THREE.Mesh(cylGeo, cableMats.plain), new THREE.Mesh(cylGeo, cableMats.plain)];
    group.add(...segs);
    const sock = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0xffa800, emissiveIntensity: 0.6, flatShading: true }));
    group.add(sock);
    return { ...c, segs, sock, get st() { return f.cables[c.id] || 'plain'; } };
  });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  function placeSeg(mesh, p, q) {
    mesh.position.copy(p);
    mesh.scale.set(1, 1, p.distanceTo(q));
    mesh.lookAt(q);
  }
  function drawCables() {
    for (const c of cables) {
      const st = c.st;
      const A = mods.get(c.from).s.mesh.position, B = mods.get(c.to).s.mesh.position;
      a.copy(A); b.copy(B);
      mid.copy(a).add(b).multiplyScalar(0.5); mid.y -= 1.2;     // cables sag in the middle
      placeSeg(c.segs[0], a, mid); placeSeg(c.segs[1], mid, b);
      const m = st === 'socket' ? cableMats.socket : state.lens ? (c.need ? cableMats.need : cableMats.acc) : cableMats.plain;
      for (const s of c.segs) { s.material = m; s.visible = st !== 'cut'; }
      c.sock.visible = st === 'socket';
      c.sock.position.copy(mid);
    }
  }

  // ── Coupling maths: how far does a wobble on one module travel? ──
  function influence(src) {
    const inf = new Map(MODULES.map((m) => [m.id, 0]));
    inf.set(src, 1);
    for (let k = 0; k < MODULES.length; k++) {
      for (const c of cables) {
        if (c.st === 'cut') continue;
        const fct = c.st === 'socket' ? SOCKET : PLAIN;
        const x = inf.get(c.from), y = inf.get(c.to);
        if (x * fct > y) inf.set(c.to, x * fct);
        if (y * fct > x) inf.set(c.from, y * fct);
      }
    }
    return inf;
  }
  function metrics() {
    let total = 0, worst = 0;
    for (const m of MODULES) {
      const inf = influence(m.id);
      let n = 0;
      for (const [id, v] of inf) if (id !== m.id && v >= 0.5) n++;
      total += n; worst = Math.max(worst, n);
    }
    return { changeCost: total / MODULES.length, blast: worst / (MODULES.length - 1), target: TARGET };
  }
  const degree = (id) => cables.filter((c) => c.st !== 'cut' && (c.from === id || c.to === id));

  // ── The patch panel: one port per cable ──
  add({ x: 9.6, z: 5.75, top: 2.4, w: 0.4, h: 2.4, d: 11.6, color: 0x1c222b });
  ui.label('Patch panel · controls every cable', 'sign', V(9.4, 3.2, 5.75));
  // A big bobbing arrow points at the panel until the exit is open.
  const arrow = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.2, 0.35), glow(0xffc94a, 1.2));
  shaft.position.y = 0.9;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.8, 4), glow(0xffc94a, 1.2));
  head.rotation.x = Math.PI;
  arrow.add(shaft, head);
  arrow.position.set(8.6, 3.8, 5.75);
  group.add(arrow);
  let hinted = false;
  const portMats = { plain: glow(0xbfe9ff, 0.8), need: glow(0x4fe0ff, 1.2), acc: glow(0xff8a3d, 1.2), socket: glow(0xffc94a, 1.2), cut: glow(0xff3b30, 1) };
  cables.forEach((c, i) => {
    const z = 0.5 + i * 0.95;
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.5), portMats.plain);
    port.position.set(9.36, 1.3, z); group.add(port);
    c.port = port;
    const fromN = mods.get(c.from).name, toN = mods.get(c.to).name;
    c.title = `${fromN} → ${toN}`;
    const l = ui.label('', 'lens', V(9.2, 1.75, z)); l.maxDist = 9;
    c.lensLbl = l; l.show = false;
    interactables.push({
      pos: V(9, 0, z), radius: 0.6,
      actions: {
        KeyE: { label: () => `${c.title}${state.lens ? (c.need ? ' · needed' : ' · accident') : ''}${c.st === 'socket' ? ' · socketed' : c.st === 'cut' ? ' · cut' : ''}`, btn: 'Inspect', fn: () => inspect(c) },
        KeyF: { label: 'Socket', btn: 'Socket', fn: () => socket(c) },
        KeyX: { label: 'Splice', btn: () => (c.st === 'cut' ? 'Reconnect' : 'Cut'), fn: () => splice(c) },
      },
    });
  });
  async function inspect(c) {
    await ui.dialog(`Port: ${c.title}`, [
      `${c.why} ${c.need ? 'This is a real need.' : 'Nothing actually depends on this. It\'s an accident.'}`,
      `State: ${c.st === 'plain' ? 'a direct cable' : c.st === 'socket' ? 'going through a socket (an interface)' : 'cut'}. ${ctx.touch ? 'Socket puts in an interface, Cut removes the cable.' : 'F puts in a socket, X cuts it.'}`,
    ]);
  }
  function socket(c) {
    if (c.st === 'socket') return ui.toast(`${c.title} already goes through a socket.`);
    if (c.st === 'cut') return ui.toast('That cable is cut. Reconnect it first (X) if you need it.');
    f.cables[c.id] = 'socket'; save();
    if (c.need) ui.toast(`Socketed ${c.title}. Orders still gets what it needs, through a stable interface. The wobble barely passes now.`, 'good', 5000);
    else ctx.addDebt(1, `you wrapped ${c.title} in an interface, but nothing needed it. Cutting it would have been simpler.`);
    changed();
  }
  function splice(c) {
    if (c.st === 'cut') { f.cables[c.id] = 'plain'; save(); ui.toast(`${c.title} reconnected.`); return changed(); }
    if (c.need) {
      f.triedCut ||= {};
      if (f.triedCut[c.id]) return ui.toast(`${c.title} is a real need, so it can't be cut. Try Socket instead.`, 'bad', 4500);
      f.triedCut[c.id] = true; save();
      ctx.addDebt(3, `${mods.get(c.from).name} stopped working without ${mods.get(c.to).name}. The cable was restored. Real needs want a socket, not scissors.`);
      return;
    }
    f.cables[c.id] = 'cut'; save();
    ui.toast(`Cut ${c.title}. Nothing broke, because nothing really needed it.`, 'good', 4500);
    changed();
  }
  function changed() {
    const m = metrics();
    if (m.changeCost <= TARGET && !f.exitOpen) {
      f.exitOpen = true; save();
      ui.toast('The exit barrier is down! A change in one module now touches about one other.', 'good', 6000);
      ctx.spawnKeystone('coupling', V(0, 3.4, -32));
    }
  }

  // ── Cohesion: sort the Utils pile into rooms ──
  const pileAt = V(-5.5, 0, 6.5);
  ui.label('The "Utils" pile', 'sign', V(-5.5, 2.2, 6.5));
  const pads = ROOMS.map((r) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 2.6), glow(r.color, 0.35));
    pad.position.set(r.x, 0.03, 1.4); group.add(pad);
    ui.label(r.name, 'sign', V(r.x, 1.3, 1.4));
    return { ...r, placed: 0 };
  });
  let carrying = null;
  const crates = CRATES.map((c, i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mat(0xa07a4a));
    mesh.castShadow = true;
    group.add(mesh);
    const lbl = ui.label(c.text, '', V()); lbl.maxDist = 14;
    const crate = { ...c, mesh, lbl, home: V(pileAt.x - 1.2 + (i % 3) * 1.2, 0.3 + Math.floor(i / 3) * 0.62, pileAt.z + (i % 2) * 0.3), done: f.crates.includes(c.id) };
    crate.mesh.position.copy(crate.home);
    return crate;
  });
  function seatCrates() {
    for (const p of pads) p.placed = 0;
    for (const c of crates) {
      if (!c.done) continue;
      const p = pads.find((r) => r.id === c.room);
      c.mesh.position.set(p.x - 0.5 + (p.placed % 2) * 1, 0.36, 1.4);
      p.placed++;
    }
  }
  seatCrates();
  for (const c of crates) {
    interactables.push({
      get pos() { return c.mesh.position; }, radius: 1.5,
      get enabled() { return !c.done && !carrying; },
      actions: { KeyE: { label: `Pick up "${c.text}"`, btn: 'Pick up', fn: () => { carrying = c; } } },
    });
  }
  for (const p of pads) {
    interactables.push({
      pos: V(p.x, 0, 1.4), radius: 1.9,
      get enabled() { return !!carrying; },
      actions: { KeyE: { label: () => `Put "${carrying?.text}" in the ${p.name}`, btn: 'Put down', fn: () => drop(p) } },
    });
  }
  function drop(p) {
    const c = carrying; carrying = null;
    if (c.room !== p.id) {
      c.mesh.position.copy(c.home);
      ui.toast(`"${c.text}" doesn't belong with the ${p.name.replace(' room', '')} jobs. A room should hold things that change for the same reasons.`, 'bad', 5000);
      return;
    }
    c.done = true; f.crates.push(c.id); save();
    seatCrates();
    if (crates.every((k) => k.done)) {
      ui.toast('Every job is in a room where it belongs. The Utils pile is gone.', 'good');
      ctx.spawnKeystone('cohesion', V(-5, 1.3, 4));
    }
  }

  // ── Connascence: two lifts that share one magic number ──
  const liftA = add({ x: -7.5, z: 10.6, top: 0.3, w: 2, h: 0.3, d: 2, color: 0x7a8794 });
  const liftB = add({ x: -4.4, z: 10.6, top: 0.3, w: 2, h: 0.3, d: 2, color: 0x7a8794 });
  add({ x: -7.5, z: 12.9, top: 5.6, w: 3, h: 1, d: 2.2, color: 0x2c3440 });       // the ledge
  ui.label('Ledge', 'sign', V(-7.5, 6.3, 13.4));
  const sticky = ui.label('Both lifts read: STOP = 7', '', V(-6, 2.6, 10.6));
  add({ x: -1.8, z: 10.5, top: 1.1, w: 0.9, h: 1.1, d: 0.6, color: 0x24303c });
  const scr = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.05), glow(0xff8a3d, 1));
  scr.position.set(-1.8, 1.35, 10.18); scr.rotation.x = 0.4; group.add(scr);
  ui.label('Lift control', 'sign', V(-1.8, 2.1, 10.5));
  interactables.push({ pos: V(-1.8, 0, 9.8), radius: 1.8, actions: { KeyE: { label: 'Use the lift control', fn: liftConsole } } });
  async function liftConsole() {
    if (f.liftFixed) return ui.toast('The lifts each have their own named setting now.');
    const pick = await ui.dialog('Lift control', [
      'LIFTS JAMMED. Lift A should stop at the ledge, 5.5 metres up. Lift B serves the roof hatch at 7 metres.',
      'But both lifts read one shared sticky note that says STOP = 7. Change it and both lifts change. How do you fix it?',
    ], [
      'Change the sticky note to 5.5.',
      'Give each lift its own named setting: LIFT_A_STOP = 5.5 and LIFT_B_STOP = 7.',
      'Photocopy the sticky note, so each lift has its own copy that says 7.',
    ]);
    if (pick === 1) {
      f.liftFixed = true; save();
      sticky.set('Lift A: LIFT_A_STOP = 5.5 · Lift B: LIFT_B_STOP = 7');
      await ui.dialog('Lift control', [
        'Lifts running. Each one now depends only on a name that means something to it.',
        'That\'s the weakest, safest kind of connascence: connascence of name. Ride Lift A up to the ledge.',
      ]);
      ctx.spawnKeystone('connascence', V(-7.5, 6.8, 13.2));
    } else if (pick === 0) {
      ctx.addDebt(1, 'Lift B now stops at 5.5 as well and jams under the roof hatch. One value, two meanings.');
    } else if (pick === 2) {
      ctx.addDebt(1, 'two copies of the same magic number. The next person changes one and forgets the other.');
    }
  }

  // ── Lens ──
  function setLens(on) {
    for (const l of lensLabels) l.show = on;
    drawCables();
  }
  setLens(state.lens);

  // ── Every frame ──
  function update(dt, t) {
    // Which module is the player standing on? That's where the wobble starts.
    let src = null;
    for (const m of mods.values()) if (player.on === m.s) src = m.id;
    const inf = src ? influence(src) : null;
    for (const m of mods.values()) {
      let target = 0;
      if (inf) target = m.id === src ? Math.min(0.3, 0.08 * degree(m.id).filter((c) => c.st === 'plain').length) : inf.get(m.id);
      m.amp += (target - m.amp) * Math.min(1, dt * 2.5);
      const x = m.base.x + m.amp * 1.8 * Math.sin(t * 2.3 + m.ph);
      const y = m.base.y + m.amp * 0.45 * Math.sin(t * 3.1 + m.ph * 2);
      const z = m.base.z + m.amp * 0.7 * Math.sin(t * 1.7 + m.ph * 3);
      moveTo(m.s, x, y, z);
      m.lbl.pos.set(x, m.s.box.max.y + 1.3, z);
      if (state.lens) {
        const out = cables.filter((c) => c.from === m.id && c.st !== 'cut').length;
        const inc = cables.filter((c) => c.to === m.id && c.st !== 'cut').length;
        m.lbl.set(`${m.name}<br><small>in ${inc} · out ${out}</small>`);
      } else m.lbl.set(m.name);
    }
    drawCables();
    for (const c of cables) {
      // With the Lens on, live ports glow cyan for real needs and orange for accidents.
      c.port.material = c.st !== 'plain' ? portMats[c.st] : state.lens ? (c.need ? portMats.need : portMats.acc) : portMats.plain;
      c.lensLbl.show = false;
    }
    // Only the port you're standing at gets a label, so they don't pile up.
    let near = null, nd = 1.2;
    for (const c of cables) { const d = Math.hypot(player.pos.x - 9, player.pos.z - c.port.position.z); if (d < nd) { nd = d; near = c; } }
    if (near) {
      near.lensLbl.show = true;
      near.lensLbl.set(`${near.title}${state.lens ? ` · ${near.need ? 'needed' : '<span class="bad">accident</span>'}` : ''}`);
    }

    // Exit barrier, and a nudge back to the patch panel if you reach it while it's still shut.
    if (f.exitOpen && barrier.solid) { barrier.solid = false; barrier.mesh.visible = false; }
    arrow.visible = !f.exitOpen;
    arrow.position.y = 3.8 + Math.sin(t * 3) * 0.3;
    arrow.rotation.y = t;
    const atInvoices = player.on === mods.get('invoices').s || player.on === mods.get('stock').s;
    if (atInvoices && !f.exitOpen && !hinted) {
      hinted = true;
      const m = metrics();
      ui.dialog('Gilly, over the radio', [
        `That barrier won't move while the change cost is ${m.changeCost.toFixed(1)}. It has to be ${TARGET} or less.`,
        'You can\'t jump it. Head back to the start floor (falling off brings you there) and look for the patch panel under the gold arrow, on the right-hand edge.',
        'With the Lens on, each port says whether its cable is needed or an accident. Splice the accidents, socket the real needs.',
      ]);
    }
    if (!atInvoices) hinted = hinted && player.pos.z < -15;   // hint again next time you come back
    portal.rotation.z = t;

    // A carried crate floats above the player's head.
    if (carrying) carrying.mesh.position.set(player.pos.x, player.pos.y + 2.3, player.pos.z);
    for (const c of crates) c.lbl.pos.set(c.mesh.position.x, c.mesh.position.y + 0.75, c.mesh.position.z);

    // Lifts: jammed and shaking until fixed, then running.
    if (!f.liftFixed) {
      const j = Math.sin(t * 40) * 0.02;
      moveTo(liftA, -7.5 + j, 0.15, 10.6); moveTo(liftB, -4.4 - j, 0.15, 10.6);
    } else {
      const cycle = (period, off) => { const p = ((t + off) % period) / period; return p < 0.15 ? 0 : p < 0.5 ? (p - 0.15) / 0.35 : p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35; };
      moveTo(liftA, -7.5, 0.15 + cycle(9, 0) * 5.3, 10.6);
      moveTo(liftB, -4.4, 0.15 + cycle(11, 3) * 6.85, 10.6);
    }
    if (player.on === exitFloor && !state.keystones.has('coupling') && f.exitOpen) ctx.spawnKeystone('coupling', V(0, 3.4, -32));
  }

  // Put back any keystones earned but not yet collected (e.g. after a reload).
  queueMicrotask(() => {
    if (crates.every((k) => k.done)) ctx.spawnKeystone('cohesion', V(-5, 1.3, 4));
    if (f.liftFixed) { sticky.set('Lift A: LIFT_A_STOP = 5.5 · Lift B: LIFT_B_STOP = 7'); ctx.spawnKeystone('connascence', V(-7.5, 6.8, 13.2)); }
    if (f.exitOpen) ctx.spawnKeystone('coupling', V(0, 3.4, -32));
    if (!f.cavernsIntro) {
      f.cavernsIntro = true; save();
      ui.dialog('Gilly, over the radio', [
        'Welcome to the Cable Caverns. Every platform out there is a module, and every cable is a dependency.',
        'Jump onto one and everything wired to it starts swaying. That\'s coupling: a change in one place shakes everything connected to it.',
        'The exit at the far end stays shut while the system is this tangled. The patch panel on your right, under the gold arrow, controls every cable. Stand at a port to see its cable, then Socket it or Cut it.',
        'Turn on your Lens. It shows which cables are real needs and which are accidents. And sort out that Utils pile on your left while you\'re here.',
      ]);
    }
  });

  return {
    group, solids, interactables, update, setLens, metrics,
    title: 'Cable Caverns',
    subtitle: 'Chapter 3 · Modularity',
    spawns: { start: { pos: V(0, 0, 6), facing: 0 } },
  };
}
