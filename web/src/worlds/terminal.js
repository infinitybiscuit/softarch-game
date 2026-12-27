// THE FERRY TERMINAL: Chapter 9, Foundations. The start of Act 2.
// Out of the doors in the hub's south wall is a foggy quay with a Streamline
// Moderne terminal, where ferries leave for the company's offshore branches
// (one island for each architecture style, Chapters 10 to 18). Three keystones:
//   mudball      The old booking shed: six contraptions, all wired to each other.
//                Change the timetable and the kettle boils over. Three fixes go
//                round in a circle, so move things out one at a time instead.
//   distributed  Two models of the Town Tool Library: one building, or four over
//                water. Put both through the same tests, then match three islands
//                to the kind that suits them.
//   fallacies    Clive has hung eight cheerful promises about the network along the
//                pier. Send the mail boat, watch it come to grief at each one, and
//                fit the right piece of kit. The player is the expert here.
// Once all three are earned the fog lifts: the nine islands show on the horizon, the
// lane to the first is lit, and the shed has gone. The departures board sorts the
// styles into one building or many.
import * as THREE from 'three';
import { box, boxGeo, mat, glow } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halo, halos, floor, tex, LOW } from '../look.js';
import { flutter, horn } from '../audio.js';
import { dress, prop } from '../props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const css = (c) => '#' + new THREE.Color(c).getHexString(THREE.SRGBColorSpace);
const SEA_Y = -0.95;

// ── One: what's in the shed ──
const THINGS = {
  time: { name: 'Timetable', prop: 'Timetable', at: [-15.6, 8.5], counter: -14.6, look: 'The 9 o\'clock sailing. It has been the 9 o\'clock sailing since the board was put in. There are eleven cables coming out of the back.' },
  ticket: { name: 'Ticket machine', prop: 'TicketMachine', at: [-19.0, 8.7], counter: -11.4, look: 'It sells one kind of ticket. If you ask for a return, the lights dim.' },
  lamps: { name: 'Lamp board', prop: 'LampBoard', at: [-21.9, 10.5], look: 'Twelve switches. Four are for lamps. One is labelled "NOT THIS ONE". The rest are labelled "?".' },
  pay: { name: 'Payroll press', prop: 'PayPress', at: [-21.9, 13.7], look: 'It prints everybody\'s wages. It takes the date from the timetable, because the timetable was nearest.' },
  tannoy: { name: 'Tannoy', prop: 'Tannoy', at: [-19.0, 15.5], counter: -8.2, look: 'It reads out whatever the ticket machine is thinking.' },
  kettle: { name: 'Kettle', prop: 'KettleStove', at: [-15.6, 15.5], look: 'A kettle. It\'s wired to the timetable, so there\'s always tea before a sailing. It\'s also wired to payroll. Nobody knows why, and nobody dares touch it.' },
};
const THING_IDS = Object.keys(THINGS);
const MOVABLE = ['time', 'ticket', 'tannoy'];
const SHED = V(-18, 0, 12);

// ── Two: the library's four rooms, twice ──
const ROOMS = { cat: { name: 'Catalogue', color: 0x4fb0c8 }, loan: { name: 'Loans', color: 0xf0a030 }, rep: { name: 'Repairs', color: 0x6fae5a }, fee: { name: 'Fees', color: 0xd06a7a } };
const ONE = V(13, 0.5, 10.5), MANY = V(21, 0.5, 10.5);
const ONE_AT = { cat: [-0.52, -0.52], rep: [0.52, -0.52], loan: [-0.52, 0.52], fee: [0.52, 0.52] };
const MANY_AT = { cat: [-1.5, -1.7], rep: [2.0, -1.7], loan: [-1.5, 0.7], fee: [2.0, 0.7] };
const TESTS = {
  rush: { name: 'The Saturday rush', x: 12.2, one: 'Rush: 12 rooms to pay for', many: 'Rush: 6 rooms to pay for', len: 5.2 },
  feature: { name: 'A new feature', x: 15.2, one: 'New feature: whole building shut', many: 'New feature: only Fees shut', len: 4.2 },
  broken: { name: 'A breakdown', x: 18.8, one: 'Breakdown: everything stops', many: 'Breakdown: only Repairs stops', len: 4.2 },
  plain: { name: 'An ordinary Tuesday', x: 21.8, one: 'One loan: done in a moment', many: 'One loan: 4 crossings, 1 lost', len: 6.0 },
};
const TEST_IDS = Object.keys(TESTS);
const BRIEFS = [
  { name: 'Puffin Rock', want: 'one',
    text: ['Puffin Rock. Forty members. Two volunteers look after the computers, on Thursdays.', 'Every part of the library is about as busy as every other part, which is not very.'],
    wrong: 'Four buildings, four sets of patches and all that water in between, for two volunteers. On Thursdays. Nothing on Puffin Rock needs to grow by itself.',
    right: 'One building. Two people can keep it running and still have their Thursday.' },
  { name: 'Grand Sands', want: 'many',
    text: ['Grand Sands. A resort. On Saturdays Loans gets forty times its usual crowd. Nothing else does.', 'Loans has to stay open even when Repairs is down. They have people on call day and night.'],
    wrong: 'Forty whole libraries every Saturday, just to get forty Loans desks? And if Repairs falls over, it takes the lot with it. This is the one island where the parts really do need different things.',
    right: 'Loans can grow by itself and stay up by itself, and they\'ve got the people to look after the water.' },
  { name: 'Chapel Skerry', want: 'one',
    text: ['Chapel Skerry. Six staff. It\'s quiet all year. Loans and Fees must agree to the penny, straight away, every time.', 'The director has read an article about "going distributed", and is very excited.'],
    wrong: 'If Loans and Fees are on two sides of the water, there\'ll be moments when they don\'t agree. And nothing here needs to grow or fail by itself. An article isn\'t a requirement.',
    right: 'One building and one set of books, so Loans and Fees can\'t disagree. The director can keep the article.' },
];

// ── Three: Clive's eight promises, in the order the boat meets them ──
const PROMISES = [
  { id: 'reliable', sign: ['The post always', 'gets through.'], truth: 'The network is reliable', kit: 'Receipt book', does: 'no receipt? send it again',
    fail: 'It\'s sunk. Nobody at this end noticed. Nobody at that end knew there\'d been a boat.',
    hint: 'The boat went down here and nobody ever knew.',
    code: 'A call to the next room can\'t get lost. A call over water can. So every one of them needs a time limit, a retry, and a plan for when no answer ever comes. And the retry mustn\'t lend the same ladder twice.' },
  { id: 'latency', sign: ['It\'s only next door.', 'Ask as often as', 'you like.'], truth: 'Latency is zero', kit: 'Big envelope', does: 'ask everything in one trip',
    fail: 'It isn\'t broken. It\'s on its twelfth trip. They sent one question at a time, and the borrower\'s gone home.',
    hint: 'It keeps going there and back with one small question at a time.',
    code: 'Here\'s what catches developers out. In the code, a call over the network can look just like a call to the next function. One line each. One takes nanoseconds, the other takes milliseconds, and somebody will put it in a loop.' },
  { id: 'bandwidth', sign: ['Send them everything.', 'They can pick out', 'what they need.'], truth: 'Bandwidth is infinite', kit: 'Pair of scissors', does: 'send only the part they asked for',
    fail: 'Look how low she\'s sitting. They asked for one phone number. We sent the whole member file, with photographs.',
    hint: 'She\'s carrying far more than anybody asked for.',
    code: 'The book calls this stamp coupling: passing a whole record when the other side needs one field. In one program it costs nothing. Across a network, at a thousand calls a second, it fills the link.' },
  { id: 'secure', sign: ['It\'s our own water.', 'Nobody would.'], truth: 'The network is secure', kit: 'Padlock and pass', does: 'sealed, and everyone shows a pass',
    fail: 'That other boat isn\'t one of ours. They\'ve been reading the post. They were very polite about it.',
    hint: 'A stranger can pull up alongside and read the lot.',
    code: 'One building has one front door to guard. Split it into nine services and every one of them has a door, on a network. Each has to check who\'s asking, even when it looks like a colleague.' },
  { id: 'topology', sign: ['The islands aren\'t', 'going anywhere.'], truth: 'The topology never changes', kit: 'Harbour register', does: 'look the address up each time',
    fail: 'They renumbered the jetties on Tuesday. Our address is painted on the side of the boat.',
    hint: 'The jetty moved, and the boat is still going to the old one.',
    code: 'You know not to hard-code an IP address. Developers do it with web addresses in the code. Look services up by name while the system runs, and let the address change.' },
  { id: 'admin', sign: ['Just ask the person', 'in charge.'], truth: 'There is only one administrator', kit: 'Contact list', does: 'who runs what, and how to reach them',
    fail: 'The harbour gate\'s shut. I\'ve found five people in charge of it. Each of them says it\'s one of the others.',
    hint: 'Nobody here knows whose gate it is.',
    code: 'One small release can need another team\'s firewall rule, a third team\'s certificate and a fourth team\'s change window. Architects need to know who all those people are before the night of the release.' },
  { id: 'cost', sign: ['Boats are free.', 'We already have', 'the sea.'], truth: 'Transport cost is zero', kit: 'Fuel ledger', does: 'every crossing has a price',
    fail: 'Out of fuel. Nobody budgeted for any. They\'d already got the water, you see.',
    hint: 'She\'s stopped because nobody paid for the crossing.',
    code: 'This one isn\'t about time, it\'s about money. Gateways, load balancers, traffic between zones, and the work of turning data into text and back again. The same program in one building pays for none of it.' },
  { id: 'same', sign: ['A rope', 'is a rope.'], truth: 'The network is homogeneous', kit: 'Box of adaptors', does: 'fits every make of cleat',
    fail: 'So close. But their cleats are a different make, and our rope won\'t hold.',
    hint: 'What we send doesn\'t fit what they\'ve got.',
    code: 'You\'ve watched two vendors\' kit refuse to talk over a standard they both support. Services do that too: different languages, different libraries, different ideas of what a date looks like. Agree the format, and test it.' },
];
const KIT_ORDER = [4, 1, 6, 3, 0, 7, 2, 5];   // how they're laid out on the bench
const postAt = (i) => [i % 2 ? 4.0 : -4.0, -11.4 - Math.floor(i / 2) * 4.2];
const buoyAt = (i) => V(i % 2 ? 2.4 : -2.4, SEA_Y, -40 - i * 4);
const BOAT0 = V(0, SEA_Y, -36.5), BOAT1 = V(-2, SEA_Y, -74);

