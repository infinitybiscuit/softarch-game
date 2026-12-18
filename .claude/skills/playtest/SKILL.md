---
name: playtest
description: Run the game locally, check it works on phone and PC screen sizes, look for errors, take screenshots to show the player, and turn testers' plain-English bug reports into fixes. Use after every change, and when someone says "test it", "does it work", "show me", "it's broken", "it's too hard/easy" or "check it on a phone".
---

# Playtest

Test after every change, before saving to GitHub. A short, reliable routine beats a long one nobody runs.

## 1. Run it

From the repo root, start a local web server for the `web/` folder (modules don't load from `file://`):

```bash
python3 -m http.server 8000 --directory web
```

(or `npx serve web` if Python is missing). Then open http://localhost:8000. Leave the server running in the background and give them the address to open in their browser. To try it on a real phone, the phone must be on the same network: use the laptop's local IP (`http://192.168.x.x:8000`), or simply save and publish (`publish-to-github-pages`) and test the live link.

## 2. Automated check (if Playwright is available)

If `npx playwright --version` works (or Playwright is otherwise installed), run a quick script that:

1. Opens the page at a phone size (390x844, touch on) and at a PC size (1366x768).
2. Collects console errors and page errors.
3. Screenshots the title screen, clicks `#btn-play`, plays for 5 seconds (hold `ArrowRight` or drag on the canvas), and screenshots again.
4. Reads `window.__game.state` to confirm things are happening (score, positions, lives).
5. Forces a game over (e.g. set `window.__game.state.over = true`) and checks `#screen-over` is visible.

Check both themes (click `#btn-theme` to switch). Show the screenshots. If Playwright isn't available, don't spend time installing it: ask the player to try it in the browser and on a phone, and use the checklist below.

## 3. Checklist (by eye)

- [ ] No red errors in the browser console (F12 / Cmd+Opt+I).
- [ ] Title screen shows the right name, tagline and controls hint.
- [ ] Controls work with keyboard **and** with touch (use the browser's device toolbar to emulate a phone, or a real phone).
- [ ] Score, lives and other text are readable and not hidden behind the pause button or the phone notch.
- [ ] A new player survives at least 30 seconds and understands what to do without being told.
- [ ] Game over appears, the score is right, "Play again" restarts cleanly (nothing left over from the last game).
- [ ] Pause works (button, Esc or P) and switching tabs pauses the game.
- [ ] Sound plays after tapping Play; the Sound button mutes it.
- [ ] Portrait phone, landscape phone and a wide PC window all look sensible (letterboxing is fine).

## Turning feedback into fixes

Beginners will say things like "it feels slow", "I died and didn't know why", "too hard". Translate before changing code:

| They say | Usually means | Try |
|----------|---------------|-----|
| "Too hard" | difficulty ramps too fast, hitboxes too big | slower start, ramp later, shrink hitboxes ~20% |
| "Boring" | nothing new after 30 s | add a new obstacle/enemy type over time, speed up, add a goal |
| "Didn't know why I died" | unclear feedback | flash, sound and a short pause on hit; show what hit you |
| "Controls feel bad" | lag or overshoot | move directly toward the finger, raise speed, add a small dead zone |
| "Can't read it" | text too small or low contrast | bigger text, outline/shadow, better colours |

Make one change at a time, re-test, and ask them to try again. Turn this into a lesson: show which number you changed and why.

## Performance

If it stutters on phones: avoid creating new canvases or big arrays every frame, cap the number of particles and objects, remove objects that leave the screen, and pre-render backgrounds once.
