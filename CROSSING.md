# Almond Valley · Beyond the Ridge

**[Play Heartwell Crossing v3](https://almond-valley-heartwell.ghostframestudio.chatgpt.site/)** · Public build [de67afb](https://github.com/kalikeefbiz/Almond-Valley/commit/de67afb0d9fc7be275f9ae8aa797b6c28ac4261e) from `codex/heartwell-crossing`. The original game and its GitHub Pages site remain separate.

<img src="docs/heartwell-crossing/research.jpg" width="30%" alt="Researching block and tackle opens four research paths."> <img src="docs/heartwell-crossing/basin.jpg" width="30%" alt="Homes and a satellite store at Crown Siding."> <img src="docs/heartwell-crossing/coal-freight.jpg" width="30%" alt="A wagon hauling 13.8 coal from Ironstep to the Heartwell.">

## Playable state

Start paused with 24 residents, 20 beds, 18 water, one Master and a stalled turbine. Tap the red wrench to inspect the BHLab Heartwell. The first order starts time. One year lasts 48 days. The underground source loses pressure and recharge in year two.

- **Map → Sites** locates five starting deposits. Set repeating shifts or post a Master worth 6½ hands. Workers return to the labor pool when a deposit runs out. The Master needs manual recall. The boiler takes coal first and burns timber as a backup.
- **Frontier → Stores** shows each bin, delivery and wagon. Freight routes can be changed at a deposit, farm or workshop. Empty a store before dismantling it. Builders relocate its stock.
- **Research → Industry** shows the branches from Block and tackle. Open a deposit → Improve to install a mill, mine or pump. Machines stop at a full bay. Send haulers or connect a spring main.
- **Build** shows the tower supply in blue (26 m) and arbor cooling in green (17 m). Towers hold 180 water on their own. A pithead or camp equips one deposit within 34 m. Red markers explain invalid sites before materials are spent.
- **Frontier → Water** surveys and secures springs. **Trails** opens four passes to 40 new plots and 12 deposits. Lay a pack trail or research tow rails for faster freight. **Map → Roads** follows the routes. Workers, Clickers and loads can be stranded by a washout until the crossing is repaired.
- **Basin → Residents** lets workers move near their shifts. A local worker with a nearby home and storehouse founds a satellite. Local bins feed a wagon. Its load only becomes spendable on arrival in town.
- **Independence** requires surviving two Double Noons and maintaining the charter conditions under elected stewards for six continuous days. New orders restart the watch. Retire or keep playing.

## Development checkpoint

Run `npm ci` and `npm run crossing`. Build with `npm run build:crossing`. Publish only `crossing/dist` to the existing static Site. The original project uses `npm run dev` and `npm test`.

- **Simulation** lives in `crossing/game.js`. Start with `fields.js`, `stores.js` and `transport.js` for extraction and freight. `land.js` contains the shared road graph. The resident schedules use the Black House World Engine.
- **Saves** remain on the same browser and origin. Older inventories migrate to bins. Existing arbors keep their Heartwell feed until a nearby tower takes over.
- **Verified** with 27 passing cases from `npm run test:crossing`. The regular campaign runs under `node test/crossing-run.mjs`. The campaign using ordinary player orders in `node test/crossing-ridge.mjs` founded Ironstep on day 39, recovered from an iron shortage, shipped nearly 500 units and reached independence on day 77 with 46 residents.
- **Live release** — Public HTML, both JavaScript bundles and the Master model match the build. A live touch check posted a Master and a settler to Blackstep, reloaded their assignments, recalled the machine and opened Research and Roads without browser errors.
- **Outstanding** — measure sustained frame pacing, battery draw, audio and safe areas in Safari on a physical iPhone. Touch checks used a 390 × 844 browser viewport.
