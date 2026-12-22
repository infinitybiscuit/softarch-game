// THE MEASURES FLOOR: Chapter 6, Measuring and Governing Architecture Characteristics.
// Behind the Back Rooms' staff door, past a yellow corridor that goes on a
// little too long, is a quiet open-plan office where everything is counted.
// Three keystones:
//   measure     Marlow's search chart. The average says searches are fast, and
//               the complaints cabinet says otherwise. Find the slow searches the
//               average hides, then write "fast" down as something a machine can check.
//   complexity  Ines's approvals corridor: one function with a doorway for every
//               decision. Count the routes through it, then move each group of
//               related decisions into a small function of its own.
//   fitness     Pim's night shift. Changes ride a belt towards live, and checking
//               them by hand lets problems through: the model of the estate grows
//               corridors nobody planned. Fit objective checks on the arches.
import * as THREE from 'three';
import { box, boxGeo, mat, glow } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halo, halos, floor, tubes, poster } from '../look.js';
import { flutter } from '../audio.js';
import { dress, prop } from '../props.js';

// ── The search chart: one bar for each search on Monday morning, in seconds ──
const COLS = 8, ROWS = 6;
const SLOW = {
  11: { t: 6.1, story: 'Monday, 9:01. Search: "unpaid invoices". 6.1 seconds. All of finance runs this search the moment they sit down, at the same minute.' },
  26: { t: 5.4, story: 'Monday, 9:03. Search: "invoices 2025". 5.4 seconds. They gave up and phoned the helpdesk instead.' },
  40: { t: 4.8, story: 'Monday, 12:30. Search: "travel receipts". 4.8 seconds. Someone had started the monthly report on the same database at lunch.' },
};
const SEARCHES = [];
for (let k = 0; k < COLS * ROWS; k++) SEARCHES.push(SLOW[k]?.t ?? (k === 5 ? 0.85 : k === 33 ? 0.74 : 0.22 + ((k * 37) % 23) / 23 * 0.26));
const AVG = SEARCHES.reduce((a, b) => a + b, 0) / SEARCHES.length;
const barH = (t) => 0.15 + t * 0.6;
const barX = (k) => -18 + (k % COLS) * 1.1;
const barZ = (k) => -10 + Math.floor(k / COLS) * 1.1;
const DEFS = [
  { text: 'Searches should be fast.', ok: false, reply: ['Marlow', 'Lovely. And next Monday, when someone waits six seconds, how will the floor know whether that was fast? "Fast" is a feeling. Nobody can check a feeling.'] },
  { text: 'The average search takes under 1 second.', ok: false, reply: ['Marlow', `It already does: ${AVG.toFixed(2)} seconds. The board was green all Monday, and three people still gave up. An average this good can hide waits this bad.`] },
  { text: 'No search may ever take more than 1 second.', ok: false, reply: ['Marlow', 'Ever? A cold cache, a busy disk, one hiccup, and the floor fails. A target nothing can meet gets ignored by Tuesday. Allow a few slow ones, but put a ceiling on how slow.'] },
  { text: '95 in every 100 searches under 1 second, and none over 3 seconds. Measured every hour.', ok: true },
];

// ── The approvals corridor: one doorway for every decision in approveExpense ──
const FORKS = [
  { topic: 'receipt', q: 'Is there a receipt?', code: 'if (!claim.receipt)' },
  { topic: 'approver', q: 'Is the manager away?', code: 'if (manager.away)' },
  { topic: 'core', q: 'Has it already been paid?', code: 'if (claim.paid)' },
  { topic: 'currency', q: 'Was it paid in another currency?', code: 'if (claim.currency !== "GBP")' },
  { topic: 'receipt', q: 'Can the receipt be read?', code: 'if (!receipt.readable)' },
  { topic: 'approver', q: 'Is it over £500?', code: 'if (claim.total > 500)' },
  { topic: 'currency', q: 'Is today\'s exchange rate missing?', code: 'if (!rates.today)' },
  { topic: 'core', q: 'Is the claim empty?', code: 'if (claim.lines.length === 0)' },
  { topic: 'approver', q: 'Is the claimant their own manager?', code: 'if (claim.by === manager)' },
  { topic: 'receipt', q: 'Is the receipt over 90 days old?', code: 'if (receipt.age > 90)' },
];
const HELPERS = [
  { topic: 'receipt', name: 'checkReceipt', about: 'receipts', x: -2.6 },
  { topic: 'approver', name: 'findApprover', about: 'who approves it', x: 2.0 },
  { topic: 'currency', name: 'convertCurrency', about: 'money in other currencies', x: 6.6 },
];
const LIMIT = 10;
const forkX = (i) => -5.8 + i * 1.45;
const CZ = -15.2;   // the corridor's middle line

// ── The night shift: changes on a belt, checks on the arches ──
const KINDS = {
  o: { name: 'fine', color: new THREE.Color(0.85, 0.8, 0.66) },
  C: { name: 'a loop between modules', color: new THREE.Color(1.0, 0.55, 0.15) },
  L: { name: 'a screen calling the database directly', color: new THREE.Color(0.62, 0.35, 0.95) },
  S: { name: 'a search that got slow', color: new THREE.Color(0.25, 0.6, 1.0) },
  K: { name: 'a function with too many paths', color: new THREE.Color(1.0, 0.2, 0.2) },
};
const PLAIN = new THREE.Color(0.85, 0.8, 0.66);
const NIGHT = 'ooCoLooSoKoCooLoSoKooCLo';   // tonight's 24 changes, in order
const CHECKS = {
  cycles: { name: 'No loops between modules', short: 'no loops', catches: 'C' },
  layers: { name: 'Screens never call the database directly', short: 'layers kept', catches: 'L' },
  speed: { name: '95 in 100 searches under 1 second', short: 'search speed', catches: 'S' },
  paths: { name: 'No function over 10 paths', short: 'complexity ≤ 10', catches: 'K' },
  tidy: { name: 'A sign saying "Please keep the code tidy"', short: 'a polite sign', catches: null,
    why: 'The polite sign caught nothing. Everyone agrees with it, and nobody can say whether a change passes it. A check has to be objective: a machine must be able to say pass or fail, without an opinion.' },
  lines: { name: 'Count the lines each developer writes', short: 'lines per person', catches: null,
    why: 'Counting lines per developer measures the people, not the architecture. It caught nothing, and the developers have started writing longer code to look busy.' },
};
const ORDER = ['cycles', 'tidy', 'layers', 'speed', 'lines', 'paths'];
const BX = 14.5, BELT0 = 9.2, BELT1 = -17.6;
const ARCH_Z = [1.5, -3, -7.5, -12];
const PIM_Z = -14.5;
const SPAWN = 0.9, SPEED = 3, STEP = 0.05;
const TRAY_X = 16.3;

