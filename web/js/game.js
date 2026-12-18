// THE GAME RULES. Good things fall from the sky: catch them to score.
// Bad things fall too: touch one and you lose a life. Lose all your lives
// and it's game over. The pictures come from the theme (see themes.js).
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
const PLAYER_SPEED = 90;     // how fast you run (pixels per second)
const POINTS_PER_CATCH = 1;  // score for each good thing you catch
const FALL_SPEED = 40;       // how fast things fall at the start
const BAD_CHANCE = 0.2;      // 0.2 means 2 in 10 things are bad at the start
const CATCH_DISTANCE = 8;    // how close something must be to count as caught

// Set up a brand new game. Everything about the game is kept in one object, s.
export function newGame(themeKey = 'united') {
  return {
    theme: themeKey,
    t: 0,                    // seconds since the game started
    score: 0,
    lives: START_LIVES,
    over: false,
    hero: { x: VIEW_W / 2, y: VIEW_H - 32, speed: PLAYER_SPEED, hurt: 0 },
    things: [],              // everything falling from the sky
    spawnIn: 0.5,            // seconds until the next thing appears
  };
}

// Move everything a tiny bit. dt is the time since last time (1/60 of a second).
export function update(s, dt, input) {
  if (s.over) return;
  s.t += dt;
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
    const bad = Math.random() < Math.min(0.55, BAD_CHANCE + s.t / 60);
    s.things.push({
      x: 8 + Math.random() * (VIEW_W - 16),
      y: -8,
      vy: FALL_SPEED + s.t * 1.5 + Math.random() * 20,
      bad,
    });
    s.spawnIn = Math.max(0.25, 0.8 - s.t / 80);
  }

  // 3. Move each falling thing and check if it touched the player.
  for (const o of s.things) {
    o.y += o.vy * dt;
    const touching = Math.abs(o.x - h.x) < CATCH_DISTANCE && Math.abs(o.y - h.y) < CATCH_DISTANCE;
    if (touching) {
      o.gone = true;
      if (!o.bad) {
        s.score += POINTS_PER_CATCH;
        audio.sfx('coin');
      } else if (h.hurt <= 0) {
        s.lives -= 1;
        h.hurt = 1;            // 1 second of flashing, so you can't be hit twice at once
        audio.sfx('hit');
        if (s.lives <= 0) s.over = true;
      }
    }
    if (o.y > VIEW_H + 10) o.gone = true;   // fell off the bottom
  }
  s.things = s.things.filter((o) => !o.gone);
}

// Paint one picture of the game.
export function draw(ctx, s) {
  const theme = THEMES[s.theme] || THEMES.united;
  theme.drawBackground(ctx, VIEW_W, VIEW_H, s.t);

  for (const o of s.things) drawSprite(ctx, o.bad ? theme.bad : theme.good, o.x, o.y);

  // The player flashes while hurt (drawn only on every other moment).
  const flashing = s.hero.hurt > 0 && Math.floor(s.t * 12) % 2;
  if (!flashing) drawSprite(ctx, theme.hero, s.hero.x, s.hero.y);

  if (s.preview) return;   // the title screen shows the scene without the score

  // Score and lives in the top-left (the top-right corner is for the pause button).
  text(ctx, `${theme.goodWord} ${s.score}`, 6, 6, { color: theme.textColour });
  text(ctx, '♥'.repeat(Math.max(0, s.lives)), 6, 18, { color: theme.livesColour });
}
