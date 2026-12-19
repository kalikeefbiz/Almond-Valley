# Almond Valley · Beyond the Ridge

[Play Almond Valley](https://almond-valley-heartwell.ghostframestudio.chatgpt.site/) · [GitHub Pages](https://kalikeefbiz.github.io/Almond-Valley/) · [Development checkpoint](CROSSING.md)

Heartwell Crossing is the playable game on `main`. The settlement starts with 24 people, a stalled turbine and four basins beyond the ridge. Build a workforce, send freight over the passes and keep the valley running through two Double Noons.

## Development

Run the following commands from the repository root.

```sh
npm ci
npm run dev
npm test
npm run balance
npm run build
npm run preview
```

The game lives in `crossing/`. Start with `crossing/game.js` for the simulation and `crossing/main.js` for the interface. Shared World Engine code, models and surface shaders live under `src/`.

Deploy **only `crossing/dist`**. GitHub Actions tests and publishes that directory to Pages on pushes to `main`. The same distribution runs on the Heartwell Site. Browser saves belong to each origin and use the `almond-valley.crossing.1` key.
