# Almond Valley

The playable game on `main` is **Heartwell Crossing · Beyond the Ridge**. The current release is v5 with Valley Life and physical processing. Read [PRODUCTION.md](PRODUCTION.md) first for continuity. The original Crossing branch is a historical base. Start from the latest `main` for new work unless the user selects a different branch.

- Read [CROSSING.md](CROSSING.md) for the current gameplay checkpoint and release checks. Older art and modelling notes in `docs/` describe earlier milestones.
- Start at `crossing/game.js` for simulation, `crossing/main.js` for controls, `crossing/view.js` for rendering and `crossing/index.html` for the page. `src/` holds shared engine and model code.
- Run `npm ci`, `npm run dev`, `npm test`, `npm run balance` and `npm run build` from the repository root. Publish only through the GitHub Pages workflow on `main` using `crossing/dist`. Use https://kalikeefbiz.github.io/Almond-Valley/ for play links.
- Saves use `almond-valley.crossing.1` on the player's current origin. Preserve existing IDs, freight in transit, storage bins and active walking routes when extending saves.
