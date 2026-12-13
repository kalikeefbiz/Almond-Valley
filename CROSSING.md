# Heartwell Crossing · A Living Civilization

**[Play Almond Valley v2](https://almond-valley-heartwell.ghostframestudio.chatgpt.site/)** · Public release from `c926ff2` on `codex/heartwell-crossing`. The original game and its Pages site are separate. Existing Crossing saves load on the same device and origin.

<img src="docs/heartwell-crossing/dawn.jpg" width="30%" alt="Day one. The west turbine has stalled beneath twin suns."> <img src="docs/heartwell-crossing/fence.jpg" width="30%" alt="Four residents holding the game fence in a dust storm."> <img src="docs/heartwell-crossing/grove.jpg" width="30%" alt="Timber crossing to a newly secured spring in West Grove.">

## Beyond the Ridge · v3 development checkpoint

- **Playable on the branch** — Frontier → Deposits and Map → Sites locate five local deposits. Shifts repeat until reassignment or depletion. A Master contributes 6½ hands and needs manual recall. Coal feeds the boiler before emergency timber. Crews carry actual loads from deposits, farms and workshops to dedicated storage bins. Choose a delivery route in Freight. V2 saves keep their inventory, workers and orders.
- **Automated works** — Research shows prerequisites, payoffs and follow-on studies. Block and tackle opens larger stores, belt saws, cutters and, with sounding rods, pumps. Open a deposit → Improve to build. Machines work until the bay fills. Send haulers, or run mains from a spring for hands-free supply.
- **Siting** — Blue circles show the 26 m tower supply. Green circles mark 17 m of cooling. Red crosses explain unavailable plots without charging resources. Camps and pitheads target one real deposit within 34 m.
- **Moving stock** — Choose Empty this store to redirect deliveries and have free builders move remaining goods. Loaded packs survive a save and the plot can be reclaimed after the final pickup.
- **Expansion simulation** — Four physical passes extend to 40 outer plots and 12 new deposits. Cut a pass and lay trail or freight road. A satellite’s warehouse stages loads for a real wagon. Washouts interrupt travel until repair. Frontier → Trails and Map → Roads open the basin sheets. Build locally, move families under Residents, or follow a wagon from Stores.
- **Checked** — phone-size touch pass, production build, 27 Crossing tests passed, including a washout and an original arbor surviving migration. The final road campaign founded Ironstep on day 39, recovered from an iron shortage, shipped nearly 500 units and earned independence on day 77 with 46 people. The same first-day route delivered 22 coal with five workers, 29 with a Master, 44 with ten workers.
- **Next** — publish the verified production build and check live touch controls. The live link still runs v2.

## Last public playable state

Start paused with 24 residents, 20 beds, 18 water, one Master Clicker and a stalled turbine. Tap the red wrench to inspect the Heartwell. The first successful order starts the clock. A year lasts 48 days.

- **Residents** have siblings, friendships, shifts, fatigue, care visits, memories and bereavement. The optional BHWE extension lives in `src/bhweCommunity.js`.
- **The settlement** has staged construction, temporary camps, working Clicker attachments and the BHLab Heartwell. The seven-day weather outlook and 48-hour supply projection inform heat and dust orders.
- **Four districts** support surveys, crossings, physical cargo, repairs, satellite housing and spring mains. The original aquifer loses recharge and pressure after the first year.
- **Six petitions** respond to conditions. There is an eight-day minimum gap and a limit of three per rolling year. Journal → Decisions preserves witnesses and consequences.
- **Touch controls** include pan, pinch, twist and follow. Map shows Valley, Water, People and Work. Tap readings to inspect a site. Battery saver is in the menu.
- **Independence** requires two Double Noons and six continuous days in balance under elected stewards. Delegate water, stores and care separately or together. New orders restart the watch. Retire or keep playing.

<details><summary>Campaign ending from a managed playtest</summary>

<img src="docs/heartwell-crossing/independence.jpg" width="300" alt="Lanterns over a free valley with 42 residents on day 69.">

</details>

## Resume development

Run `npm ci`, then `npm run crossing`. Build with `npm run build:crossing` and publish `crossing/dist` to the existing static Site. Run `npm run test:crossing`, `node test/crossing-run.mjs`, `node test/crossing-ridge.mjs` and `npm test`.

**Verified** — 16 Crossing tests and the original suite passed. The managed run reached independence on day 69 and retained all 42 residents through day 165 without intervention. A separate touch run revoked one seat and regained independence on day 72. Checked the public HTML, both JavaScript bundles and the Master Clicker model against the local build.

**Outstanding** — verify frame pacing, sustained battery draw, audio and safe areas in Safari on a physical iPhone. Browser tests used simulated touch and phone viewports. In the same 42-person save the overhead view fell from 502k to 347k submitted triangles. The development CLI was unavailable, so these are Three.js scene counts.
