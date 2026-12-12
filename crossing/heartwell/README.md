# Heartwell production asset

Source [kalikeefbiz/BHLab · f212e4a](https://github.com/kalikeefbiz/BHLab/tree/f212e4a8829be2a1fa46f581e60ac9e2e41be74f/heartwell). Copied the runtime, declarations and asset modules exactly. Only the environment generator from lighting.js is needed. See the upstream README for the kit and interchange formats.

The host owns the renderer and time. Feed measured flow, reservoir level, failure flags, upgrade levels and individual turbine loads to `well.update`. Reuse the assembly for the entire campaign.
