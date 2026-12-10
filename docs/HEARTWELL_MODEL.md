# Heartwell Model (Blender 5.3 Hero Pipeline)

The Heartwell is built as seven modular parts in Blender 5.3 directly from the Almond Valley Heartwell concept sheets, keeping moving parts and simulated components separate so the twin turbine wheels spin, the drill crown rotates with extraction, and each simulated subsystem (`drill`, `turA`, `turB`, `silo`, `pump`) shows wear and breakdown independently:

1. `hw_base_ring` — Circular stone-and-iron citadel wall, 16 buttress piers with warm amber lanterns, 8 radial Reserve Pool stone spokes, grand front stairs, and oxblood/gold Almond Valley banners.
2. `hw_core` — Extraction Core tower with 4 bolted hazard-yellow armored A-frame buttresses, prominent glowing electric-cyan vertical extraction shaft, sculpted gold gear-and-water-drop crest, and twin curved overhead intake pipes.
3. `hw_crown` — Rotating rotary drill derrick, brass gear collar, glowing cyan energy ring, and spire.
4. `hw_turbine_housing` (×2) — Monumental semi-circular ribbed dark-alloy & hazard-yellow arched turbine vault with top intake manifold collar.
5. `hw_turbine_wheel` (×2) — 16-blade spoked hydro-turbine wheel with centered glowing cyan dynamo core and brass bearing hub.
6. `hw_silos` — 3 tall riveted Purification Silos with glowing cyan sight-glasses, overhead transfer manifold, and domed Steam Generator boiler with glowing firebox & stack.
7. `hw_pump_house` — Hydraulic Pump station with domed accumulator, brass manifold pipes, and glowing gauge window.

## Pipeline
1. **Generate & Bake (`tools/blender_arch/build_heartwell.py`):** Headless Blender 5.3.1 builds each part with exact local pivots (`build_keep_origin`), validates geometry with `EL4CTEO/blender-skills/skills/blender-asset-qa/scripts/qa_check.py` (`qa: true` on all 7 parts), and bakes 1024×1024 Cycles **BaseColor+AO**, **Tangent Normal**, and **Emissive** maps.
2. **Compress (`@gltf-transform/cli`):** `gltf-transform webp --quality 86` + `gltf-transform meshopt` → `public/models/heartwell/hw_*.glb` (~1.6 MB total across all 7 files, ~14,000 triangles total with both turbines vs 44,500 previously).
3. **Runtime (`src/heartwellModel.js` & `src/render.js`):** Loads all 3 maps (`map`, `normalMap`, `emissiveMap`), pulses `emissiveIntensity` with the day/night cycle and Turbine Overdrive, dims emissive glow when a component breaks, and animates Reserve Pool water height across all 8 radial bays.

The built-in procedural Heartwell remains intact as the fallback and under **Menu → Buildings → Old**.
