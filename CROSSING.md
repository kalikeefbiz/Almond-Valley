# Almond Valley · Beyond the Ridge

**[Play Heartwell Crossing v4](https://almond-valley-heartwell.ghostframestudio.chatgpt.site/)** · [GitHub Pages](https://kalikeefbiz.github.io/Almond-Valley/) · [Game source](https://github.com/kalikeefbiz/Almond-Valley/commit/e19b6a5c2642b964241f7138c411234435831e39)

`main` contains a single playable game. [Beyond the Ridge v3](https://github.com/kalikeefbiz/Almond-Valley/commit/de67afb0d9fc7be275f9ae8aa797b6c28ac4261e) is the base for this release.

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

## Valley Life

[See three gatherings in motion](docs/heartwell-crossing/valley-life.mp4) · [Dance](docs/heartwell-crossing/dance.jpg) · [Night watch](docs/heartwell-crossing/watch.jpg) · [Walkout](docs/heartwell-crossing/walkout.jpg)

Open **Menu → Valley life** for the current gathering, **Agreements** for laws and promises, or **History** for the valley’s record. A bell marks an active gathering. **Watch in town** centers the street and slows time to 1×. Pan or orbit to restore any roofs cut away for the view.

- **Copper Reel and Long Supper** can emerge when homes, water and food are secure. The cooks can also use farm trimmings. An ordinary supper uses real surplus meals. Guests pay no second charge for a booked meal.
- **Raising the Suncloth** brings friends to a household after shared gatherings. Four timber become a striped awning that reduces the occupants’ heat stress by 20%.
- **The Second Shadow** grows from repeated heat exposure, thirst, bereavement and surviving Double Noon. Keepers tend running turbines, leaving seven spare parts for repairs. Open Cup volunteers physically carry water to sick neighbours. Worn pumps in overdrive or a closed apron can provoke objections.
- **Names in the Mist** honours the dead. Mourners who get there receive support. **The Returning Bell** marks the first freight to arrive from a basin.
- **Tools Down** pulls participants off their posts. A promise can end the walkout and gives you 48 hours to act. Meet its stated terms for six consecutive hours, including the whole noon window for work demands. Witnesses remember a breach and refuse another delay on that issue for three days.
- **The Common Table** can form after repeated, successful assemblies, with a trusted organizer and enough disaffected neighbours. It can recruit, choose a successor, seal actual surplus food and cover missed meals. **Cup Line** returns jars to town bins. Recognize it for joint relief, seize stores at the cost of trust, or resolve concerns early. Five quiet mornings can dissolve an unrecognized Table. Only a majority with a real relief record can replace the player in a loss-of-trust ending. The three elected charter stewards still serve separately.

## Development checkpoint

Run `npm ci`, `npm test`, `npm run balance` and `npm run build` from the repository root. Use `npm run dev` to play locally. Both hosts serve `crossing/dist`.

- **Simulation** lives in `crossing/game.js`. See `fields.js`, `stores.js` and `transport.js` for extraction and freight. The road graph is in `land.js`. `people.js` applies BHWE schedules, `society.js` manages physical attendance and `compact.js` manages the Table, pantry and promises. Social decisions run on the quarter-hour clock independently of rendering.
- **Saves** use the same origin and key as Crossing v3. Existing residents gain new fields in place. Earlier inventories migrate to bins and older arbors keep their original feed until served by a tower. Saves stay on the device and origin where they were made.
- **Verification** covers 27 original simulation tests and 17 society tests. The regular campaign reached independence on day 71. The ridge campaign founded Ironstep on day 39, shipped 500.69 units and reached independence on day 77 with 46 residents.
- **Browser checks** use the built game in Chromium with Python Playwright. After building, run `python3 tools/check_crossing_touch.py`. Use `--evidence /tmp/valley` for stills. The optional `--earlier-save FILE` takes a v3 save with a Master at Blackstep. The release check loaded such a save, recalled and reposted the Master, hired a worker and verified the assignments on reload. Touch layouts covered 320 × 568, 390 × 844, 430 × 932, 844 × 390 and 1366 × 768.
- **Performance** can be measured with `node tools/profile_crossing.mjs`. Each population runs for two warm-up days and five measured days, with each day starting from the same day-44 save. At 88 residents, a headless run measured 0.24 ms median and 0.73 ms at the 95th percentile across 480 ticks. With software WebGL capture running concurrently, a repeat measured 0.30 ms and 2.01 ms. The recorded scenes use a fixed render clock. These figures measure simulation time only.

### Scenario evidence

| Scenario | What was observed |
| --- | --- |
| A · Devotion | Outdoor shifts seeded a day-six vigil. A controlled illness and stocked parts bin verified real water delivery, recovery and maintenance costs. |
| B · Prosperity | The campaign produced a day-three reel, a day-five supper and a day-15 canopy. The first Ironstep wagon led to the bell on day 42. |
| C · Independent authority | Holding double shifts through the exhaustion petition produced two walkouts and a speaker on day four. A controlled shortage verified that jars cover only missed food. |
| D · Governance | From the same save, a protected noon fulfilled the terms. Ignoring the promise cost credibility. Sharing and confiscation moved the same stock with different consequences. |
| E · Prevention | Ending double shifts after the first complaint prevented organization. Neither independence campaign requires a Table. |
| F · Continuity | Reloads preserved routes, prior service, kin, bonds, customs, pledges and sealed meals. A controlled death tested succession and remembrance. |

The footage uses accelerated deterministic campaigns with ordinary orders. Illness, death, supply shocks, maximum population and the collapse of confidence were separately controlled tests.

### Limits

One main street gathering runs at a time. Satellite households keep local work and home schedules. The central gatherings draw from residents within reach. The Table can replace a government that has already lost public confidence. There is no armed civil-war simulation. Sustained Safari frame pacing, audio, battery draw and safe-area behaviour on physical iPhones remain unverified.
