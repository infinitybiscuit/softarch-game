// THEMES: how the game looks. Each theme has its own name, colours,
// pixel-art characters and background. The game rules live in game.js and
// work the same for every theme.
//
// Want your own theme? Copy one of these blocks, give it a new key
// (e.g. dragons: { ... }), change the pictures and colours, and add the key
// to THEME_ORDER at the bottom. The Theme button on the title screen will
// then include it.
import { sprite } from './pixel.js';

// ── Theme 1: Manchester United ─────────────────────────────────────────────
// A red-shirted striker at the stadium. Catch the footballs to score goals,
// dodge the yellow cards. (Club colours only: no official badge.)
const UNITED_COLOURS = {
  '.': null,
  k: '#1a1a1a',   // outline
  r: '#da291c',   // United red
  w: '#ffffff',   // white
  y: '#fbe122',   // gold / yellow card
  f: '#f1c27d',   // skin
  h: '#3b2414',   // hair
  b: '#222222',   // black socks
  g: '#ffb300',   // golden ball
  G: '#fff3a0',   // golden shine
  c: '#7fe3ff',   // shield bubble
};

const united = {
  name: 'Red Devils Goal Rush',
  tagline: 'Score goals, grab golden balls, dodge the yellow cards.',
  goodWord: 'Goals',          // what the score counts
  accent: '#da291c',          // button colour
  accentDark: '#8f150c',
  hero: sprite([
    '...kkkkk...',
    '..khhhhhk..',
    '..kfkfkfk..',
    '..kfffffk..',
    '...kkkkk...',
    '.krrrwrrrk.',
    'krrrrrrrrrk',
    'kfkrrrrrkfk',
    '..kwwwwwk..',
    '..kwwkwwk..',
    '..kffkffk..',
    '..kbbkbbk..',
    '..kkk.kkk..',
  ], UNITED_COLOURS),
  good: sprite([            // a football
    '..kkk..',
    '.kwwwk.',
    'kwwkwwk',
    'kwkkkwk',
    'kwwkwwk',
    '.kwwwk.',
    '..kkk..',
  ], UNITED_COLOURS),
  bad: sprite([             // a yellow card
    'kkkkk',
    'kyyyk',
    'kyyyk',
    'kyyyk',
    'kyyyk',
    'kyyyk',
    'kkkkk',
  ], UNITED_COLOURS),
  gold: sprite([            // a golden ball, worth 5 goals
    '..kkk..',
    '.kGggk.',
    'kGgkggk',
    'kgkkkgk',
    'kggkggk',
    '.kgggk.',
    '..kkk..',
  ], UNITED_COLOURS),
  shield: sprite([          // a shield bubble: blocks the next yellow card
    '..ccc..',
    '.cwwwc.',
    'cwrrrwc',
    'cwrwrwc',
    'cwrrrwc',
    '.cwrwc.',
    '..ccc..',
  ], UNITED_COLOURS),
  // The background: a striped pitch with a red stand full of fans at the top.
  drawBackground(ctx, W, H, t) {
    for (let y = 0; y < H; y += 20) {
      ctx.fillStyle = (y / 20) % 2 ? '#2f8f3a' : '#3a9e45';
      ctx.fillRect(0, y, W, 20);
    }
    ctx.fillStyle = '#b3170d';                       // the stand
    ctx.fillRect(0, 0, W, 34);
    for (let x = 2; x < W; x += 4) {                 // fans bobbing up and down
      for (let row = 0; row < 3; row++) {
        const bob = Math.sin(t * 6 + x * 0.7 + row) > 0.6 ? 1 : 0;
        ctx.fillStyle = (x + row * 3) % 7 === 0 ? '#ffffff' : '#ff6b5e';
        ctx.fillRect(x, 6 + row * 9 - bob, 2, 2);
      }
    }
    ctx.fillStyle = '#ffffff';                       // pitch lines
    ctx.fillRect(0, 34, W, 2);
    ctx.fillRect(0, H / 2, W, 1);
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillRect(4, H - 22, W - 8, 1);               // goal line near the player
  },
  textColour: '#ffffff',
  livesColour: '#fbe122',
};

