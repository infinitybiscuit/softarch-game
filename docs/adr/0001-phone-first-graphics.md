# ADR 0001: Phone-first graphics, light and colour before heavy effects

- Status: Accepted
- Date: 2026-12-19
- Deciders: Tim (owner), Claude (implementation)

## Context

Keystone is a three.js game played mostly on phones (Tim plays on an iPhone). The first worlds looked flat: grey boxes under even light, no tone mapping, no reflections, and plain straight sticks for the cables that carry the Chapter 3 lesson.

We measured both worlds at iPhone size in a headless browser before changing anything:

| | Hub | Cable Caverns |
|---|---|---|
| Separate meshes (about one draw call each) | 289 | 141 |
| Distinct materials | 137 | 54 |
| Shadow casters | 71 | 20 |
| Shadow map | 2048², redrawn every frame | 2048², redrawn every frame |

Triangle counts were tiny (2–4 thousand). The costs were draw calls, unshared materials, a large shadow map, and a real point light added with every keystone (which forces shader recompiles and a visible hitch).

Forces:

- Phone GPUs throttle when warm, and battery matters. Per-pixel effects cost most on high-density screens.
- No build step and no npm at runtime. Every extra three.js add-on has to be vendored by hand.
- Load size: three.js is already about 2 MB raw. Textures and models add megabytes.
- Colour and glow carry meaning in the puzzles (needed vs accidental cable), so effects must not blur those signals.
- Headless tests run on a software GPU.
- Original art only.

Options considered (see the brainstorm doc, "Keystone graphics: ideas, limits and trade-offs"):

1. **Polish pass**: tidy up rendering cost, then improve light and colour with cheap tricks, and make the teaching objects (cables) beautiful.
2. **Toon style with outlines**: distinctive, but up to double the draw calls or a heavy full-screen pass.
3. **Full-screen bloom and post-processing**: best looking, but heats phones and blurs colour signals.

## Decision

We take option 1.

1. **Pay down rendering cost first.** Share materials and geometry, draw repeated decorations (rack LEDs, stalactites, crystals) as instanced meshes, use a smaller shadow map on touch devices, keep decorations out of the shadow pass, and give the player a cheap blob shadow instead of a real one.
2. **Adaptive resolution.** Start at up to 2× pixel density; drop in steps towards 1× when frames run slow and creep back up when they recover. Halve the frame rate while a dialog or lesson card is open.
3. **Light and colour.** Neutral tone mapping (it keeps hues, which matters for signal colours), a reflection map generated in code from each world's own sky colours, a gradient sky, and a per-world colour script.
4. **Glow without bloom.** Soft additive halo sprites and point clouds stand in for bloom. Keystones use a halo instead of a real point light.
5. **Teaching objects.** Cables become curved, sagging glowing tubes with data packets travelling along them, so dependency direction is visible.
6. **Everything procedural.** No new downloaded textures or models; nothing new is vendored.
7. A `?fx=low` address-bar flag turns off the extras for tests and very old phones.

Deferred: real bloom, toon outlines, glTF models, screen-space effects. We revisit them once we've seen how much headroom phones have after this pass, behind a Low/High quality switch.

## Consequences

- The game looks warmer and more readable with no extra download, and phones get more headroom, not less.
- Each world now describes its look through one `atmosphere()` call (sky colours, fog, lights), so new worlds start with a mood instead of a flat background.
- Characters stay simple boxes for now. The biggest remaining visual gap is character quality and label clutter.
- Instanced decorations are not individual objects any more, so a world that wants to interact with one LED or stalactite must keep that one as a normal mesh.
- Adaptive resolution means a slow phone looks softer rather than stuttering.
- If we later add bloom or outlines, the post-processing add-ons must be vendored into `web/vendor/` along with their own imports, and gated by quality.
