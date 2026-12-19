# Almond Valley · Beyond the Ridge

[Play Almond Valley](https://kalikeefbiz.github.io/Almond-Valley/) · [Development checkpoint](CROSSING.md) · [Watch the gatherings](docs/heartwell-crossing/valley-life.mp4)

The Heartwell starts with one stalled wheel, 18 water and 24 people depending on it. Keep the pumps working, move resources over four mountain passes, build satellite settlements and guide the valley through two Double Noons.

## Production and supply · v5

Start at **Heartwell → Supply** for a live checklist. Repair the west wheel, watch the Hauler lift logs at the grove, then open **Frontier → Stores** to see raw loads waiting for processing. Tap a building to inspect its steam valve. Place a mist arbor within 26 m of a water tower and keep upgraded workshops and Clicker foundries within 17 m of the arbor.

[Production checkpoint and migration notes](PRODUCTION.md)

## Valley Life

Open **Menu → Valley life**. A bell on the map marks a gathering. Tap **Watch in town** to see who walks in, then tap a resident to follow them. **Agreements** holds standing laws, live petitions and the terms of your promises.

<img src="docs/heartwell-crossing/dance.jpg" width="31%" alt="Residents hanging pennants and dancing the Copper Reel beneath the Heartwell."> <img src="docs/heartwell-crossing/watch.jpg" width="31%" alt="Survivors with lanterns gathering for the Second Shadow."> <img src="docs/heartwell-crossing/walkout.jpg" width="31%" alt="Workers carrying crossed-sun signs on a Tools Down walkout.">

These scenes came from accelerated games using ordinary player orders. Citizens chose the gatherings, hosts and participants.

## Development

Run from the repository root.

```sh
npm ci
npm run dev
npm test
npm run balance
npm run build
npm run preview
```

Heartwell Crossing is the sole game on `main`. Start at `crossing/game.js` for simulation, `crossing/main.js` for the game loop and `crossing/view.js` for rendering. Shared World Engine code, models and surface shaders live under `src/`.

GitHub Actions tests and publishes **`crossing/dist`** on pushes to `main`. Use the GitHub Pages link above for every release. Browser saves belong to each origin and use the `almond-valley.crossing.1` key.
