// THE GAME RULES. Good things fall from the sky: catch them to score.
// Bad things fall too: touch one and you lose a life. Lose all your lives
// and it's game over. The pictures come from the theme (see themes.js).
//
// Extra rules added on top of the starter:
//   🌟 golden things are rare and worth lots of points
//   🛡️ a shield bubble that blocks the next bad hit
//   🚀 levels: every LEVEL_EVERY points you go up a level and things fall faster
//
// Three jobs live here:
//   newGame()            sets up a fresh game
//   update(s, dt, input) moves everything a tiny bit, 60 times a second
//   draw(ctx, s)         paints the picture you see
import { VIEW_W, VIEW_H } from './config.js';
import { draw as drawSprite, text } from './pixel.js';
import { THEMES } from './themes.js';
import * as audio from './audio.js';

// ── Numbers to experiment with! Change one, save, and play again. ──
const START_LIVES = 3;       // how many lives you start with
const PLAYER_SPEED = 110;    // how fast you run (pixels per second)
const POINTS_PER_CATCH = 1;  // score for each good thing you catch
const POINTS_PER_GOLD = 5;   // score for a golden thing
const FALL_SPEED = 40;       // how fast things fall at the start
const BAD_CHANCE = 0.2;      // 0.2 means 2 in 10 things are bad at the start
const GOLD_CHANCE = 0.05;    // 0.05 means 1 in 20 things is golden
const SHIELD_CHANCE = 0.03;  // how often a shield bubble falls
const CATCH_DISTANCE = 9;    // how close something must be to count as caught
const LEVEL_EVERY = 10;      // points you need for each new level
const LEVEL_SPEED_UP = 12;   // how much faster things fall on each new level

// Set up a brand new game. Everything about the game is kept in one object, s.
export function newGame(themeKey = 'united') {
  return {
    theme: themeKey,
    t: 0,                    // seconds since the game started
    score: 0,
    lives: START_LIVES,
    level: 1,
    banner: 0,               // seconds left to show the "Level 2!" message
    over: false,
    hero: { x: VIEW_W / 2, y: VIEW_H - 32, speed: PLAYER_SPEED, hurt: 0, shield: false },
    things: [],              // everything falling from the sky
    pops: [],                // little "+5" numbers that float up when you catch something
    spawnIn: 0.5,            // seconds until the next thing appears
  };
}

// Pick what kind of thing falls next. The game makes a choice with if / else.
function pickKind(s) {
  const roll = Math.random();
  const badChance = Math.min(0.55, BAD_CHANCE + s.t / 60);
  if (roll < GOLD_CHANCE) return 'gold';
  else if (roll < GOLD_CHANCE + SHIELD_CHANCE && !s.hero.shield) return 'shield';
  else if (roll < GOLD_CHANCE + SHIELD_CHANCE + badChance) return 'bad';
  else return 'good';
}

// Move everything a tiny bit. dt is the time since last time (1/60 of a second).
export function update(s, dt, input) {
  if (s.over) return;
  s.t += dt;
  s.banner = Math.max(0, s.banner - dt);
  const h = s.hero;

  // 1. Move the player: arrow keys or A/D, or follow your finger or mouse.
  let dx = 0;
  if (input.held('ArrowLeft') || input.held('KeyA')) dx -= 1;
  if (input.held('ArrowRight') || input.held('KeyD')) dx += 1;
  if (dx) h.x += dx * h.speed * dt;
  else if (input.pointer.down) h.x += Math.max(-1, Math.min(1, (input.pointer.x - h.x) / 6)) * h.speed * dt;
  h.x = Math.max(8, Math.min(VIEW_W - 8, h.x));   // stay on the screen
  h.hurt = Math.max(0, h.hurt - dt);

  // 2. Drop new things. The longer you survive, the faster and trickier it gets.
  s.spawnIn -= dt;
  if (s.spawnIn <= 0) {
    const levelBoost = (s.level - 1) * LEVEL_SPEED_UP;
    s.things.push({
      x: 8 + Math.random() * (VIEW_W - 16),
      y: -8,
      vy: FALL_SPEED + levelBoost + s.t * 1.2 + Math.random() * 20,
      kind: pickKind(s),
    });
    s.spawnIn = Math.max(0.25, 0.8 - s.t / 80 - (s.level - 1) * 0.03);
  }

  // 3. Move each falling thing and check if it touched the player.
  for (const o of s.things) {
    o.y += o.vy * dt;
    const touching = Math.abs(o.x - h.x) < CATCH_DISTANCE && Math.abs(o.y - h.y) < CATCH_DISTANCE;
    if (touching) {
      o.gone = true;
      catchThing(s, o);
    }
    if (o.y > VIEW_H + 10) o.gone = true;   // fell off the bottom
  }
  s.things = s.things.filter((o) => !o.gone);

  // 4. Float the "+1" numbers upwards and let them fade away.
  for (const p of s.pops) { p.y -= 20 * dt; p.life -= dt; }
  s.pops = s.pops.filter((p) => p.life > 0);

  // 5. Level up! Every LEVEL_EVERY points is a new level.
  const level = 1 + Math.floor(s.score / LEVEL_EVERY);
  if (level > s.level) {
    s.level = level;
    s.banner = 1.5;
    audio.sfx(s.theme === 'kong' ? 'roar' : 'whistle');
  }
}

