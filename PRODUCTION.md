# Production checkpoint · GitHub main

Start from the latest main commit. Run npm test, npm run balance and npm run build. Deploy through GitHub Pages only.

## 1 · Lodge
Hunters return to the linked lodge and take a cooking shift there before carrying meals to a store. A cook retains the batch through reload. Existing packed meals stay finished. The lodge cannot be removed mid-batch.


## 2 · Freight and processing
Groves hold 36 logs. The starter Hauler automatically collects loads, including at night. Posting a Master also supports cutting and hauling. A Harvester only cuts. The new starter frame is added once on migration when there is room and no existing Hauler. Pre-update packs count as finished goods.

Raw loads go to matching staffed facilities. A Lumber Camp accepts logs, a Pithead screens coal, the Iron Foundry smelts ore, the Reclamation Workshop sorts scrap and kitchens cook crops. The Heartwell filters spring water. Hand tools allow slow coal and timber processing during a blackout. Preserve the separate raw bays, freight manifests and finished bins when loading a save.

The regular campaign pilot reached independence on Day 99. Ironstep was founded on Day 77 and reached independence on Day 126 with 46 residents.

## 3 · Steam and cooling

[Supply guide · portrait capture](docs/heartwell-crossing/supply.jpg)

Open **Heartwell → Supply** or **Menu → Supply guide**. The Heartwell allocates steam and electrical capacity separately. A staffed Mini Coal Generator provides 50 local steam torque even during washouts. Electrified Tow Rails carry grid power and freight across a working pass. Tap an individual workshop, foundry, tower, arbor, reclaimer or store to isolate its branch. Smelting consumes coal and quench water. Towers continue storing water when their mist branch is off.

Place a tower within 26 m of an arbor and maintain more water than residents. Active arbors cool 17 m. At 43°C the Iron Foundry, upgraded workshops and Clicker Foundry need mist. The basic workshop remains usable for recovery. Research remains available. Automatic lumber mills release their cutters.

Run `npm test`, `npm run balance`, `npm run build`, then `python3 tools/check_crossing_touch.py` with Chromium and Python Playwright installed. Browser checks exercise the Supply tab, workshop valve, grove, Build shortcut and earlier Valley Life interactions at five viewport sizes.

## 4 · Industrial models

[Buildings and machinery](docs/heartwell-crossing/works.jpg) · [Clicker attachments and freight beds](docs/heartwell-crossing/fleet.jpg)

The model views use the game's Three.js meshes under inspection lighting. The production renderer shares the Heartwell's finish shader and one texture sheet across the new industrial sites and Clicker equipment. The generator switches from a compact silhouette to the Heartwell steam module within 85 m. The near module costs about 10,900 triangles. The Hauler has one skinned chassis and two cargo draws. Partially loaded bunks draw whole logs.

For a street-level check on a fresh save, inspect the Workshop on plot 3, Warehouse on 7, Lumber Camp on 13 and Hunter Lodge on 14. Check frame pacing and memory on physical iPhone Safari separately from the desktop viewport tests.
