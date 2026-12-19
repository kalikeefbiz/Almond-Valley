# Production checkpoint · GitHub main

Start from the latest main commit. Run npm test, npm run balance and npm run build. Deploy through GitHub Pages only.

## 1 · Lodge
Hunters return to the linked lodge and take a cooking shift there before carrying meals to a store. A cook retains the batch through reload. Existing packed meals stay finished. The lodge cannot be removed mid-batch.


## 2 · Freight and processing
Groves hold 36 logs. The starter Hauler automatically collects loads, including at night. Posting a Master also supports cutting and hauling. A Harvester only cuts. The new starter frame is added once on migration when there is room and no existing Hauler. Pre-update packs count as finished goods.

Receiving yards at the Heartwell, stores, satellite stores and water tanks keep raw inputs outside finished bins. Saws, smelting, screening, kitchens and filtration use turbine power. Hand tools allow slow coal and timber processing during a blackout. Satellite wagons still have to deliver finished stock. The lodge uses rotating hunter-cooks. Other processing lines are built into storage and automated, without separate foundry staffing.

Updated the campaign pilot to keep the second frame hauling, skip completed orders and settle when housing finishes. Regular independence day 71. Ironstep day 49, independence day 70 with 46 residents and 423.63 freight. Existing society scenarios now sample the actual shifted event times.

## 3 · Steam and cooling

[Supply guide · portrait capture](docs/heartwell-crossing/supply.jpg)

Open **Heartwell → Supply** or **Menu → Supply guide**. The central boiler powers buildings automatically through one working turbine. Tap an individual workshop, foundry, tower, arbor, reclaimer or store to isolate its branch. Buildings consume shared boiler service without additional per-building fuel charges. Towers continue storing water when their mist branch is off.

Place a tower within 26 m of an arbor and maintain more water than residents. Active arbors cool 17 m. At 43°C an upgraded workshop cannot forge parts and a Clicker foundry cannot assemble frames without mist. The basic workshop remains usable for recovery. Research remains available. Automatic lumber mills release their cutters.

Run `npm test`, `npm run balance`, `npm run build`, then `python3 tools/check_crossing_touch.py` with Chromium and Python Playwright installed. Browser checks exercise the Supply tab, workshop valve, grove, Build shortcut and earlier Valley Life interactions at five viewport sizes.

### Continuation

The current processing lines are automatic equipment at receiving sites. Separate staffed industrial buildings, a capacity-limited power grid, the architectural art pass and physical iPhone profiling remain open. Keep the raw receiving queues separate from bins and retain existing game, pack and field IDs. No new host or save key is needed.
