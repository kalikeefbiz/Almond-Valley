# Heartwell Crossing · development checkpoint

`codex/heartwell-crossing` from `main` at 3c63b2d. Original game, save and Pages deployment preserved. Run `npm ci`, then `npm run crossing` or `npm run build:crossing` for a standalone bundle in `crossing/dist`.

- Done — BHLab assembly, canyon, surveyed roads and lots, camera, animated rigs. The campaign engine in `crossing/game.js` starts with 24 people, 20 beds and a failed wheel. BHWE schedules and actual travel control labor, health and production. Added building, research, mechanical wear, fleet orders, rail, four independent water claims, seasonal events, council and a sustained victory test.
- Playable — browser still shows a staged scene. The full simulation runs headlessly via `node test/crossing-run.mjs`. A managed run reached independence on day 69, then ran unaided two more years. Inaction loses within days. Original tests and `npm run test:crossing` pass.
- Next — wire live state to touch controls, visual construction, attachments, residents, expansion, audio and saves. Playtest on phone layouts, tune the difficulty curve and publish separately.
