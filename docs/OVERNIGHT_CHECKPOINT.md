# Almond Valley — Overnight Work Checkpoint

## Completed & Verified in This Session

### 1. EL4CTEO/blender-skills & Blender 5.3.1 Environment
- Cloned `EL4CTEO/blender-skills` (28 Blender 5.3 workflow skills) to `/home/antigravity/blender-skills` and linked to `~/.agents/skills`, `~/.gemini/skills`, and `~/.gemini/config/skills`.
- Installed **Blender 5.3.1** (`/home/antigravity/blender/blender`) and `@gltf-transform/cli` globally; verified `env_report.py` and `blender-asset-qa/scripts/qa_check.py`.

### 2. Blender 5.3 Procedural Architectural Pack (14 Buildings, ~922 KB Total)
- Built reusable Blender 5.3 `bmesh` + Cycles AO/Normal baking pipeline in [`tools/blender_arch/arch_lib.py`](../tools/blender_arch/arch_lib.py) and [`tools/blender_arch/build_pack.py`](../tools/blender_arch/build_pack.py), modeled after Hood Hero's code-built architecture workflow and Almond Valley's Buildable Structures concept catalog.
- Generated, QA-checked (`qa_check.py` PASS on all 14), and WebP+Meshopt compressed 14 architectural GLBs in `public/models/`:
  - **Housing (4 tiers):** `frontier.glb`, `settler.glb`, `insulated.glb`, `climate.glb`
  - **Civic & Landmarks (5):** `watertower.glb`, `school.glb`, `medical.glb`, `station.glb`, `betting.glb`
  - **Production & Expansion (5):** `hunter.glb`, `lumber.glb`, `quarry.glb`, `office.glb`, `depot.glb`
- Wired into `src/buildingModels.js` and `src/render.js`:
  - Preserved chimney smoke & night lantern light pools on GLB buildings.
  - Updated placement ghosts (`setGhost`) to use the loaded GLB geometry.
  - Preserved classic procedural fallback under `Menu > Buildings > Old`.
- Full metrics documented in [`docs/BLENDER_ARCHITECTURE.md`](./BLENDER_ARCHITECTURE.md).

### 3. BlackHouse World Engine (BHWE) Living-Settlement Integration (`src/bhwe.js`)
- Adapted Hood Hero's reusable BHWE subsystems (`schedules`, `groupSessions`, `worldEvents`, and the **Player Information Contract**) into pure ES module [`src/bhwe.js`](../src/bhwe.js).
- Wired into `src/render.js` (`View.bhwe`) so settlers follow staggered dawn shifts, midday heat/Noon Curfew sheltering (Cooling Pavilions / home), train arrival welcomes, and capacity-bounded evening Group Sessions (Market Stalls, Betting Hall, Heartwell Plaza).
- Surfaced player-observable valley life in `src/ui.js` (**People → Valley life**) with tap-to-focus navigation (never leaking internal traits or RNG seeds).
- Added headless unit tests in `test/sim.test.mjs` — all tests pass (`npm test` -> `ALL PASSED`).

## Recommended Next Milestones (for Resume / Claude Handoff)

1. **Remaining Industrial & Civic Buildings in `tools/blender_arch/build_pack.py`**:
   - Add Blender 5.3 models for the remaining procedural structures: `farm` (irrigated terraces + shed), `mine` (iron shaft headframe + hoist house), `refinery` (Aether Plant with glowing cyan columns from catalog), `generator` (Steam Generator), `reclaim` (Reclamation Works settling tanks), `utility` (Utility Depot from catalog), `shade` (Cooling Pavilion misting hall), `valve`, `pylon`.
2. **Specialized Clicker Fleet (6 Industrial Clickers from Concept Art)**:
   - Build clean Blender 5.3 articulated low-poly rigs/meshes for `construction`, `hauler`, `excavation`, `harvesting`, `agriculture`, and `maintenance` Clickers matching the `CEF21407` Clickers Automation Fleet sheet, reusing `src/clickerModel.js` animation patterns.
3. **Canonical Human Skeleton Alignment (Hood Hero Standard)**:
   - Align future custom settler rigs/animations with Hood Hero's canonical humanoid skeleton (`Hood-Hero-Lab/docs/character-foundation/HUMANOID_SKELETON_STANDARD.md`) so idle, carry, shelter, and gathering animations can be shared across both titles.
4. **BHWE Depth**:
   - Add clickable 3D settler picking (tap a walking resident to inspect their observed name, role, and current routine) and subtle ambient gathering markers/campfire glow at active evening Group Sessions.
