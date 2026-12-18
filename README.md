# Goal Rush and Banana Storm

Play it: https://infinitybiscuit.github.io/softarch-game/

New on top of the starter: rare golden balls and bananas (worth 5), a shield bubble that blocks one hit, levels every 10 points, and a referee whistle or Kong roar when you level up.

A "catch and dodge" game with two themes to start from:

- ⚽ **Red Devils Goal Rush** (Manchester United): catch the footballs, dodge the yellow cards.
- 🦍 **Kong's Banana Storm** (King Kong): grab the bananas, dodge the boulders.

Press **🎨 Theme** on the title screen to switch.

## Start here

1. Open this folder in Claude (the **Code** tab in the Claude desktop app).
2. Say: **"Let's start my game journey!"**
3. Claude will guide you one mission at a time, from changing your first number to putting your game online.

## Handy things to say

| Say | What happens |
|-----|--------------|
| "Show me the game" | Claude runs it and shows you |
| "What's next?" | Your next mission |
| "Make the player faster" / "It's too hard" | Claude changes it and shows you which number changed |
| "Draw a gorilla in a crown" | New pixel art |
| "Add a whistle sound" | New sound effect |
| "Explain that" | Claude explains it in simple words |
| "Save my work" | Saves a checkpoint to GitHub |
| "Publish it" / "What's my link?" | Puts the game online |
| "Undo that" | Goes back to the last version that worked |

## Run it yourself

```bash
python3 -m http.server 8000 --directory web
```

Then open http://localhost:8000.

## Where things live

- `web/js/game.js`: the rules, with **numbers to experiment with** at the top
- `web/js/themes.js`: the two themes (names, colours, characters, backgrounds)
- `web/js/audio.js`: sound effects and music
