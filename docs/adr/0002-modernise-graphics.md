# ADR 0002: Modernising the graphics for iPhone 15 / Galaxy S25 class phones

- Status: Accepted (Tim chose "art pipeline, then WebGPU trial", 2026-12-19)
- Date: 2026-12-19
- Deciders: Tim (owner), Claude (implementation)
- Builds on: [ADR 0001](0001-phone-first-graphics.md)

## Context

After the polish pass in ADR 0001 the game is cleaner and cheaper to draw, but it still looks basic: characters are a few boxes, every surface is a flat colour, nothing is textured or animated beyond a leg swing, and the lighting is real-time only. Tim wants it to look current and asks whether we're on the best tech stack.

### Target devices

The minimum is an **iPhone 15** (A16 chip, 60 Hz screen, 3× pixel density) or a **Samsung Galaxy S25** (Snapdragon 8 Elite, up to 120 Hz, around 3× density). Both are recent, capable GPUs. What limits them in a browser is mostly **heat** over a 10 to 20 minute session, **memory** (Safari will reload a tab that uses too much), and **download size** on mobile data, rather than raw speed.

Budgets we'll design to on those phones:

| | Budget |
|---|---|
| Frame rate | Steady 60 fps (cap at 60 on 120 Hz phones to save battery) |
| Render resolution | 1.5× to 2× pixel density, adaptive (ADR 0001), never full 3× |
| Draw calls per frame | Under 150 |
| Triangles on screen | Under 300,000 |
| GPU texture memory | Under 128 MB |
| First load | Under 10 MB before you can play; later worlds load as you enter them |
| Full-screen effects | At most 3 passes, effects at half resolution where possible |

### Where the platforms stand (December 2026)

- **WebGPU** now ships in all major browsers: Safari 26 (including iOS 26), Chrome and Edge (Android 12+ on Qualcomm and ARM GPUs, which covers the S25), and Firefox on Windows and Apple-silicon Macs. An iPhone 15 can run iOS 26, but anyone who hasn't updated only has WebGL 2.
- **three.js** (what we use, r186) has two renderers. `WebGLRenderer` is mature but won't get major new features. `WebGPURenderer` is where new work happens (node materials written in TSL, a new post-processing system with ambient occlusion, better depth of field, screen-space GI). It falls back to WebGL 2 automatically. Its own manual still calls it experimental and warns that some scenes run better on WebGL. It doesn't support custom `ShaderMaterial` (our sky) or the old `EffectComposer`, so moving means porting those.
- **Babylon.js** has had solid WebGPU support for years and ships physics, particles, audio and a visual shader editor. It's a much bigger download and would mean rewriting the game.
- **PlayCanvas** is tuned for mobile out of the box and has a cloud editor, but its WebGPU support is still labelled beta, and the editor-centred workflow fits badly with a code-only, no-build repo.
- **Native engines exported to the web** (Unity, Godot) give the richest tools but produce downloads in the tens of megabytes, run on WebGL 2 or a compatibility renderer, and are the most fragile on iOS Safari memory limits.

### What actually makes it look basic

Mostly **art, not the renderer**. Everything is built from coloured boxes in code. A modern-looking low-poly game in a browser gets its look from:

1. **Modelled characters with animation**: proper silhouettes, faces, a skeleton with idle, run, jump and land clips.
2. **Textured, detailed environments**: trim sheets and decals (vents, cable trays, warning stripes, grime), bevelled edges, props.
3. **Baked lighting**: soft shadows and ambient occlusion baked into lightmaps offline, so they cost almost nothing at run time.
4. **A few full-screen effects**: bloom on emissive things, ambient occlusion, colour grading, good antialiasing.
5. **Motion**: particles, animated materials (scrolling data on screens, pulsing cables), camera feel.

Every one of those is possible in three.js today. The stack is not the bottleneck; the missing piece is an **asset pipeline**.

## Options

### A. Stay on three.js WebGLRenderer, add an asset pipeline and a High quality tier
- Models and lightmaps authored as **Blender Python scripts** kept in the repo (`art/`). Blender runs headless as a Python module (`bpy`), so Claude can build, bake and export without a person modelling by hand, and every asset is original and reproducible.
- Export as **glTF**, compressed with **meshopt** and **KTX2** (Basis) textures, which stay compressed on the GPU and keep memory low on phones. Needs `GLTFLoader`, `KTX2Loader` and the meshopt decoder vendored into `web/vendor/` (no build step needed).
- Post-processing on High: bloom, SMAA, colour grade, via the existing `EffectComposer` add-ons.
- **Pros:** lowest risk; no rewrite; everything we built keeps working. **Cons:** builds on the renderer three.js is winding down; modern effects (good ambient occlusion, SSGI) won't arrive here; we'd redo post-processing if we move later.

### B. Option A, but move to three.js WebGPURenderer (with its automatic WebGL 2 fallback)
- Same asset pipeline as A (glTF and KTX2 work with both renderers).
- Port the sky and halos to TSL node materials; use the node post-processing stack (bloom, GTAO ambient occlusion, colour grade, FXAA/SMAA) on High.
- GPU compute for particles (dust, sparks, data packets) on WebGPU devices.
- **Pros:** where three.js is heading; better effects at the same cost; one code path with automatic fallback. **Cons:** still labelled experimental; async start-up; a few days of porting; WebGPU on iOS is about a year old, so we need real-phone testing; the bundle grows by about 115 KB compressed.

