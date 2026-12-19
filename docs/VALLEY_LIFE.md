# Valley life

[Play Almond Valley](https://kalikeefbiz.github.io/Almond-Valley/) · [Watch 15 seconds of controlled play](https://kalikeefbiz.github.io/Almond-Valley/valley-life.mp4)

[![A market dance, walkout and Heartwell vigil](shots/valley-life.jpg)](https://kalikeefbiz.github.io/Almond-Valley/valley-life.mp4)


Open **People → Valley life**. Tap a gathering above the bottom toolbar, then **Watch**. Zoom in to tap a resident or choose them under **Residents**. **Follow** tracks their route. Drag the map or tap the bar with their name to stop. The **Journal** remembers founders even after the oldest entries roll off.

## What to look for

- **A full pantry.** Start with homes for everyone, keep morale at 53 or better and hold over two days of standard rations. Check the market after 18:30. The Long Supper costs one ration per pair of guests, rounded up. Two settled mornings can bring the Copper Reel. Frequent guests with friends can later raise a striped suncloth over a home for four timber. It blocks a fifth of the heat that would otherwise reach that household.
- **A dry spell.** Residents remember waits for water, working in the heat, bereavement and surviving Double Noon. Watch the Heartwell at dusk once enough neighbours take water vows. The Keepers repair a worn component using parts. The Open Cup eases grief and brings spare clean water to the sick. Once a tradition takes hold, running worn machinery in Overdrive can cost the engineers their volunteer crew. The first watch has an anniversary.
- **A walkout.** Leave Night Shift on without protected rest for several mornings. Check the Heartwell at 07:00. Tools Down takes actual outdoor workers out of production. A well-connected organizer needs repeat attendance and widespread discontent to found the Common Table. Addressing the concern early can prevent it. Look under **Agreements** for a two-day pledge or pass the Noon Charter. A pledge requires at least six consecutive hours of compliance. That stretch must include the full 00:00–02:00 period for night work or 12:00–14:00 for unsafe heat. After a breach the same promise is unavailable for three days.
- **An independent pantry.** The Common Table seals food from surplus above two standard days. It covers meal shortfalls and can organize a public Cup Line. Recognition opens joint distribution and makes the institution permanent while it has enough members. Confiscation creates a claim for recognition and restitution. Five quiet mornings without a pending pledge let an unrecognized Table return its stores and disband.
- **A return or a loss.** Follow an expedition crew into the Residents list and check the station after their return. An expedition heat incident identifies the returning patients. They carry the memory through sick leave and recovery. The Returning Bell and Names in the Mist take precedence over normal evening festivities.

## Implementation and limits

The save holds a seeded roster for every adult. Children enter it on coming of age. Old saves without a roster use the original BHWE name sequence and start recording memories from migration. Past events are not reconstructed. Childhood, illness counts, births, ordinary shift output and housing occupancy still use the population model. Adults retain home and job slots where possible. The simulation assigns sick leave and expedition absences against the ledger.

BHWE evaluates schedules at quarter-hour intervals and on important changes. The simulation advances saved paths every step. A public event reserves a frontage and needs the organizer and at least two others to remain there for half an hour. Ordinary evening activity happens off shift. Walkouts and protected breaks subtract occupied human slots once at their assigned workplaces. Clickers remain independent. Public and sealed food inventories transfer actual quantities. Emergency meals cover only unmet consumption.

The renderer prioritizes public participants within the existing 84-person budget. Only one major gathering runs at a time alongside the informal sessions. Each adult keeps six recent memories plus lasting personal history. The Journal retains 28 recent entries and custom summaries. The Table can change speaker, recruit through connections, extend a walkout, negotiate and dissolve. Armed conflict and removing the player from office are outside this implementation.

## Reproduce the checks

```sh
npm ci
npm test
node test/histories.mjs
npm run balance
npm run build
npm run preview
```

In another terminal, with Python Playwright and Chromium available, run the optional browser checks.

```sh
python tools/check_society.py --executable /usr/bin/chromium --out /path/to/captures
```

The individual scenario tests and browser captures use seed 4207 for reproducibility. The history comparison reuses the same 12 seeds across four different starts. Normal new games vary the seed. The reel uses accelerated arrivals followed by normal-speed movement. The scenes use an unmodified starting economy, Night Shift, and a water reserve repeatedly set to 50 respectively. These are separate controlled simulations. The browser test also checks a forced death, a food shortage and an expedition. No meeting, route or attendance is injected. Portrait checks used Chromium touch emulation and a separate WebKitGTK 2.52.6 run at 390 × 844. Software WebGL does not establish device frame rates or iOS Safari compatibility.