// ── Theme 2: King Kong ─────────────────────────────────────────────────────
// A giant ape on a jungle island. Catch the bananas, dodge the boulders that
// the volcano throws out.
const KONG_COLOURS = {
  '.': null,
  k: '#1a1210',   // outline
  f: '#5a3a22',   // fur
  t: '#c9a27a',   // face and hands
  w: '#ffffff',   // eyes
  y: '#ffd93b',   // banana
  n: '#6b4a1a',   // banana stem
  s: '#8a8f99',   // boulder
  S: '#5c616b',   // boulder shadow
  g: '#ffb300',   // golden banana
  G: '#fff3a0',   // golden shine
  c: '#7fe3ff',   // shield bubble
  l: '#3ecf8e',   // leaf
};

const kong = {
  name: "Kong's Banana Storm",
  tagline: 'Grab bananas, hunt golden ones, dodge the boulders.',
  goodWord: 'Bananas',
  accent: '#e8731c',
  accentDark: '#9c4407',
  hero: sprite([
    '....kkkkkk....',
    '...kffffffk...',
    '..kfttttttfk..',
    '..kftwkkwtfk..',
    '..kfttttttfk..',
    '..kfftkktffk..',
    '.kkffttttffkk.',
    'kffkffffffkffk',
    'kffkffffffkffk',
    'kttkffffffkttk',
    '.kk.kffffk.kk.',
    '...kkk..kkk...',
  ], KONG_COLOURS),
  good: sprite([            // a banana
    '.....kn',
    '....kyk',
    '...kyyk',
    '.kkyyk.',
    'kyyyk..',
    '.kkk...',
  ], KONG_COLOURS),
  bad: sprite([             // a boulder
    '..kkk..',
    '.kssSk.',
    'kswssSk',
    'kssssSk',
    '.kSSSk.',
    '..kkk..',
  ], KONG_COLOURS),
  gold: sprite([            // a golden banana, worth 5 bananas
    '.....kn',
    '....kGk',
    '...kGgk',
    '.kkGgk.',
    'kgggk..',
    '.kkk...',
  ], KONG_COLOURS),
  shield: sprite([          // a leaf bubble: blocks the next boulder
    '..ccc..',
    '.c.l.c.',
    'c.lll.c',
    'cllllc.',
    'c.lnl.c',
    '.c.n.c.',
    '..ccc..',
  ], KONG_COLOURS),
  // The background: a sunset sky, a smoking volcano and jungle trees.
  drawBackground(ctx, W, H, t) {
    const sky = ['#2b1d4a', '#4a2a5e', '#7a3b5e', '#c4604a', '#f0a04b'];
    sky.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 34, W, 34); });
    ctx.fillStyle = '#3a2a33';                        // volcano
    for (let i = 0; i < 70; i++) ctx.fillRect(W / 2 - 10 - i, 110 + i, 20 + i * 2, 1);
    ctx.fillStyle = Math.floor(t * 4) % 2 ? '#ff5a1f' : '#ffb21f';   // glowing top
    ctx.fillRect(W / 2 - 10, 108, 20, 3);
    ctx.fillStyle = 'rgba(220, 200, 210, 0.3)';       // smoke puffs drifting up
    for (let i = 0; i < 4; i++) {
      const y = 100 - ((t * 10 + i * 15) % 60);
      ctx.fillRect(W / 2 - 6 + Math.sin(t + i) * 5, y, 12, 6);
    }
    ctx.fillStyle = '#1f4d2b';                        // jungle
    ctx.fillRect(0, 180, W, H - 180);
    ctx.fillStyle = '#163a20';
    for (let x = -6; x < W; x += 18) {                // tree tops
      ctx.fillRect(x, 170 + (x % 3) * 4, 16, 14);
      ctx.fillRect(x + 4, 164 + (x % 3) * 4, 8, 6);
    }
    ctx.fillStyle = '#2f6b3a';
    ctx.fillRect(0, H - 22, W, 22);                   // the ground Kong walks on
  },
  textColour: '#ffffff',
  livesColour: '#ffd93b',
};

export const THEMES = { united, kong };
export const THEME_ORDER = ['united', 'kong'];
