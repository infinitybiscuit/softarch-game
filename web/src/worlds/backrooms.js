// THE BACK ROOMS: Chapter 5, Identifying Architectural Characteristics.
// Behind the Bazaar's stalls are two halls. Nobody in either of them will say
// what they need in architect's words.
// Three keystones:
//   translate  The guild hall. Three guild members have each pinned a worry to
//              a post. Tie a string from each worry to the characteristics it
//              really means. "Agility" turns out to be three things at once.
//   topthree   Same hall. The council wants the list ranked one to five, and
//              the meeting never ends. Ask for the top three, in no order,
//              that every member can live with.
//   implicit   The festival ticket hall. Run sale day with the counters Wren
//              asked for and watch the queue spill out of the door. Her
//              requirements never said "elastic", but they asked for it.
import * as THREE from 'three';
import { box, boxGeo, mat, glow } from '../build.js';
import { actor } from '../characters.js';
import { atmosphere, dust, halo, halos, floor, tubes } from '../look.js';
import { flutter } from '../audio.js';
import { dress, prop } from '../props.js';

// ── The guild hall ──
// Each worry, who raised it, and which characteristics it really means.
const WORRIES = [
  { id: 'merge', who: 'Hadley', color: 0x5aa0ff, x: -14.5, text: 'Next spring we join up with the guilds of Millbrook and Thorne. One market for three towns.', needs: ['interop', 'scale'] },
  { id: 'rival', who: 'Pell', color: 0x2fd0b0, x: -9.5, text: 'When the market over the river tries a new idea, we have to match it within the week, not next season.', needs: ['agility'] },
  { id: 'money', who: 'Tamsin', color: 0xff7aa8, x: -4.5, text: 'We\'ve only got this year\'s subscriptions to spend, and it has to be open for the spring fair.', needs: ['simple', 'feasible'] },
];
// The posts, west to east. why: what to say when a worry is tied to the wrong one.
const TRAITS = [
  { id: 'perf', term: 'Performance', what: 'how quickly each request is answered', why: { rival: 'Matching a new idea within the week is about how fast you can change and release, not how fast a page loads.' } },
  { id: 'interop', term: 'Interoperability', what: 'working with other people\'s systems' },
  { id: 'simple', term: 'Simplicity', what: 'few parts, easy to understand' },
  { id: 'agility', term: 'Agility', what: 'responding to change quickly' },
  { id: 'elastic', term: 'Elasticity', what: 'coping with sudden bursts', why: { merge: 'Three towns means more customers for good, not a sudden rush that goes away again. That\'s a different post.' } },
  { id: 'feasible', term: 'Feasibility', what: 'can it be done with this money and time?' },
  { id: 'scale', term: 'Scalability', what: 'coping with more users' },
];
const PARTS = ['Modularity', 'Testability', 'Deployability'];   // what agility is made of
const TRAIT_Z = -4.5, WORRY_Z = -12;
const traitX = (i) => -15.6 + i * 2;
// The council table, where the top three are agreed.
const TX = -9.5, TZ = 2.5;
const OWNER = { interop: 'Hadley', scale: 'Hadley', agility: 'Pell', simple: 'Tamsin', feasible: 'Tamsin' };
const MISSING = {
  Hadley: 'Nothing of mine? We join up with two other towns next spring. If their shops can\'t talk to ours, there is no joined-up market.',
  Pell: 'Then what happens when the market over the river tries something new? We sit and watch for a season?',
  Tamsin: 'And who pays for it, and is it open by the spring fair? None of the rest matters if it isn\'t.',
};
// What the council says each time you try to rank the whole list.
const SQUABBLES = [
  [['Pell', 'Hold on. Why is that at the top? Nothing matters if the market over the river beats us to every new idea.'],
    ['Tamsin', 'And nothing matters at all if we miss the spring fair!'],
    ['Hadley', 'Let\'s come back to the top spot. Carry on.']],
  [['Hadley', 'No, no. Joining up with Millbrook and Thorne is the biggest thing this guild has ever done. That goes higher.'],
    ['Pell', 'Then at least put mine above Tamsin\'s.'],
    ['Tamsin', 'Over my dead begonias.']],
  [['Tamsin', 'Swap those two back. And the first one. Actually, start again.'],
    ['Pell', 'Shall we vote? Again?']],
];

