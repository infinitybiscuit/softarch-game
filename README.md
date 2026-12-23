# Keystone: an architecture adventure

A 3D exploration game that teaches software architecture to people who know infrastructure inside out but have never really coded. It follows the chapter order of *Fundamentals of Software Architecture* (2nd edition, Mark Richards and Neal Ford). It is an independent learning project, not affiliated with the authors or publisher.

Play it: https://infinitybiscuit.github.io/softarch-game/

## What's in this stage

- **The Old Data Centre (hub) and the Prologue, Chapter 1.** Two keystones for the two laws: everything is a trade-off, and why is more important than how.
- **The Observatory, Chapter 2: Architectural Thinking.** A stone tower on a hilltop above a fog-covered estate. There are four keystones:
  - **Technical breadth:** fix a slow checkout. At first the only fix you know is a bigger server. Each telescope on the roof clears the fog over a district and adds an option you didn't know existed.
  - **Architecture versus design:** sort a pile of decisions between the architect's table and the developers' bench, by how hard each one is to undo.
  - **Analysing trade-offs:** load a giant balance with the strengths of one-to-one queues and a broadcast topic, then let the brief tip it.
  - **Business drivers:** Pell the lamp seller needs the shop to be "fast". Ask the right questions to find out which kind of fast.
- **The -ilities Bazaar, Chapter 4: Architecture Characteristics Defined.** A night market where four stalls each trade one family of qualities a whole system can have. There are two keystones:
  - **Architecture characteristics:** help Rafi the porter unload the town's wish lists. Qualities go to the stall for their family (operational, structural, cloud or cross-cutting). Plain features go on the developers' feature list instead.
  - **The least-worst architecture:** Tamsin the florist wants the best of everything. Build it all into her system and watch it fall under its own weight, then build only the three things her shop can't do without.
- **The Back Rooms, Chapter 5: Identifying Architectural Characteristics.** Through a door at the north end of the Bazaar, two halls where nobody says what they need in architect's words. There are three keystones:
  - **Translating domain concerns:** the merchants' guild has pinned its worries (a merger, a rival, a tight budget) to posts. Tie a string from each worry to the characteristics it really means, and watch "agility" split into the three things it's made of.
  - **The top three:** the council wants the list ranked one to five, and the meeting never ends. Ask for the top three instead, in no order, that every member can live with.
  - **Explicit and implicit characteristics:** run festival ticket sale day with the two counters Wren asked for and watch the queue spill out of the door. Then try twelve counters all day, and counters that open and close with the queue. Her requirements never said "elastic", but they asked for it.
- **The Measures Floor, Chapter 6: Measuring and Governing Architecture Characteristics.** Behind the Back Rooms' staff door, past a yellow corridor, a hushed open-plan office where everything is counted. There are three keystones:
  - **Measuring characteristics:** Marlow's chart says the average search is fast, and the complaints cabinet says otherwise. Find the slow searches the average hides, then write "fast" down as something a machine can check.
  - **Cyclomatic complexity:** Ines's approvals corridor is one function with a doorway for every decision. Send the path counter through it, then move each group of related decisions into a small function of its own.
  - **Fitness functions:** on Pim's night shift, changes ride a belt to live, and checking one in four by hand lets problems through (the model of the estate grows corridors nobody planned). Fit objective checks to the arches over the belt.
- **The Departments, Chapter 7: The Scope of Architectural Characteristics.** Through a door off the Measures Floor, an office half-way through a reorganisation nobody finished: flickering and dangling tubes, brownouts, fallen ceiling tiles, toppled chairs, paper everywhere, snapped bunting and crooked pictures. There are three keystones:
  - **The architecture quantum:** the removals man can't move Payments upstairs, because every department reads and writes the same Central Records. File each drawer in the department that owns it, until four departments become four things that can each move on their own.
  - **Characteristics per quantum:** every notice board carries one company-wide memo of six characteristics. Pin up each department's own short list instead (the pictures in that department straighten up when you do).
  - **Synchronous and asynchronous coupling:** the fire drill switches the Warehouse off, and anyone on the phone to it freezes too. Swap the calls that don't need an answer for notes in an in-tray, and keep the card payment on the phone.
  - **Once all three are earned**, Hollis tidies the floor. The tidy-up shows structure, not sameness: each department gets its own carpet, tinted lights, sign (with its own characteristics), and a clock that keeps time, the Central Records become a directory, and the only cables left run in trays where one department talks to another.
- **The Workshop, Chapter 8: Component-Based Thinking.** Through a door off the tidied Departments, a makers' workshop is building a system for the Town Tool Library while a film crew shoots a training film. The humour is a deadpan workplace mockumentary, with original characters who now and then talk to the camera. There are three keystones:
  - **Logical components:** Nigel has a box for every *thing* the library owns, and Tool Manager swells until it bursts (the entity trap). Group the story cards by who wants something done instead, and name the four components you find.
  - **Technical and domain partitioning:** carry one small change round benches grouped by trade, then slide the benches into a bay for each business area. They spring back until the teams move too (Conway's law). Then see which change is dearer this way, and use the request book to decide.
  - **Component granularity:** twelve jobs, six crammed in one box and six on their own. Repack them until no box is too full and few wires run between boxes.
  - **Once all three are earned**, the workshop becomes one bay for each business area, with daylight from windows that were behind the timber.
- **The Ferry Terminal, Chapter 9: Foundations.** The start of Act 2, through the doors in the hub's south wall once the Workshop is done. A foggy quay with a Streamline Moderne terminal, where ferries leave for the company's nine offshore branches, each run in one architecture style. There are three keystones:
  - **The big ball of mud:** in Tully's booking shed, everything is wired to everything. Move one sailing and the kettle boils over, and three fixes later you're back where you started. Take things out one at a time instead, each to its own counter, with the harbour still open.
  - **Monolithic and distributed styles:** Clive has two models of the Town Tool Library, one building and four over water. Put both through a rush, a new feature, a breakdown and an ordinary Tuesday, then match three islands to the kind that suits them.
  - **The fallacies of distributed computing:** Clive has hung eight cheerful promises about the network along the pier. Send the mail boat, see how it comes to grief at each one, and fit the right kit. You know networks, so the lesson is what each one means in code.
  - **Once all three are earned**, the fog lifts. The nine branches show on the horizon, the lane to the first island is lit, the shed has gone, and the departures board sorts the styles into one building or many. Plaques explain the building styles too.
- **Cable Caverns, Chapter 3: Modularity.** Platforms are modules and cables are dependencies. Land on one and everything wired to it sways. There are three keystones:
  - **Cohesion:** sort the "Utils" pile into rooms.
  - **Coupling:** use the patch panel to cut accidental cables and socket the real ones until the change cost is low enough to open the exit.
  - **Connascence:** fix two lifts that share one magic number.

## Mood

The estate has a quiet, slightly uncanny office feel: a quiet electro-synth backing track that changes with each world (generated as it plays, so it never quite repeats), fluorescent tubes that now and then flicker and make the music waver, a founder's motto on the wall, a lift chime between worlds, a "Refined" percentage that tracks keystones earned, a staff door in the Back Rooms that leads somewhere nobody drew (once you've earned it, the Measures Floor), and a short synth arpeggio when a keystone appears. All of it is original and made in code; the sounds use the Web Audio API and can be switched off on the title screen.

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
