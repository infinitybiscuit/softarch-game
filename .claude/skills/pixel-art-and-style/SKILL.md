---
name: pixel-art-and-style
description: Create the game's characters, enemies, items, backgrounds, title screen and colour scheme as pixel art drawn in code, from a non-artist's description. Use when someone says "draw", "make a sprite/character/background", "make it look better", "change the colours", "change the theme", "make a new theme" or "animate".
---

# Pixel art and style

The young game maker describes what they want in words; you draw it in code. No image files are needed, which keeps everything original and easy to change.

This is the most fun part for most beginners, so let them lead. Show the sprite grid and explain that each letter is one coloured square. A great first "try it yourself" is changing one letter in a sprite (for example a shirt colour) and seeing it change in the game.

## Themes

The starter has two themes in `web/js/themes.js`: **Manchester United** (`united`: a striker on a striped pitch, catch footballs, dodge yellow cards) and **King Kong** (`kong`: a giant ape on a jungle island, catch bananas, dodge volcano boulders). Each theme has its own colours, `hero`, `good` and `bad` sprites, a `drawBackground()` function, a name and a tagline. The Theme button on the title screen switches between them.

To add a theme, copy a whole theme block, give it a new key, change the pictures, and add the key to `THEME_ORDER`. To change the starting theme, set `START_THEME` in `config.js`.

For the football theme, use the club's colours (red, white, black, gold) but don't draw the club's official badge or real players' faces: the game is public. A made-up badge, number or name on the shirt is fine.

## Drawing sprites

Use `sprite()` from `web/js/pixel.js`. Each row is a string; each character is a colour key from `PALETTE` in `web/js/config.js` (`.` is transparent):

```js
import { sprite, flip, draw as drawSprite } from './pixel.js';

const CAT = sprite([
  '.k....k.',
  'kok..kok',
  'kooooook',
  'kowookwk',
  'kooookok',
  '.kkkkkk.',
]);
const CAT_LEFT = flip(CAT);
// in draw(): drawSprite(ctx, s.player.facing < 0 ? CAT_LEFT : CAT, s.player.x, s.player.y);
```

Guidelines that make pixel art read well at small sizes:

- **Size:** characters 8–16 pixels tall, items 5–8, bosses 24–48. At the default 180x320 view, 12–16 px is a good hero size.
- **Outline** every sprite in the dark outline colour (`k`) so it stands out on any background.
- **Silhouette first:** the shape should be recognisable in one colour. Exaggerate the important feature (big ears, a hat, a briefcase).
- **2–4 colours per sprite** plus outline. Add one lighter highlight and one darker shade for depth.
- **Animate with 2–4 frames:** store frames in an array and pick one with `Math.floor(s.t * 8) % frames.length`. Walking: alternate legs. Idle: a 1-pixel bob.
- **Facing:** use `flip()` rather than drawing both directions.
- Always draw at whole-pixel positions (`drawSprite` rounds for you).

After drawing, run the game and take a screenshot (see `playtest`) so they can see it. Offer two or three variations if the artist is unsure.

## Palette

- Keep one palette in `config.js` and reuse it. Add colours by giving each a single-character key.
- Pick 1 dark (outlines, text), 1 light, 2–3 bright accents, and 1–2 background tones.
- Check contrast: light text on dark backgrounds or dark text on light ones. Score and lives must be readable on a phone in daylight.

## Backgrounds and scenery

- Fill the sky with a flat colour or 2–3 horizontal bands, then layer simple shapes: hills (rows of rectangles of varying height), clouds (3–4 overlapping rectangles), buildings (rectangles with a grid of window pixels).
- **Parallax** gives depth cheaply: draw far layers moving slower than near ones (`x = -(s.t * speed * 0.3) % width`, draw twice side by side to loop).
- Pre-render static backgrounds once into a canvas (like `sprite()` does) and draw that canvas each frame.

## Title and menus

- The game's name, tagline and button colours come from the theme (`name`, `tagline`, `accent`, `accentDark` in `themes.js`).
- For a fancier title, a big sprite or logo can be drawn on the canvas behind the title screen; keep the buttons large.
- Replace `web/icon.svg` with a tiny version of the main character so the browser tab and phone home-screen icon match.

## Juice (makes it feel good)

Small touches that add a lot: a 2–3 frame flash when hit, screen shake for 0.2 s on big hits (offset the whole draw by a random 1–2 px), particles (a few coloured pixels that fly out and fade) when collecting, floating "+10" text that rises and fades, and a short pause or slow-motion on game over.
