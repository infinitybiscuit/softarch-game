// THE HUB: the Old Data Centre, plus the Prologue (Chapter 1).
//   Keystone "law1": cross the trench by one of two bridges and name what it traded away.
//   Keystone "law2": find out why the strange wall is there before removing it.
// Doors lead to the worlds: the Observatory (Chapter 2), Cable Caverns (Chapter 3) and the -ilities Bazaar
// (Chapter 4, with the Back Rooms for Chapter 5 behind it, and the Measures Floor for Chapter 6 behind their staff door, with the Departments for Chapter 7 off it, and the Workshop for Chapter 8 off those).
// The south wall has the way to Act 2: the Ferry Terminal (Chapter 9), once the Workshop is done.
import * as THREE from 'three';
import { box, boxGeo, mat, glow, moveTo } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halos, haloTexture, floor, tubes, poster } from '../look.js';
import { flutter } from '../audio.js';
import { dress, prop } from '../props.js';

export function build(ctx) {
  const { ui, state, save } = ctx;
  const group = new THREE.Group();
  const solids = [];
  const interactables = [];
  const lensLabels = [];
  const add = (o) => { const s = box(group, o); solids.push(s); return s; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ── Atmosphere: a cool blue server hall under old, flickering fluorescent tubes ──
  atmosphere(ctx, group, {
    sky: [0x1a2a40, 0x142030, 0x0a0f16],
    fog: [35, 110],
    hemi: [0xb5d3ff, 0x3a2a1c, 1.1],
    sun: { color: 0xfff0c8, intensity: 2.4, pos: [18, 30, 12], shadow: 45 },
    rim: { color: 0x6fb6ff, intensity: 0.9, pos: [-20, 12, -30] },
    lamps: [
      { color: 0xfff0c0, pos: [0, 12, 0], w: 14, h: 3 },
      { color: 0x6fb6ff, pos: [-14, 4, -10], w: 4, h: 8 },
      { color: 0x6fb6ff, pos: [14, 4, -10], w: 4, h: 8 },
    ],
    envIntensity: 0.7,
  });
  const drift = dust(group, { count: 140, box: [40, 6, 42], centre: [0, 3, -9], color: 0xffe2b8, size: 0.1 });
  // Pale pools of light on the floor, as if from tubes overhead. Just soft
  // decals: floating lamp bars read as bright stripes on a phone.
  for (const z of [-22, -9, 4]) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({
      map: haloTexture(), color: 0xfff0c0, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.03, z);
    group.add(pool);
  }

  // Tubes along the tops of the walls. Now and then one catches, and the music wobbles.
  const tubeSpots = [];
  for (let z = -24; z <= 8; z += 8) tubeSpots.push([-19.88, 3.7, z, Math.PI / 2]);
  for (let x = -14; x <= 14; x += 7) tubeSpots.push([x, 3.7, 11.88, 0]);
  for (const z of [-26, -16]) tubeSpots.push([19.88, 3.7, z, Math.PI / 2]);
  for (const x of [-15.5, 15.5]) tubeSpots.push([x, 5.5, -29.88, 0]);
  const flicker = tubes(group, tubeSpots, { onFlicker: flutter });

  // ── Floor, walls and the trench ──
  const hallFloor = add({ x: 0, z: -9, top: 0, w: 40, h: 1, d: 42, color: 0x4a5561 });   // main hall floor (x -20..20, z -30..12)
  add({ x: -20.5, z: -9, top: 4, w: 1, h: 5, d: 42, color: 0x2a313a });        // west wall
  add({ x: 0, z: 12.5, top: 4, w: 42, h: 5, d: 1, color: 0x2a313a });          // south wall
  add({ x: 0, z: -30.5, top: 6, w: 42, h: 7, d: 1, color: 0x2a313a });         // north wall (with the doors)
  add({ x: 20.5, z: -20, top: 4, w: 1, h: 5, d: 20, color: 0x2a313a });        // east wall, north part
  add({ x: 20.5, z: 9.5, top: 4, w: 1, h: 5, d: 5, color: 0x2a313a });         // east wall, south part
  // The trench: a gap full of cable bundles far below.
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 30, 6), glow([0x4fe0ff, 0xff8a3d, 0x5be37d][i % 3], 0.6));
    c.rotation.x = Math.PI / 2; c.position.set(22 + i, -9 - (i % 2) * 2, 0); group.add(c);
  }

  // ── Rack rows with blinking lights ──
  // The racks are solid for walking into, but drawn as one instanced mesh, and
  // all the LEDs as one more: two draw calls instead of a couple of hundred.
  const rackSpots = [];
  const ledPos = [];
  const ledCol = [];
  const LED_COLORS = [0x5be37d, 0x4fe0ff, 0xffc94a].map((c) => new THREE.Color(c));
  const rackRow = (x, z0, z1, facing) => {
    for (let z = z0; z <= z1; z += 1.3) {
      const r = add({ x, z, top: 2.4, w: 1.1, h: 2.4, d: 1.2, color: 0x1c222b });
      r.mesh.visible = false; r.keepShadow = true;
      rackSpots.push({ p: r.mesh.position.clone(), facing });
      for (let k = 0; k < 5; k++) {
        ledPos.push(x + facing * 0.57, 0.5 + k * 0.38, z - 0.3 + (k % 3) * 0.25);
        const c = LED_COLORS[(((k + Math.round(z)) % 3) + 3) % 3];
        ledCol.push(c.r, c.g, c.b);
      }
    }
  };
  rackRow(-17.5, -26, -2, 1);
  rackRow(-17.5, 2, 10, 1);
  rackRow(16, -26, -10, -1);
  const racks = new THREE.InstancedMesh(boxGeo(1.1, 2.4, 1.2), mat(0x1c222b, { vertexColors: true, metalness: 0.6, roughness: 0.45 }), rackSpots.length);
  // The rack model's front faces +x; rows facing the other way are turned round.
  rackSpots.forEach(({ p, facing }, i) => racks.setMatrixAt(i, new THREE.Matrix4().makeRotationY(facing > 0 ? 0 : Math.PI).setPosition(p)));
  dress(racks, 'Rack');
  racks.castShadow = true; racks.receiveShadow = true;
  group.add(racks);
  const ledGeo = new THREE.BoxGeometry(0.04, 0.05, 0.08);
  const leds = new THREE.InstancedMesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), ledPos.length / 3);
  const ledOn = new Float32Array(ledCol);
  for (let i = 0; i < leds.count; i++) {
    leds.setMatrixAt(i, new THREE.Matrix4().setPosition(ledPos[i * 3], ledPos[i * 3 + 1], ledPos[i * 3 + 2]));
    leds.setColorAt(i, new THREE.Color(ledCol[i * 3], ledCol[i * 3 + 1], ledCol[i * 3 + 2]).multiplyScalar(2));
  }
  group.add(leds);
  const ledGlow = halos(ledPos, ledCol, 0.45);
  group.add(ledGlow);
  const dimmed = new THREE.Color(0.06, 0.06, 0.06);
  const lit = new THREE.Color();
  function blink(t) {
    const hc = ledGlow.geometry.attributes.color;
    for (let i = 0; i < leds.count; i++) {
      const on = Math.sin(t * (2 + (i % 7)) + i) > -0.3;
      leds.setColorAt(i, on ? lit.setRGB(ledOn[i * 3] * 2, ledOn[i * 3 + 1] * 2, ledOn[i * 3 + 2] * 2) : dimmed);
      const k = on ? 1 : 0;
      hc.setXYZ(i, ledOn[i * 3] * k, ledOn[i * 3 + 1] * k, ledOn[i * 3 + 2] * k);
    }
    leds.instanceColor.needsUpdate = true;
    hc.needsUpdate = true;
  }
  // Overhead cable trays.
  for (const x of [-17.5, 16]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 40), mat(0x5a6470));
    tray.position.set(x, 3.4, -9); group.add(tray);
  }

  // ── Gilly, the retired lead engineer ──
  const gillyActor = actor('gilly', { body: 0x6b4fa0, hat: null, beard: 0xdddddd, skin: 0xd9a77c });
  const gilly = gillyActor.group;
  gilly.position.set(-2.5, 0, 0); gilly.rotation.y = -0.6;
  group.add(gilly);
  let talking = 0;
  const chatting = (fn) => async (...args) => { talking++; try { return await fn(...args); } finally { talking--; } };
  const gillyLbl = ui.label('Gilly', 'sign', V(-2.5, 2.4, 0));
  const OBS = ['breadth', 'archdesign', 'tradeoffs', 'drivers'], CAV = ['cohesion', 'coupling', 'connascence'], BAZ = ['characteristics', 'leastworst'], BACK = ['translate', 'implicit', 'topthree'], MEAS = ['measure', 'complexity', 'fitness'], DEPT = ['quantum', 'scope', 'dynamic'], SHOP = ['components', 'partitioning', 'granularity'], TERM = ['mudball', 'distributed', 'fallacies'];
  const talkGilly = chatting(async () => {
    const has = (ids) => ids.filter((k) => state.keystones.has(k)).length;
    if (!state.flags.metGilly) return greet();
    if (has(['law1', 'law2']) < 2) {
      await ui.dialog('Gilly', [
        state.keystones.has('law1') ? 'Good, you crossed the trench and owned the trade-off.' : 'The trench is through the gap in the east wall. Two bridges cross it. Take either one, then tell the console on the far side what it cost you.',
        state.keystones.has('law2') ? 'And you found out why the wall is there. Nice.' : 'Then there\'s that strange wall over on the west side. Someone wants it gone. Find out why it was built before you touch it.',
        'Earn both and the doors on the north wall open.',
      ]);
    } else if (has(OBS) < OBS.length) {
      await ui.dialog('Gilly', [
        has(OBS) ? `${has(OBS)} of ${OBS.length} keystones from the Observatory so far. Keep going.` : 'Both doors on the north wall are open now. The book goes in order, so start with the Observatory on the left. Chapter 2: architectural thinking.',
        'Up there it\'s less about building things and more about how an architect thinks: seeing the whole estate, weighing trade-offs, and asking what people really mean.',
        has(CAV) < CAV.length ? 'Cable Caverns, the middle door, is Chapter 3. Go there next, or now if you like.' : 'And you\'ve already done the Caverns. Good.',
      ]);
    } else if (has(CAV) < CAV.length) {
      await ui.dialog('Gilly', [
        'The Observatory\'s done. Next is Cable Caverns, the middle door. Chapter 3: modularity.',
        'Down there every module is wired to others. Land on one and everything wired to it shakes. Sound familiar? It\'s the NAS share all ten VMs mount, but in code.',
        'Turn on your Lens. It shows which cables are real needs and which are accidents.',
      ]);
    } else if (has(BAZ) < BAZ.length) {
      await ui.dialog('Gilly', [
        has(BAZ) ? 'One keystone from the Bazaar so far. Tamsin the florist is still waiting for her shop.' : 'Chapter 3 done. The right-hand door is open now: the -ilities Bazaar, Chapter 4.',
        'You know the two halves of a service contract: what the service does, and the SLA that says how well. Software has the same two halves, and the second half is where architects earn their keep.',
      ]);
    } else if (has(BACK) < BACK.length) {
      await ui.dialog('Gilly', [
        has(BACK) ? `${has(BACK)} of ${BACK.length} keystones from the Back Rooms so far.` : 'Chapter 4 done. Now go back through the Bazaar door: the Back Rooms are open, at the north end of the square. Chapter 5.',
        'In there, nobody says what they need in architect\'s words. A guild talks about rivals and money, and a festival organiser talks about queues. You find the characteristics hiding in what they say.',
      ]);
    } else if (has(MEAS) < MEAS.length) {
      await ui.dialog('Gilly', [
        has(MEAS) ? `${has(MEAS)} of ${MEAS.length} keystones from the Measures Floor so far.` : 'Chapter 5 done. Remember the staff door in the Back Rooms, the one that led somewhere nobody drew? It\'s open for you now. Chapter 6.',
        'Behind it is a quiet office where everything is counted. Once you know which characteristics matter, you need to say what each one means in numbers, and keep checking them as the system changes.',
      ]);
    } else if (has(DEPT) < DEPT.length) {
      await ui.dialog('Gilly', [
        has(DEPT) ? `${has(DEPT)} of ${DEPT.length} keystones from the Departments so far.` : 'Chapter 6 done. There\'s a door in the west wall of the Measures Floor, marked "under reorganisation". It\'s open for you now. Chapter 7.',
        'Behind it, four departments share one office and, it turns out, one filing cabinet. The question there is whether one set of characteristics really fits the whole system, or whether each part needs its own.',
      ]);
    } else if (has(SHOP) < SHOP.length) {
      await ui.dialog('Gilly', [
        has(SHOP) ? `${has(SHOP)} of ${SHOP.length} keystones from the Workshop so far.` : 'Chapter 7 done, and only one of the book\'s foundations left. At the east end of the Departments\' middle aisle there\'s a door to the Workshop. Chapter 8.',
        'You know what makes one quantum separate from another. The Workshop is about finding the pieces inside one, and getting them the right size. There\'s a film crew in. And a manager. I\'d allow extra time for the manager.',
      ]);
    } else if (has(TERM) < TERM.length) {
      await ui.dialog('Gilly', [
        has(TERM) ? `${has(TERM)} of ${TERM.length} keystones from the Ferry Terminal so far.` : 'That\'s Act 1 done. Foundations: you can find the pieces of a system and say what matters about it. Act 2 is the styles, the well-known ways of arranging those pieces.',
        'It turns out the company has offshore branches. Nine of them, each an office run entirely in one style. Nobody at head office remembers opening them. The payslips go out, so somebody must be there.',
        'You get there by ferry. The doors behind you, in the south wall, go to the Ferry Terminal. Chapter 9. It\'s about boats and messages that don\'t arrive, so you\'ll feel at home.',
      ]);
    } else {
      await ui.dialog('Gilly', [
        'The fog\'s lifted, then. You know what a system looks like with no style at all, you know when to put it all in one building, and you know what the water costs when you don\'t.',
        'The first branch is Chapter 10: Layered. A palace where every form has to go through every floor. The ferry sails there in the next stage.',
      ]);
    }
  });
  const greet = chatting(async () => {
    state.flags.metGilly = true; save();
    await ui.dialog('Gilly', [
      'Ah, you must be the new owner. Welcome to the Old Data Centre. You\'ve inherited all of it, and the software it runs.',
      'You know racks, networks, storage and failover better than most developers ever will. Software architecture is the same kind of thinking, just one layer up, inside the application.',
      'Whatever you were doing before you came in, leave it at the lift. Down here there\'s only the estate, and the work. The work is important, even on the days nobody can tell you why.',
      'First lesson. Everything in architecture is a trade-off. Cross the trench to the east by either bridge, then tell the console what your choice cost you.',
      'Second lesson. There\'s a wall on the west side that someone wants removed. Before you change anything, find out why it was built.',
      ctx.touch ? 'Move with the joystick, drag anywhere to look around, and tap Use when something is nearby. Off you go.' : 'Walk with WASD or the arrows, Space to jump, drag to look around, E to use things. Off you go.',
    ]);
  });
  interactables.push({ pos: V(-2.5, 0, 0), radius: 2.6, actions: { KeyE: { label: 'Talk to Gilly', btn: 'Talk', fn: talkGilly } } });

  // ── Prologue 1: the two bridges (First Law) ──
  const fast = add({ x: 24, z: -3, top: 0, w: 8.2, h: 0.25, d: 0.55, color: 0xb8863b });   // a narrow plank
  const sturdy = add({ x: 24, z: 3, top: 0, w: 8.2, h: 0.4, d: 2.6, color: 0x6c7a89 });    // wide deck
  const rails = [1.75, 4.25].map((z) => add({ x: 24, z, top: 1.1, w: 8.2, h: 0.9, d: 0.15, color: 0x8a98a8 }));
  const gate = add({ x: 24, z: 3, top: 2.6, w: 0.3, h: 2.6, d: 2.4, color: 0xc0392b });     // slow safety gate
  const island = add({ x: 33, z: 0, top: 0, w: 10, h: 1, d: 12, color: 0x39424d });         // the far island
  dress(fast.mesh, 'Plank');
  dress(sturdy.mesh, 'Deck');
  for (const r of rails) dress(r.mesh, 'Rail');
  dress(gate.mesh, 'Gate');
  const consolePos = V(33, 0, 0);
  add({ x: 33, z: 0, top: 1.1, w: 1, h: 1.1, d: 0.6, color: 0x24303c });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.05), glow(0x4fe0ff, 1));
  screen.position.set(33, 1.4, 0.32); screen.rotation.x = -0.4; group.add(screen);
  ui.label('Trade-off console', 'sign', V(33, 2.3, 0));
  lensLabels.push(ui.label('Fast plank · 1 second · no rails', 'lens', V(24, 1.2, -3)));
  lensLabels.push(ui.label('Sturdy bridge · rails · gate takes 3 s', 'lens', V(24, 3.2, 3)));
  let gateOpen = 0;
  let lastBridge = null;

  async function useConsole() {
    if (state.keystones.has('law1')) return ui.toast('You already named your trade-off here.');
    if (!lastBridge) return ui.toast('Cross the trench by one of the bridges first.');
    const isFast = lastBridge === 'fast';
    const pick = await ui.dialog('Trade-off console', [
      `You came across the ${isFast ? 'fast plank' : 'sturdy bridge'}. It got you here.`,
      'What did it trade away?',
    ], isFast
      ? ['Nothing. It was simply the better bridge.', 'Safety. It was quick, but narrow, with no rails to stop a fall.', 'Speed. It took ages.']
      : ['Speed. The gate made me wait, and the long deck was slower.', 'Nothing. It was simply the better bridge.', 'Safety. It was risky.']);
    const right = isFast ? 1 : 0;
    if (pick === right) {
      await ui.dialog('Trade-off console', [
        'Correct. Neither bridge was "the best". Each was best at something, and paid for it with something else.',
        'Architects can\'t find the perfect answer, only the least-worst one for the situation. And you only know it\'s least-worst once you\'ve named the costs.',
      ]);
      ctx.spawnKeystone('law1', V(35.5, 1.2, 0));
    } else {
      ui.toast('Not quite. Every choice gave something up. Which thing?', 'bad');
    }
  }
  interactables.push({ pos: consolePos, radius: 2.4, actions: { KeyE: { label: 'Use the console', fn: useConsole } } });

  // ── Prologue 2: the strange wall (Second Law) ──
  const wall = add({ x: -11, z: -8, top: 3, w: 6, h: 3, d: 0.4, color: 0x8c6d4f });
  dress(wall.mesh, 'Partition');
  ui.label('A strange wall', 'sign', V(-11, 3.6, -8));
  lensLabels.push(ui.label('Purpose: unknown', 'lens', V(-11, 2.4, -7.6)));
  const note = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.35), mat(0xf3ecd8));
  note.position.set(-11.4, 0.02, -9.6); note.rotation.y = 0.3; group.add(note);
  interactables.push({ pos: V(-11, 0, -6.8), radius: 2.2, actions: { KeyE: { label: 'Read the ticket on the wall', btn: 'Read', fn: () => ui.dialog('Ticket on the wall', [
    'TICKET 4471: "Please remove this wall. It\'s in the way and makes the hall look messy."',
    'Nobody has written down why it was built. Maybe look around the back before calling in the demolition crew.',
  ]) } } });
  interactables.push({ pos: V(-11.4, 0, -9.6), radius: 1.6, actions: { KeyE: { label: 'Read the dusty note', btn: 'Read', fn: async () => {
    await ui.dialog('A dusty note', [
      '"This wall separates the hot aisle from the cold aisle. Without it, hot exhaust from row B gets sucked into the front of row A and the racks cook in summer."',
      '"If you\'re reading this because someone wants it gone: please don\'t. — the original builder"',
      'The how was obvious: a wall. The why was the only thing that mattered, and it nearly got lost.',
    ]);
    ctx.spawnKeystone('law2', V(-11.4, 1.1, -10.8));
  } } } });

  // ── A framed motto by the doors, left by whoever built the place ──
  const motto = poster(['Every rack was racked', 'for a reason.'], { small: 'from the Founder\'s Handbook, page 1', w: 2.4, h: 1.4 });
  motto.position.set(-15, 2.6, -29.97);
  group.add(motto);
  interactables.push({ pos: V(-15, 0, -28.2), radius: 2, actions: { KeyE: { label: 'Read the framed motto', btn: 'Read', fn: () => ui.dialog('A framed motto', [
    '"Every rack was racked for a reason." From the Founder\'s Handbook, page 1.',
    'The handbook has three hundred pages. Nobody you\'ve met has read past this one, but everyone agrees it is very important.',
  ]) } } });

  // ── Doors on the north wall ──
  const doors = [
    { x: -9, name: 'The Observatory', ch: 'Ch 2 · Architectural Thinking', open: true, world: 'observatory' },
    { x: 0, name: 'Cable Caverns', ch: 'Ch 3 · Modularity', open: true, world: 'caverns' },
    { x: 9, name: 'The -ilities Bazaar', ch: 'Ch 4–8 · Characteristics and components', open: true, world: 'bazaar' },
  ];
  const openPortals = [];
  for (const d of doors) {
    const frame = [
      add({ x: d.x - 2, z: -29.6, top: 4, w: 0.6, h: 4, d: 0.8, color: 0x50606f }),
      add({ x: d.x + 2, z: -29.6, top: 4, w: 0.6, h: 4, d: 0.8, color: 0x50606f }),
      add({ x: d.x, z: -29.6, top: 4.6, w: 4.6, h: 0.6, d: 0.8, color: 0x50606f }),
    ];
    for (const f of frame) f.keepShadow = true;
    prop('DoorFrame').then((pr) => {   // one modelled frame replaces the three plain boxes
      if (!pr) return;
      for (const f of frame) f.mesh.visible = false;
      const m = new THREE.Mesh(pr.geometry, pr.material);
      m.position.set(d.x, 2.3, -29.6);
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    });
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4), new THREE.MeshBasicMaterial({ color: d.open ? 0x4fe0ff : 0x333a44, transparent: true, opacity: d.open ? 0.55 : 0.8 }));
    portal.position.set(d.x, 2, -29.75); group.add(portal);
    if (d.world) openPortals.push(portal);
    ui.label(`${d.name}<br><small>${d.ch}</small>`, 'sign', V(d.x, 5.4, -29.2)).maxDist = 60;
    interactables.push({ pos: V(d.x, 0, -28.6), radius: 2.4, actions: { KeyE: { label: d.open ? `Enter ${d.name}` : d.name, fn: () => {
      if (!d.open) return ui.toast(`${d.name} opens in a later stage of the build.`);
      const need = ['law1', 'law2'].filter((k) => !state.keystones.has(k)).length;
      if (need) return ui.toast(`Locked. Earn the two Prologue keystones first (${2 - need} of 2).`, 'bad');
      ctx.goto(d.world);
    } } } });
  }

  // ── The south wall: double doors to the quay, and Act 2 ──
  const act2 = SHOP.every((k) => state.keystones.has(k));
  {
    const X = 3.5, Z = 11.6;
    const frame = [
      add({ x: X - 2, z: Z, top: 4, w: 0.6, h: 4, d: 0.8, color: 0x50606f }),
      add({ x: X + 2, z: Z, top: 4, w: 0.6, h: 4, d: 0.8, color: 0x50606f }),
      add({ x: X, z: Z, top: 4.6, w: 4.6, h: 0.6, d: 0.8, color: 0x50606f }),
    ];
    for (const f of frame) f.keepShadow = true;
    prop('DoorFrame').then((pr) => {
      if (!pr) return;
      for (const f of frame) f.mesh.visible = false;
      const m = new THREE.Mesh(pr.geometry, pr.material);
      m.position.set(X, 2.3, Z); m.rotation.y = Math.PI;
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4), new THREE.MeshBasicMaterial({ color: act2 ? 0xffd9a0 : 0x333a44, transparent: true, opacity: act2 ? 0.7 : 0.8 }));
    pane.position.set(X, 2, 11.75); pane.rotation.y = Math.PI;
    group.add(pane);
    ui.label('To the Ferry Terminal<br><small>Ch 9 · Foundations of the styles</small>', 'sign', V(X, 5.2, 11.2)).maxDist = 30;
    interactables.push({ pos: V(X, 0, 10.6), radius: 2.2, actions: { KeyE: { label: act2 ? 'Go out to the Ferry Terminal' : 'Doors to the quay', btn: act2 ? 'Go' : 'Look', fn: () => {
      if (act2) return ctx.goto('terminal', 'start', 'Out to the quay');
      return ui.dialog('Doors to the quay', ['A pair of doors you hadn\'t noticed before. They smell of the sea, which is a long way from here.', 'A card in the window says "Act 2. Opens when the Workshop is finished."']);
    } } } });
  }

  floor(hallFloor, solids);   // after everything that stands on it is in place
  floor(island, solids, { tile: 2 });

  const setLens = (on) => { for (const l of lensLabels) l.show = on; };
  setLens(state.lens);

  function update(dt, t) {
    blink(t);
    drift(t);
    flicker(t);
    // Gilly turns to face you when you come close, waves while you're new here, and gestures while talking.
    const gp = ctx.player.pos;
    const dx = gp.x - gilly.position.x, dz = gp.z - gilly.position.z;
    const close = Math.hypot(dx, dz) < 7;
    const want = close || talking ? Math.atan2(dx, dz) + Math.PI : -0.6 + Math.sin(t * 0.4) * 0.15;
    let dr = want - gilly.rotation.y;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    gilly.rotation.y += dr * Math.min(1, dt * 4);
    gillyActor.play(talking ? 'Talk' : close && state.keystones.size === 0 ? 'Wave' : 'Idle', 0.3);
    gillyActor.update(dt);
    // The safety gate opens slowly when you stand near it, and closes behind you.
    const p = ctx.player.pos;
    const near = Math.abs(p.x - 24) < 4.5 && Math.abs(p.z - 3) < 2;
    gateOpen = THREE.MathUtils.clamp(gateOpen + (near ? dt / 3 : -dt / 2), 0, 1);
    moveTo(gate, 24, 2.6 - 1.3 + gateOpen * 2.9, 3);
    if (ctx.player.on === fast) lastBridge = 'fast';
    if (ctx.player.on === sturdy) lastBridge = 'sturdy';
    const unlocked = state.keystones.has('law1') && state.keystones.has('law2');
    for (const p of openPortals) p.material.opacity = unlocked ? 0.55 + Math.sin(t * 3) * 0.15 : 0.15;
  }

  return {
    group, solids, interactables, update, setLens,
    title: 'The Old Data Centre',
    subtitle: 'Prologue · Chapter 1',
    greet,
    spawns: {
      start: { pos: V(0, 0, 4), facing: 0 },
      caverns: { pos: V(0, 0, -26), facing: Math.PI },
      observatory: { pos: V(-9, 0, -26), facing: Math.PI },
      bazaar: { pos: V(9, 0, -26), facing: Math.PI },
      terminal: { pos: V(3.5, 0, 8.6), facing: 0 },
    },
    dispose() { gillyLbl.el.remove(); },
  };
}
