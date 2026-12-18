---
name: sound-and-music
description: Add or change sound effects and an original background tune for the game using the built-in retro synth (web/js/audio.js), and fix sound problems on phones. Use when someone says "add a sound", "make a jump/explosion noise", "add music", "change the tune", "it's too loud" or "there's no sound on my iPhone".
---

# Sound and music

`web/js/audio.js` makes all sound live with the Web Audio API in a retro, 8-bit style. There are no audio files to find or license, and everything is original.

## Teaching moment

Sound is a great place for a beginner to experiment. After adding an effect, show where it lives in `audio.js` and invite them to change one number (the pitch `f` or the length `dur`), save, and listen. Explain that pitch is how many times a second the sound wobbles: bigger number, higher squeak.

## Using it in the game

```js
import * as audio from './audio.js';
audio.sfx('coin');      // play a sound effect by name
audio.music(true);      // start the tune (main.js does this when a game starts)
audio.music(false);     // stop it
```

Built-in effects: `coin`, `jump`, `hit`, `start`, `over`, `click`. Call `sfx` at the moment the thing happens in `update()` (when the coin is collected, not every frame it is touching).

## Making new effects

Add an entry to `SFX` in `audio.js`. Effects are built from two helpers:

- `tone({ wave, f, f2, t, dur, vol })`: a beep. `wave` is `square` (classic chiptune), `triangle` (soft, bass), `sawtooth` (buzzy), `sine` (pure). `f` is the start pitch in Hz, `f2` an optional end pitch for a slide, `t` a delay in seconds, `dur` length, `vol` loudness (0.05–0.4).
- `noise({ t, dur, vol })`: a burst of hiss for explosions, hits, swooshes.

Recipes to adapt from a description:

| Sound | Recipe |
|-------|--------|
| Pick-up / coin | two quick rising square notes (e.g. 988 then 1319 Hz) |
| Jump | square slide 300 → 700 Hz, 0.15 s |
| Laser / shoot | square slide 1400 → 300 Hz, 0.08 s |
| Explosion | noise 0.4 s + triangle slide 120 → 35 Hz |
| Hurt | sawtooth slide 400 → 150 Hz, 0.2 s |
| Power-up | 4–6 rising notes of a major chord, 0.06 s apart |
| Level complete | short happy arpeggio up, last note longer |
| Game over | 3–4 falling triangle notes, slower |
| Menu click | very short 600 Hz square, 0.03 s |
| Referee's whistle | two short sine notes around 2800 Hz with a tiny wobble (alternate 2700/2900) |
| Crowd cheer | noise 0.6 s, quiet, plus a rising square slide 400 → 900 Hz |
| Kong roar | sawtooth slide 220 → 90 Hz over 0.5 s, plus quiet noise |
| Chest thump | two triangle notes at 80 Hz, 0.12 s apart |

Keep effects short (under 0.5 s) and quieter than you think: they repeat a lot. If many things happen at once (lots of coins), limit how often an effect can play, e.g. remember the last time and skip if under 0.05 s ago.

## The tune

`TUNE` in `audio.js` is a list of notes for a `lead` (melody) and a `bass` part, each as `['E5', beats]` (`null` is a rest), at `bpm` beats per minute. It loops.

To write a tune from a description ("bouncy and cheerful", "tense boss music", "stadium chant feel", "jungle drums"):

- **Cheerful:** major key (C, F or G), 120–150 bpm, melody moving in small steps, bass on the root notes of C–F–G–C or C–Am–F–G.
- **Tense / boss:** minor key (A minor, D minor), 140–170 bpm, repeated low bass notes, short melody stabs.
- **Calm / puzzle:** 80–100 bpm, triangle lead (change the wave), longer notes.
- Make the melody 4 or 8 bars, so the loop doesn't get annoying. Both parts should add up to the same number of beats.
- **Write an original melody.** Don't reproduce a well-known song, film or game theme, even if asked. Football chants and film themes count too: make up a new tune *in the style of* a stadium chant or jungle adventure instead.

To have different music for different moments (title, levels, boss), turn `TUNE` into a set of named tunes and let `music(name)` pick one.

## Sound on phones

- Browsers block sound until the player taps or presses a key. `audio.unlock()` is called on every tap and on the Play button, so this is handled; keep calling `unlock()` from any new button you add.
- iPhones mute web sound when the silent switch is on. The starter already works around this by playing a silent audio loop after the first tap. If a tester still hears nothing, check: the volume is up, the Sound button on the title says "Sound on", and they tapped Play (not just loaded the page).
- Sound pauses when the app goes into the background and resumes when it returns.
- The title-screen Sound button saves the player's choice.
