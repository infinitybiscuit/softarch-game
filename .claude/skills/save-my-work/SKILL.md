---
name: save-my-work
description: Save the young game maker's work to GitHub as checkpoints, explain what saving does in simple words, and undo mistakes safely. Use when they say "save", "save my work", "undo that", "go back", "I broke it", or at the end of every mission and session.
---

# Save my work

Saving to GitHub is like a save point in a video game: if something goes wrong later, you can always go back. Explain it that way. Avoid Git jargon; say "checkpoint", "save point" and "go back".

## Saving a checkpoint

Save after every mission and at the end of every session. Before saving, run `git status` and say in one sentence what will be saved.

```bash
git pull --rebase --autostash
git add -A
git commit -m "<what changed, in their words>"
git push
```

Let them choose the message ("Made Kong super fast", "Added a golden ball"), as long as it contains no personal details. If the game is set up on GitHub Pages, explain that saving also updates the game online after a minute or two.

🧠 A good thing to teach once: "Every checkpoint is kept forever, so you can try wild ideas without worrying."

## Undo

- **Undo changes not saved yet, in one file:** `git restore web/js/game.js`. Check first: this throws away those edits.
- **See the save points:** `git log --oneline -10`, and read them out in plain words.
- **Go back to how a file was at a save point:** `git restore --source <checkpoint> web/js/game.js`, test it, then save it as a new checkpoint.
- **Undo a whole checkpoint already saved:** `git revert <checkpoint>`.
- Never use `git push --force` or `git reset --hard`.

## When something goes wrong

- **"rejected" when saving:** someone (maybe the grown-up on another computer) saved too. Run `git pull --rebase --autostash`, then `git push`.
- **A clash (conflict):** two changes touched the same lines. Fix it calmly, keep both changes where it makes sense, run the game to check, then continue. Explain what happened in one sentence.
- **"Please tell me who you are":** `git config user.name "<nickname>"` and `git config user.email "<the grown-up's GitHub no-reply email>"`. Ask the grown-up for the email; never use the child's own.
- **Asked for a password or sign-in:** stop and ask them to fetch their grown-up. Never ask the young person for a password or code.

## Safety

Never save passwords, keys, real names, addresses, school names or photos of people. Everything saved here is public.