// ── The ticket hall ──
const N_COUNTERS = 12;
const DAY = 30;           // seconds of game time for one sale day, nine till five
const HALL = 36;          // the most people who fit in the queue
const PATIENCE = 12;      // seconds someone waits before giving up
const SERVE = 1.2;        // seconds to sell one ticket
const WARM = 1;           // seconds for a closed counter to open
const STEP = 0.05;
// When the town turns up: a rush at nine, then a trickle.
const ARRIVALS = [];
for (let i = 0; i < 80; i++) ARRIVALS.push(6 * (i + 0.5) / 80);
for (let i = 0; i < 30; i++) ARRIVALS.push(6 + 20 * (i + 0.5) / 30);
const PLANS = {
  two: { label: 'Two counters, all day (Wren\'s plan)', short: 'two counters' },
  twelve: { label: 'Twelve counters, all day', short: 'twelve counters' },
  flex: { label: 'Open counters as the queue grows, close them as it shrinks', short: 'counters that follow the queue' },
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
  f.ties ||= {};          // worry id -> trait ids tied to it
  f.rank ||= [];          // trait ids on the ranking board, top first
  f.top ||= [];           // the agreed top three
  f.guild ||= 0;          // 0 not met, 1 tying strings, 2 strings done, 3 ranking, 4 top three, 5 agreed
  f.fest ||= 0;           // 0 not met, 1 met, 2 after the first run, 3 done
  f.festRuns ||= [];
  const place = (name, x, y, z, rotY = 0) => prop(name).then((p) => {
    if (!p) return null;
    const m = new THREE.Mesh(p.geometry, p.material);
    m.position.set(x, y, z); m.rotation.y = rotY;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let talking = 0;
  const chatting = (fn) => async (...a) => { talking++; try { return await fn(...a); } finally { talking--; } };

  // ── Atmosphere: lamplit back rooms, open to a deep night sky ──
  atmosphere(ctx, group, {
    sky: [0x0e0a20, 0x3a2440, 0x150d18],
    fog: [38, 120],
    hemi: [0x8f86d8, 0x4a3020, 0.95],
    sun: { color: 0xc8c0ff, intensity: 1.2, pos: [-10, 26, 12], shadow: 24 },
    rim: { color: 0xffa060, intensity: 0.8, pos: [18, 9, -20] },
    lamps: [
      { color: 0xffb46a, pos: [-9, 6, 0], w: 16, h: 3 },
      { color: 0xffd27a, pos: [9, 6, -8], w: 16, h: 3 },
      { color: 0x8a6fd0, pos: [0, 30, -6], w: 30, h: 10 },
    ],
    envIntensity: 0.45,
  });
  const drift = dust(group, { count: 90, box: [34, 6, 27], centre: [0, 3, -1.5], color: 0xffd8a0, size: 0.08 });

  // ── Floor and walls ──
  const ground = add({ x: 0, z: -1.5, top: 0, w: 36, h: 1, d: 29, color: 0x6b5a4c });   // x -18..18, z -16..13
  const WALL = 0x5e4638;
  add({ x: 0, z: -16.2, top: 3.2, w: 36.8, h: 3.2, d: 0.4, color: WALL });
  add({ x: -18.2, z: -1.5, top: 3.2, w: 0.4, h: 3.2, d: 29.8, color: WALL });
  add({ x: 18.2, z: -1.5, top: 3.2, w: 0.4, h: 3.2, d: 29.8, color: WALL });
  add({ x: -10.1, z: 13.2, top: 3.2, w: 16.2, h: 3.2, d: 0.4, color: WALL });
  add({ x: 10.1, z: 13.2, top: 3.2, w: 16.2, h: 3.2, d: 0.4, color: WALL });
  add({ x: 0, z: -7.5, top: 3.2, w: 0.4, h: 3.2, d: 17, color: WALL });   // between the two halls
  // A coping of stone along the top of every wall, and lanterns along them.
  {
    const runs = [[-18, -16, 18, -16], [-18, 13, -2, 13], [2, 13, 18, 13], [-18, -16, -18, 13], [18, -16, 18, 13], [0, -16, 0, 1]];
    const spots = [];
    for (const [x0, z0, x1, z1] of runs) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        spots.push([x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, x0 === x1 ? Math.PI / 2 : 0]);
      }
    }
    const cope = new THREE.InstancedMesh(boxGeo(2, 0.8, 0.4), mat(0x7a7166, { vertexColors: true }), spots.length);
    spots.forEach(([x, z, r], i) => cope.setMatrixAt(i, m4.compose(at.set(x, 3.4, z), q.setFromAxisAngle(UP, r), sc.set(1, 0.5, 1.2))));
    cope.receiveShadow = true;
    dress(cope, 'Parapet');
    group.add(cope);
    const lamps = [[-17.6, -12], [-17.6, -2], [-17.6, 6], [17.6, 2], [17.6, -9.5], [-0.5, -14], [0.5, -4], [-12, 12.6], [12, 12.6], [-17.6, 10.5], [17.6, 10.5], [-6, -15.6], [6, -15.6]];
    const lan = new THREE.InstancedMesh(boxGeo(0.3, 1.6, 0.3), mat(0x2e3238, { vertexColors: true }), lamps.length);
    lamps.forEach(([x, z], i) => lan.setMatrixAt(i, m4.makeTranslation(x, 0.8, z)));
    lan.castShadow = true;
    dress(lan, 'Lantern');
    group.add(lan);
    const hp = [], hc = [];
    for (const [x, z] of lamps) { hp.push(x, 1.4, z); hc.push(1, 0.72, 0.4); }
    group.add(halos(hp, hc, 1.6));
  }

  // Someone has screwed old office tubes to the walls since. Now and then one flickers.
  const tubeSpots = [];
  for (const z of [-11, -3, 4.5]) tubeSpots.push([-17.88, 2.85, z, Math.PI / 2], [17.88, 2.85, z + 1.5, Math.PI / 2]);
  for (const x of [-12, 9]) tubeSpots.push([x, 2.85, -15.88, 0]);
  const flicker = tubes(group, tubeSpots, { onFlicker: flutter, length: 1.5 });

  // A narrow door marked for staff. Behind it the corridor goes on further than it should.
  const staff = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 1.0), mat(0xb9a86a, { roughness: 0.9 }));
  staff.position.set(-17.95, 1.05, 8.3);
  group.add(staff);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x8a8f96, { metalness: 0.8, roughness: 0.3 }));
  knob.position.set(-17.88, 1.0, 7.95);
  group.add(knob);
  const BACK = ['translate', 'topthree', 'implicit'];
  const staffOpen = () => BACK.every((k) => state.keystones.has(k));
  ui.label('Staff only', 'sign', V(-17.7, 2.45, 8.3)).maxDist = 14;
  lensLabels.push(ui.label(staffOpen() ? 'Leads to: the Measures Floor<br><small>Chapter 6</small>' : 'Leads to: <span class="bad">not on any plan</span>', 'lens', V(-17.6, 1.6, 8.3)));
  interactables.push({ pos: V(-17, 0, 8.3), radius: 1.8, actions: { KeyE: { label: 'Open the staff door', btn: 'Open', fn: () => {
    flutter();
    // Once the Back Rooms are done, the corridor behind it finally leads somewhere: Chapter 6.
    if (staffOpen()) return ctx.goto('measures');
    return ui.dialog('Staff only', [
      'You open the door a crack. Behind it is a corridor of yellowed wallpaper and damp carpet under buzzing tubes. It turns a corner, and then another, and every turn looks like the one before.',
      'Nobody drew this on any plan. It feels like the kind of place that grows when nobody writes down why a room exists.',
      'You close the door again. Somewhere behind it, a tube flickers.',
      `Perhaps once the guild and the festival are sorted out (${BACK.filter((k) => state.keystones.has(k)).length} of 3 keystones here), you'll feel brave enough to follow it.`,
    ]);
  } } } });

  // ── The way in from the Bazaar, and back ──
  const portal = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 8, 24), glow(0xffc98a, 1.2));
  portal.position.set(0, 1.8, 12.2); group.add(portal);
  portal.add(halo(0xffc98a, 4.5, 0.5));
  ui.label('Back to the Bazaar', 'sign', V(0, 3.7, 12.2));
  interactables.push({ pos: V(0, 0, 11.8), radius: 2.2, actions: { KeyE: { label: 'Return to the -ilities Bazaar', btn: 'Go', fn: () => ctx.goto('bazaar', 'backrooms') } } });
  ui.label('The Guild Hall', 'sign', V(-9, 4.6, -15.6)).maxDist = 40;
  ui.label('Festival Ticket Office', 'sign', V(9, 4.6, -15.6)).maxDist = 40;

  // ════════════════════════════════════════════
  // The guild hall: strings from worries to characteristics
  // ════════════════════════════════════════════
  const STRING_GEO = new THREE.CylinderGeometry(0.035, 0.035, 1, 6, 1).translate(0, 0.5, 0);
  function stretch(mesh, a, b) {
    at.subVectors(b, a);
    const len = at.length();
    mesh.position.copy(a);
    mesh.quaternion.setFromUnitVectors(UP, at.normalize());
    mesh.scale.set(1, Math.max(0.01, len), 1);
  }
  const postTop = (x, z, h = 1.2) => V(x, h + 0.02, z);
  const posts = {};
  for (const w of WORRIES) {
    const s = add({ x: w.x, z: WORRY_Z, top: 1.2, w: 0.36, h: 1.2, d: 0.36, color: 0x8a5f38 });
    dress(s.mesh, 'Post');
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 16), glow(w.color, 1.2));
    ring.rotation.x = Math.PI / 2; ring.position.set(w.x, 1.26, WORRY_Z);
    group.add(ring);
    const lbl = ui.label('', 'sign', V(w.x, 2.4, WORRY_Z));
    lbl.maxDist = 16;
    posts[w.id] = { ...w, top: postTop(w.x, WORRY_Z), lbl };
  }
  const traitPosts = {};
  TRAITS.forEach((t, i) => {
    const x = traitX(i);
    const s = add({ x, z: TRAIT_Z, top: 1.2, w: 0.36, h: 1.2, d: 0.36, color: 0x8a5f38 });
    dress(s.mesh, 'Post');
    const lbl = ui.label(t.term, 'sign', V(x, 1.95, TRAIT_Z));
    lbl.maxDist = 14;
    const lens = ui.label(t.what, 'lens', V(x, 1.55, TRAIT_Z + 0.3));
    lens.maxDist = 12;
    lensLabels.push(lens);
    traitPosts[t.id] = { ...t, x, top: postTop(x, TRAIT_Z), lbl };
  });
  // The three parts of agility rise out of the floor when agility is tied.
  const agX = traitPosts.agility.x;
  const parts = PARTS.map((name, i) => {
    const x = agX - 0.9 + i * 0.9, z = TRAIT_Z + 1.7;
    const m = new THREE.Mesh(boxGeo(0.36, 1.2, 0.36), mat(0x8a5f38, { vertexColors: true }));
    m.castShadow = true;
    m.scale.setScalar(0.7);
    dress(m, 'Post');
    group.add(m);
    const lbl = ui.label(name, '', V(x, 1.35, z));
    lbl.maxDist = 12;
    const str = new THREE.Mesh(STRING_GEO, glow(WORRIES[1].color, 1));
    group.add(str);
    return { m, x, z, lbl, str, rise: f.ties.rival?.includes('agility') ? 1 : 0 };
  });
  // Tied strings: one mesh per tie, made when needed.
  const strings = new Map();
  function stringFor(wid, tid) {
    const key = wid + ':' + tid;
    if (!strings.has(key)) {
      const m = new THREE.Mesh(STRING_GEO, glow(posts[wid].color, 1));
      group.add(m);
      stretch(m, posts[wid].top, traitPosts[tid].top);
      strings.set(key, m);
    }
    return strings.get(key);
  }
  for (const [wid, tids] of Object.entries(f.ties)) for (const tid of tids) stringFor(wid, tid);
  const carried = new THREE.Mesh(STRING_GEO, glow(0xffffff, 1));
  carried.visible = false;
  group.add(carried);
  let holding = null;   // the worry whose string you're carrying

  const tied = (wid) => f.ties[wid] || [];
  const worryDone = (w) => w.needs.every((n) => tied(w.id).includes(n));
  const allTied = () => WORRIES.every(worryDone);
  function refreshPosts() {
    for (const w of WORRIES) {
      const p = posts[w.id];
      p.lbl.set(`${worryDone(w) ? '✓ ' : ''}${w.who}'s worry<br><small>${tied(w.id).length} of ${w.needs.length} tied</small>`);
    }
    const ag = traitPosts.agility;
    ag.lbl.set(tied('rival').includes('agility') ? 'Agility<br><small>made of three parts</small>' : 'Agility');
  }
  refreshPosts();

  async function readWorry(w) {
    if (holding === w) { holding = null; return ui.toast('You hang the string back on its post.'); }
    if (holding) { holding = null; }
    if (f.guild < 1) return talkHadley();
    if (worryDone(w)) return ui.dialog(`${w.who}'s worry`, [`"${w.text}"`, 'Every string from this post is tied.']);
    await ui.dialog(`${w.who}'s worry`, [`"${w.text}"`, 'Take a string from this post to the characteristic it really means.']);
    holding = w;
    carried.material = glow(w.color, 1);
    carried.visible = true;
  }
  async function tieTo(t) {
    const w = holding;
    holding = null; carried.visible = false;
    if (tied(w.id).includes(t.id)) return ui.toast(`That string is already tied to ${t.term}.`);
    if (!w.needs.includes(t.id)) {
      const owner = WORRIES.find((o) => o.needs.includes(t.id));
      const why = t.why?.[w.id]
        || (owner ? `The string springs back. ${t.term} answers ${owner.who}'s worry, not ${w.who}'s. Read ${w.who}'s again: what would they fail without?`
          : `The string springs back. Nothing in ${w.who}'s words asks for ${t.term.toLowerCase()}.`);
      return ui.toast(why, 'bad', 6500);
    }
    (f.ties[w.id] ||= []).push(t.id); save();
    stringFor(w.id, t.id);
    refreshPosts();
    if (t.id === 'agility') await splitAgility();
    else ui.toast(`${w.who}'s worry, translated: ${t.term.toLowerCase()}.`, 'good');
    if (allTied() && f.guild < 2) await stringsDone();
  }
  const splitAgility = chatting(async () => {
    await ui.dialog('Pell', [
      'Agility! Yes, that\'s exactly it. We have to be agile.',
      'Only, the developers asked me how they\'d build an agility. Or test one. I didn\'t know what to tell them.',
    ]);
    await ui.dialog('Gilly, over the radio', [
      'Pell\'s found a big one. Agility isn\'t one thing. You can\'t build it, or measure it, on its own.',
      'It\'s made of other characteristics: modularity, so a change stays in one place; testability, so you know quickly that it works; and deployability, so you can release it any day you like.',
      'Like "we need resilience" in a datacentre meeting. Nobody buys a resilience. You buy redundant power, a second site and a tested failover, and those add up to it.',
    ]);
    for (const p of parts) p.rise = Math.max(p.rise, 0.001);
  });
  const stringsDone = chatting(async () => {
    f.guild = 2; save();
    await ui.dialog('Hadley', [
      'Look at that. Every worry we had, in the developers\' language. Interoperability, scalability, agility, simplicity, feasibility.',
      'None of us said a single one of those words.',
    ]);
    await ui.dialog('Gilly, over the radio', [
      'That\'s the job. People who run a business talk about mergers, rivals and money. Those are domain concerns, and the architect translates them into characteristics.',
      'And when a word like agility turns out to be several at once, you break it down until each part is something a team can actually build.',
    ]);
    ctx.spawnKeystone('translate', V(-9.5, 1.4, -8.2));
  });

  for (const w of WORRIES) {
    const p = posts[w.id];
    interactables.push({
      pos: V(w.x, 0, WORRY_Z + 1), radius: 1.9,
      actions: { KeyE: {
        label: () => (holding === w ? 'Hang the string back on its post' : `Read ${w.who}'s worry`),
        btn: () => (holding === w ? 'Hang up' : 'Read'),
        fn: chatting(() => readWorry(w)),
      } },
    });
  }
  TRAITS.forEach((t) => {
    const tp = traitPosts[t.id];
    interactables.push({
      pos: V(tp.x, 0, TRAIT_Z + 0.9), radius: 1.2,
      actions: { KeyE: {
        label: () => (holding ? `Tie ${holding.who}'s string to ${t.term}` : `${t.term}: ${t.what}`),
        btn: () => (holding ? 'Tie' : 'Look'),
        fn: () => (holding ? tieTo(t) : ui.toast(`${t.term}: ${t.what}.${f.guild < 1 ? ' Talk to Hadley first.' : holding ? '' : ' Bring a string from one of the worries.'}`)),
      } },
    });
  });

  // ── The guild council: Hadley, Pell and Tamsin ──
  const hadley = actor('clerk', { body: 0x2b3a5c, skin: 0xc68f6a });
  const pell = actor('merchant', { body: 0x2f8f83, skin: 0x8d5a3b });
  const tam = actor('florist', { body: 0xd0527a, skin: 0xf0c4a0 });
  const council = [
    { name: 'Hadley', a: hadley, post: V(-13.2, 0, -12.6), seat: V(TX, 0, TZ - 1.5) },
    { name: 'Pell', a: pell, post: V(-8.2, 0, -12.6), seat: V(TX - 2.6, 0, TZ) },
    { name: 'Tamsin', a: tam, post: V(-3.2, 0, -12.6), seat: V(TX + 2.6, 0, TZ) },
  ];
  for (const c of council) {
    c.a.group.position.copy(f.guild >= 2 ? c.seat : c.post);
    group.add(c.a.group);
    c.lbl = ui.label(c.name, 'sign', V());
    c.lbl.maxDist = 16;
    interactables.push({
      pos: c.a.group.position, radius: 1.8,
      get enabled() { return !holding; },
      actions: { KeyE: { label: `Talk to ${c.name}`, btn: 'Talk', fn: chatting(() => talkCouncil(c.name)) } },
    });
  }
  async function talkHadley() {
    if (f.guild < 1) {
      f.guild = 1; save();
      return ui.dialog('Hadley, the guild clerk', [
        'Ah, the new owner of the old data centre! Welcome to the guild hall. We\'re building one online market for every shop in town.',
        'The developers keep asking us for a list of "-ilities". Pell, Tamsin and I have each pinned our biggest worry to a post instead. That\'s the best we can do.',
        'Would you translate for us? Take a string from each worry and tie it to whatever it really means, on the posts across the hall.',
      ]);
    }
    return null;
  }
  async function talkCouncil(name) {
    if (f.guild < 1) return talkHadley();
    if (f.guild === 1) {
      const w = WORRIES.find((o) => o.who === name);
      return ui.dialog(name, [worryDone(w) ? 'Mine\'s done. Help the others with theirs.' : `My worry's on the post in front of me. "${w.text}"`]);
    }
    if (f.guild === 2) {
      if (!state.keystones.has('translate')) return ui.dialog(name, ['There\'s a keystone glowing in the middle of the hall. Isn\'t that yours?']);
      f.guild = 3; f.rank = []; f.rankTries = 0; save();
      return ui.dialog('Hadley', [
        'Now, the developers want our characteristics in order, one to five, so they know which wins when two disagree.',
        'Put them on the ranking board by the west wall, would you? It shouldn\'t take long. We all agree, really.',
      ]);
    }
    if (f.guild === 3) return ui.dialog(name, ['The ranking board\'s by the west wall. One to five.']);
    if (f.guild === 4) return ui.dialog(name, ['Three, in no order. Put them on the table. We\'ll each say whether we can live with them.']);
    return ui.dialog(name, {
      Hadley: ['Three characteristics, and everyone at this table signed up to them. That\'s never happened before.'],
      Pell: ['The developers have started splitting the code into modules already. Next new idea from over the river, we\'ll be ready.'],
      Tamsin: ['Joss says the developers asked him to help. Apparently my nephew is a "deployability" person now.'],
    }[name]);
  }

  // ── The ranking board, and the top three on the table ──
  const boardS = add({ x: -16.4, z: 4, top: 2.2, w: 0.2, h: 2.2, d: 2.4, color: 0xa77b4f });
  boardS.mesh.rotation.y = Math.PI / 2;
  dress(boardS.mesh, 'FixBoard');
  const boardLbl = ui.label('', 'sign', V(-16.1, 2.9, 4));
  boardLbl.maxDist = 16;
  const tableS = add({ x: TX, z: TZ, top: 0.8, w: 3.6, h: 0.8, d: 1.6, color: 0x8a5f38 });
  dress(tableS.mesh, 'CouncilTable');
  const slates = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(boxGeo(0.6, 0.8, 0.12), mat(0x3a4048, { vertexColors: true }));
    m.position.set(TX - 0.9 + i * 0.9, 1.2, TZ + 0.2);
    m.castShadow = true;
    dress(m, 'Tablet');
    group.add(m);
    return { m };
  });
  // One label for the whole table: neighbouring labels would hide each other.
  const tableLbl = ui.label('', 'sign', V(TX, 2.1, TZ + 0.2));
  tableLbl.maxDist = 16;
  const termOf = (id) => TRAITS.find((t) => t.id === id).term;
  const LIST = ['interop', 'scale', 'agility', 'simple', 'feasible'];
  function refreshBoard() {
    if (f.guild < 3) boardLbl.set('Ranking board<br><small>empty</small>');
    else if (f.guild === 3) {
      const rows = f.rank.map((id, i) => `${i + 1}. ${termOf(id)}`).join('<br>');
      boardLbl.set(`Ranking board · 1 to 5<br><small>${rows || 'nothing yet'}${f.rankTries ? `<br>meeting so far: ${f.rankTries * 45} minutes` : ''}</small>`);
    } else boardLbl.set('Top three<br><small>in no order · on the table</small>');
    for (const s of slates) s.m.visible = f.guild >= 4;
    const kept = LIST.filter((id) => !f.top.includes(id));
    tableLbl.set(f.guild >= 5
      ? `Top three, in no order<br><small>${f.top.map(termOf).join(' · ')}<br>kept on file as considered: ${kept.map((id) => termOf(id).toLowerCase()).join(', ')}</small>`
      : `Top three, in no order<br><small>${f.top.length ? f.top.map(termOf).join(' · ') : 'three empty slates'}</small>`);
    tableLbl.show = f.guild >= 4;
  }
  refreshBoard();

  const rankOne = chatting(async () => {
    const left = LIST.filter((id) => !f.rank.includes(id));
    const pick = await ui.dialog('Ranking board', [`Which characteristic goes at number ${f.rank.length + 1}?`], [...left.map(termOf), 'Not now']);
    if (pick < 0 || pick >= left.length) return;
    f.rank.push(left[pick]);
    const lines = SQUABBLES[Math.min(f.rankTries, SQUABBLES.length - 1)];
    f.rankTries++;
    if (f.rank.length >= 2) [f.rank[0], f.rank[1]] = [f.rank[1], f.rank[0]];   // someone always swaps the top two
    save(); refreshBoard();
    for (const [who, line] of lines) await ui.dialog(who, [line]);
    if (f.rankTries >= 3) {
      await ui.dialog('Gilly, over the radio', [
        'Two hours and fifteen minutes, and the board still isn\'t full. You\'ll be in there till midsummer.',
        'Ranking every characteristic makes everyone fight over every position. Ask a different question: which three matter most? No order between them.',
        'Three is far easier to agree on, and it stops the design trying to be everything at once. The other two aren\'t thrown away. They\'re written down as considered.',
        'Clear the board and put three slates on the council table.',
      ]);
      f.guild = 4; f.rank = []; f.top = []; save(); refreshBoard();
    }
  });
  interactables.push({
    pos: V(-15.2, 0, 4), radius: 1.9,
    get enabled() { return f.guild === 3 || f.guild === 4; },
    actions: { KeyE: {
      label: () => (f.guild === 3 ? 'Rank the characteristics' : 'Ranking board · cleared'),
      btn: () => (f.guild === 3 ? 'Rank' : 'Look'),
      fn: () => (f.guild === 3 ? rankOne() : ui.toast('Cleared. Three slates on the council table instead, in no order.')),
    } },
  });
  const chooseThree = chatting(async () => {
    f.top = []; refreshBoard();
    while (f.top.length < 3) {
      const left = LIST.filter((id) => !f.top.includes(id));
      const pick = await ui.dialog('The council table', [
        f.top.length ? `On the table: ${f.top.map(termOf).join(', ')}. Choose another. Order doesn't matter.` : 'Choose three characteristics for the slates. Order doesn\'t matter.',
      ], [...left.map(termOf), 'Clear the table']);
      if (pick < 0 || pick >= left.length) { f.top = []; save(); refreshBoard(); return; }
      f.top.push(left[pick]); save(); refreshBoard();
    }
    const lost = ['Hadley', 'Pell', 'Tamsin'].filter((n) => !f.top.some((id) => OWNER[id] === n));
    if (lost.length) {
      await ui.dialog(lost[0], [MISSING[lost[0]]]);
      await ui.dialog('Hadley', ['We can\'t all sign up to that. Try another three.']);
      f.top = []; save(); refreshBoard();
      return;
    }
    f.guild = 5; save(); refreshBoard();
    await ui.dialog('Hadley', [
      `${f.top.map(termOf).join(', ')}. In no order. Pell?`,
    ]);
    await ui.dialog('Pell', ['I can live with that.']);
    await ui.dialog('Tamsin', ['So can I. And it took five minutes, not five hours.']);
    await ui.dialog('Gilly, over the radio', [
      'Three characteristics, agreed, and every one traces back to something somebody actually worried about.',
      'The other two are kept on file as considered. The design mustn\'t make them impossible, but they don\'t get to shape it. When two of the three pull against each other, that\'s when you sit down together and talk trade-offs.',
    ]);
    ctx.spawnKeystone('topthree', V(TX, 1.5, TZ + 1.5));
  });
  interactables.push({
    pos: V(TX, 0, TZ + 1.3), radius: 1.8,
    get enabled() { return f.guild === 4 && !holding; },
    actions: { KeyE: { label: 'Choose the top three', btn: 'Choose', fn: chooseThree } },
  });

  // ════════════════════════════════════════════
  // The ticket hall: sale day
  // ════════════════════════════════════════════
  const BX = (i) => 2.6 + i * 1.15;
  const BZ = -14.5;
  {
    const s = add({ x: BX(5.5), z: BZ, top: 2.6, w: N_COUNTERS * 1.15, h: 2.6, d: 1.0, color: 0x8a5f38 });
    s.mesh.visible = false; s.keepShadow = true;
    const booths = new THREE.InstancedMesh(boxGeo(1.15, 2.6, 1.0), mat(0x8a5f38, { vertexColors: true }), N_COUNTERS);
    for (let i = 0; i < N_COUNTERS; i++) booths.setMatrixAt(i, m4.makeTranslation(BX(i), 1.3, BZ));
    booths.castShadow = true; booths.receiveShadow = true;
    dress(booths, 'Booth');
    group.add(booths);
  }
  const shutters = new THREE.InstancedMesh(boxGeo(0.95, 1.2, 0.06), mat(0x6b4a2e, { vertexColors: true }), N_COUNTERS);
  group.add(shutters);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), N_COUNTERS);
  for (let i = 0; i < N_COUNTERS; i++) lamps.setMatrixAt(i, m4.makeTranslation(BX(i), 2.82, BZ + 0.45));
  group.add(lamps);
  const LAMP = { open: new THREE.Color(0.4, 2, 0.6), warm: new THREE.Color(2, 1.4, 0.3), shut: new THREE.Color(0.35, 0.08, 0.06) };
  for (let i = 0; i < N_COUNTERS; i++) lamps.setColorAt(i, LAMP.shut);   // before the first frame, so WebGPU builds the shader with colours
  // Ropes between the rows of the queue.
  for (const [z, x0, x1] of [[-11.0, 3.4, 15.4], [-9.8, 2.4, 13.8]]) {
    const rope = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, 0.05), glow(0xb0302a, 0.6));
    rope.position.set((x0 + x1) / 2, 0.9, z);
    group.add(rope);
    const stands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.12, 0.95, 6), mat(0xc9a24a, { metalness: 0.6, roughness: 0.4 }), 4);
    for (let i = 0; i < 4; i++) stands.setMatrixAt(i, m4.makeTranslation(x0 + (x1 - x0) * i / 3, 0.47, z));
    group.add(stands);
  }
  // Doorways for the town to come in and go out by.
  for (const [z, txt] of [[-6, 'Way in'], [-12.6, 'Way out']]) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshBasicMaterial({ color: 0x1a0f0a }));
    d.position.set(17.98, 1.2, z); d.rotation.y = -Math.PI / 2;
    group.add(d);
    const h = halo(0xffb46a, 2.2, 0.35);
    h.position.set(17.7, 2.6, z);
    group.add(h);
    ui.label(txt, '', V(17.4, 2.8, z)).maxDist = 18;
  }
  const scoreLbl = ui.label('', 'sign', V(BX(5.5), 4.1, BZ));
  scoreLbl.maxDist = 40;

  // People: a body and a head each, two instanced meshes for the whole town.
  const NP = ARRIVALS.length;
  const bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.24, 0.95, 7).translate(0, 0.48, 0), mat(0xffffff), NP);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6).translate(0, 1.16, 0), mat(0xffffff), NP);
  bodies.castShadow = true;
  bodies.frustumCulled = false; heads.frustumCulled = false;
  group.add(bodies, heads);
  const COATS = [0x3b7bd4, 0xe67e22, 0x2e9e6a, 0x8e5ab8, 0xd0b040, 0x4fb0c0, 0xc05a5a, 0x6a8a4a].map((c) => new THREE.Color(c));
  const SKINS = [0xf0c8a0, 0xc68f6a, 0x8d5a3b, 0xe2a982].map((c) => new THREE.Color(c));
  const RED = new THREE.Color(0xff3a2a), GONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const people = ARRIVALS.map((t0, i) => ({ t0, i, st: 'wait', pos: V(17.6, 0, -6), tgt: V(17.6, 0, -6), joined: 0, coat: COATS[i % COATS.length] }));
  people.forEach((p, i) => { heads.setColorAt(i, SKINS[(i * 7) % SKINS.length]); bodies.setColorAt(i, p.coat); });
  const slot = (k) => {
    const r = Math.floor(k / 12), j = k % 12;
    // Snaking: the front row runs east to west, the next west to east, and so on.
    return at.set(r % 2 === 0 ? 14.55 - j * 1.05 : 3 + j * 1.05, 0, -11.6 + r * 1.2);
  };

  let run = null;
  let simSpeed = 1;   // tests turn this up
  function startDay(plan) {
    run = {
      plan, t: 0, acc: 0, next: 0, queue: [], sold: 0, lost: 0, cs: 0,
      counters: Array.from({ length: N_COUNTERS }, (_, i) => ({ open: plan === 'twelve' || i < (plan === 'two' ? 2 : 1), warm: 0, busy: 0, idle: 0, who: null })),
      done: false,
    };
    for (const p of people) { p.st = 'wait'; p.pos.set(17.6, 0, -6); bodies.setColorAt(p.i, p.coat); }
    bodies.instanceColor.needsUpdate = true;
  }
  function leave(p, gaveUp) {
    p.st = 'leave';
    if (gaveUp) { p.tgt.set(17.6, 0, -6); bodies.setColorAt(p.i, RED); bodies.instanceColor.needsUpdate = true; run.lost++; }
    else p.tgt.set(17.6, 0, -12.6);
  }
  function step() {
    const r = run, c = r.counters;
    // Arrivals: join the queue, or give up straight away if the hall is full.
    while (r.next < NP && people[r.next].t0 <= r.t) {
      const p = people[r.next++];
      p.pos.set(17.6, 0, -6);
      if (r.queue.length >= HALL) { p.pos.set(15.8, 0, -6.4); leave(p, true); continue; }   // peeks in, sees the queue, goes home
      p.st = 'queue'; p.joined = r.t;
      r.queue.push(p);
    }
    for (let i = r.queue.length - 1; i >= 0; i--) {
      if (r.t - r.queue[i].joined > PATIENCE) leave(r.queue.splice(i, 1)[0], true);
    }
    if (r.plan === 'flex') {
      const want = Math.min(N_COUNTERS, Math.max(1, Math.ceil(r.queue.length / 2)));
      let n = c.filter((x) => x.open || x.warm > 0).length;
      for (const x of c) { if (n >= want) break; if (!x.open && x.warm <= 0) { x.warm = WARM; n++; } }
      for (const x of c) if (x.warm > 0 && (x.warm -= STEP) <= 0) x.open = true;
      for (let i = c.length - 1; i >= 0; i--) {
        const x = c[i];
        if (x.open && x.busy <= 0 && x.idle > 2 && n > want) { x.open = false; n--; }
      }
    }
    c.forEach((x, i) => {
      if (!x.open && x.warm <= 0) return;
      r.cs += STEP;
      if (!x.open) return;
      if (x.busy > 0) {
        x.busy -= STEP; x.idle = 0;
        if (x.busy <= 0) { r.sold++; leave(x.who, false); x.who = null; }
      } else if (r.queue.length) {
        const p = r.queue.shift();
        p.st = 'serve'; p.tgt.set(BX(i), 0, BZ + 1.2);
        x.busy = SERVE; x.who = p; x.idle = 0;
      } else x.idle += STEP;
    });
    r.t += STEP;
    if (r.t >= DAY) {
      for (const p of r.queue.splice(0)) leave(p, true);   // the doors shut at five
      r.done = true;
    }
  }
  const hours = (cs) => Math.round(cs * 8 / DAY);
  const busyPct = (r) => Math.round(100 * r.sold * SERVE / Math.max(1, r.cs));
  function clock(t) {
    const m = Math.min(8 * 60, Math.round(t / DAY * 8 * 60));
    return `${9 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  }
  function refreshScore() {
    if (!run) {
      const last = f.festRuns[f.festRuns.length - 1];
      scoreLbl.set(last ? `Last sale day: ${PLANS[last.plan].short}<br><small>${last.sold} sold · ${last.lost} gave up · ${last.hours} counter hours paid</small>` : 'Festival tickets<br><small>on sale 1 May, 9:00</small>');
      return;
    }
    const open = run.counters.filter((x) => x.open).length;
    scoreLbl.set(`1 May · ${clock(run.t)} · ${open} open<br><small>${run.sold} sold · ${run.lost} gave up · ${hours(run.cs)} counter hours paid</small>`);
  }
  refreshScore();

  // The control lever, the lectern and Wren.
  const LV = V(9.5, 0, -2.5);
  const lever = add({ x: LV.x, z: LV.z, top: 1.2, w: 0.8, h: 1.2, d: 0.6, color: 0x8a6a2a });
  dress(lever.mesh, 'Lever');
  ui.label('Counter lever', 'sign', V(LV.x, 2, LV.z)).maxDist = 14;
  const LC = V(5, 0, -2.5);
  const lect = add({ x: LC.x, z: LC.z, top: 1.2, w: 0.6, h: 1.2, d: 0.5, color: 0x8a5f38 });
  dress(lect.mesh, 'Lectern');
  ui.label('Wren\'s requirements', 'sign', V(LC.x, 2, LC.z)).maxDist = 14;
  const unsaid = ui.label('Unsaid, between the lines:<br>most go in the first hour → a burst: <b>elasticity</b><br>families pay by card → <b>security</b><br>new volunteers every year → <b>simplicity</b><br>and on sale day it had better be up → <b>availability</b>', 'lens', V(LC.x, 1.3, LC.z + 0.8));
  unsaid.maxDist = 14;
  lensLabels.push(unsaid);
  const wren = actor('organiser', { body: 0xe8b923, skin: 0xe8b48e, hat: 0x2e7d5b });
  wren.group.position.set(12.8, 0, -2);
  group.add(wren.group);
  const wrenLbl = ui.label('Wren, the festival organiser', 'sign', V(12.8, 2.5, -2));
  wrenLbl.maxDist = 18;

  const REQS = [
    '1. Sell festival tickets online: day, weekend and family tickets.',
    '2. Tickets go on sale at nine o\'clock on the first of May.',
    '3. Last year, most tickets went in the first hour.',
    '4. Families pay by card.',
    '5. Volunteers run the ticket office, and they change every year.',
  ];
  const readReqs = chatting(() => ui.dialog('Wren\'s requirements', [...REQS, state.lens ? 'Your Lens picks out what the list takes for granted. Look under the scroll.' : 'Everything on it is true. Is everything you need on it?']));
  interactables.push({ pos: V(LC.x, 0, LC.z + 1), radius: 1.7, actions: { KeyE: { label: 'Read Wren\'s requirements', btn: 'Read', fn: readReqs } } });

  const talkWren = chatting(async () => {
    if (run && !run.done) return ui.dialog('Wren', ['Look at them all! Watch the queue.']);
    if (f.fest === 0) {
      f.fest = 1; save();
      return ui.dialog('Wren, the festival organiser', [
        'Hello! I\'m Wren. I run the summer festival, and this year the tickets go online. The ticket office here is how the website will work: every counter is one server selling tickets.',
        'My requirements are on the lectern. Two counters will be plenty. That\'s what the old box office had on an ordinary Saturday.',
        'Pull the lever when you\'re ready, and we\'ll see how the first of May goes.',
      ]);
    }
    if (f.fest === 1) return ui.dialog('Wren', ['Pull the lever by the lectern to open the doors. Two counters, as planned.']);
    if (f.fest === 2) return ui.dialog('Wren', ['Read my requirements again, would you? Something in there must have told us that was going to happen.']);
    return ui.dialog('Wren', ['Every ticket sold, and the counters shut themselves when it went quiet. The treasurer actually smiled.']);
  });
  interactables.push({ pos: V(12.8, 0, -0.8), radius: 1.9, actions: { KeyE: { label: 'Talk to Wren', btn: 'Talk', fn: talkWren } } });

  const pull = chatting(async () => {
    if (f.fest < 1) return talkWren();
    const options = f.fest === 1 ? ['two'] : ['two', 'twelve', 'flex'];
    const pick = await ui.dialog('Counter lever', ['Open the doors on sale day. How should the counters work?'], [...options.map((k) => PLANS[k].label), 'Not yet']);
    if (pick < 0 || pick >= options.length) return;
    startDay(options[pick]);
    ui.toast('Nine o\'clock on the first of May. The doors open.', '', 3000);
  });
  interactables.push({
    pos: V(LV.x, 0, LV.z + 1), radius: 1.7,
    get enabled() { return !run || run.done; },
    actions: { KeyE: { label: 'Pull the counter lever', btn: 'Pull', fn: pull } },
  });

  const dayOver = chatting(async () => {
    const r = run;
    const res = { plan: r.plan, sold: r.sold, lost: r.lost, hours: hours(r.cs), busy: busyPct(r) };
    f.festRuns.push(res); f.festRuns = f.festRuns.slice(-4); save();
    run = null; refreshScore();
    ui.toast(`Five o'clock. ${res.sold} sold, ${res.lost} gave up, ${res.hours} counter hours paid, counters busy ${res.busy}% of the time.`, res.lost > 3 ? 'bad' : '', 7000);
    if (r.plan === 'two') {
      await ui.dialog('Wren', [
        `${res.lost} people gave up and went home! The queue was out of the door by five past nine, and the hall was full until lunchtime.`,
        'Two counters is what we always had. What went wrong?',
      ]);
      if (f.fest < 2) {
        f.fest = 2; save();
        await ui.dialog('Gilly, over the radio', [
          'Look at line three of her requirements. "Most tickets went in the first hour." That isn\'t about how many people come. It\'s about when.',
          'Wren never wrote down a characteristic, but that line asks for one. The lever has more settings now. Try them, and watch the counter hours as well as the queue.',
        ]);
      }
      return;
    }
    if (r.plan === 'twelve') {
      return ui.dialog('Wren', [
        res.lost ? `Better, but ${res.lost} still gave up in the rush.` : 'Everyone got a ticket! But look at the bill.',
        `Twelve counters staffed from nine till five, ${res.hours} counter hours, and they were only busy ${res.busy}% of the time. On the website that's twelve servers all day for one busy hour.`,
        'Big enough for the peak, all the time. There must be a cheaper way to survive one hour.',
      ]);
    }
    if (res.lost > 3) return ui.dialog('Wren', [`Closer, but ${res.lost} still gave up. Try it again?`]);
    await ui.dialog('Wren', [
      `Everyone got a ticket, and only ${res.hours} counter hours! The counters opened as the queue grew and shut again once the rush was over.`,
    ]);
    if (f.fest < 3) {
      f.fest = 3; save();
      await ui.dialog('Gilly, over the radio', [
        'Twelve counters all day is scalability: big enough for more people, all the time. Counters that open for the rush and close after it is elasticity: coping with a burst, then shrinking back.',
        'Nobody wrote "elasticity" on that scroll. It was hiding in line three. Requirements are full of characteristics like that, and some aren\'t on the page at all: card payments that must stay safe, volunteers who need it simple, a site that has to be up at nine on the first of May.',
        'Put your Lens on by the lectern and you\'ll see them. Read every requirement twice: once for what it says, once for what it takes for granted.',
      ]);
      ctx.spawnKeystone('implicit', V(LV.x, 1.4, LV.z + 2.2));
    }
  });

  floor(ground, solids, { base: '#7a6656', gap: '#3e3028', hi: 'rgba(255,230,200,0.06)', vent: false, tile: 2.4, metalness: 0.05, roughness: 0.9 });

  function setLens(on) { for (const l of lensLabels) l.show = on; }
  setLens(state.lens);

  // ── Every frame ──
  const tmpA = V(), tmpB = V();
  function update(dt, t) {
    drift(t);
    flicker(t);
    // The string you're carrying runs from its post to your hand.
    if (holding) {
      tmpB.set(player.pos.x, player.pos.y + 1.1, player.pos.z);
      stretch(carried, posts[holding.id].top, tmpB);
      if (player.pos.distanceTo(tmpA.set(holding.x, 0, WORRY_Z)) > 16) { holding = null; carried.visible = false; ui.toast('The string slipped back to its post.'); }
    }
    // Agility's three parts rise out of the floor.
    for (const p of parts) {
      if (p.rise > 0 && p.rise < 1) p.rise = Math.min(1, p.rise + dt * 0.8);
      const y = 0.42 - (1 - p.rise) * 0.9;   // 0.84 tall once risen, standing on the floor
      p.m.position.set(p.x, y, p.z);
      p.m.visible = p.rise > 0;
      p.str.visible = p.rise >= 1;
      p.lbl.show = p.rise >= 1;
      if (p.rise >= 1) stretch(p.str, traitPosts.agility.top, tmpA.set(p.x, 0.86, p.z));
    }
    // The council stand by their posts, then gather at the table.
    for (const c of council) {
      const a = c.a, g = a.group;
      const goal = f.guild >= 2 ? c.seat : c.post;
      const dx = goal.x - g.position.x, dz = goal.z - g.position.z, d = Math.hypot(dx, dz);
      let walking = false;
      if (d > 0.05) { const s = Math.min(d, dt * 2.6); g.position.x += dx / d * s; g.position.z += dz / d * s; walking = true; }
      const px = player.pos.x - g.position.x, pz = player.pos.z - g.position.z;
      const close = Math.hypot(px, pz) < 6;
      const face = walking ? Math.atan2(dx, dz) : close || talking ? Math.atan2(px, pz) : f.guild >= 2 ? Math.atan2(TX - g.position.x, TZ - g.position.z) : 0;
      let dr = face + Math.PI - g.rotation.y;   // the models face -z
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      g.rotation.y += dr * Math.min(1, dt * 5);
      a.play(walking ? 'Run' : talking && close ? 'Talk' : close && f.guild < 1 && c.name === 'Hadley' ? 'Wave' : 'Idle', 0.25);
      a.speed = walking ? 0.7 : 1;
      a.update(dt);
      c.lbl.pos.set(g.position.x, 2.5, g.position.z);
    }
    {
      const g = wren.group;
      const px = player.pos.x - g.position.x, pz = player.pos.z - g.position.z;
      const close = Math.hypot(px, pz) < 6;
      const face = close || talking ? Math.atan2(px, pz) : Math.PI;
      let dr = face + Math.PI - g.rotation.y;   // the models face -z
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      g.rotation.y += dr * Math.min(1, dt * 4);
      wren.play(talking && close ? 'Talk' : close && f.fest < 1 ? 'Wave' : 'Idle', 0.3);
      wren.update(dt);
    }

    // Sale day runs in fixed steps, so every phone gets the same result.
    if (run && !run.done) {
      run.acc += dt * simSpeed;
      while (run.acc >= STEP && !run.done) { run.acc -= STEP; step(); }
      if (run.done) dayOver();
      refreshScore();
    }
    // Counters: shutters up when open, lamps green, amber while opening.
    const cs = run?.counters;
    for (let i = 0; i < N_COUNTERS; i++) {
      const x = cs ? cs[i] : { open: false, warm: 0 };
      const open = x.open ? 1 : x.warm > 0 ? 1 - x.warm / WARM : 0;
      shutters.setMatrixAt(i, m4.compose(at.set(BX(i), 1.65 + open * 0.9, BZ + 0.47), q.identity(), sc.set(1, 1 - open * 0.85, 1)));
      lamps.setColorAt(i, x.open ? LAMP.open : x.warm > 0 ? LAMP.warm : LAMP.shut);
    }
    shutters.instanceMatrix.needsUpdate = true;
    lamps.instanceColor.needsUpdate = true;
    // People walk to where the queue wants them.
    if (run) run.queue.forEach((p, k) => p.tgt.copy(slot(k)));
    for (const p of people) {
      if (p.st === 'wait' || p.st === 'gone') { bodies.setMatrixAt(p.i, GONE); heads.setMatrixAt(p.i, GONE); continue; }
      tmpA.subVectors(p.tgt, p.pos);
      const d = tmpA.length();
      const s = Math.min(d, dt * 8);
      if (d > 0.001) p.pos.addScaledVector(tmpA, s / d);
      if (p.st === 'leave' && d < 0.1) { p.st = 'gone'; bodies.setMatrixAt(p.i, GONE); heads.setMatrixAt(p.i, GONE); continue; }
      const bob = d > 0.05 ? Math.abs(Math.sin(t * 14 + p.i)) * 0.08 : 0;
      m4.makeTranslation(p.pos.x, bob, p.pos.z);
      bodies.setMatrixAt(p.i, m4); heads.setMatrixAt(p.i, m4);
    }
    bodies.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    portal.rotation.z = t;
  }

  // Put back any keystones earned but not yet collected (e.g. after a reload).
  queueMicrotask(() => {
    if (f.guild >= 2) ctx.spawnKeystone('translate', V(-9.5, 1.4, -8.2));
    if (f.guild >= 5) ctx.spawnKeystone('topthree', V(TX, 1.5, TZ + 1.5));
    if (f.fest >= 3) ctx.spawnKeystone('implicit', V(LV.x, 1.4, LV.z + 2.2));
    if (staffOpen() && !f.staffHint && !f.measIntro) {
      f.staffHint = true; save();
      ui.toast('The staff door in the west wall is ajar.', '', 5000);
    }
    if (!f.backIntro) {
      f.backIntro = true; save();
      ui.dialog('Gilly, over the radio', [
        'These are the Bazaar\'s back rooms, where the real planning happens.',
        'On the left, the merchants\' guild is building an online market for the whole town. On the right, Wren is moving the festival ticket office online.',
        'Here\'s the catch. Nobody in either room will tell you what they need in architect\'s words. They\'ll talk about mergers, rivals, money and queues. Your job is to hear the characteristics in it.',
      ]);
    }
  });

  return {
    group, solids, interactables, update, setLens,
    title: 'The Back Rooms',
    subtitle: 'Chapter 5 · Identifying Architectural Characteristics',
    spawns: { start: { pos: V(0, 0, 4), facing: 0 }, measures: { pos: V(-16.2, 0, 8.3), facing: -Math.PI / 2 } },
    onKeystone(id) {
      if (id === 'translate') ui.toast('Hadley would like a word at the council table.', '', 4000);
    },
    // For tests: the sale-day model.
    sim: { startDay, get run() { return run; }, set speed(v) { simSpeed = v; } },
  };
}
