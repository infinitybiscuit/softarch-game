# Keystone: rules for Claude

This is a 3D browser game that teaches software architecture to an experienced infrastructure technologist (servers, networks, storage, virtualisation, security, cloud) who has never really coded. Worlds follow the chapter order of *Fundamentals of Software Architecture*, 2nd edition (Richards and Ford): a prologue, then Act 1 Foundations (ch 2–8), Act 2 Styles (ch 9–20), Act 3 Techniques and soft skills (ch 21–26), and the finale (ch 27).

## Teaching rules
- Each world opens with the idea's infrastructure twin, lets the player feel the problem, and only then names the book's term.
- Keystones are earned by solving something in the world, never by a plain quiz. Every keystone has a lesson card in `web/src/lessons.js`: body, infra twin, and optional short code ("look inside").
- Write all game text in our own words. Never copy passages, figures or diagrams from the book. Original characters and art only. Don't recreate any existing game's characters, levels or look.

## Technical rules
- Static site in `web/`, published to GitHub Pages from `main` by `.github/workflows/pages.yml`. There's no build step and no npm at runtime. three.js is vendored in `web/vendor/`.
- Use relative paths only. No servers, accounts, analytics or external APIs. Save progress in localStorage (`softarch-keystone-v1`).
- Each world is a module in `web/src/worlds/` that exports `build(ctx)` and returns `{ group, solids, interactables, update, spawns, title, subtitle }`, plus optional `setLens` and `metrics`.
- Keep `window.__game` working, because headless tests use it.
- Graphics are phone-first (see `docs/adr/`). Set each world's mood with `atmosphere()` from `web/src/look.js`. Don't add real lights mid-game (use `halo()`), draw repeated decorations as instanced meshes, and don't change shared `mat()`/`glow()` materials in place. `?fx=low` turns the extras off for tests. The WebGPU renderer (with bloom) is the default where a real GPU offers it, classic WebGL otherwise; `?renderer=webgl|webgpu|webgpu-gl` forces one (headless tests get WebGL automatically, or use `webgpu-gl` to test the WebGPU code path) and `?debug=perf` shows a speed readout; anything shader-based must work on both renderers (no new `ShaderMaterial`).
- Models are original and built by Blender Python scripts in `art/` (`pip install bpy`, then `python art/characters.py` or `python art/props.py`), exported as glTF to `web/assets/models/`. Never hand-edit the .glb files; change the script and re-export, then bump `VERSION` in `web/src/characters.js` or `web/src/props.js`. Props keep the plain box as the collision shape and use `dress()` to swap the look; floors use `floor()` from look.js for tiles and baked contact shadows. three.js add-ons (GLTFLoader etc.) are vendored under `web/vendor/addons/` and imported as `three/addons/...`.
- Mobile touch first (Tim, 2026-12-19). Prompts say what is nearby, with no key hints. Touch buttons appear only when they do something (actions can set `btn` for the button text). Keep the keyboard working for desktop.