export function build(ctx) {
  const { ui, state, save, player } = ctx;
  const group = new THREE.Group();
  const solids = [];
  const interactables = [];
  const lensLabels = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (o) => { const s = box(group, o); solids.push(s); return s; };
  const f = state.flags;
  f.mFound ||= [];        // the slow searches you've looked at
  f.meas ||= 0;           // 0 not met Marlow, 1 met, 2 defined
  f.cx ||= 0;             // 0 not met Ines, 1 met, 2 counted, 3 done
  f.cxMoved ||= [];       // topics moved into their own functions
  f.fit ||= 0;            // 0 not met Pim, 1 met, 2 after the first night, 3 done
  f.checks ||= [];        // checks fitted to the arches, in belt order
  const place = (name, x, y, z, rotY = 0) => prop(name).then((p) => {
    if (!p) return null;
    const m = new THREE.Mesh(p.geometry, p.material);
    m.position.set(x, y, z); m.rotation.y = rotY;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  let talking = 0;
  const chatting = (fn) => async (...a) => { talking++; try { return await fn(...a); } finally { talking--; } };

  // ── Atmosphere: a hushed office at night under pale tubes ──
  atmosphere(ctx, group, {
    sky: [0x0c1412, 0x24332c, 0x0a0f0d],
    fog: [34, 110],
    hemi: [0xd8f0e0, 0x3a3a2a, 1.05],
    sun: { color: 0xf2fff4, intensity: 1.5, pos: [8, 28, 10], shadow: 26 },
    rim: { color: 0x9fe8c0, intensity: 0.7, pos: [-18, 10, -22] },
    lamps: [
      { color: 0xf4ffe8, pos: [-10, 6, -4], w: 14, h: 3 },
      { color: 0xf4ffe8, pos: [10, 6, -4], w: 14, h: 3 },
      { color: 0xffe9a0, pos: [0, 4, 20], w: 4, h: 3 },
    ],
    envIntensity: 0.45,
  });
  const drift = dust(group, { count: 80, box: [38, 5, 32], centre: [0, 2.5, -3], color: 0xe8ffe8, size: 0.07 });

  // ── The office: pale walls, green carpet ──
  const WALL = 0xd6d8cc, PAPERY = 0xc8b45a;
  const ground = add({ x: 0, z: -3, top: 0, w: 40, h: 1, d: 34, color: 0x4d6458 });   // x -20..20, z -20..14
  add({ x: 0, z: -20.2, top: 3.4, w: 40.8, h: 3.4, d: 0.4, color: WALL });
  add({ x: -20.2, z: -3, top: 3.4, w: 0.4, h: 3.4, d: 34.8, color: WALL });
  add({ x: 20.2, z: -3, top: 3.4, w: 0.4, h: 3.4, d: 34.8, color: WALL });
  add({ x: -10.9, z: 14.2, top: 3.4, w: 18.6, h: 3.4, d: 0.4, color: WALL });
  add({ x: 10.9, z: 14.2, top: 3.4, w: 18.6, h: 3.4, d: 0.4, color: WALL });
  // A skirting of dark wood all round, as one instanced strip.
  {
    const runs = [[-20, -20, 20, -20], [-20, 14, -1.6, 14], [1.6, 14, 20, 14], [-20, -20, -20, 14], [20, -20, 20, 14]];
    const spots = [];
    for (const [x0, z0, x1, z1] of runs) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        spots.push([x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, x0 === x1 ? Math.PI / 2 : 0, len / n]);
      }
    }
    const sk = new THREE.InstancedMesh(boxGeo(1, 0.16, 0.06), mat(0x3a3328), spots.length);
    spots.forEach(([x, z, r, l], i) => sk.setMatrixAt(i, m4.compose(at.set(x, 0.08, z), q.setFromAxisAngle(V(0, 1, 0), r), sc.set(l, 1, 1))));
    group.add(sk);
  }

  // The way in: a short corridor of yellowed wallpaper and damp carpet.
  const hall = add({ x: 0, z: 20.1, top: 0, w: 3.2, h: 1, d: 12.2, color: 0x8a7c4c });   // z 14..26.2
  add({ x: -1.8, z: 20.1, top: 3.4, w: 0.4, h: 3.4, d: 12.2, color: PAPERY });
  add({ x: 1.8, z: 20.1, top: 3.4, w: 0.4, h: 3.4, d: 12.2, color: PAPERY });
  add({ x: 0, z: 26.4, top: 3.4, w: 4, h: 3.4, d: 0.4, color: PAPERY });
  const tubeSpots = [];
  for (const z of [16.5, 20.5, 24.5]) tubeSpots.push([-1.58, 2.5, z, Math.PI / 2], [1.58, 2.5, z + 1, Math.PI / 2]);
  for (const z of [-14, -6, 2, 9]) tubeSpots.push([-19.88, 3.0, z, Math.PI / 2], [19.88, 3.0, z, Math.PI / 2]);
  for (const x of [-15, -6, 6, 15]) tubeSpots.push([x, 3.0, -19.88, 0], [x, 3.0, 13.88, 0]);
  const flicker = tubes(group, tubeSpots, { onFlicker: flutter, length: 1.5 });

  // The staff door back to the Back Rooms, at the far end of the corridor.
  {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.08), mat(0xb9a86a, { roughness: 0.9 }));
    door.position.set(0, 1.05, 26.17);
    group.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x8a8f96, { metalness: 0.8, roughness: 0.3 }));
    knob.position.set(0.35, 1.0, 26.1);
    group.add(knob);
    ui.label('Back to the Back Rooms', 'sign', V(0, 2.5, 25.9)).maxDist = 12;
    interactables.push({ pos: V(0, 0, 25.2), radius: 1.6, actions: { KeyE: { label: 'Go back through the staff door', btn: 'Go', fn: () => ctx.goto('backrooms', 'measures') } } });
  }
  // A door in the west wall, to the Departments (Chapter 7). It opens once the floor is done.
  {
    const MEAS = ['measure', 'complexity', 'fitness'];
    const open = () => MEAS.every((k) => state.keystones.has(k));
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 1.0), mat(0xb9a86a, { roughness: 0.9 }));
    door.position.set(-19.95, 1.05, 11);
    group.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x8a8f96, { metalness: 0.8, roughness: 0.3 }));
    knob.position.set(-19.88, 1.0, 10.65);
    group.add(knob);
    ui.label('The Departments', 'sign', V(-19.7, 2.45, 11)).maxDist = 14;
    lensLabels.push(ui.label(open() ? 'Leads to: the Departments<br><small>Chapter 7</small>' : 'Leads to: <span class="bad">under reorganisation</span>', 'lens', V(-19.6, 1.6, 11)));
    interactables.push({ pos: V(-19, 0, 11), radius: 1.8, actions: { KeyE: { label: 'Open the door to the Departments', btn: 'Open', fn: () => {
      flutter();
      if (open()) return ctx.goto('departments');
      return ui.dialog('The Departments', [
        'A sign on the door says "Under reorganisation. Please bear with us." Behind it you can hear a printer jamming, a phone ringing out, and something heavy falling over.',
        `Perhaps once the Measures Floor is in order (${MEAS.filter((k) => state.keystones.has(k)).length} of 3 keystones here).`,
      ]);
    } } } });
  }
  // A lift home, beside the corridor's mouth.
  {
    const LX = 6.5;
    const frame = new THREE.Mesh(boxGeo(2.0, 2.6, 0.2), mat(0x8a8f96, { vertexColors: true, metalness: 0.7, roughness: 0.35 }));
    frame.position.set(LX, 1.3, 13.92);
    group.add(frame);
    for (const dx of [-0.42, 0.42]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.04), mat(0xb8bcc0, { metalness: 0.8, roughness: 0.3 }));
      d.position.set(LX + dx, 1.12, 13.8);
      group.add(d);
    }
    const lamp = halo(0xffe9a0, 1.2, 0.7);
    lamp.position.set(LX, 2.75, 13.7);
    group.add(lamp);
    ui.label('Lift to the Old Data Centre', 'sign', V(LX, 3.2, 13.6)).maxDist = 16;
    interactables.push({ pos: V(LX, 0, 12.8), radius: 1.8, actions: { KeyE: { label: 'Take the lift to the Old Data Centre', btn: 'Go', fn: () => ctx.goto('hub', 'bazaar') } } });
  }

  // Rows of empty desks in the middle of the floor, screens on, nobody at them.
  {
    const spots = [];
    for (const x of [-5.2, -1.7, 1.7, 5.2]) for (const z of [3.2, 6.6, 10]) spots.push([x, z]);
    const desks = new THREE.InstancedMesh(boxGeo(1.6, 1.2, 0.8), mat(0xd9d6cc, { vertexColors: true }), spots.length);
    const hp = [], hc = [];
    spots.forEach(([x, z], i) => {
      const s = add({ x, z, top: 1.2, w: 1.6, h: 1.2, d: 0.8, color: 0xd9d6cc });
      s.mesh.visible = false; s.keepShadow = true;
      desks.setMatrixAt(i, m4.makeTranslation(x, 0.6, z));
      hp.push(x - 0.1, 1.0, z + 0.2); hc.push(0.25, 0.8, 0.45);
    });
    desks.castShadow = true; desks.receiveShadow = true;
    dress(desks, 'Desk');
    group.add(desks, halos(hp, hc, 0.9));
  }
  // Framed mottos from the Founder's Handbook.
  {
    const a = poster(['What is counted', 'is cared for.'], { small: 'from the Founder\'s Handbook, page 6', w: 2.4, h: 1.4 });
    a.position.set(-19.97, 2.1, 6); a.rotation.y = Math.PI / 2;
    group.add(a);
    const b = poster(['A rule nobody checks', 'is only a wish.'], { small: 'from the Founder\'s Handbook, page 7', w: 2.4, h: 1.4 });
    b.position.set(19.97, 2.1, 9); b.rotation.y = -Math.PI / 2;
    group.add(b);
    interactables.push({ pos: V(-18.8, 0, 6), radius: 1.6, actions: { KeyE: { label: 'Read the framed motto', btn: 'Read', fn: () => ui.dialog('A framed motto', ['"What is counted is cared for."', 'Underneath, in smaller letters: "Count the right things."']) } } });
    interactables.push({ pos: V(18.8, 0, 9), radius: 1.6, actions: { KeyE: { label: 'Read the framed motto', btn: 'Read', fn: () => ui.dialog('A framed motto', ['"A rule nobody checks is only a wish."', 'Someone has pencilled underneath: "so check them every night".']) } } });
  }
  ui.label('Search Times · Monday', 'sign', V(-14.2, 4.6, -10.8)).maxDist = 40;
  ui.label('Approvals', 'sign', V(1, 4.2, -17.6)).maxDist = 40;
  ui.label('The Night Shift', 'sign', V(BX, 4.6, -18.8)).maxDist = 40;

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
  // West: the search chart
  // ════════════════════════════════════════════
  const BAR = { idle: new THREE.Color(0.45, 0.95, 0.75), ok: new THREE.Color(0.35, 1.0, 0.5), warn: new THREE.Color(1.0, 0.75, 0.25), bad: new THREE.Color(1.0, 0.25, 0.2) };
  const bars = new THREE.InstancedMesh(boxGeo(0.6, 1, 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff }), SEARCHES.length);
  SEARCHES.forEach((t, k) => {
    const h = barH(t);
    bars.setMatrixAt(k, m4.compose(at.set(barX(k), h / 2, barZ(k)), q.identity(), sc.set(1, h, 1)));
    bars.setColorAt(k, BAR.idle);   // before the first frame, for WebGPU
    if (h > 1) { const s = add({ x: barX(k), z: barZ(k), top: h, w: 0.6, h, d: 0.6 }); s.mesh.visible = false; }
  });
  group.add(bars);
  function colourBars() {
    SEARCHES.forEach((t, k) => {
      const c = f.meas >= 2 ? (t <= 1 ? BAR.ok : t <= 3 ? BAR.warn : BAR.bad) : f.mFound.includes(k) ? BAR.bad : BAR.idle;
      bars.setColorAt(k, c);
    });
    bars.instanceColor.needsUpdate = true;
  }
  colourBars();
  // The average, as a pale sheet across the chart.
  const avgSheet = new THREE.Mesh(new THREE.PlaneGeometry(COLS * 1.1 + 0.6, ROWS * 1.1 + 0.6), new THREE.MeshBasicMaterial({ color: 0x8affc0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  avgSheet.rotation.x = -Math.PI / 2;
  avgSheet.position.set(barX(0) + (COLS - 1) * 0.55, barH(AVG), barZ(0) + (ROWS - 1) * 0.55);
  group.add(avgSheet);
  const avgLbl = ui.label(`Average search: ${AVG.toFixed(2)} s<br><small>the board is green</small>`, 'sign', V(-14.2, 1.6, -3.4));
  avgLbl.maxDist = 18;
  for (const [k, s] of Object.entries(SLOW)) {
    const l = ui.label(`${s.t} s`, 'lens', V(barX(+k), barH(s.t) + 0.4, barZ(+k)));
    l.maxDist = 22;
    lensLabels.push(l);
  }
  const lensChart = ui.label('Each bar is one search on Monday morning.<br>Height: how long it took.', 'lens', V(-14.2, 3.4, -10.6));
  lensChart.maxDist = 22;
  lensLabels.push(lensChart);

  const marlow = npc('supervisor', { body: 0x9aa3a8, skin: 0xe8c1a0 }, -8.4, -1.4, -0.9, 'Marlow', 'Marlow, floor supervisor');
  marlow.greet = () => f.meas < 1;
  const TX = -12.6, TZ = -1.6;
  const term = add({ x: TX, z: TZ, top: 1.3, w: 0.7, h: 1.3, d: 0.5, color: 0xc9c1a6 });
  dress(term.mesh, 'Terminal');
  const termLbl = ui.label('Definitions terminal', 'sign', V(TX, 2.1, TZ));
  termLbl.maxDist = 14;
  const cab = add({ x: -19.4, z: -1.6, top: 1.3, w: 0.7, h: 1.3, d: 0.6, color: 0xc9c1a6 });
  cab.mesh.rotation.y = Math.PI / 2;
  dress(cab.mesh, 'Cabinet');
  ui.label('Complaints', 'sign', V(-19.4, 1.9, -1.6)).maxDist = 12;

  const talkMarlow = chatting(async () => {
    if (f.meas < 1) {
      f.meas = 1; save();
      return ui.dialog('Marlow, the floor supervisor', [
        'A new face! Welcome to the Measures Floor. Everything here is counted. Counting is how we look after things.',
        'The Founder wrote that our expense system\'s search must be "fast". So we measure it. The board says the average search on Monday took ' + AVG.toFixed(2) + ' seconds. Fast. Green. Wonderful.',
        'And yet the complaints cabinet is full, and I can\'t think why.',
        'Would you walk the chart for me and find what the average isn\'t telling us? Then write "fast" down properly, at the terminal, as something the floor can actually check.',
      ]);
    }
    if (f.meas === 1) {
      const n = f.mFound.length;
      return ui.dialog('Marlow', [n < 3 ? `${n ? `You've found ${n} so far. ` : ''}Every bar is one search. Look at the ones that don't look like the others.` : 'Three slow searches, and the average never blinked. Now tell the terminal what fast really means.']);
    }
    return ui.dialog('Marlow', ['Ninety-five in a hundred under a second, none over three. The board went red for Monday morning straight away. I\'ve never been so pleased to see red.']);
  });
  interactables.push({ pos: marlow.a.group.position, radius: 1.9, actions: { KeyE: { label: 'Talk to Marlow', btn: 'Talk', fn: talkMarlow } } });
  interactables.push({ pos: V(-18.6, 0, -1.6), radius: 1.6, actions: { KeyE: { label: 'Open the complaints cabinet', btn: 'Open', fn: chatting(() => ui.dialog('The complaints cabinet', [
    'The top drawer is stuffed with slips.',
    '"Search hung on Monday morning, AGAIN." "I waited so long I made a cup of tea." "Is it just me, or is it slow at nine?"',
    'Not one of them is about the afternoon.',
  ])) } } });
  for (const k of Object.keys(SLOW).map(Number)) {
    interactables.push({
      pos: V(barX(k), 0, barZ(k) + 0.9), radius: 1.2,
      actions: { KeyE: { label: 'Look at this tall bar', btn: 'Look', fn: chatting(async () => {
        if (f.meas < 1) return talkMarlow();
        await ui.dialog('A slow search', [SLOW[k].story]);
        if (!f.mFound.includes(k)) {
          f.mFound.push(k); save(); colourBars();
          ui.toast(f.mFound.length < 3 ? `${f.mFound.length} of 3 slow searches found. The average hasn't moved.` : 'All three found. They barely moved the average.', f.mFound.length < 3 ? '' : 'good');
        }
      }) } },
    });
  }
  const define = chatting(async () => {
    if (f.meas < 1) return talkMarlow();
    if (f.meas >= 2) return ui.dialog('Definitions terminal', ['FAST (search): 95 in every 100 searches under 1 second, none over 3 seconds. Measured every hour.', 'Monday morning: FAIL.']);
    if (f.mFound.length < 3) return ui.dialog('Definitions terminal', ['DEFINE: FAST', 'The cursor blinks. Before you write anything, look at what the chart is telling you. Some of those bars are much taller than the rest.']);
    const pick = await ui.dialog('Definitions terminal', ['DEFINE: FAST (search)', 'Which definition should the floor check, every hour?'], [...DEFS.map((d) => d.text), 'Not yet']);
    if (pick < 0 || pick >= DEFS.length) return;
    const d = DEFS[pick];
    if (!d.ok) return ui.dialog(d.reply[0], [d.reply[1]]);
    f.meas = 2; save(); colourBars();
    avgLbl.set(`Average ${AVG.toFixed(2)} s · 95 in 100 under 1 s?<br><small class="bad">no: 3 of 48 took over 4 s</small>`);
    await ui.dialog('Marlow', [
      'The board\'s gone red for Monday morning! Three slow searches in forty-eight is more than five in a hundred, and all three were over the ceiling.',
      'The average never moved. That\'s why nobody noticed.',
    ]);
    await ui.dialog('Gilly, over the radio', [
      'That\'s the first job in this chapter. "Fast" means something different to everyone in the room, so turn it into a definition a machine can check: what to measure, how often, and what counts as passing.',
      'And watch out for averages. They smooth away exactly the waits people complain about. You graph a link\'s 95th percentile, not its average, for the same reason.',
      'Some characteristics can\'t be measured this directly. Those you break into parts that can, like agility in the Back Rooms.',
    ]);
    ctx.spawnKeystone('measure', V(TX, 1.4, TZ + 1.5));
  });
  interactables.push({ pos: V(TX, 0, TZ + 1), radius: 1.6, actions: { KeyE: { label: 'Use the definitions terminal', btn: 'Use', fn: define } } });

  // ════════════════════════════════════════════
  // Middle: the approvals corridor
  // ════════════════════════════════════════════
  add({ x: 1, z: -17.2, top: 2.6, w: 16.4, h: 2.6, d: 0.4, color: PAPERY });        // north side, with the doorways
  add({ x: 2.1, z: -13.2, top: 2.6, w: 14.2, h: 2.6, d: 0.4, color: PAPERY });      // south side
  add({ x: 9.0, z: -15.2, top: 2.6, w: 0.4, h: 2.6, d: 4.4, color: PAPERY });       // the far end
  for (const x of [-4.8, -0.3, 4.3, 8.9]) add({ x, z: -11.9, top: 1.5, w: 0.15, h: 1.5, d: 2.2, color: 0xc9c1a6 });   // bays for the helpers
  const DARK = new THREE.MeshBasicMaterial({ color: 0x0d0b06 });
  const forkGeo = boxGeo(1.1, 2.3, 0.25);
  const forks = FORKS.map((fk, i) => {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(forkGeo, mat(0xb7a45e, { vertexColors: true }));
    dress(frame, 'Fork');
    frame.castShadow = true;
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.0), DARK);
    hole.position.set(0, -0.15, -0.12);
    g.add(frame, hole);
    group.add(g);
    const home = V(forkX(i), 1.15, -16.875);
    const helper = HELPERS.find((h) => h.topic === fk.topic);
    let dest = null;
    if (helper) {
      const mates = FORKS.filter((o) => o.topic === fk.topic);
      const n = mates.indexOf(fk);
      dest = V(helper.x + (n - (mates.length - 1) / 2) * 1.25, 1.15, -12.875);
    }
    const lbl = ui.label(fk.q, '', V(home.x, 2.65, home.z + 0.3));
    lbl.maxDist = 7;
    const lens = ui.label(`<code>${fk.code}</code>`, 'lens', V(home.x, 0.9, home.z + 0.5));
    lens.maxDist = 8;
    lensLabels.push(lens);
    const moved = f.cxMoved.includes(fk.topic);
    g.position.copy(moved ? dest : home);
    return { ...fk, i, g, home, dest, lbl, lens, u: moved ? 1 : 0, moving: false };
  });
  const pathsIn = () => forks.filter((fk) => !f.cxMoved.includes(fk.topic)).length + 1;
  const helperPaths = (h) => FORKS.filter((o) => o.topic === h.topic).length + 1;
  const meterLbl = ui.label('', 'sign', V(-7.2, 3.1, CZ));
  meterLbl.maxDist = 20;
  let counted = f.cx >= 2 ? pathsIn() : 0;
  function refreshMeter() {
    if (f.cx < 2 && !counter.on) { meterLbl.set(`approveExpense<br><small>paths: not counted yet · floor limit ${LIMIT}</small>`); return; }
    const n = counter.on ? counted : pathsIn();
    const cls = n > LIMIT ? 'bad' : n <= 5 ? 'good' : '';
    meterLbl.set(`approveExpense<br><small class="${cls}">${n} path${n === 1 ? '' : 's'} · floor limit ${LIMIT}${n <= 5 && !counter.on ? ' · tidy' : ''}</small>`);
  }
  const helperLbls = HELPERS.map((h) => {
    const l = ui.label('', 'sign', V(h.x, 2.4, -12.6));
    l.maxDist = 14;
    return l;
  });
  function refreshHelpers() {
    HELPERS.forEach((h, i) => {
      const done = f.cxMoved.includes(h.topic);
      helperLbls[i].set(done ? `${h.name}<br><small class="good">${helperPaths(h)} paths</small>` : '<small>empty bay</small>');
    });
    for (const fk of forks) fk.lbl.show = fk.u === 0;
  }
  // The path counter: a little light that walks every route through the corridor.
  const runner = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glow(0x9affc8, 2));
  runner.add(halo(0x9affc8, 1.4, 0.8));
  runner.visible = false;
  group.add(runner);
  const counter = { on: false, legs: [], t: 0 };
  const CTX = -8.6, CTZ = -16.2;
  const cterm = add({ x: CTX, z: CTZ, top: 1.3, w: 0.7, h: 1.3, d: 0.5, color: 0xc9c1a6 });
  dress(cterm.mesh, 'Terminal');
  ui.label('Path counter', 'sign', V(CTX, 2.1, CTZ)).maxDist = 12;
  const ines = npc('developer', { body: 0x5a7a6a, skin: 0xa86f4e }, -10.2, -13.2, -0.4, 'Ines', 'Ines, developer');
  ines.greet = () => f.cx < 1;
  refreshMeter(); refreshHelpers();

  const talkInes = chatting(async () => {
    if (f.cx < 1) {
      f.cx = 1; save(); refreshMeter();
      return ui.dialog('Ines, developer', [
        'Hello. Sorry, I\'m a bit frazzled. That corridor is approveExpense: the one function that decides whether an expense claim gets paid.',
        'Every doorway in there is a decision it makes. Every time finance changes a rule, I add another doorway, and something else breaks.',
        'The testers say they can never try every route through it before a release. I\'d like to know how bad it really is. The path counter by the entrance will tell us.',
      ]);
    }
    if (f.cx === 1) return ui.dialog('Ines', ['Start the path counter by the entrance. Let\'s see the number.']);
    if (f.cx === 2) return ui.dialog('Ines', ['Lots of those doorways are about the same thing. Receipts, who approves it, other currencies. Could each group live in a function of its own?']);
    return ui.dialog('Ines', ['Three paths left in approveExpense, and each helper is small enough to test completely. Finance changed the receipt rule this morning. One function changed. Nothing else broke.']);
  });
  interactables.push({ pos: ines.a.group.position, radius: 1.9, actions: { KeyE: { label: 'Talk to Ines', btn: 'Talk', fn: talkInes } } });

  function startCounter() {
    // Down the corridor, into each doorway that's still here and back, then out of the far end.
    const legs = [V(-7.6, 1.2, CZ)];
    for (const fk of forks) {
      if (f.cxMoved.includes(fk.topic)) continue;
      legs.push(V(fk.home.x, 1.2, CZ), V(fk.home.x, 1.2, -16.6), V(fk.home.x, 1.2, CZ));
    }
    legs.push(V(8.4, 1.2, CZ));
    counter.on = true; counter.legs = legs; counter.leg = 0; counter.t = 0;
    counted = 0;
    runner.visible = true; runner.position.copy(legs[0]);
    refreshMeter();
  }
  const useCounter = chatting(async () => {
    if (f.cx < 1) return talkInes();
    if (counter.on) return;
    startCounter();
    ui.toast('The counter sends a light down every route through approveExpense.', '', 3500);
  });
  interactables.push({
    pos: V(CTX, 0, CTZ + 1), radius: 1.5,
    get enabled() { return !counter.on; },
    actions: { KeyE: { label: 'Start the path counter', btn: 'Count', fn: useCounter } },
  });
  const countDone = chatting(async () => {
    if (f.cx >= 2) return;
    f.cx = 2; save(); refreshMeter();
    await ui.dialog('Ines', [`${counted} separate paths. No wonder the testers give up. That's ${counted} tests just to walk every route once.`]);
    await ui.dialog('Gilly, over the radio', [
      'That number has a name: cyclomatic complexity. Start at one, and add one for every decision the code makes. It\'s one of the few characteristics you can measure straight off the code.',
      'There\'s no perfect value, but most teams treat anything over 10 as trouble and aim for under 5. This floor\'s limit is 10.',
      'Look at the doorways, though. Several of them are about the same thing. Move each group into a small function of its own, like sorting cables into cohesive modules back in the Caverns.',
    ]);
  });
  async function moveFork(fk) {
    if (f.cx < 1) return talkInes();
    if (f.cx < 2) return ui.dialog(fk.q, ['A doorway, one of many. Each looks much like the last. Count them all with the path counter first.']);
    if (fk.topic === 'core') return ui.dialog('Ines', [`"${fk.q}" That one is what approving an expense actually means. It stays in approveExpense.`]);
    const pick = await ui.dialog(fk.q, ['Move this decision, and the others like it, into a function of its own?'], [...HELPERS.map((h) => `Into ${h.name}`), 'Leave it here']);
    if (pick < 0 || pick >= HELPERS.length) return;
    const h = HELPERS[pick];
    if (h.topic !== fk.topic) {
      const right = HELPERS.find((o) => o.topic === fk.topic);
      return ui.toast(`${h.name} is about ${h.about}. "${fk.q}" belongs with the other checks about ${right.about}, or ${h.name} becomes about two things.`, 'bad', 6500);
    }
    f.cxMoved.push(h.topic); save();
    for (const o of forks) if (o.topic === h.topic) o.moving = true;
    flutter();
    ui.toast(`${FORKS.filter((o) => o.topic === h.topic).length} decisions moved into ${h.name}. approveExpense: ${pathsIn()} paths.`, 'good', 4500);
    refreshMeter(); refreshHelpers();
    if (HELPERS.every((o) => f.cxMoved.includes(o.topic)) && f.cx < 3) {
      f.cx = 3; save();
      await ui.dialog('Ines', [
        `approveExpense is down to ${pathsIn()} paths. checkReceipt has 4, findApprover 4, convertCurrency 3. Every one of them under 5.`,
        'Same rules, same answers. But now I can test each piece completely, and a change to receipts can\'t trip over currencies.',
      ]);
      await ui.dialog('Gilly, over the radio', [
        'And it\'s a number, so a machine can keep an eye on it. Put "no function over 10 paths" into the build, and nobody has to notice by hand when it starts to creep back up.',
        'Which is exactly what\'s going wrong on the night shift, over on the east side.',
      ]);
      ctx.spawnKeystone('complexity', V(-7.2, 1.4, -13.9));
    }
  }
  for (const fk of forks) {
    interactables.push({
      pos: V(fk.home.x, 0, CZ + 0.2), radius: 0.85,
      get enabled() { return fk.u === 0 && !fk.moving; },
      actions: { KeyE: { label: `Doorway: ${fk.q}`, btn: 'Look', fn: chatting(() => moveFork(fk)) } },
    });
  }

  // ════════════════════════════════════════════
  // East: the night shift
  // ════════════════════════════════════════════
  {
    const s = add({ x: BX, z: -4, top: 0.8, w: 1.2, h: 0.8, d: 26, color: 0x6a7078 });
    s.mesh.visible = false; s.keepShadow = true;
    const n = 13;
    const belt = new THREE.InstancedMesh(boxGeo(1.2, 0.8, 2), mat(0x6a7078, { vertexColors: true }), n);
    for (let i = 0; i < n; i++) belt.setMatrixAt(i, m4.makeTranslation(BX, 0.4, 8 - 2 * i));
    belt.receiveShadow = true; belt.castShadow = true;
    dress(belt, 'Conveyor');
    group.add(belt);
  }
  // Where changes come from, and where they go.
  add({ x: BX, z: 10.2, top: 2.4, w: 2.2, h: 2.4, d: 1.0, color: 0xc9c1a6 });
  ui.label('From the developers', 'sign', V(BX, 3.0, 10)).maxDist = 18;
  add({ x: BX - 1.25, z: -18.8, top: 2.8, w: 0.3, h: 2.8, d: 2.4, color: 0xc9c1a6 });
  add({ x: BX + 1.25, z: -18.8, top: 2.8, w: 0.3, h: 2.8, d: 2.4, color: 0xc9c1a6 });
  add({ x: BX, z: -18.8, top: 2.9, w: 2.8, h: 0.5, d: 2.4, color: 0xc9c1a6 });
  {
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.4), DARK);
    hole.position.set(BX, 1.2, -19.95);
    group.add(hole);
    const h = halo(0x9affc8, 2.4, 0.5);
    h.position.set(BX, 2.4, -19.5);
    group.add(h);
  }
  ui.label('Live', 'sign', V(BX, 3.6, -18)).maxDist = 30;
  const tray = add({ x: TRAY_X, z: -5.5, top: 0.35, w: 1.0, h: 0.35, d: 19, color: 0x6a7078 });
  tray.mesh.material = mat(0x5a6068, { vertexColors: true, metalness: 0.5, roughness: 0.5 });
  ui.label('Sent back', '', V(TRAY_X + 0.3, 1.1, 6)).maxDist = 14;
  // The check arches.
  const archLamps = ARCH_Z.map((z) => {
    place('CheckArch', BX, 1.3, z);
    const lamp = halo(0x777777, 1.3, 0.7);
    lamp.position.set(BX, 2.75, z - 0.35);
    group.add(lamp);
    const l = ui.label('', 'sign', V(BX, 3.4, z));
    l.maxDist = 16;
    return { lamp, l, z };
  });
  function refreshArches() {
    archLamps.forEach((a, i) => {
      const id = f.checks[i];
      a.l.set(id ? `Check ${i + 1}<br><small>${CHECKS[id].short}</small>` : `Check ${i + 1}<br><small>empty</small>`);
      a.lamp.material.color.set(id ? 0x9affc8 : 0x555555);
    });
  }
  // The model of the estate, which grows corridors nobody planned.
  const DX = 10.6, DZ = -18.6;
  const dio = add({ x: DX, z: DZ, top: 1.0, w: 2.4, h: 1.0, d: 1.6, color: 0xd9d6cc });
  dress(dio.mesh, 'Diorama');
  const dioLbl = ui.label('', 'sign', V(DX, 2.0, DZ));
  dioLbl.maxDist = 16;
  const MAXD = 60;
  const drifts = new THREE.InstancedMesh(boxGeo(0.16, 0.12, 0.16), mat(0xd9c45a, { vertexColors: true }), MAXD);
  drifts.count = 0;
  drifts.frustumCulled = false;   // it starts empty, so its bounds would be wrong
  group.add(drifts);
  function addDrift(n) {
    for (let k = 0; k < n && drifts.count < MAXD; k++) {
      // Each unplanned corridor starts at a wall of the plan and wanders off a few steps.
      let x = (Math.random() < 0.5 ? -1 : 1) * 0.8, z = (Math.random() - 0.5) * 0.8;
      for (let s = 0; s < 4 && drifts.count < MAXD; s++) {
        const dir = [[Math.sign(x), 0], [Math.sign(x), 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
        x = Math.max(-1.1, Math.min(1.1, x + dir[0] * 0.16));
        z = Math.max(-0.7, Math.min(0.7, z + dir[1] * 0.16));
        drifts.setMatrixAt(drifts.count++, m4.makeTranslation(DX + x, 1.06, DZ + z));
      }
    }
    drifts.instanceMatrix.needsUpdate = true;
  }
  let tonightDrift = 0;
  function refreshDio() {
    dioLbl.set(`The estate, as built<br><small${tonightDrift ? ' class="bad"' : ''}>${tonightDrift ? `${tonightDrift} corridor${tonightDrift > 1 ? 's' : ''} nobody planned, tonight` : 'as planned'}</small>`);
  }
  // Pim, at a desk by the belt.
  add({ x: 11.2, z: PIM_Z, top: 1.2, w: 0.8, h: 1.2, d: 1.6, color: 0xd9d6cc }).mesh.visible = false;
  place('Desk', 11.2, 0.6, PIM_Z, Math.PI / 2);
  const pim = npc('reviewer', { body: 0xc9b48a, skin: 0xf1cfb2 }, 12.6, PIM_Z + 0.2, Math.PI / 2, 'Pim', 'Pim, change reviewer');
  pim.greet = () => f.fit < 1;
  // The check rack and the start lever.
  const PX = 11.4, PZ = 3;
  const panel = add({ x: PX, z: PZ, top: 2.2, w: 0.2, h: 2.2, d: 2.4, color: 0xa77b4f });
  panel.mesh.rotation.y = -Math.PI / 2;
  dress(panel.mesh, 'FixBoard');
  ui.label('Check rack', 'sign', V(PX, 2.8, PZ)).maxDist = 14;
  const LVX = 11.4, LVZ = 6.6;
  const lever = add({ x: LVX, z: LVZ, top: 1.2, w: 0.8, h: 1.2, d: 0.6, color: 0x8a6a2a });
  dress(lever.mesh, 'Lever');
  const leverLbl = ui.label('Start the night shift', 'sign', V(LVX, 2, LVZ));
  leverLbl.maxDist = 14;
  const scoreLbl = ui.label('', 'sign', V(BX, 3.4, 8.6));
  scoreLbl.maxDist = 30;
  const legend = ui.label('What\'s really in each change:<br><span style="color:#ff8c26">■</span> a loop between modules<br><span style="color:#a05af2">■</span> a screen calling the database<br><span style="color:#4099ff">■</span> a search that got slow<br><span style="color:#ff3333">■</span> a function with too many paths', 'lens', V(PX - 0.6, 1.4, PZ - 2.2));
  legend.maxDist = 14;
  lensLabels.push(legend);

  // Changes on the belt: one instanced mesh for all of them.
  const items = new THREE.InstancedMesh(boxGeo(0.55, 0.4, 0.7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), NIGHT.length);
  items.castShadow = true;
  items.frustumCulled = false;
  for (let i = 0; i < NIGHT.length; i++) { items.setMatrixAt(i, m4.makeScale(0, 0, 0)); items.setColorAt(i, PLAIN); }
  group.add(items);

  let run = null;
  let simSpeed = 1;
  function startNight() {
    run = {
      t: 0, acc: 0, spawned: 0, review: f.fit < 2, checks: f.fit < 2 ? [] : [...f.checks],
      list: [], live: 0, sent: 0, slipped: {}, done: false,
    };
    tonightDrift = 0; refreshDio();
  }
  function stepNight() {
    const r = run;
    while (r.spawned < NIGHT.length && r.t >= r.spawned * SPAWN) {
      r.list.push({ i: r.spawned, kind: NIGHT[r.spawned], z: BELT0, x: BX, y: 1.0, st: 'belt', k: 0 });
      r.spawned++;
    }
    for (const it of r.list) {
      if (it.st === 'belt') {
        const z0 = it.z;
        it.z -= SPEED * STEP;
        ARCH_Z.forEach((az, slot) => {
          const id = r.checks[slot];
          if (it.st === 'belt' && id && z0 > az && it.z <= az && CHECKS[id].catches === it.kind) { it.st = 'kick'; it.z = az; r.sent++; }
        });
        if (it.st === 'belt' && r.review && z0 > PIM_Z && it.z <= PIM_Z && it.i % 4 === 3 && it.kind !== 'o') { it.st = 'kick'; it.z = PIM_Z; r.sent++; }
        if (it.st === 'belt' && it.z <= BELT1) {
          it.st = 'live'; r.live++;
          if (it.kind !== 'o') { r.slipped[it.kind] = (r.slipped[it.kind] || 0) + 1; tonightDrift++; addDrift(1); refreshDio(); }
        }
      } else if (it.st === 'kick') {
        it.k = Math.min(1, it.k + STEP / 0.4);
        it.x = BX + (TRAY_X - BX) * it.k;
        it.y = 1.0 - 0.45 * it.k * it.k;
      }
    }
    r.t += STEP;
    if (r.spawned >= NIGHT.length && r.list.every((it) => it.st !== 'belt')) r.done = true;
  }
  function refreshScore() {
    if (!run) {
      const last = f.lastNight;
      scoreLbl.set(last ? `Last night: ${last.live} changes went live<br><small${last.bad ? ' class="bad"' : ' class="good"'}>${last.bad} with problems · ${last.sent} sent back</small>` : 'Tonight\'s changes<br><small>24 waiting</small>');
      return;
    }
    const bad = Object.values(run.slipped).reduce((a, b) => a + b, 0);
    scoreLbl.set(`Night shift · ${run.spawned} of ${NIGHT.length} changes<br><small>${run.live} live · ${bad} with problems · ${run.sent} sent back</small>`);
  }
  function paintItems() {
    if (!run) return;
    for (const it of run.list) items.setColorAt(it.i, state.lens ? KINDS[it.kind].color : PLAIN);
    items.instanceColor.needsUpdate = true;
  }

  const talkPim = chatting(async () => {
    if (run && !run.done) return ui.dialog('Pim', ['Shh. I\'m counting.']);
    if (f.fit < 1) {
      f.fit = 1; save();
      return ui.dialog('Pim, change reviewer', [
        'Oh! Hello. I\'m Pim. Every night, the developers\' changes ride this belt to live, and I check them before they get there.',
        'Well. I check some of them. One in four, on a good night. There are twenty-four tonight, and there were only ten a night last year.',
        'Lately the model of the estate on that table has started growing corridors nobody drew. Pull the lever and watch the night with me.',
      ]);
    }
    if (f.fit === 1) return ui.dialog('Pim', ['The lever\'s by the check rack. Let\'s see how the night goes.']);
    if (f.fit === 2) return ui.dialog('Pim', ['Put a check on each arch. Something a machine can say yes or no to, for every change. Your Lens shows what\'s really in the boxes.']);
    return ui.dialog('Pim', ['The arches check everything now, every night. I spend my evenings on design reviews instead, talking to people about the hard decisions. I\'d forgotten I liked this job.']);
  });
  interactables.push({ pos: pim.a.group.position, radius: 1.9, actions: { KeyE: { label: 'Talk to Pim', btn: 'Talk', fn: talkPim } } });

  const fitChecks = chatting(async () => {
    if (f.fit < 1) return talkPim();
    if (f.fit < 2) return ui.dialog('Check rack', ['Four empty brackets, one for each arch over the belt. Pim says to watch a night first.']);
    f.checks = []; save(); refreshArches();
    while (f.checks.length < ARCH_Z.length) {
      const left = ORDER.filter((id) => !f.checks.includes(id));
      const pick = await ui.dialog('Check rack', [
        f.checks.length ? `Fitted: ${f.checks.map((id) => CHECKS[id].short).join(', ')}. Choose the check for arch ${f.checks.length + 1}.` : 'Choose a check for each of the four arches. Each one tests every change that passes under it.',
      ], [...left.map((id) => CHECKS[id].name), 'Clear the arches']);
      if (pick < 0 || pick >= left.length) { f.checks = []; save(); refreshArches(); return; }
      f.checks.push(left[pick]); save(); refreshArches();
    }
    ui.toast('Four checks fitted. Pull the lever to run the night.', 'good');
  });
  interactables.push({ pos: V(PX - 1, 0, PZ), radius: 1.6, actions: { KeyE: { label: 'Fit checks to the arches', btn: 'Fit', fn: fitChecks } } });

  const pull = chatting(async () => {
    if (f.fit < 1) return talkPim();
    if (f.fit >= 2 && f.checks.length < ARCH_Z.length) return ui.dialog('Night shift lever', ['The arches are not all fitted yet. Choose four checks at the rack first.']);
    startNight();
    drifts.count = 0; drifts.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NIGHT.length; i++) items.setMatrixAt(i, m4.makeScale(0, 0, 0));
    ui.toast(f.fit < 2 ? 'Night falls. The changes start to roll, and Pim checks what he can.' : 'Night falls. The changes start to roll under the arches.', '', 3500);
  });
  interactables.push({
    pos: V(LVX, 0, LVZ + 1), radius: 1.6,
    get enabled() { return !run || run.done; },
    actions: { KeyE: { label: 'Start the night shift', btn: 'Pull', fn: pull } },
  });

  const nightOver = chatting(async () => {
    const r = run;
    const bad = Object.values(r.slipped).reduce((a, b) => a + b, 0);
    f.lastNight = { live: r.live, bad, sent: r.sent };
    save();
    run = null; refreshScore();
    if (r.review) {
      await ui.dialog('Pim', [
        `${bad} changes went live with something wrong in them, and I caught ${r.sent}. Look at the model: ${bad} new corridors that nobody planned.`,
        'Nobody meant any of it. A shortcut here, a quick fix there. Each one looked fine on its own.',
      ]);
      if (f.fit < 2) {
        f.fit = 2; save();
        await ui.dialog('Gilly, over the radio', [
          'That\'s how a system drifts away from its architecture: one reasonable-looking change at a time, faster than anyone can check by hand.',
          'You don\'t audit new servers by having someone look at one in four. A policy engine checks every one as it\'s built: disk encrypted, no public address, owner tagged. Fail, and the build stops.',
          'Do the same for the architecture. For each characteristic you agreed on, a check that says pass or fail for every change, automatically. Architects call those fitness functions.',
          'Fit a check to each arch at the rack. Put your Lens on to see what\'s really in the boxes.',
        ]);
      }
      return;
    }
    if (bad) {
      const lines = [`${bad} change${bad > 1 ? 's' : ''} still went live with problems.`];
      const missed = Object.keys(r.slipped).map((k) => KINDS[k].name);
      lines.push(`Slipping through: ${missed.join(', ')}.`);
      const decoys = r.checks.filter((id) => !CHECKS[id].catches);
      await ui.dialog('Pim', lines);
      if (decoys.length) await ui.dialog('Gilly, over the radio', decoys.map((id) => CHECKS[id].why));
      else await ui.dialog('Gilly, over the radio', ['Put your Lens on and watch which colours get past the arches. That tells you which check is missing.']);
      return;
    }
    await ui.dialog('Pim', [
      `Twenty-four changes. ${r.sent} sent back with a note saying exactly which rule they broke, and not one corridor added to the model.`,
      'And I didn\'t check a single one by hand.',
    ]);
    if (f.fit < 3) {
      f.fit = 3; save();
      await ui.dialog('Gilly, over the radio', [
        'Those are fitness functions: objective checks that the system still has the characteristics you chose. No loops, layers kept, searches inside their limit, no tangled functions.',
        'They run on every change, so a broken rule is caught the night it\'s made, not at next year\'s review. And it leaves people like Pim free for the conversations machines can\'t have.',
        'That\'s Chapter 6: decide what a characteristic means in numbers, then check those numbers all the time.',
      ]);
      ctx.spawnKeystone('fitness', V(PX - 1.3, 1.4, PZ + 1.6));
    }
  });

  floor(ground, solids, { base: '#4f6a5c', gap: '#45604f', hi: 'rgba(255,255,255,0.03)', vent: false, tile: 3.2, metalness: 0.02, roughness: 0.95 });
  floor(hall, solids, { base: '#8f8150', gap: '#7a6d44', hi: 'rgba(255,240,200,0.04)', vent: false, tile: 3.2, metalness: 0.02, roughness: 0.95 });

  function setLens(on) { for (const l of lensLabels) l.show = on; paintItems(); }
  setLens(state.lens);
  refreshArches(); refreshDio(); refreshScore();

  // ── Every frame ──
  function update(dt, t) {
    drift(t);
    flicker(t);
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
    // Doorways sink out of the corridor and rise again in their new function's bay.
    for (const fk of forks) {
      if (!fk.moving) continue;
      fk.u = Math.min(1, fk.u + dt * 0.7);
      if (fk.u < 0.5) fk.g.position.set(fk.home.x, fk.home.y - fk.u * 2 * 2.4, fk.home.z);
      else fk.g.position.set(fk.dest.x, fk.dest.y - (1 - fk.u) * 2 * 2.4, fk.dest.z);
      if (fk.u >= 1) { fk.moving = false; refreshHelpers(); }
    }
    // The path counter's light.
    if (counter.on) {
      counter.t += dt * 4.2;
      while (counter.on) {
        const a = counter.legs[counter.leg], b = counter.legs[counter.leg + 1];
        if (!b) {
          counter.on = false; runner.visible = false; counted++;
          refreshMeter();
          countDone();
          break;
        }
        const len = a.distanceTo(b);
        if (counter.t < len) { runner.position.lerpVectors(a, b, counter.t / len); break; }
        counter.t -= len;
        counter.leg++;
        if (b.z < CZ - 0.5) { counted++; refreshMeter(); }   // reached the end of a doorway: one more path
      }
    }
    // The night shift runs in fixed steps, so every phone sees the same night.
    if (run && !run.done) {
      run.acc += dt * simSpeed;
      while (run.acc >= STEP && !run.done) { run.acc -= STEP; stepNight(); }
      for (const it of run.list) {
        const vis = it.st === 'belt' || it.st === 'kick';
        items.setMatrixAt(it.i, vis ? m4.makeTranslation(it.x, it.y, it.z) : m4.makeScale(0, 0, 0));
      }
      items.instanceMatrix.needsUpdate = true;
      paintItems();
      refreshScore();
      if (run.done) nightOver();
    }
  }

  // Put back any keystones earned but not yet collected (e.g. after a reload).
  queueMicrotask(() => {
    if (f.meas >= 2) ctx.spawnKeystone('measure', V(TX, 1.4, TZ + 1.5));
    if (f.cx >= 3) ctx.spawnKeystone('complexity', V(-7.2, 1.4, -13.9));
    if (f.fit >= 3) ctx.spawnKeystone('fitness', V(PX - 1.3, 1.4, PZ + 1.6));
    if (!f.measIntro) {
      f.measIntro = true; save();
      ui.dialog('Gilly, over the radio', [
        'So the staff door goes somewhere after all. This is the Measures Floor. Quiet, isn\'t it?',
        'In the Back Rooms you found which characteristics matter. Down here the questions are: what does each one mean in numbers, and how do you keep the system honest as it changes?',
        'Marlow runs the floor, by the chart on the left. Ines is fighting a corridor in the middle. Pim minds the night shift on the right.',
      ]);
    }
  });

  return {
    group, solids, interactables, update, setLens,
    title: 'The Measures Floor',
    subtitle: 'Chapter 6 · Measuring and Governing Architecture Characteristics',
    spawns: { start: { pos: V(0, 0, 21.5), facing: 0 }, departments: { pos: V(-18.3, 0, 11), facing: -Math.PI / 2 } },
    onKeystone(id) {
      if (id === 'measure' && f.cx < 3) ui.toast('Ines, in the middle of the floor, could use a hand.', '', 4000);
      if (id === 'complexity' && f.fit < 3) ui.toast('Pim is waiting for you on the night shift.', '', 4000);
    },
    // For tests.
    sim: { get run() { return run; }, set speed(v) { simSpeed = v; }, get counter() { return counter; }, forks },
  };
}
