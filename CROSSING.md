# Heartwell Crossing · first playable release

[Play the public build](https://almond-valley-heartwell.ghostframestudio.chatgpt.site/) · Sites version 1 from 083a0a7 on `codex/heartwell-crossing`. Branched from `main` at 3c63b2d. The original game, saves and Pages deployment are untouched.

- **Start** — 24 people, 20 beds, a stalled turbine and five days until Double Noon. Tap the well or the dispatch. Time starts with the first order or the play control. Drag to pan, pinch to zoom, twist to orbit. Tap the settlement banner for the charter. The menu includes battery saver and a manual save.
- **Implemented** — live BHLab Heartwell, BHWE schedules, actual travel and shifts, illness, four conditional crises, construction and retrofits, research, Clickers, rail, four water claims, aquifer collapse from year two, council, retirement and continued play. Time stays paused between sessions. Saves use local storage on the current browser and origin.
- **Resume** — `npm ci`, then `npm run crossing`. Campaign entry in `crossing/game.js`, scenarios in `incidents.js`, world in `view.js`, touch controls in `main.js`. Build with `npm run build:crossing` and publish only `crossing/dist` to the separate static Site.
- **Checked** — eight tests via `npm run test:crossing`. `node test/crossing-run.mjs` replays a managed run reaching independence day 69. The endurance test ran two more years without intervention. Inaction loses within days. Touch emulation covered repair, building, research, storm response and both victory choices. Public HTML, script and sample models answered without authentication.
- **Next** — physical iPhone Safari playtest for frame pacing and heat, then tune the opening and year-two demand from first-player feedback. Device performance remains unverified.