export function build(ctx) {
  const { ui, state, save, player } = ctx;
  const group = new THREE.Group();
  const solids = [];
  const interactables = [];
  const lensLabels = [];
  const add = (o) => { const s = box(group, o); solids.push(s); return s; };
  const f = state.flags;
  f.tMud ||= 0;        // 0 new, 1 asked to change the time, 2 kettle boiling, 3 lamps out, 4 back where we began, 5 moving things out, 6 change it at the counter, 7 done
  f.tMoved ||= [];     // which things have been moved to a counter
  f.tDist ||= 0;       // 0 new, 1 testing, 2 matching islands, 3 done
  f.tTests ||= [];
  f.tBrief ||= 0;      // how many islands are matched
  f.tNet ||= 0;        // 0 new, 1 met the captain, 2 first boat sunk, fitting kit, 3 across
  f.tFit ||= [];       // promises that have been dealt with
  const has = (k) => state.keystones.has(k);
  const done = ['mudball', 'distributed', 'fallacies'].every(has);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), at = V(0, 0, 0), sc = V(1, 1, 1);
  const act2 = (name) => prop(name, 'act2');
  const place = (name, x, y, z, rotY = 0) => act2(name).then((p) => {
    if (!p) return null;
    const m = new THREE.Mesh(p.geometry, p.material);
    m.position.set(x, y, z); m.rotation.y = rotY;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  });
  // A mesh that starts as a plain box and becomes the prop when it arrives.
  const model = (name, w, h, d, color) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), mat(color));
    m.castShadow = true; m.receiveShadow = true;
    dress(m, name, 'act2');
    group.add(m);
    return m;
  };
  const many = (name, spots, geo, color) => {   // the same prop many times, in one draw call
    const m = new THREE.InstancedMesh(geo, mat(color), spots.length);
    spots.forEach(([x, y, z, r], i) => m.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromEuler(e3.set(0, r || 0, 0)), sc.set(1, 1, 1))));
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    dress(m, name, 'act2');
    group.add(m);
    return m;
  };
  const block = (x, z, w, d, h) => { const s = add({ x, z, top: h, w, h, d }); s.mesh.visible = false; s.keepShadow = true; return s; };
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

  // ── Atmosphere: thick fog before dawn, then a clear morning ──
  atmosphere(ctx, group, done ? {
    sky: [0x3f74a8, 0xe6cdb0, 0x3c6070],
    clouds: 0.85,
    fog: [70, 290],
    hemi: [0xcfe2f4, 0x6a6458, 0.55],
    sun: { color: 0xffdcaa, intensity: 3.4, pos: [26, 24, 18], shadow: 34 },
    rim: { color: 0xffc890, intensity: 0.7, pos: [14, 10, -30] },
    lamps: [{ color: 0xffe0b0, pos: [20, 8, -20], w: 16, h: 5 }],
    envIntensity: 0.75,
  } : {
    sky: [0x46545c, 0x7d8a8c, 0x2c383d],
    clouds: 0.8,
    fog: [12, 74],
    hemi: [0xc4d4da, 0x4a4c48, 0.5],
    sun: { color: 0xe4e8e0, intensity: 1.1, pos: [16, 30, 14], shadow: 34, soft: 5, glow: 0.25 },
    rim: { color: 0xb4bcbc, intensity: 0.35, pos: [-14, 10, -30] },
    lamps: [{ color: 0xffe6b8, pos: [0, 5, 14], w: 12, h: 3 }],
    envIntensity: 0.9,
  });
  const drift = dust(group, { count: done ? 40 : 150, box: [54, 5, 64], centre: [0, 2, -4], color: done ? 0xffe8c8 : 0xdce8ea, size: done ? 0.06 : 0.16 });

  // ── Quay, pier and sea ──
  const quay = add({ x: 0, z: 9.5, top: 0, w: 52, h: 4, d: 33, color: 0x8a8f8c });      // x -26..26, z -7..26
  const pier = add({ x: 0, z: -20.5, top: 0, w: 10, h: 1.2, d: 27, color: 0x7a6a54 });   // z -34..-7
  const PARAPET = [[-25.9, 9.5, 0.2, 33], [25.9, 9.5, 0.2, 33], [-15.5, -6.9, 21, 0.2], [15.5, -6.9, 21, 0.2], [-4.9, -20.5, 0.2, 27], [4.9, -20.5, 0.2, 27], [0, -33.9, 10, 0.2]];
  for (const [x, z, w, d] of PARAPET) {
    add({ x, z, top: 0.8, w, h: 0.8, d, color: 0xe8decb });
    const cap = new THREE.Mesh(boxGeo(w + 0.12, 0.08, d + 0.12), mat(0xd8684a));
    cap.position.set(x, 0.84, z);
    group.add(cap);
  }
  add({ x: 0, z: 26.2, top: 3.4, w: 52.4, h: 3.4, d: 0.4, color: 0xe8decb });
  for (const [y, c] of [[2.5, 0xd8684a], [2.75, 0x2f6a6c], [3.0, 0xd8684a]]) {
    const stripe = new THREE.Mesh(boxGeo(52, 0.1, 0.06), mat(c));
    stripe.position.set(0, y, 25.98);
    group.add(stripe);
  }
  const ripples = canvasTex(256, 256, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    let s = 7;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 130; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(20,50,60,0.10)' : 'rgba(20,50,60,0.05)';
      g.lineWidth = 1 + r() * 3;
      const x = r() * 256, y = r() * 256, w = 20 + r() * 50;
      for (const ox of [0, -256]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + w / 2, y - 5 - r() * 4, x + ox + w, y); g.stroke(); }
    }
  });
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.repeat.set(70, 70);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(560, 560).rotateX(-Math.PI / 2), LOW
    ? new THREE.MeshStandardMaterial({ map: ripples, color: done ? 0x3f7f92 : 0x3a5158, roughness: 0.6, metalness: 0.05 })
    : new THREE.MeshStandardMaterial({ normalMap: tex('ripples_n', { size: 7 }), normalScale: new THREE.Vector2(0.55, 0.55), color: done ? 0x16404c : 0x1b2a2e, roughness: 0.13, metalness: 0.0 }));
  if (!LOW) { const uv = sea.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 560, uv.getY(i) * 560); }
  sea.position.y = SEA_Y;
  sea.receiveShadow = true;
  group.add(sea);

  {   // a compass rose set into the paving
    const map = canvasTex(512, 512, (g) => {
      g.translate(256, 256);
      for (const [r, c] of [[250, '#2f6a6c'], [236, '#e8decb'], [222, '#d8684a'], [214, '#e8decb'], [120, '#2f6a6c'], [112, '#e8decb']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
      for (let i = 0; i < 16; i++) {
        const len = i % 4 === 0 ? 205 : i % 2 === 0 ? 150 : 100, w = i % 4 === 0 ? 34 : 22;
        for (const s of [-1, 1]) { g.fillStyle = s < 0 ? '#22344a' : i % 4 ? '#5f8f90' : '#d8684a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * w, -w * 1.3); g.lineTo(0, -len); g.fill(); }
        g.rotate(Math.PI / 8);
      }
    });
    const rose = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    rose.position.set(0, 0.012, 10.5); rose.receiveShadow = true;
    group.add(rose);
  }

  // ── The terminal itself ──
  // What you can make out through the long windows: a lit hall, pendant lamps, a
  // back wall with posters, and the tops of people and benches.
  const inside = canvasTex(1024, 160, (g) => {
    const wall = g.createLinearGradient(0, 0, 0, 160);
    for (const [k, c] of [[0, '#6b4a26'], [0.10, '#c08a48'], [0.45, '#f0c17a'], [0.78, '#a87840'], [1, '#3c2817']]) wall.addColorStop(k, c);
    g.fillStyle = wall; g.fillRect(0, 0, 1024, 160);
    let s = 11;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 9; i++) {
      const x = 30 + i * 116 + r() * 30;
      g.fillStyle = ['#7a3a2a', '#2f5a5c', '#d9c8a0'][i % 3]; g.globalAlpha = 0.55;
      if (i % 2) g.fillRect(x, 52, 34, 46); else { g.fillStyle = '#4a3018'; g.fillRect(x, 44, 46, 116); }
      g.globalAlpha = 1;
    }
    g.filter = 'blur(2px)';
    for (let i = 0; i < 26; i++) {   // people waiting, and seat backs
      const x = r() * 1024, h = 40 + r() * 34, w = 13 + r() * 7;
      g.fillStyle = `rgba(${40 + r() * 40},${26 + r() * 26},${18 + r() * 20},0.85)`;
      if (r() < 0.55) { g.beginPath(); g.arc(x, 160 - h, w * 0.36, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - w / 2, 160 - h + w * 0.4, w, h, w * 0.4); g.fill(); } else g.fillRect(x, 134, 40, 26);
    }
    for (let i = 0; i < 12; i++) {
      const x = 44 + i * 86, l = g.createRadialGradient(x, 26, 0, x, 26, 46);
      l.addColorStop(0, 'rgba(255,246,214,1)'); l.addColorStop(0.16, 'rgba(255,226,160,0.8)'); l.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = l; g.fillRect(x - 46, 0, 92, 72);
    }
  });
  inside.wrapS = THREE.RepeatWrapping;
  const warm = LOW ? new THREE.MeshBasicMaterial({ color: done ? 0xfff0cc : 0xffcf8a })
    : new THREE.MeshStandardMaterial({ color: 0x0c1114, roughness: 0.06, metalness: 0, emissive: 0xffffff, emissiveMap: inside, emissiveIntensity: done ? 0.42 : 1.15 });   // glass in front of a lit room
  for (const s of [-1, 1]) {
    place('TerminalWing', s * 10.5, 0, -3, s < 0 ? 0 : Math.PI);
    block(s * 8.6, -3, 9.2, 8, 4.6);
    block(s * 14.7, -3, 3.0, 6, 4.6);
    // Lights on inside, behind the long ribbon of windows.
    const lit = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(9, 1.36, 7.86), warm);
    strip.position.set(2, 2.22, 0);
    const curve = new THREE.Mesh(new THREE.CylinderGeometry(3.93, 3.93, 1.36, 28, 1, true, Math.PI, Math.PI), warm);
    curve.position.set(-2.5, 2.22, 0);
    lit.add(strip, curve);
    lit.position.set(s * 10.5, 0, -3); lit.rotation.y = s < 0 ? 0 : Math.PI;
    group.add(lit);
  }
  place('TerminalBridge', 0, 0, -3);
  const slab = block(0, -3, 8, 8.8, 0.5);
  slab.mesh.position.y = 4.85; slab.box.min.y = 4.6; slab.box.max.y = 5.1;
  for (const x of [-3.6, 3.6]) for (const z of [-6.9, 0.9]) block(x, z, 0.4, 0.4, 4.6);
  const neon = (text, w, h, x, y, z, vertical = false) => {
    const map = canvasTex(vertical ? 128 : 1024, vertical ? 640 : 128, (g) => {
      g.fillStyle = '#22344a'; g.fillRect(0, 0, 1024, 640);
      g.fillStyle = done ? '#ffe9b8' : '#ffd08a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 84px "Gill Sans", "Century Gothic", Futura, Helvetica, sans-serif';
      if (vertical) [...text].forEach((c, i) => g.fillText(c, 64, 50 + i * (540 / (text.length - 1))));
      else g.fillText([...text].join('\u200a\u2009'), 512, 68, 980);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
    m.position.set(x, y, z);
    group.add(m);
  };
  neon('FERRY TERMINAL', 6.6, 0.82, 0, 5.55, 1.5);
  neon('OFFSHORE', 0.74, 3.5, 0, 9.95, -1.8, true);
  // Departures, hanging under the slab.
  {
    const map = canvasTex(1024, 270, (g) => {
      g.fillStyle = '#161c21'; g.fillRect(0, 0, 1024, 270);
      g.fillStyle = '#f4d35e'; g.font = '700 30px ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'middle';
      if (!done) {
        g.fillText('DEPARTURES', 40, 40);
        g.fillStyle = '#f3ead8';
        ['09:00   ALL BRANCHES         FOG', '09:00   ALL BRANCHES         STILL FOG', '09:00   REGIONAL MANAGER     DELAYED BY CHOICE'].forEach((l, i) => g.fillText(l, 40, 104 + i * 54));
      } else {
        g.fillText('ONE BUILDING', 40, 34); g.fillText('MANY, OVER WATER', 520, 34);
        g.fillStyle = '#f3ead8'; g.font = '600 27px ui-monospace, Menlo, Consolas, monospace';
        ['10  Layered', '11  Modular monolith', '12  Pipeline', '13  Microkernel'].forEach((l, i) => g.fillText(l, 40, 82 + i * 40));
        ['14  Service-based', '15  Event-driven', '16  Space-based', '17  Orchestration-driven', '18  Microservices'].forEach((l, i) => g.fillText(l, 520, 82 + i * 40));
      }
    });
    const b = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.74, 0.16), mat(0x161c21));
    b.position.set(0, 3.7, 0.9);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 1.66), new THREE.MeshBasicMaterial({ map }));
    face.position.set(0, 3.7, 0.99);
    group.add(b, face);
    if (done) interactables.push({ pos: V(0, 0, 2.4), radius: 2.0, actions: { KeyE: { label: 'Read the departures board', btn: 'Read', fn: act(() => ui.dialog('Departures', [
      'One building: Layered, Modular monolith, Pipeline and Microkernel. Each is deployed as one unit. The water isn\'t your problem.',
      'Many, over water: Service-based, Event-driven, Space-based, Orchestration-driven and Microservices. Each is several units, and all eight of Clive\'s promises apply.',
      'Somebody has added a line in chalk: "Nobody ever chooses the shed."',
    ])) } } });
  }

  // ── Lamps, seats, bollards ──
  const lampSpots = [[-6, 0, 18], [6, 0, 18], [-9.5, 0, 6.5], [7.5, 0, 6], [-24, 0, 21], [24.6, 0, 19], [-4.3, 0, -9], [4.3, 0, -26.5], [-4.3, 0, -32], [4.3, 0, -32]];
  many('QuayLamp', lampSpots, new THREE.BoxGeometry(0.15, 3.4, 0.15).translate(0, 1.7, 0), 0xf3ead8);
  for (const [x, , z] of lampSpots) block(x, z, 0.4, 0.4, 3.4);
  group.add(halos(lampSpots.flatMap(([x, , z]) => [x, 3.45, z]), lampSpots.flatMap(() => (done ? [0.25, 0.2, 0.12] : [0.9, 0.7, 0.42])), done ? 1.2 : 3.6));
  const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(2.6, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffdca0, transparent: true, opacity: done ? 0 : 0.07, depthWrite: false }), lampSpots.length);
  lampSpots.forEach(([x, , z], i) => pools.setMatrixAt(i, m4.makeTranslation(x, 0.02, z)));
  if (!done && LOW) group.add(pools);
  // Real light from the lamps nearest the action, so wet stone shines under them. They're
  // here from the start and never change in number, so no shader is rebuilt mid-game.
  if (!done && !LOW) for (const [x, , z] of [0, 1, 2, 3, 6].map((i) => lampSpots[i])) {
    const l = new THREE.PointLight(0xffc070, 34, 13, 2);
    l.position.set(x, 3.25, z);
    group.add(l);
  }
  const seats = [[-6, 0, 21.5, 0], [6, 0, 21.5, 0], [-9.5, 0, 24.6, Math.PI], [9.5, 0, 24.6, Math.PI]];
  many('QuaySeat', seats, new THREE.BoxGeometry(3, 0.5, 0.8).translate(0, 0.25, 0), 0xc9a878);
  for (const [x, , z] of seats) block(x, z, 3, 0.8, 0.5);
  const bollards = [[-25, 0, 4], [-25, 0, 23.5], [25, 0, 4], [25, 0, 23.5], [-4.3, 0, -16.5], [-4.3, 0, -27.8]];
  many('Bollard', bollards, new THREE.CylinderGeometry(0.3, 0.3, 0.6).translate(0, 0.3, 0), 0x22344a);

  // ── The lift home ──
  {
    const frame = new THREE.Mesh(boxGeo(2.4, 2.9, 0.3), mat(0x2f6a6c, { vertexColors: true }));
    frame.position.set(0, 1.45, 25.9);
    group.add(frame);
    for (const dx of [-0.46, 0.46]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.3, 0.06), mat(0xb8bcc0, { metalness: 0.7, roughness: 0.35 }));
      d.position.set(dx, 1.17, 25.72);
      group.add(d);
    }
    ui.label('Back to the Old Data Centre', 'sign', V(0, 3.2, 25.4)).maxDist = 13;
    interactables.push({ pos: V(0, 0, 24.7), radius: 1.6, actions: { KeyE: { label: 'Go back to the Old Data Centre', btn: 'Go', fn: () => ctx.goto('hub', 'terminal') } } });
  }

  // ── Plaques: the other kind of architecture ──
  const plaque = (title, x, z, lines) => {
    const s = add({ x, z, top: 1.2, w: 0.6, h: 1.2, d: 0.5, color: 0x8a6a42 });
    dress(s.mesh, 'Lectern');
    ui.label(title, 'sign', V(x, 1.8, z)).maxDist = 9;
    interactables.push({ pos: V(x, 0, z + 1), radius: 1.5, actions: { KeyE: { label: `Read the plaque: ${title}`, btn: 'Read', fn: act(() => ui.dialog(title, lines)) } } });
  };
  plaque('Streamline Moderne, 1930s', 5.4, 5.4, [
    'This terminal is built like the ships it serves: long level lines, rounded corners, speed stripes, porthole-round ends and a deck rail round the roof. The style came late in Art Deco, when designers borrowed the look of liners, trains and aircraft.',
    'It came out of the Depression too, so the ornament went and smooth, plain surfaces stayed. What\'s left says one clear thing, and every part says it.',
    'That is what a style is, in buildings or in software. Name it, and people already know roughly how the whole thing is laid out, what it\'s good at, and what it will cost.',
  ]);

  // ── The people ──
  const npcs = {};
  function npc(key, id, look, name, title, x, z, face) {
    const a = actor(id, look);
    a.group.position.set(x, 0, z);
    a.group.rotation.y = face;
    group.add(a.group);
    const lbl = ui.label(title, 'sign', V(x, 2.5, z));
    lbl.maxDist = 17;
    npcs[key] = { a, name, lbl, face, wants: () => false };
    return npcs[key];
  }
  const tully = npc('tully', 'shedkeeper', { body: 0xe0b02c, skin: 0xe0ab88, beard: 0x9a8a78 }, 'Tully', 'Tully, shed keeper', -13.0, 11.4, -Math.PI / 2);
  const clive = npc('clive', 'manager', { body: 0x3d4a5c, skin: 0xeab898 }, 'Clive', 'Clive, Regional Manager', 17, 15.4, Math.PI);
  const captain = npc('captain', 'captain', { body: 0x22344a, skin: 0x8a5a3e, hat: 0xf3ead8 }, 'Captain Maro', 'Captain Maro', 1.9, -30.6, Math.PI);

  // ════════════════════════════════════════════
  // One: the booking shed
  // ════════════════════════════════════════════
  const counters = [...MOVABLE.map((id) => [THINGS[id].counter, id]), ...(done ? [[8.2, 'lamps'], [11.4, 'pay']] : [])];
  const CZ = 2.3;
  for (const [x, id] of counters) {
    const s = add({ x, z: CZ, top: 0.95, w: 2.4, h: 0.95, d: 0.9, color: 0xf3ead8 });
    s.mesh.visible = false; s.keepShadow = true;
    place('Counter', x, 0, CZ);
    THINGS[id].lbl = ui.label(`${THINGS[id].name} counter`, 'sign', V(x, f.tMoved.includes(id) || done ? 3.0 : 1.7, CZ));
    THINGS[id].lbl.maxDist = 15;
  }
  const things = {};
  let carryThing = null;
  THING_IDS.forEach((id) => {
    const T = THINGS[id];
    const m = model(T.prop, 1.1, 1.3, 0.7, 0x8c979e);
    const [x, z] = T.at;
    const stop = add({ x, z, top: 1.3, w: 1.1, h: 1.3, d: 0.9 });
    stop.mesh.visible = false;
    const lbl = ui.label(T.name, 'sign', V(x, 2.0, z));
    lbl.maxDist = 11;
    things[id] = { id, m, stop, lbl, shake: 0 };
  });
  const atCounter = (id) => f.tMoved.includes(id) || (done && id !== 'kettle');
  function setThings() {
    for (const id of THING_IDS) {
      const T = THINGS[id], o = things[id];
      if (o === carryThing) { o.stop.solid = false; o.lbl.show = false; continue; }
      const c = atCounter(id);
      o.lbl.show = !c;
      o.stop.solid = !c;
      o.m.scale.setScalar(1);
      if (c) { const cx = counters.find((k) => k[1] === id)[0]; o.m.position.set(cx, 0.95, CZ); o.m.rotation.set(0, 0, 0); } else {
        const [x, z] = T.at;
        o.m.position.set(x, 0, z);
        o.m.rotation.set(0, Math.atan2(-16.8 - x, 12 - z), 0);
      }
    }
  }
  // Every pair of things in the shed has a cable between them.
  const cableMat = [0x2b2f33, 0x5a3a2a, 0x3a4a52].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const hotMat = glow(0xff8a3d, 1.8);
  const cables = [];
  if (!done) THING_IDS.forEach((a, i) => THING_IDS.slice(i + 1).forEach((b, j) => {
    const n = cables.length, [ax, az] = THINGS[a].at, [bx, bz] = THINGS[b].at;
    const A = V(ax + (j - 2) * 0.1, 1.2, az), B = V(bx, 1.1 + (i % 3) * 0.12, bz + (j - 1) * 0.1);
    const mid = A.clone().lerp(B, 0.5).add(V(Math.sin(n * 5) * 0.8, 0.9 + (n % 4) * 0.55, Math.cos(n * 3) * 0.8));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([A, mid, B]), 18, 0.035 + (n % 3) * 0.012, 5), cableMat[n % 3]);
    group.add(m);
    cables.push({ a, b, m, cold: cableMat[n % 3], hot: 0 });
  }));
  const cablesLeft = () => cables.filter((c) => c.m.visible).length;
  const shedLbl = ui.label('', 'lens', V(-18, 3.6, 12));
  shedLbl.maxDist = 30;
  lensLabels.push(shedLbl);
  function setCables() {
    for (const c of cables) c.m.visible = ![c.a, c.b].some((id) => f.tMoved.includes(id) || carryThing?.id === id);
    shedLbl.set(`<span class="bad">No structure: ${cablesLeft()} cables, ${THING_IDS.length - f.tMoved.length} things</span><br>Any change can reach all of them`);
  }
  // A change runs out along every cable, and one thing at the far end goes wrong.
  async function ripple(from, victim) {
    for (const c of cables) if (c.m.visible && (c.a === from || c.b === from)) { c.m.material = hotMat; c.hot = 1.4; }
    flutter();
    await wait(450);
    for (const id of THING_IDS) if (!f.tMoved.includes(id)) things[id].shake = id === victim ? 1.6 : 0.6;
    await wait(750);
  }
  const shedLight = halo(0xffc070, 5, 0.55);
  shedLight.position.set(-18, 3.2, 12);
  const steam = [0, 1, 2].map(() => { const h = halo(0xe8f0f0, 0.8, 0); group.add(h); return h; });
  if (!done) {
    group.add(shedLight);
    place('BookingShed', SHED.x, 0, SHED.z);
    block(-23.4, 12, 0.5, 10, 3.6);
    block(-20.9, 17.1, 5, 0.4, 3.0);
    block(-20.9, 6.9, 5, 0.4, 3.0);
    ui.label('The old booking shed', 'sign', V(-18, 5.4, 12)).maxDist = 40;
  }
  plaque(done ? 'Where the shed was' : 'Not quite Deconstructivism', -11.6, 16.6, done ? [
    'The old booking shed stood here. It was taken down one piece at a time, with the harbour open throughout.',
    'The kettle has been left as a memorial. Nobody dared touch it.',
  ] : [
    'Tilted walls, clashing angles, roofs that never meet. It looks like Deconstructivism, the style of the late 1980s that pulls a building\'s expected shape apart on purpose.',
    'But a real Deconstructivist building is planned to the millimetre. Every odd angle is a decision, and there\'s a drawing for it.',
    'This one just happened. Each wall was put up in a hurry to stop the last one falling over. There are no drawings.',
  ]);
  if (done) {   // a small lawn, a rope and a kettle
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(4.6, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6f9a5a, roughness: 1 }));
    lawn.position.set(SHED.x, 0.02, SHED.z); lawn.receiveShadow = true;
    group.add(lawn);
    THINGS.kettle.at = [SHED.x, SHED.z];
    for (const [dx, dz] of [[-3, -2.4], [3, -2.4], [-3, 2.4], [3, 2.4]]) prop('PlantGreen').then((p) => {
      if (!p) return;
      const m = new THREE.Mesh(p.geometry, p.material);
      m.position.set(SHED.x + dx, 0.55, SHED.z + dz); m.castShadow = true;
      group.add(m);
    });
    things.kettle.stop.mesh.position.set(SHED.x, 0.65, SHED.z);
    things.kettle.stop.box.min.set(SHED.x - 0.55, 0, SHED.z - 0.45); things.kettle.stop.box.max.set(SHED.x + 0.55, 1.3, SHED.z + 0.45);
  }
  const THING_DO = {
    // The three fixes that go round in a circle.
    time: async () => {
      f.tMud = 2;
      await ripple('time', 'kettle');
      save();
      ui.toast('09:15. And the kettle has started screaming.', 'bad', 4500);
    },
    kettle: async () => {
      f.tMud = 3;
      await ripple('kettle', 'lamps');
      save();
      ui.toast('The kettle stops. So do the lights.', 'bad', 4500);
    },
    lamps: async () => {
      f.tMud = 4;
      await ripple('lamps', 'time');
      save();
      ui.toast('The lights are back. The timetable says 09:00 again.', 'bad', 5000);
      await wait(500);
      await ui.dialog('Tully', ['Lights are on. Kettle\'s quiet.', '…', 'Timetable\'s back to 9 o\'clock.', 'That\'ll be right. That\'s normally about when I go home.']);
    },
  };
  const fixNow = () => ({ 1: 'time', 2: 'kettle', 3: 'lamps' })[f.tMud];
  const FIX = { time: ['Move the 9 o\'clock sailing to 9:15', 'Change'], kettle: ['Pull the plug on the kettle', 'Fix'], lamps: ['Reset the lamp board', 'Fix'] };
  for (const id of THING_IDS) {
    const o = things[id];
    interactables.push({
      pos: V(THINGS[id].at[0], 0, THINGS[id].at[1]), radius: 1.9, get enabled() { return !atCounter(id) && !carryThing; },
      actions: { KeyE: {
        label: () => (fixNow() === id ? FIX[id][0] : f.tMud === 5 && MOVABLE.includes(id) ? `Unplug the ${THINGS[id].name.toLowerCase()} and carry it out` : `Look at the ${THINGS[id].name.toLowerCase()}`),
        btn: () => (fixNow() === id ? FIX[id][1] : f.tMud === 5 && MOVABLE.includes(id) ? 'Carry' : 'Look'),
        fn: act(async () => {
          if (fixNow() === id) return THING_DO[id]();
          if (f.tMud === 5 && MOVABLE.includes(id)) {
            carryThing = o;
            setThings(); setCables();
            things.kettle.shake = 0.5;
            flutter();
            ui.toast(`Cables cut. Take it to its own counter, along the front of the terminal.`, '', 4500);
            return;
          }
          if (f.tMud === 5 && id === 'kettle') return ui.dialog('Tully', ['Not the kettle.', '…', 'Not first.']);
          return ui.dialog(THINGS[id].name, [done && id === 'kettle' ? 'The kettle, on its own at last. It isn\'t wired to anything. It still boils at twenty to nine.' : THINGS[id].look]);
        }),
      } },
    });
  }
  for (const id of MOVABLE) {
    interactables.push({
      pos: V(THINGS[id].counter, 0, CZ + 1), radius: 1.9, get enabled() { return !!carryThing || (atCounter(id) && id === 'time' && f.tMud === 6); },
      actions: { KeyE: {
        label: () => (carryThing ? `Put it on the ${THINGS[id].name.toLowerCase()} counter` : 'Move the 9 o\'clock sailing to 9:15'),
        btn: () => (carryThing ? 'Put' : 'Change'),
        fn: act(async () => {
          if (!carryThing) return lastChange();
          if (carryThing.id !== id) return ui.toast(`This counter is for the ${THINGS[id].name.toLowerCase()}. One counter, one job.`, 'bad');
          carryThing = null;
          f.tMoved.push(id); save();
          THINGS[id].lbl.pos.y = 3.0;
          setThings(); setCables();
          const n = f.tMoved.length;
          if (n === 1) await ui.dialog('Tully', ['It\'s got one job, and one way to ask it to do it. You go up to the counter and you ask.', `And that's ${15 - cablesLeft()} cables gone. The harbour's still open, too. I thought we'd have to shut.`]);
          else if (n === 2) ui.toast(`${cablesLeft()} cables left in the shed. It was 15.`, 'good', 4000);
          else {
            f.tMud = 6; save();
            await ui.dialog('Tully', ['Three things out. Three left in there with three cables between them. That\'s still a shed. But it\'s a small shed.', 'Go on, then. Try that sailing again. 9:15. I\'ll put my hand on the kettle.']);
          }
        }),
      } },
    });
  }
  async function lastChange() {
    things.time.shake = 0.6;
    await wait(700);
    f.tMud = 7; save();
    await ui.dialog('Tully', ['9:15.', '…', '…', 'Nothing else happened.', 'I don\'t know what to do with my hands.']);
    await ui.dialog('Gilly, over the radio', [
      'What Tully had in there is known in the trade as a big ball of mud. It\'s what you get when a system has no style at all: anything can reach anything, so any change can break anything.',
      'Nobody designs one. Every cable in there was a sensible quick fix on the day. It\'s the server in the corner with the sticky note that says "do not reboot".',
      'You didn\'t patch it, and you didn\'t knock it all down and start again. You gave one thing at a time a clear edge, and checked it, and kept the harbour open.',
    ]);
    ctx.spawnKeystone('mudball', KS.mudball);
  }
  const KS = { mudball: V(-11.4, 1.4, 5.6), distributed: V(17, 1.4, 19.6), fallacies: V(0, 1.4, -27.6) };

  const talkTully = async () => {
    if (done) return ui.dialog('Tully', ['Payroll and the lamps came out the week after. One at a time.', 'I\'ve got a counter now. People come up to it. They say what they want, and then I do that.', '…', 'I still check the kettle.']);
    if (f.tMud === 0) {
      await ui.dialog('Tully, shed keeper', [
        'Tully. I look after the booking shed. "Look after" is strong. I\'m in it a lot.',
        'It started as a timetable. Then somebody wanted tickets. Then a tannoy. Everything got wired to whatever was closest. You know how it is.',
        'One little job for you. The 9 o\'clock sailing wants to be quarter past. Just change the timetable. It\'s one number.',
        '…',
        'I\'ll stand out here.',
      ]);
      f.tMud = 1; return save();
    }
    if (f.tMud < 4) return ui.dialog('Tully', [{ 1: 'The timetable\'s on the right as you go in. It\'s one number. What could happen.', 2: 'That\'s the kettle. It comes on before a sailing, and you\'ve moved the sailing. Just pull the plug.', 3: 'Kettle and lights are on the same fuse. Course they are. Reset the lamp board, at the back.' }[f.tMud]]);
    if (f.tMud === 4) {
      const pick = await ui.dialog('Tully', ['So we fixed three things and we\'re back where we started. I\'ve had whole years like this. What do you want to do?'], [
        'Go round again, a bit faster, and add a cable from the lamps to the timetable',
        'Shut the harbour, knock the shed down and build a perfect new one',
        'Take one thing out at a time and give it its own counter, with the harbour still open',
      ]);
      if (pick === 0) return ui.dialog('Tully', ['Sixteen cables. That\'s how we got to fifteen.', 'I\'m not saying no. I never have. That\'s sort of the problem.']);
      if (pick === 1) return ui.dialog('Tully', ['They tried that in \'09. Shut for a year. The new shed didn\'t have the thing where payroll knows about bank holidays, because nobody knew the old one did that.', 'So they opened the old one up again. That\'s the new one there. We hang coats on it.']);
      f.tMud = 5; save();
      return ui.dialog('Tully', ['One at a time. Huh.', 'There are three empty counters along the front of the terminal. Architect put them in. We always thought they were for leaning on.', 'Timetable, tickets, tannoy. Not the kettle.']);
    }
    if (f.tMud === 5) return ui.dialog('Tully', [carryThing ? 'Mind the step. There isn\'t one, but there used to be.' : `Still to come out: ${MOVABLE.filter((k) => !f.tMoved.includes(k)).map((k) => `the ${THINGS[k].name.toLowerCase()}`).join(' and ')}. Pull the cables off and take it over to its counter.`]);
    if (f.tMud === 6) return ui.dialog('Tully', ['Quarter past nine. The timetable\'s on the end counter, on the left. I\'m ready. I\'ve got my hand on the kettle.']);
    return ui.dialog('Tully', ['Four sailings changed this morning, and the kettle never knew.', 'There\'s a man over the other side with some models. He\'s introduced himself to me three times.']);
  };

  // ════════════════════════════════════════════
  // Two: one building, or many
  // ════════════════════════════════════════════
  const pads = [
    add({ x: ONE.x, z: ONE.z, top: 0.5, w: 7.0, h: 0.5, d: 6.4, color: 0xc9b896 }),
    add({ x: MANY.x, z: MANY.z, top: 0.5, w: 7.4, h: 0.5, d: 6.4, color: 0x3f7282 }),
  ];
  for (const p of pads) p.keepShadow = true;
  // Rooms: three whole buildings of four, then the four islands and two spare Loans.
  const rooms = [];
  for (const dx of [0, -2.25, 2.25]) for (const id of Object.keys(ROOMS)) rooms.push({ side: 'one', id, copy: dx !== 0, x: ONE.x + dx + ONE_AT[id][0], z: ONE.z + ONE_AT[id][1] - 0.4, k: dx ? 0 : 1 });
  for (const id of Object.keys(ROOMS)) rooms.push({ side: 'many', id, copy: false, x: MANY.x + MANY_AT[id][0], z: MANY.z + MANY_AT[id][1], k: 1 });
  for (const dx of [-1.25, 1.25]) rooms.push({ side: 'many', id: 'loan', copy: true, x: MANY.x + MANY_AT.loan[0] + dx, z: MANY.z + MANY_AT.loan[1], k: 0 });
  const roomMesh = new THREE.InstancedMesh(boxGeo(1, 0.95, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), rooms.length);
  roomMesh.castShadow = true; roomMesh.receiveShadow = true; roomMesh.frustumCulled = false;
  dress(roomMesh, 'Room', 'act2');
  const tint = new THREE.Color(), dark = new THREE.Color(0x1a1c1e), white = new THREE.Color(0xffffff);
  const roomColor = (r, off) => tint.set(ROOMS[r.id].color).lerp(white, 0.3).lerp(dark, off);
  rooms.forEach((r, i) => roomMesh.setColorAt(i, roomColor(r, 0)));
  group.add(roomMesh);
  for (const r of rooms) if (!r.copy) block(r.x, r.z, 1, 1, 1.45);
  const ropes = [['cat', 'loan'], ['loan', 'fee'], ['fee', 'rep'], ['rep', 'cat']];
  const manyTop = (id) => V(MANY.x + MANY_AT[id][0], 1.55, MANY.z + MANY_AT[id][1]);
  for (const [a, b] of ropes) {
    const A = manyTop(a), B = manyTop(b), mid = A.clone().lerp(B, 0.5); mid.y -= 0.35;
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, mid, B), 12, 0.03, 5), mat(0xf3ead8)));
  }
  const padLbl = {
    one: ui.label('', 'sign', V(ONE.x, 3.0, ONE.z - 1.4)),
    many: ui.label('', 'sign', V(MANY.x, 3.0, MANY.z - 1.4)),
  };
  padLbl.one.maxDist = padLbl.many.maxDist = 34;
  const lensOne = ui.label('Deployed as one unit<br>Calls never leave the building', 'lens', V(ONE.x, 1.9, ONE.z + 2.4));
  const lensMany = ui.label('Four units, each deployed alone<br><span class="bad">Every rope is a network call</span>', 'lens', V(MANY.x, 1.9, MANY.z + 2.4));
  lensLabels.push(lensOne, lensMany);
  function setPads() {
    for (const side of ['one', 'many']) {
      const rows = f.tDist < 3 && f.tDist > 0 ? f.tTests.map((t) => `<small>${TESTS[t][side]}</small>`) : [];
      padLbl[side].set([side === 'one' ? 'One building' : 'Four, over water', ...rows].join('<br>'));
    }
  }
  // Visitors: twenty to a model.
  const N = 20;
  const pegs = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.1, 0.22, 3, 8).translate(0, 0.22, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), N * 2);
  pegs.frustumCulled = false; pegs.castShadow = true;
  const PEG = [0xe8b04a, 0x5fa8c0, 0xc8586a, 0x7ab060, 0xe8e0cc];
  for (let i = 0; i < N * 2; i++) { pegs.setColorAt(i, tint.set(PEG[i % 5])); pegs.setMatrixAt(i, m4.makeScale(0, 0, 0)); }
  group.add(pegs);
  const note = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glow(0xfff0c0, 2));
    m.add(halo(0xffe0a0, 1.1, 0.9)); m.visible = false;
    group.add(m);
    return m;
  });
  const smoke = [0, 1].map(() => { const h = halo(0xff7030, 2.0, 0.9); h.visible = false; group.add(h); return h; });
  let test = null, simSpeed = 1;
  const smooth = THREE.MathUtils.smoothstep;
  function drawModels(t) {
    const k = test?.id, s = test?.t ?? 0;
    rooms.forEach((r, i) => {
      let y = 0.5, grow = r.copy ? 0 : 1, off = 0, turn = 0;
      if (k === 'rush' && r.copy) grow = smooth(s, 1.9, 2.4) * (1 - smooth(s, 4.8, 5.2));
      if (k === 'feature' && !r.copy && (r.side === 'one' || r.id === 'fee')) {
        const u = smooth(s, 0.5, 1.0) * (1 - smooth(s, 3.2, 3.7));
        y += u * 0.5; off = u * 0.45; turn = Math.sin(s * 30) * 0.03 * u;
      }
      if (k === 'broken' && !r.copy && (r.side === 'one' || r.id === 'rep')) off = smooth(s, r.id === 'rep' ? 0.5 : 0.9, 1.3) * 0.92 * (1 - smooth(s, 3.8, 4.2));
      grow = Math.max(0.001, grow);
      roomMesh.setMatrixAt(i, m4.compose(at.set(r.x, y, r.z), q.setFromEuler(e3.set(0, turn, 0)), sc.set(grow, grow, grow)));
      roomMesh.setColorAt(i, roomColor(r, off));
    });
    roomMesh.instanceMatrix.needsUpdate = roomMesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < N * 2; i++) {
      let g = 0, x = 0, z = 0;
      if (k === 'rush') {
        const b = i >= N, n = i % N;
        const dx = b ? MANY.x + MANY_AT.loan[0] - 0.2 : ONE.x + ONE_AT.loan[0] - 0.2, dz = b ? MANY.z + MANY_AT.loan[1] + 0.8 : ONE.z + ONE_AT.loan[1] + 0.4;
        const split = smooth(s, 2.3, 2.8), lane = [0, -1, 1][n % 3], gap = b ? 1.25 : 2.25;
        const slot1 = Math.floor(n / 2), slot3 = Math.floor(n / 3) - Math.max(0, s - 2.7) * 3.4;
        const slot = slot1 + (slot3 - slot1) * split;
        x = dx + lane * gap * split + (n % 2 ? 0.12 : -0.12) * (1 - split) + Math.sin(n * 7) * 0.04;
        z = dz + Math.max(0, slot) * (0.17 + split * 0.13);
        g = s < 0.08 * n || slot < -0.4 ? 0 : 1;
      }
      pegs.setMatrixAt(i, m4.compose(at.set(x, 0.5 + (g ? Math.abs(Math.sin(t * 9 + i)) * 0.05 : 0), z), q.identity(), sc.set(g, g, g)));
    }
    pegs.instanceMatrix.needsUpdate = true;
    smoke[0].visible = smoke[1].visible = k === 'broken' && s > 0.5 && s < 3.9;
    smoke[0].position.set(ONE.x + ONE_AT.rep[0], 1.7 + (s % 0.8), ONE.z + ONE_AT.rep[1]);
    smoke[1].position.copy(manyTop('rep')).y = 1.7 + (s % 0.8);
    note[0].visible = note[1].visible = k === 'plain';
    if (k === 'plain') {
      const path = ['cat', 'loan', 'fee', 'rep'].map((id) => V(ONE.x + ONE_AT[id][0], 1.75, ONE.z + ONE_AT[id][1] - 0.4));
      const hop = (pts, u, out) => { const n = Math.min(pts.length - 2, Math.floor(u)), w = Math.min(1, u - n); return out.lerpVectors(pts[n], pts[n + 1], w); };
      hop(path, Math.min(3, Math.max(0, s - 0.4) * 3.6), note[0].position);
      const far = ['cat', 'loan', 'fee', 'rep'].map(manyTop);
      const p = note[1].position;
      // The second crossing goes in the water, and has to be sent again.
      if (s < 1.4) hop(far, Math.max(0, s - 0.4), p);
      else if (s < 2.5) { p.lerpVectors(far[1], far[2], Math.min(0.5, (s - 1.4) * 0.8)); if (s > 2.0) p.y -= (s - 2.0) * 2.4; }
      else hop(far, 1 + Math.min(2, Math.max(0, s - 2.9) * 0.95), p);
      p.y += 0.2;
    }
  }
  function runTest(id) {
    return new Promise((resolve) => {
      test = { id, t: 0, resolve };
      if (innerWidth < innerHeight) { ctx.view.pos.set(17, 17, 25); ctx.view.look.set(17, 0, 10.5); } else { ctx.view.pos.set(17, 7.6, 20.5); ctx.view.look.set(17, 0.6, 10.2); }
      ctx.view.on = true;
      document.body.classList.add('wide');
    });
  }
  const AFTER = {
    rush: () => ui.dialog('Clive', ['Everybody wants a ladder, and it\'s only Loans that\'s busy. With one building you have to copy the whole thing, Repairs and all. Twelve rooms.', 'With four, you just add two more Loans. Six rooms. I felt a bit emotional.']),
    feature: () => ui.dialog('Clive', ['The change was only to Fees. In the one building, everything had to shut and be tested again. In the other, only Fees did.', 'Loans didn\'t even look up. Which is hurtful, but efficient.']),
    broken: () => ui.dialog('Clive', ['Repairs goes down. One building: everybody\'s in the dark. Four buildings: only Repairs is, and you can still borrow a ladder.', 'So it\'s settled, isn\'t it? We split everything. It\'s three out of three.']),
    plain: async () => {
      await ui.dialog('Clive', ['That was one person borrowing one ladder.', 'One building: done before I\'d looked round. Four buildings: three ropes, and one of the notes fell in the sea. They had to send it again.', '…', 'I don\'t like that one as much. I\'ve been leaving it out of the presentation.']);
    },
  };
  for (const id of TEST_IDS) {
    const T = TESTS[id];
    const s = add({ x: T.x, z: 17.6, top: 1.0, w: 0.5, h: 1.0, d: 0.5, color: 0x2f6a6c });
    s.keepShadow = true;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.12, 16), glow(0xd8684a, 0.7));
    knob.position.set(T.x, 1.06, 17.6);
    group.add(knob);
    T.lbl = ui.label(T.name, 'sign', V(T.x, 1.6, 17.6));
    T.lbl.maxDist = 12;
    interactables.push({ pos: V(T.x, 0, 18.4), radius: 1.5, get enabled() { return !test && !carryBrief; }, actions: { KeyE: { label: `Test both models: ${T.name.toLowerCase()}`, btn: 'Press', fn: act(async () => {
      if (f.tDist < 1) return ui.dialog(T.name, ['A big friendly button. A card says "Ask Clive first". It\'s laminated.']);
      await runTest(id);
      const first = !f.tTests.includes(id);
      if (first) { f.tTests.push(id); save(); }
      setPads();
      if (first && f.tDist === 1) await AFTER[id]();
      if (f.tDist === 1 && f.tTests.length === TEST_IDS.length) {
        f.tDist = 2; save(); setPads();
        await ui.dialog('Gilly, over the radio', [
          'So neither model won. Four buildings can grow, change and fail one at a time. One building is quicker, cheaper and simpler on a normal day, and most days are normal days.',
          'You\'ve had the same choice: one solid server, or a dozen across three sites. The dozen is only better if you need what it gives you.',
          'Clive has three islands that each want a library. Ask him for the letters.',
        ]);
      }
    }) } } });
  }
  let carryBrief = null;
  const letter = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.03), mat(0xfff8e8));
  letter.visible = false;
  group.add(letter);
  const letterLbl = ui.label('', '', V(0, 0, 0));
  letterLbl.show = false;
  for (const [side, p] of [['one', ONE], ['many', MANY]]) {
    interactables.push({ pos: V(p.x, 0, 14.4), radius: 2.0, get enabled() { return !!carryBrief && !test; }, actions: { KeyE: {
      label: () => `Build ${carryBrief?.name} this way: ${side === 'one' ? 'one building' : 'four, over water'}`, btn: 'Choose', fn: act(async () => {
        const b = carryBrief;
        if (b.want !== side) return ui.dialog('Gilly, over the radio', [b.wrong, 'Try the other one.']);
        carryBrief = null; letter.visible = letterLbl.show = false;
        f.tBrief++; save();
        await ui.dialog('Gilly, over the radio', [b.right]);
        if (f.tBrief < BRIEFS.length) return ui.toast(`${b.name} is settled. Clive has another letter.`, 'good', 4000);
        f.tDist = 3; save(); setPads();
        await ui.dialog('Clive', ['Two ones and a many. I had my money on three manys.', 'The director of Chapel Skerry is going to be disappointed. I\'ll ring them. I\'m good at that. I\'ve had a lot of practice being on the other end of it.']);
        await ui.dialog('Gilly, over the radio', [
          'The proper names are monolithic and distributed. A monolithic style is deployed as one unit. A distributed style is several units that talk over a network. Every style in Act 2 is one or the other.',
          'Four of the branches are monolithic and five are distributed. Neither is the modern one. You look for parts that truly need different things from the rest, and if there aren\'t any, stay in one building.',
          'And if you do cross the water, you need to know about the water. That\'s the pier. Captain Maro has been waiting for somebody who does.',
        ]);
        ctx.spawnKeystone('distributed', KS.distributed);
      }) } } });
  }
  const talkClive = async () => {
    if (done) return ui.dialog('Clive, Regional Manager', ['I\'ve taken the promises down. I\'ve kept them. I think they work as poems.', '…', 'Nine branches, and I\'m the manager of all of them. I\'ve written to every one to introduce myself. Two of the letters came back, and one of them was from me.']);
    if (!has('mudball')) return ui.dialog('Clive, Regional Manager', [
      'There you are! Clive Purbright. It\'s Regional Manager now. They said the workshop ran so well without me that I should do it for a whole region.',
      'I\'ve got something wonderful to show you, but Tully needs a hand in the shed first. Over there, on the left. The building that looks like it\'s been dropped.',
    ]);
    if (f.tDist === 0) {
      await ui.dialog('Clive, Regional Manager', [
        'Right. Models. I had them made. The Town Tool Library is going offshore, and I need to know what to build.',
        'On the left, one building with everything inside: Catalogue, Loans, Repairs, Fees. On the right, exactly the same four rooms, each in its own building, with water in between. The ropes are for passing notes.',
        'There are four buttons behind me, one for each thing that can happen to a library. Each button does it to both models at once. Press them all.',
        'I already know which one I like. It\'s the one with the boats.',
      ]);
      f.tDist = 1; save(); setPads();
      return;
    }
    if (f.tDist === 1) return ui.dialog('Clive', [`Still to press: ${TEST_IDS.filter((t) => !f.tTests.includes(t)).map((t) => TESTS[t].name.toLowerCase()).join(', ')}. They're the big buttons on posts.`]);
    if (f.tDist === 2) {
      const b = BRIEFS[f.tBrief];
      const again = carryBrief === b;
      carryBrief = b;
      await ui.dialog(`A letter from ${b.name}`, b.text);
      if (!again && f.tBrief === 0) await ui.dialog('Clive', ['I\'d say four buildings. I\'d say four buildings for a bus stop.', 'But you take it to whichever model you think.']);
      if (!again && f.tBrief === 2) await ui.dialog('Clive', ['I sent them the article.']);
      letterLbl.set(b.name); letter.visible = letterLbl.show = true;
      return;
    }
    if (!has('distributed')) return ui.dialog('Clive', ['There\'s one of your glowing things by the buttons.']);
    return ui.dialog('Clive', ['The pier\'s open, through the middle of the terminal. I\'ve put up some notices about the network. To reassure people.', 'There are eight of them. I wrote them in one sitting.']);
  };

  // ════════════════════════════════════════════
  // Three: the pier, and eight promises about the network
  // ════════════════════════════════════════════
  // The shutter across the way through, until you're ready for the water.
  let shutterK = has('distributed') ? 1 : 0;
  const shutter = add({ x: 0, z: -6.6, top: 4.6, w: 7.0, h: 4.6, d: 0.2, color: 0x6d7880 });
  shutter.mesh.material = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.4, map: canvasTex(512, 336, (g) => {
    for (let y = 0; y < 336; y += 14) { g.fillStyle = y % 28 ? '#7c8890' : '#6c7880'; g.fillRect(0, y, 512, 14); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 12, 512, 2); }
    g.fillStyle = '#f3ead8'; g.fillRect(126, 150, 260, 130);
    g.fillStyle = '#22344a'; g.textAlign = 'center'; g.font = '700 34px Helvetica, Arial, sans-serif'; g.fillText('PIER CLOSED', 256, 196);
    g.font = '20px Georgia, serif'; g.fillText('Fog. Also, Clive has the key.', 256, 232); g.fillText('He is looking for it.', 256, 258);
  }) });
  shutter.mesh.material.map.channel = 1;   // drawn to fit the whole shutter
  const setShutter = () => { shutter.solid = shutterK < 0.5; shutter.mesh.visible = shutterK < 0.98; shutter.mesh.position.y = 2.3 + shutterK * 4.4; shutter.mesh.scale.y = Math.max(0.02, 1 - shutterK); };
  setShutter();
  interactables.push({ pos: V(0, 0, -5.4), radius: 1.8, get enabled() { return shutterK < 0.5; }, actions: { KeyE: { label: 'The pier shutter', btn: 'Look', fn: act(() => ui.dialog('The pier shutter', ['"PIER CLOSED. Fog. Also, Clive has the key. He is looking for it."', has('mudball') ? 'Clive is over on the right, with the models.' : 'Somebody has written underneath: "See Tully first. In the shed."'])) } } });

  place('Ferry', -10.4, SEA_Y, -21).then((m) => { if (m) ferry = m; });
  let ferry = null;
  {
    const plank = new THREE.Mesh(boxGeo(3.4, 0.1, 1.3), mat(0xa9825a));
    plank.position.set(-6.3, 0.75, -21); plank.rotation.z = -0.06;
    group.add(plank);
    interactables.push({ pos: V(-3.9, 0, -21), radius: 1.5, get enabled() { return done || (!carryKit && f.tNet === 0); }, actions: { KeyE: { label: 'The ferry', btn: done ? 'Board' : 'Look', fn: act(() => ui.dialog('The ferry', done ? [
      'Next sailing: Chapter 10, Layered. A palace on the first island, where every form has to go through every floor.',
      'It sails in the next stage of the game. The crew are already practising looking patient.',
    ] : ['Engines warm, lights on, nobody aboard. It won\'t sail until somebody can prove a message will get there first.'])) } } });
  }

  // Clive's notices.
  const posts = PROMISES.map((p, i) => {
    const [x, z] = postAt(i), r = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    block(x, z, 0.3, 2.1, 2.2);
    const map = canvasTex(512, 336, (g) => {
      g.fillStyle = '#f6efde'; g.fillRect(0, 0, 512, 336);
      g.fillStyle = '#d8684a'; g.fillRect(0, 0, 512, 46);
      g.fillStyle = '#fff'; g.font = '700 24px Helvetica, Arial, sans-serif'; g.fillText(`CLIVE'S PROMISE No. ${i + 1}`, 24, 32);
      g.fillStyle = '#22344a'; g.textAlign = 'center'; g.font = '600 44px Georgia, serif';
      p.sign.forEach((l, k) => g.fillText(l, 256, 190 - (p.sign.length - 1) * 27 + k * 54, 480));
      g.font = 'italic 20px Georgia, serif'; g.fillText('C. Purbright, Regional Manager', 256, 314);
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.2), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
    face.position.set(x + (x < 0 ? 0.06 : -0.06), 1.55, z); face.rotation.y = r;
    group.add(face);
    // When it's dealt with, the kit sits at its foot and a green lamp comes on.
    const lamp = halo(0x5be37d, 1.2, 0.9);
    lamp.position.set(x, 2.55, z); lamp.visible = false;
    group.add(lamp);
    const lbl = ui.label('', 'sign', V(x, 2.7, z));
    lbl.maxDist = 9;
    const truth = ui.label(`The false assumption:<br><span class="bad">"${p.truth}"</span>`, 'lens', V(x, 2.95, z));
    truth.maxDist = 9;
    lensLabels.push(truth);
    interactables.push({ pos: V(x * 0.8, 0, z), radius: 1.9, get enabled() { return !boat; }, actions: { KeyE: {
      label: () => (carryKit !== null && !f.tFit.includes(i) ? `Fit the ${PROMISES[carryKit].kit.toLowerCase()} here` : `Read promise No. ${i + 1}`),
      btn: () => (carryKit !== null && !f.tFit.includes(i) ? 'Fit' : 'Read'), fn: act(() => usePost(i)),
    } } });
    return { lamp, lbl };
  });
  many('NoticeFrame', PROMISES.map((_, i) => { const [x, z] = postAt(i); return [x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2]; }), new THREE.BoxGeometry(2, 2.2, 0.1).translate(0, 1.1, 0), 0x22344a);

  // The kit, on a bench down the middle.
  const kitZ = (i) => -11.2 - KIT_ORDER.indexOf(i) * 1.75;
  if (!done) add({ x: 0, z: -17.3, top: 0.7, w: 0.9, h: 0.7, d: 13.6, color: 0xb8956a });
  let carryKit = null;
  const kits = PROMISES.map((p, i) => {
    const map = canvasTex(256, 160, (g) => {
      g.fillStyle = '#2f6a6c'; g.fillRect(0, 0, 256, 160);
      g.strokeStyle = '#f3ead8'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 144);
      g.fillStyle = '#f3ead8'; g.textAlign = 'center'; g.font = '700 36px Helvetica, Arial, sans-serif';
      const w = p.kit.split(' '), rows = w.length > 2 ? [w.slice(0, 2).join(' '), w.slice(2).join(' ')] : w;
      rows.forEach((l, k) => g.fillText(l, 128, 92 - (rows.length - 1) * 21 + k * 42, 220));
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
    m.castShadow = true;
    group.add(m);
    const lbl = ui.label(`${p.kit}<br><small>${p.does}</small>`, 'sign', V(0, 1.6, kitZ(i)));
    lbl.maxDist = 6.5;
    interactables.push({ pos: V(0, 0, kitZ(i)), radius: 1.5, get enabled() { return !done && !boat && f.tNet === 2 && carryKit === null && !f.tFit.includes(i); }, actions: { KeyE: {
      label: `Pick up the ${p.kit.toLowerCase()}: ${p.does}`, btn: 'Take', fn: () => { carryKit = i; setPier(); },
    } } });
    return { m, lbl };
  });
  interactables.push({ pos: V(0, 0, -17.3), radius: 6, get enabled() { return carryKit !== null && !boat && Math.abs(player.pos.x) < 1.5; }, actions: { KeyE: { label: 'Put it back on the bench', btn: 'Put back', fn: () => { carryKit = null; setPier(); } } } });

  // Buoys along the lane, lit when each promise has been dealt with.
  many('Buoy', PROMISES.map((_, i) => { const b = buoyAt(i); return [b.x, b.y, b.z, i]; }), new THREE.CylinderGeometry(0.3, 0.6, 1.6).translate(0, 0.8, 0), 0xd8684a);
  const buoyLights = PROMISES.map((_, i) => { const h = halo(0xff5030, 1.6, 0.8); h.position.copy(buoyAt(i)).y += 1.9; group.add(h); return h; });
  function setPier() {
    PROMISES.forEach((p, i) => {
      const ok = f.tFit.includes(i), [x, z] = postAt(i), k = kits[i];
      posts[i].lamp.visible = ok;
      posts[i].lbl.set(ok ? `<span class="good">${p.kit}</span>` : `Promise No. ${i + 1}`);
      posts[i].lbl.show = !state.lens;
      buoyLights[i].material.color.set(ok ? 0x5be37d : 0xff5030);
      k.m.visible = !done || ok;
      if (ok) { k.m.position.set(x * 0.9, 0.2, z + 0.7); k.m.scale.setScalar(0.75); k.m.rotation.set(0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0); } else if (carryKit !== i) { k.m.position.set(0, 0.95, kitZ(i)); k.m.scale.setScalar(1); k.m.rotation.set(0, 0, 0); }
      k.lbl.show = !ok && carryKit !== i && f.tNet >= 1;
    });
  }
  async function usePost(i) {
    const p = PROMISES[i];
    const words = `"${p.sign.join(' ')}"`;
    if (carryKit === null || f.tFit.includes(i)) {
      if (f.tFit.includes(i)) return ui.dialog(`Clive's promise No. ${i + 1}`, [words, `The false assumption underneath it: "${p.truth}".`, p.code]);
      return ui.dialog(`Clive's promise No. ${i + 1}`, [words, f.tNet < 2 ? 'It\'s in a very friendly typeface.' : `Captain Maro has added a note: "${p.hint}"`]);
    }
    const kit = PROMISES[carryKit];
    if (carryKit !== i) return ui.dialog('Captain Maro, shouting from the end of the pier', [`The ${kit.kit.toLowerCase()}? That gives you "${kit.does}". That's not the trouble here.`, `No. ${i + 1} is this: ${p.hint[0].toLowerCase()}${p.hint.slice(1)}`]);
    carryKit = null;
    f.tFit.push(i); save(); setPier();
    await ui.dialog('Gilly, over the radio', [`So that was fallacy number ${i + 1}: "${p.truth}".`, p.code]);
    if (f.tFit.length === PROMISES.length) ui.toast('That\'s all eight. Ring the captain\'s bell and send the boat.', 'good', 5000);
  }

  // The mail boat.
  const mail = model('MailBoat', 1, 0.5, 2.4, 0xf3ead8);
  mail.position.copy(BOAT0);
  const stranger = model('MailBoat', 1, 0.5, 2.4, 0x30343a);
  stranger.visible = false;
  act2('MailBoat').then((p) => { if (p) { stranger.material = [p.material].flat().map((m) => { const c = m.clone(); c.color.set(0x55505c); return c; }); if (stranger.material.length === 1) stranger.material = stranger.material[0]; } });   // not one of ours
  let boat = null;
  const nextSnag = () => PROMISES.findIndex((_, i) => !f.tFit.includes(i));
  function sail(to) {   // to: which buoy stops it, or -1 to go all the way
    return new Promise((resolve) => {
      const end = to < 0 ? BOAT1.clone() : V(0, SEA_Y, buoyAt(to).z);
      boat = { t: 0, len: Math.max(2, BOAT0.distanceTo(end) / 7), end, to, resolve };
      ctx.view.on = true;
      document.body.classList.add('wide');
    });
  }
  const BX = -1.7, BZ = -31.2;
  {
    const s = add({ x: BX, z: BZ, top: 1.0, w: 0.4, h: 1.0, d: 0.4, color: 0x22344a });
    s.keepShadow = true;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd8b040, { metalness: 0.8, roughness: 0.3 }));
    bell.position.set(BX, 1.0, BZ);
    group.add(bell);
    ui.label('Send the mail boat', 'sign', V(BX, 1.7, BZ)).maxDist = 12;
  }
  const ring = act(async () => {
    if (done) return ui.dialog('The bell', ['Ding. Out, across, and back with a receipt. You\'ve seen it do that eleven times now. It\'s still good.']);
    if (f.tNet < 1) return ui.dialog('A ship\'s bell', ['Best speak to the captain first.']);
    if (carryKit !== null) return ui.toast('Put down what you\'re carrying first.');
    const snag = nextSnag();
    await sail(snag);
    if (snag >= 0) {
      await ui.dialog('Captain Maro', [PROMISES[snag].fail]);
      endSail();
      if (f.tNet < 2) {
        f.tNet = 2; save(); setPier();
        await ui.dialog('Captain Maro', [
          'That was promise number one. There are seven more, and she\'ll come to grief at every one. I\'ve pencilled a note on each.',
          'There\'s kit on the bench: eight pieces, one for each. Read a notice, work out what\'s really wrong with it, and fit what it needs. Any order you like.',
          'You\'ve run networks. You\'ll be quicker at this than anyone I\'ve had down here.',
        ]);
      } else ui.toast(`She got as far as No. ${snag + 1} this time.`, '', 4000);
      return;
    }
    horn();
    await wait(900);
    f.tNet = 3; save();
    await ui.dialog('Captain Maro', ['She\'s there.', '…', 'And there\'s the receipt.']);
    endSail();
    await ui.dialog('Captain Maro', [
      'Those eight have been going round since the 1990s. The fallacies of distributed computing. Every new crew believes at least three of them.',
      'I\'d add three of my own, and so does the book these days. That changing the message format is easy, when half the islands are still on last year\'s. That you can always undo a delivery, when the undo is a boat too. And that you can manage without a log of where every boat has been.',
    ]);
    await ui.dialog('Gilly, over the radio', [
      'You knew all that in your bones. What\'s new is where it bites. In the code, a call across the water looks as harmless as a call to the next room, and whoever wrote it may never have carried a pager.',
      'Five of the nine branches are over water. For each of those, all eight are on the bill before you\'ve built a thing. That\'s the real price of splitting a system up.',
    ]);
    ctx.spawnKeystone('fallacies', KS.fallacies);
  });
  function endSail() {
    boat = null;
    ctx.view.on = false;
    document.body.classList.remove('wide');
    stranger.visible = false;
    mail.position.copy(BOAT0); mail.rotation.set(0, 0, 0);
  }
  interactables.push({ pos: V(BX, 0, BZ + 0.8), radius: 1.5, get enabled() { return !boat; }, actions: { KeyE: { label: 'Ring the bell: send the mail boat', btn: 'Ring', fn: ring } } });
  const talkCaptain = async () => {
    if (done) return ui.dialog('Captain Maro', ['Clear to the horizon. Nine branches. You can see how far it really is to each of them now, and that\'s the first thing I\'d want to know.', 'The ferry\'s ready when you are.']);
    if (f.tNet === 0) {
      await ui.dialog('Captain Maro', [
        'Maro. I run the boats. You\'ll be the new architect. Clive says there\'s nothing to worry about, so I\'ve been worrying.',
        'Every branch out there sends its messages by sea. Before I take people across, I want to see one small mail boat get to the first island and back.',
        'Clive has hung up his promises about the network. They\'re what the developers were told when they wrote the message system. They believed all eight.',
        'Ring the bell. Let\'s see how far she gets.',
      ]);
      f.tNet = 1; save(); setPier();
      return;
    }
    if (f.tNet === 1) return ui.dialog('Captain Maro', ['Ring the bell and watch.']);
    if (f.tNet === 2) return ui.dialog('Captain Maro', [f.tFit.length === 8 ? 'All eight fitted. Ring the bell.' : `${f.tFit.length} of 8 fitted. The next one to stop her is No. ${nextSnag() + 1}: ${PROMISES[nextSnag()].hint[0].toLowerCase()}${PROMISES[nextSnag()].hint.slice(1)}`]);
    return ui.dialog('Captain Maro', ['She made it. Go and pick up your glowing thing.']);
  };

  for (const [n, fn] of [[tully, talkTully], [clive, talkClive], [captain, talkCaptain]]) {
    interactables.push({ pos: n.a.group.position, radius: 2.1, get enabled() { return !boat && !test; }, actions: { KeyE: { label: `Talk to ${n.name}`, btn: 'Talk', fn: act(fn) } } });
  }
  tully.wants = () => f.tMud === 0 || f.tMud === 4;
  clive.wants = () => has('mudball') && (f.tDist === 0 || (f.tDist === 2 && !carryBrief));
  captain.wants = () => f.tNet === 0;

  // ── The islands: one in the fog, nine once it lifts ──
  place('NearIsle', 0, SEA_Y, -88);
  const beacon = halo(0xffe8b0, done ? 5 : 14, done ? 0.5 : 0.5);
  beacon.position.set(4, 10.9, -93);
  group.add(beacon);
  if (done) {
    place('FarIsles', 0, SEA_Y, -30).then((m) => { if (m) { m.castShadow = false; m.frustumCulled = false; } });
    // Flags along the roof line, because Tully found some.
    const bunting = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.36, 3).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), 44);
    for (let i = 0; i < 44; i++) {
      const u = i / 43, x = -17 + u * 34, sag = Math.abs(Math.sin(u * Math.PI * 4)) * 0.7;
      bunting.setMatrixAt(i, m4.makeTranslation(x, 6.4 - sag, 1.7));
      bunting.setColorAt(i, tint.set([0xd8684a, 0xf3ead8, 0x2f6a6c, 0xf4d35e][i % 4]));
    }
    group.add(bunting);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 45 }, (_, i) => V(-17 + i / 44 * 34, 6.6 - Math.abs(Math.sin(i / 44 * Math.PI * 4)) * 0.7, 1.7))), 88, 0.02, 4), mat(0xf3ead8)));
  }

  floor(quay, solids, { base: '#a3a69f', gap: '#7f837d', hi: 'rgba(255,255,255,0.08)', vent: false, tile: LOW ? 6 : 4.6, metalness: 0.03, roughness: 0.85, surface: 'paving' });
  floor(pier, solids, { base: '#8f7a5e', gap: '#5a4a38', hi: 'rgba(255,240,210,0.06)', vent: false, tile: LOW ? 3.2 : 1.9, metalness: 0.02, roughness: 0.9, surface: 'planks', turn: Math.PI / 2 });

  function setLens(on) {
    for (const l of lensLabels) l.show = on;
    if (done) shedLbl.show = false;
    setPier();
  }
  setThings(); setCables(); setPads(); drawModels(0);
  setLens(state.lens);

  // ── Every frame ──
  const hold = V(0, 0, 0);
  let nextHorn = 25;
  function update(dt, t) {
    drift(t);
    (sea.material.normalMap || ripples).offset.set(t * 0.012, t * 0.02);
    if (t > nextHorn) { nextHorn = t + 70 + Math.random() * 60; if (!done && !LOW) horn(); }
    if (ferry) { ferry.position.y = SEA_Y + Math.sin(t * 0.7) * 0.07; ferry.rotation.z = Math.sin(t * 0.5) * 0.012; }
    beacon.material.opacity = (done ? 0.35 : 0.4) + Math.max(0, Math.sin(t * 1.1)) ** 6 * 0.5;
    for (const n of Object.values(npcs)) {
      const g = n.a.group;
      const px = player.pos.x - g.position.x, pz = player.pos.z - g.position.z;
      const close = Math.hypot(px, pz) < 6;
      let dr = (close ? Math.atan2(px, pz) + Math.PI : n.face) - g.rotation.y;   // the models face -z
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      g.rotation.y += dr * Math.min(1, dt * 4);
      n.a.play(talking && Math.hypot(px, pz) < 3 && ui.isBusy() ? 'Talk' : close && n.wants() ? 'Wave' : 'Idle', 0.3);
      n.a.update(dt);
    }
    hold.set(player.pos.x, player.pos.y + 2.0, player.pos.z);
    // The shed: cables glow as a change runs along them, and things rattle.
    for (const c of cables) if (c.hot > 0 && (c.hot -= dt) <= 0) c.m.material = c.cold;
    for (const id of THING_IDS) {
      const o = things[id];
      if (o === carryThing) { o.m.position.copy(hold); o.m.rotation.set(0, player.facing, 0); o.m.scale.setScalar(0.8); continue; }
      o.shake = Math.max(0, o.shake - dt);
      const rattle = o.shake + (id === 'kettle' && f.tMud === 2 ? 0.5 : 0);
      o.m.rotation.z = rattle ? Math.sin(t * 45 + o.m.position.x) * 0.05 * Math.min(1, rattle * 2) : 0;
    }
    const [kx, kz] = THINGS.kettle.at;
    steam.forEach((h, i) => {
      const u = (t * 0.8 + i / 3) % 1;
      h.position.set(kx + 0.4 + u * 0.3, 1.3 + u * 1.8, kz);
      h.scale.setScalar(0.5 + u * 1.4);
      h.material.opacity = f.tMud === 2 ? (1 - u) * 0.95 : done ? (1 - u) * 0.12 : 0;
    });
    shedLight.material.opacity = f.tMud === 3 ? 0.03 : 0.5 + Math.sin(t * 13) * Math.sin(t * 3.7) * 0.08;
    // The two models.
    if (test) {
      test.t += dt * simSpeed;
      drawModels(t);
      if (test.t >= TESTS[test.id].len) {
        const r = test.resolve;
        test = null;
        drawModels(t);
        ctx.view.on = false;
        document.body.classList.remove('wide');
        r();
      }
    }
    if (carryBrief && letter.visible) { letter.position.copy(hold).y += 0.35; letter.rotation.y = player.facing; letterLbl.pos.copy(hold).y += 0.7; }
    if (carryKit !== null) { kits[carryKit].m.position.copy(hold).y += 0.3; kits[carryKit].m.rotation.y = player.facing; }
    // The pier shutter goes up.
    if (has('distributed') && shutterK < 1) { shutterK = Math.min(1, shutterK + dt / 2.2); setShutter(); }
    for (const p of posts) if (p.lamp.visible) p.lamp.material.opacity = 0.7 + Math.sin(t * 2) * 0.15;
    // The mail boat, on her way or in trouble.
    const bob = Math.sin(t * 1.6) * 0.05;
    if (!boat) mail.position.y = SEA_Y + bob;
    else {
      boat.t += dt * simSpeed;
      const u = Math.min(1, boat.t / boat.len), after = boat.t - boat.len;
      mail.position.lerpVectors(BOAT0, boat.end, u * (2 - u));
      mail.position.y = SEA_Y + bob;
      mail.rotation.set(Math.sin(t * 1.3) * 0.03, 0, 0);
      if (after > 0 && boat.to >= 0) {
        const id = PROMISES[boat.to].id, a = Math.min(1, after / 1.6);
        if (id === 'reliable') { mail.position.y -= a * 1.5; mail.rotation.set(-a * 0.7, 0, a * 0.5); }
        else if (id === 'bandwidth') mail.position.y -= a * 0.32;
        else if (id === 'latency') mail.position.z += (0.5 - Math.abs((after * 0.6) % 1 - 0.5)) * 6;
        else if (id === 'secure') { stranger.visible = true; stranger.position.set(1.25 + (1 - a) * 5, SEA_Y - bob, mail.position.z); }
        else if (id === 'same') mail.position.z += Math.abs(Math.sin(after * 2)) * 0.5;
        else mail.rotation.y = a * 1.3 + Math.sin(after) * 0.1;
      }
      const tall = innerWidth < innerHeight;
      ctx.view.pos.set(0.4, tall ? 4.8 : 3.6, mail.position.z + (tall ? 9 : 7.5));
      ctx.view.look.set(0, tall ? -4.2 : -0.6, mail.position.z - 2);   // keeps her clear of the dialog box
      if (boat.resolve && after > (boat.to < 0 ? 0.6 : 2.0)) { const r = boat.resolve; boat.resolve = null; r(); }
    }
    // Over the edge: straight back out again.
    if (player.pos.y < -2.2) {
      const onPier = player.pos.z < -8;
      player.pos.set(onPier ? 0 : THREE.MathUtils.clamp(player.pos.x, -24, 24), 0.4, onPier ? THREE.MathUtils.clamp(player.pos.z, -32, -25.5) : 20);
      player.vel.set(0, 0, 0);
      ui.toast('Splash. Somebody hauls you out and hands you a form about it.', '', 3500);
    }
  }

  // Put back anything earned but not collected, and set the scene.
  queueMicrotask(() => {
    if (f.tMud >= 7) ctx.spawnKeystone('mudball', KS.mudball);
    if (f.tDist >= 3) ctx.spawnKeystone('distributed', KS.distributed);
    if (f.tNet >= 3) ctx.spawnKeystone('fallacies', KS.fallacies);
    if (done && !f.tClear) {
      f.tClear = true; save();
      act(async () => {
        horn();
        await ui.dialog('Gilly, over the radio', [
          'There they are. Nine branches. They were there all along; you just couldn\'t see how far away they were.',
          'Look at the quay. The shed\'s gone, and everything that was tangled up in it has its own counter with one job. And look at the lane to the first island: eight lights, one for each promise that somebody has actually dealt with.',
          'The departures board has every branch on it now, sorted into one building or many. That\'s Act 2. The ferry goes to the first one, Layered, in the next stage.',
        ]);
        await ui.dialog('Clive', ['I always said the fog would lift. I said it every day. For six years.']);
      })();
    } else if (!f.tIntro) {
      f.tIntro = true; save();
      act(() => ui.dialog('Gilly, over the radio', [
        'That\'s sea air. You\'re out of head office. This is the Ferry Terminal, where the boats leave for the company\'s offshore branches. Each branch is run in one architecture style, from top to bottom.',
        'You can\'t see them for the fog. Before anybody sails, there are three things to know: what happens with no style at all, whether to build in one place or many, and what the water does to you.',
        'Start with the shed on the left. You can\'t miss it. Ask for Tully.',
      ]))();
    }
  });

  return {
    group, solids, interactables, update, setLens,
    title: 'The Ferry Terminal',
    subtitle: 'Chapter 9 · Foundations',
    mood: done ? 'terminalClear' : 'terminal',
    spawns: { start: { pos: V(0, 0, 16.5), facing: 0 }, here: { pos: V(0, 0, -26.5), facing: 0 } },
    onKeystone: (id) => {
      if (id === 'mudball') ui.toast('Clive has some models to show you, on the other side of the quay.', '', 4500);
      if (id === 'distributed') { ui.toast('The pier shutter is going up. Go through the middle of the terminal.', 'good', 5000); setPads(); }
      if (id === 'fallacies') ctx.goto('terminal', 'here', 'The fog lifts…');
    },
    dispose() { ctx.view.on = false; document.body.classList.remove('wide'); },
    // For tests.
    sim: { set speed(v) { simSpeed = v; }, get testing() { return !!test; }, get sailing() { return !!boat; }, get carryThing() { return carryThing?.id; }, get carryKit() { return carryKit; }, get carryBrief() { return carryBrief?.name; }, npcs, THINGS, TESTS, PROMISES, BRIEFS, postAt, kitZ },
  };
}
