# Production checkpoint · GitHub main

Start from the latest main commit. Run npm test, npm run balance and npm run build. Deploy through GitHub Pages only.

## 1 · Lodge
Hunters return to the linked lodge and take a cooking shift there before carrying meals to a store. A cook retains the batch through reload. Existing packed meals stay finished. The lodge cannot be removed mid-batch.


## 2 · Freight and processing
Groves hold 36 logs. The starter Hauler automatically collects loads, including at night. Posting a Master also supports cutting and hauling. A Harvester only cuts. The new starter frame is added once on migration when there is room and no existing Hauler. Pre-update packs count as finished goods.

Raw loads go to matching receiving bays. The processing crew can arrive later. A Lumber Camp accepts logs, a Pithead screens coal, the Iron Foundry smelts ore, the Reclamation Workshop sorts scrap and kitchens cook crops. The Heartwell filters spring water. Hand tools allow slow coal and timber processing during a blackout. Preserve the separate raw bays, freight manifests and finished bins when loading a save.

Before the reliability pass, the regular campaign pilot reached independence on Day 99. Ironstep was founded on Day 77 and reached independence on Day 126 with 46 residents.

## 3 · Steam and cooling

[Supply guide · portrait capture](docs/heartwell-crossing/supply.jpg)

Open **Heartwell → Supply** or **Menu → Supply guide**. The Heartwell allocates steam and electrical capacity separately. A staffed Mini Coal Generator provides 50 local steam torque even during washouts. Electrified Tow Rails carry grid power and freight across a working pass. Tap an individual workshop, foundry, tower, arbor, reclaimer or store to isolate its branch. Smelting consumes coal and quench water. Towers continue storing water when their mist branch is off.

Place a tower within 26 m of an arbor and maintain more water than residents. Active arbors cool 17 m. At 43°C the Iron Foundry, upgraded workshops and Clicker Foundry need mist. The basic workshop remains usable for recovery. Research remains available. Automatic lumber mills release their cutters.

Run `npm test`, `npm run balance`, `npm run build`, then `python3 tools/check_crossing_touch.py` with Chromium and Python Playwright installed. Browser checks exercise the Supply tab, workshop valve, grove, Build shortcut and earlier Valley Life interactions at five viewport sizes.

## 4 · Industrial models

[Buildings and machinery](docs/heartwell-crossing/works.jpg) · [Clicker attachments and freight beds](docs/heartwell-crossing/fleet.jpg)

The model views use the game's Three.js meshes under inspection lighting. The production renderer shares the Heartwell's finish shader and one texture sheet across the new industrial sites and Clicker equipment. The generator switches from a compact silhouette to the Heartwell steam module within 85 m. The near module costs about 10,900 triangles. The Hauler has one skinned chassis and two cargo draws. Partially loaded bunks draw whole logs.

For a street-level check on a fresh save, inspect the Workshop on plot 3, Warehouse on 7, Lumber Camp on 13 and Hunter Lodge on 14. Check frame pacing and memory on physical iPhone Safari separately from the desktop viewport tests.

## 5 · Physical production reliability

Director clarification supersedes the extraction question in the Astra handoff.
Workers and Clickers extract ore, coal and scrap into finite physical piles at
the deposit even without a processor. Freight moves raw material to the
appropriate receiving bay. Only finished deliveries enter spendable bins.
A full pile and a missing processor can both be true. Show the immediate
constraint and explain the downstream dependency separately. Use the same
simulation state for shift, freight, facility, crew, fleet and resource views.

A posted Master stays posted. Clickers can work through the night and consume
fuel and condition while active. Parked machines retain orders and cargo.
Keep automatic consumption visible and controllable. Map expansion, new rig
priorities and onboard fuel logistics are outside this repair.

### Implementation defaults

- Use the existing loading bay for both hand and powered extraction. Capacities are 30 iron ore, 28 raw coal, 20 scrap and 36 logs. Freight reserves receiving space when loaded. A carrier keeps the reservation while parked.
- One of two smelters or reclaimers maintains half throughput. At exhaustion the last Pithead or Lumber Camp operator stays to finish the remaining freight.
- The Workshop auto-forges up to 20 supplied parts, counting bins, shipments and Workshop output. The player can pause forging independently of research.
- An active Clicker uses 1.5 coal per 24 hours, or 1 with the Engine Governor. Each missing unit of coal costs 2.6 timber. Standby and parked Clickers consume no fuel or condition.
- A Bunkhouse still takes 22 worker-hours. The queue reports labor left and an estimate at the current pace. Recalling a posted Master is a player action.

### Playable build check

After building, run `python3 tools/check_production_chain.py --evidence /tmp/valley-check`. This drives the mobile interface in Chromium using local build files, a fresh save and controlled quarter-hour steps. It checks the deposit, receiving bay, carrier loads, finished output and town inventory throughout the run. Also start a new game from the title screen and play through the same orders with the normal speed controls. Check that the warning about the stalled turbine opens the Heartwell, and that unpausing the Workshop shows its exact iron use in the ledger.

The revised campaign pilots reached independence on Day 82 in Regular and Day 125 in Ironstep. Ironstep was founded on Day 83 and shipped 344.48 units with 46 residents at independence. The pilots reserve timber for fuel and start coppicing earlier. The campaign victory conditions are unchanged.
