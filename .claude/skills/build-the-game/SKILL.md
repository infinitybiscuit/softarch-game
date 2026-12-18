---
name: build-the-game
description: Change the starter game (Manchester United and King Kong themes) into the young game maker's own game, one small, explained step at a time. Use when they say "build it", "make the first version", "add a level/enemy/power-up", "change how X works", or describes any gameplay change.
---

# Build the game

The project already contains a working game in `web/`: catch the good things, dodge the bad ones, with a ⚽ Manchester United theme (footballs and yellow cards) and a 🦍 King Kong theme (bananas and boulders). Grow it into the young game maker's own game step by step, keeping the structure that makes it work on phones, computers and GitHub Pages.

Before starting, read `CLAUDE.md`, `PROGRESS.md` and `GAME.md` if they exist. If there's no plan yet, that's fine for small changes; for a bigger change of idea, suggest `my-game-idea` first.

## You are teaching, not just building

- Make **one** change at a time, then show it working.
- After each change, explain in one or two simple sentences what changed and the idea behind it ("🧠 What you just learned").
- Where the change is a number or a word, let them type it ("✋ Try it yourself: on line 16 of `game.js`, change 90 to 180"). Tell them the file and line exactly.
- Show only the few lines that matter, never a whole file.
- Keep the code beginner-friendly: clear names, short functions, friendly comments that explain *why*.

## How the starter is built

No build step, no frameworks, no npm. Plain HTML, CSS and JavaScript modules, drawn on a `<canvas>`. Open `web/index.html` through a local web server and it runs.

| File | What it does | Change it? |
|------|--------------|-----------|
| `web/index.html` | Page, canvas, title / pause / game-over screens | Rarely: text and new menu buttons |
| `web/style.css` | Menu and button styling | For the look |
| `web/js/config.js` | Starting theme, controls hint, screen size, storage prefix | Sometimes |
| `web/js/game.js` | **The rules**: numbers to experiment with at the top, then `newGame()`, `update(s, dt, input)`, `draw(ctx, s)` | Yes, this is where the game lives |
| `web/js/themes.js` | **The look**: each theme's name, tagline, colours, sprites (`hero`, `good`, `bad`) and background | Yes, for pictures and names |
| `web/js/main.js` | Screen scaling, the 60 fps loop, menus, pause, high score | Only for new screens or flow |
| `web/js/input.js` | Keyboard, mouse and touch in one place | Rarely |
| `web/js/pixel.js` | Draw pixel-art sprites from text grids | Use it; see `pixel-art-and-style` |
| `web/js/audio.js` | Sound effects and a tune, no files needed | Use it; see `sound-and-music` |
| `web/js/storage.js` | Save small things (high score, settings) | Use it |

The contract between `main.js` and `game.js`:

- `newGame()` returns a plain object holding everything about one play-through.
- `update(s, dt, input)` runs 60 times a second; `dt` is 1/60. Set `s.over = true` to end the game; `main.js` shows the game-over screen and saves the best `s.score`.
- `draw(ctx, s)` draws one frame at `VIEW_W x VIEW_H` art pixels. Main scales it up with sharp pixels.

## Working rules

1. **Keep it playable.** The game should work after every step. If a big idea needs several steps, find a first version that is playable on its own.
2. **Small steps.** One feature per change. After each change, run the game (see `playtest`) and show it. Then suggest saving the work (`save-my-work`).
3. **Explain in simple words.** Say what changed and how to try it. Introduce at most one new code word per change, and explain it.
4. **Screen shape.** The starter is portrait (`VIEW_W` 180 x `VIEW_H` 320 in `config.js`), best for phones. Change it only if the game idea needs landscape (320 x 180), and redraw the backgrounds to fit.
5. **Controls on both devices.** Every action needs a touch way and a keyboard or mouse way. Use `input.pointer` (`x`, `y`, `down`) and `input.tapped` for touch and mouse, `input.held(code)` and `input.pressed(code)` for keys (codes like `ArrowLeft`, `Space`, `KeyZ`). Make tap targets big. Update `HINT` in `config.js`.
6. **Nothing over the play area on phones.** The pause button sits top-right; keep scores and lives clear of it. Put extra buttons in the menus or draw them as part of the game at the edges.
7. **Keep all game state in the `s` object** so `window.__game.state` shows it and tests can poke it.
8. **Difficulty ramps.** Start gentle for 20–30 seconds, then speed up. A first-time player should survive at least 30 seconds.
9. **Stay static and safe.** No servers, logins, chat, databases, external APIs, or analytics. Everything must run from GitHub Pages as plain files. Don't add a service worker (it makes people see old versions).
10. **Use relative paths** (`js/x.js`, `img/y.png`, never `/js/x.js`) because the game is served from `https://<org>.github.io/<repo>/`.
11. **Original art only.** Draw sprites in code with `pixel.js` (see `pixel-art-and-style`). No copied pictures: no official club badge, no real players' photos, no images from films or other games. Their own drawings, photographed by a grown-up, are fine in `web/img/` (no faces).
12. **Keep files readable.** If `game.js` grows past roughly 400 lines, split it (e.g. `player.js`, `enemies.js`, `levels.js`) and import them.

## Ideas that fit the starter

- **A third kind of thing:** add `kind: 'gold'` to some falling things (worth 5 points), with a new sprite in each theme. Teaches `if` / `else`.
- **Levels:** `s.level = 1 + Math.floor(s.score / 10)`; show "Level 2!" for a second when it changes and raise the fall speed.
- **Power-ups:** a shield that ignores one bad hit, a magnet that pulls good things in, slow motion for 5 seconds.
- **A boss:** a giant keeper or a giant lizard that slides side to side at the top and drops bad things.
- **Jumping:** gravity (`vy += 600 * dt`), jump on tap or Space when on the ground.
- **Two players:** a second hero on the same keyboard (A/D and arrow keys).

## Other game shapes (if they want something totally different)

- **Endless runner / dodger:** player fixed on one axis, obstacles spawn off-screen and move in; speed rises with time.
- **Shooter:** player fires automatically or on tap; enemies arrive in waves from a list; bullets are objects in an array removed when off-screen.
- **Platformer:** gravity (`vy += 600 * dt`), jump on tap/Space when on ground, simple rectangle collisions against a level grid of strings.
- **Puzzle / match:** a grid in `s.board`, tap to select (convert `input.pointer` to a cell), check matches after each move.
- **Quiz / choices:** questions in an array; draw choices as big boxes; tap selects; score and a timer.
- **Top-down chase / collector:** drag or arrows to move in 2D, things to collect, things that chase you.
- **Tower defence lite:** a fixed path, tap empty spots to place a tower, waves from a list.

Collisions: for most games, rectangle overlap or distance checks are enough:
`Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2`.

## Adding screens or menus

Copy an existing `.screen` block in `index.html`, give it an id, add it to the `show()` list in `main.js`, and wire its buttons. Examples: a "how to play" page, a level select, a character picker.

## When something breaks

Stay calm and make it a lesson. Run the playtest checks and read the browser console errors together. Fix the cause, not the symptom. If a change made things worse and the fix isn't obvious within a few minutes, offer to go back to the last save point (`save-my-work`) and try a different way.