// What happens when something touches the player depends on what kind it is.
function catchThing(s, o) {
  const h = s.hero;
  if (o.kind === 'good') {
    s.score += POINTS_PER_CATCH;
    s.pops.push({ x: o.x, y: o.y, label: `+${POINTS_PER_CATCH}`, life: 0.6 });
    audio.sfx('coin');
  } else if (o.kind === 'gold') {
    s.score += POINTS_PER_GOLD;
    s.pops.push({ x: o.x, y: o.y, label: `+${POINTS_PER_GOLD}`, life: 1 });
    audio.sfx('gold');
  } else if (o.kind === 'shield') {
    h.shield = true;
    s.pops.push({ x: o.x, y: o.y, label: 'Shield!', life: 1 });
    audio.sfx('shield');
  } else if (h.hurt > 0) {
    // Still flashing from the last hit: nothing happens.
  } else if (h.shield) {
    h.shield = false;          // the shield pops instead of losing a life
    h.hurt = 0.5;
    s.pops.push({ x: o.x, y: o.y, label: 'Blocked!', life: 1 });
    audio.sfx('pop');
  } else {
    s.lives -= 1;
    h.hurt = 1;                // 1 second of flashing, so you can't be hit twice at once
    audio.sfx('hit');
    if (s.lives <= 0) s.over = true;
  }
}

// Paint one picture of the game.
export function draw(ctx, s) {
  const theme = THEMES[s.theme] || THEMES.united;
  theme.drawBackground(ctx, VIEW_W, VIEW_H, s.t);

  for (const o of s.things) drawSprite(ctx, theme[o.kind] || theme.good, o.x, o.y);

  // The player flashes while hurt (drawn only on every other moment).
  const h = s.hero;
  const flashing = h.hurt > 0 && Math.floor(s.t * 12) % 2;
  if (!flashing) drawSprite(ctx, theme.hero, h.x, h.y);
  if (h.shield) {
    ctx.strokeStyle = Math.floor(s.t * 6) % 2 ? '#7fe3ff' : '#ffffff';
    ctx.beginPath(); ctx.arc(Math.round(h.x), Math.round(h.y), 11, 0, Math.PI * 2); ctx.stroke();
  }

  if (s.preview) return;   // the title screen shows the scene without the score

  for (const p of s.pops) text(ctx, p.label, p.x, p.y - 12, { size: 8, align: 'center', color: '#fff6a8' });

  // Score, lives and level in the top-left (the top-right corner is for the pause button).
  text(ctx, `${theme.goodWord} ${s.score}`, 6, 6, { color: theme.textColour });
  text(ctx, '♥'.repeat(Math.max(0, s.lives)), 6, 18, { color: theme.livesColour });
  text(ctx, `Level ${s.level}`, 6, 30, { size: 8, color: theme.textColour });

  if (s.banner > 0) {
    text(ctx, `Level ${s.level}!`, VIEW_W / 2, VIEW_H / 2 - 40, { size: 18, align: 'center', color: '#fff6a8' });
  }
}