### C. Rewrite in Babylon.js
- **Pros:** mature WebGPU, built-in physics, particles and inspector. **Cons:** a full rewrite of the game for features we mostly don't need, and a heavier download. Doesn't fix the real problem (art).

### D. PlayCanvas, or a native engine (Unity, Godot) exported to the web
- **Pros:** editors, mobile tuning (PlayCanvas), rich tooling (Unity/Godot). **Cons:** full rewrite; cloud editor or binary project files that Claude can't easily work with in this repo; big downloads and iOS memory risk for native engines; breaks the "no build step" rule.

## Decision

**Option B, done in stages so each stage pays off on its own:**

1. **Asset pipeline first (renderer-independent).** Set up Blender-as-Python scripts in `art/`, glTF + meshopt + KTX2 export, and vendored loaders. First assets: the player and Gilly as rigged, animated characters, then a rack, a cable tray, doors and a module platform. Bake lightmaps for the static parts of the hub. *This is the biggest visible jump.*
2. **Renderer spike, time-boxed to one day.** Switch to `WebGPURenderer` on a branch with bloom and GTAO on High. Tim plays it on his iPhone 15 and we compare frame rate, heat after 10 minutes, and load time with WebGL. If it's as good or better, keep it; if not, stay on WebGL (option A) and revisit in six months.
3. **Quality tiers.** Low (today's look), High (post-processing, lightmaps, particles). Auto-picked by GPU and frame time, with a switch on the title screen. iPhone 15 and S25 should get High.
4. **Performance overlay** behind `?debug=perf` (fps, draw calls, triangles, texture memory, pixel ratio), so Tim's screenshots carry numbers.
5. **Load worlds on demand**, so first load stays under 10 MB as the game grows to 27 chapters.

We don't change engines. three.js is still the best fit for a code-only, no-build, phone-first teaching game: it's the lightest, has the largest ecosystem, and has a clear path to WebGPU.

## Running the renderer trial

The game takes these flags in its address:

- `?renderer=webgpu`: three.js's WebGPU renderer, with real bloom. Falls back to WebGL 2 by itself where WebGPU isn't available.
- `?renderer=webgpu-gl`: the same renderer forced onto WebGL 2. Headless tests use this, because their software GPU can't keep a WebGPU device alive.
- `?debug=perf`: an on-screen readout of the renderer, frames per second, worst frame time, pixel density, draw calls and triangles. Combine flags with `&`.

To compare on a phone, play for 10 minutes each with `?debug=perf` and `?renderer=webgpu&debug=perf`. Note the frame rate, the worst frame time and how warm the phone gets. On the WebGPU path, the sky and reflections come from a gradient image (the WebGPU renderer can't run the sky's hand-written shader), and the halo point clouds are replaced by bloom.

### Trial result (2026-12-19)

On Tim's iPhone, in the hub at 2× pixel density, both renderers held 60 fps, with a worst frame of 17–18 ms:

| Renderer | Draw calls | Triangles |
|---|---|---|
| WebGL | 67 | 111k |
| WebGPU | 78 | 112k |

WebGPU added a noticeable stutter when moving between rooms, because it was building shaders as you walked. Each world's shaders are now built behind a short fade before it's shown, on both renderers.

**Outcome:** WebGPU becomes the default wherever a real GPU offers it, with the classic WebGL renderer everywhere else. Software adapters don't count, and `?renderer=webgl` forces WebGL. The WebGPU renderer's own WebGL 2 fallback is not used by default, because it was slower than the classic renderer.

## Consequences

- The repo gains an `art/` folder of Blender scripts and a `web/assets/` folder of compressed glTF files, plus a one-off command to rebuild assets. Players still download only static files; there's still no build step for the game itself.
- Claude needs Blender (`pip install bpy`, a few hundred MB) in the dev container to change assets. If that proves unworkable, the fallback is hand-made models from Tim or a commissioned artist, or CC0 asset packs, which would need the "original art only" rule relaxed.
- Load size grows; on-demand world loading and KTX2 keep it in budget.
- If we move to WebGPURenderer, custom shaders must be written in TSL, and the headless tests must keep using the WebGL 2 path (`forceWebGL`), because the test browser has no GPU.
- Real-device testing on Tim's iPhone becomes part of every graphics change.

## Sources

- web.dev, "WebGPU is now supported in major browsers": https://web.dev/blog/webgpu-supported-major-browsers
- three.js manual, WebGPURenderer: https://threejs.org/manual/en/webgpurenderer
- Utsubo, "Three.js vs Babylon.js vs PlayCanvas" (a three.js studio, so read with that lean): https://www.utsubo.com/blog/threejs-vs-babylonjs-vs-playcanvas-comparison
- Don McCurdy, "Choosing texture formats for WebGL and WebGPU applications": https://www.donmccurdy.com/2024/02/11/web-texture-formats/
