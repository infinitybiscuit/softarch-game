---
name: publish-to-github-pages
description: Publish the game to GitHub Pages so anyone can play it from a link on a phone or PC, check the deploy worked, and fix common Pages problems. Use when someone says "publish", "deploy", "put it live", "share it", "what's our link", "the live site is old/broken" or "make a QR code".
---

# Publish to GitHub Pages

The game is plain files in `web/`, so GitHub Pages can host it for free with no build step. The repo includes a workflow (`.github/workflows/pages.yml`) that publishes `web/` every time someone pushes to `main`.

The live address is `https://<owner>.github.io/<repo>/` (owner = the GitHub organisation or user, repo = the repository name). You can read both from `git remote get-url origin`.

## First-time setup (once, done by the grown-up who owns the GitHub account)

1. The workflow file must exist at `.github/workflows/pages.yml` (it ships with the starter). If it is missing, recreate it from the template at the end of this file.
2. In GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions.** (Not "Deploy from a branch".)
3. Pages on a **private** repo needs a paid GitHub plan for the organisation. On a free plan, the repo must be **public**.
4. Push any commit to `main` (or run the workflow by hand: **Actions → Deploy to GitHub Pages → Run workflow**).

If the young game maker can't change Settings, tell them exactly which setting is needed and ask them to fetch their grown-up; don't look for workarounds.

## Publishing

1. Playtest locally first (`playtest` skill).
2. Save and push (`save-my-work` skill). The push starts the deploy.
3. Watch it: on GitHub, open the **Actions** tab; the "Deploy to GitHub Pages" run should go green in about 1–2 minutes. If the GitHub CLI is available: `gh run list --workflow pages.yml --limit 3` and `gh run watch`.
4. Open the live link and play it once on a PC and once on a phone.
5. Give the link in one sentence, and celebrate: it's a real game on the internet!

## Sharing on phones

- Share the link with family and friends (a grown-up should do the sending), or show a QR code: in Chrome or Edge, use the address bar's share/"Create QR code" option; on iPhone, Safari's share sheet.
- On a phone, "Add to Home Screen" makes it open full-screen like an app (the starter's `<meta>` tags handle this). Update `apple-mobile-web-app-title` in `index.html` to the game's name.

## When it goes wrong

| Problem | Fix |
|---------|-----|
| 404 at the link | Pages source not set to GitHub Actions; workflow hasn't run yet; wrong repo name in the URL (it's case-sensitive). |
| Page loads but blank / missing files | An absolute path like `/js/main.js`; must be relative (`js/main.js`) because the site lives under `/<repo>/`. Check the browser console. |
| Works locally, file not found live | File name case differs (`Player.js` vs `player.js`): Pages is case-sensitive, laptops often aren't. |
| Live site shows an old version | Wait for the Actions run to finish, then hard-refresh (Ctrl+Shift+R / Cmd+Shift+R). On phones, close and reopen the tab. |
| Actions run failed | Open the run, read the red step. "Permission"/"environment" errors usually mean the Settings → Pages source step wasn't done. |
| Workflow didn't run | The push didn't touch `web/` or the workflow file. Use **Run workflow** by hand. |

Never add secrets to the workflow or the game: everything in `web/` is public on the internet.

## Workflow template

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
    paths: ['web/**', '.github/workflows/pages.yml']
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: web
      - id: deployment
        uses: actions/deploy-pages@v4
```
