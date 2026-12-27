# ADR 0003: A realistic look, still made entirely in code

- Status: Proposed (Tim asked to "make it look real", 2026-12-27)
- Date: 2026-12-27
- Deciders: Tim (owner), Claude (implementation)
- Builds on: [ADR 0001](0001-phone-first-graphics.md), [ADR 0002](0002-modernise-graphics.md)

## Context

After ADR 0002 the game had modelled props and animated people, but it still read as a toy: people were a few rounded boxes with big heads, every surface was one flat colour, cylinders had visible facets, the sky was a plain gradient and the sea was a painted sheet.

What stays fixed: original art only, no build step, both renderers, iPhone 15 and Galaxy S25 as the minimum, and colours that carry meaning in the puzzles.

## Decision

1. **People are sculpted as maths.** `art/sculpt.py` describes a person as a distance field (faces, hands, folds, collars, shoes). `art/characters.py` turns that into a mesh of about 10,000 triangles, paints one texture set for the whole person by sampling the same sculpture, and adds knees, elbows and ankles. Everyone still comes from one table of settings.
2. **Surfaces are painted pictures.** `art/textures.py` makes tiling stone, decking, timber and old paint from noise, each with colour, relief and roughness. `mat()`, `floor()` and the props use them, so every world gains them at once. Texture coordinates are in metres, so grain is the same size everywhere.
3. **Props get bevels, smooth curves, soft corner shading and real materials.** Steel, iron, glass and paint reflect differently. This is looked up per face, so a prop is still one draw call, or two if it has timber in it.
4. **Skies have clouds and light the scene.** Cloud cover is one picture, tinted with each world's own colours. The same sky, at real light levels, makes the reflections, so the sun and lamps glint on wet stone and water.
5. **The Ferry Terminal goes furthest:** wet paving, five real lamp lights (there from the start, never added mid-game), rippling water and lit rooms behind the glass.

## Options we didn't take

- **Scanned textures and human models (CC0 packs).** Closer to a photograph, but it would mean dropping the "original art only" rule, and that's Tim's call.
- **Screen-space ambient occlusion.** It costs a full-screen pass on a phone. Corner shading baked into the props does most of the same job for nothing.

## Consequences

- Fewer draw calls (each person is now one, not about ten), but more triangles and more texture memory. The numbers are in the pull request. Real speed and heat still have to be checked on Tim's iPhone.
- The download is bigger. Each person is a separate file, fetched when their world opens.
- `?fx=low` drops the surface pictures, clouds and lamp lights. `?fx=high` stops the game lowering quality by itself, for screenshots.
- Rebuilding everyone takes a few minutes: `python art/characters.py`.
