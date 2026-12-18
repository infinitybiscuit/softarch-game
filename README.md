# Keystone: an architecture adventure

A 3D exploration game that teaches software architecture to people who know infrastructure inside out but have never really coded. It follows the chapter order of *Fundamentals of Software Architecture* (2nd edition, Mark Richards and Neal Ford). It is an independent learning project, not affiliated with the authors or publisher.

Play it: https://infinitybiscuit.github.io/softarch-game/

## What's in this stage

- **The Old Data Centre (hub) and the Prologue, Chapter 1.** Two keystones for the two laws: everything is a trade-off, and why is more important than how.
- **Cable Caverns, Chapter 3: Modularity.** Platforms are modules and cables are dependencies. Land on one and everything wired to it sways. There are three keystones:
  - **Cohesion:** sort the "Utils" pile into rooms.
  - **Coupling:** use the patch panel to cut accidental cables and socket the real ones until the change cost is low enough to open the exit.
  - **Connascence:** fix two lifts that share one magic number.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Left joystick |
| Look | Drag the mouse, scroll to zoom | Drag anywhere |
| Jump | Space | Jump |
| Use, talk, pick up | E | Use |
| Lens (show hidden structure) | Q | Lens |
| Socket / splice a cable | F / X | Socket / Splice |

## Run it locally

```bash
python3 -m http.server 8000 --directory web
```

Then open http://localhost:8000.

## How it's built

There's no build step. It's plain JavaScript modules, plus [three.js](https://threejs.org) r186, which is in `web/vendor/` under its MIT licence. Pushing to `main` publishes the `web/` folder to GitHub Pages.

The game design doc covers the full plan: all 27 chapters as worlds across three acts.
