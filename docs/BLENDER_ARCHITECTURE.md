# Almond Valley — Blender 5.3 Architecture & BHWE Integration

## Blender 5.3 Procedural Architectural Pipeline (`tools/blender_arch/`)

Following Hood Hero's proven Blender Python architecture workflow and `EL4CTEO/blender-skills` (Blender 5.3.1), 14 frontier-industrial buildings are generated procedurally in Blender `bmesh`, textured with procedural PBR materials (ashlar stone masonry, weathered timber planks, rusted corrugated iron, dark riveted alloy, brass/gold trim, oxblood banners, glowing amber windows, and cyan aether condensers) with crevice Ambient Occlusion baked directly into albedo + tangent-space normal maps in Cycles, validated with `blender-asset-qa/scripts/qa_check.py`, and packed with `gltf-transform` (WebP + Meshopt).

### Regenerating Models

```bash
BLENDER_EXE=/home/antigravity/blender/blender
$BLENDER_EXE -b --factory-startup --python-exit-code 1 \
  -P tools/blender_arch/build_pack.py -- all --size 512 --samples 10

for f in public/models/*.raw.glb; do
  base="${f%.raw.glb}"
  gltf-transform webp "$f" "${base}.webp.glb" --quality 84
  gltf-transform meshopt "${base}.webp.glb" "${base}.glb"
  rm -f "$f" "${base}.webp.glb"
done
```

### Shipped Architectural Pack (21 Models, ~1.33 MB Total)

| Building | File | Triangles | Packed Size | QA Gate |
|---|---|---:|---:|:---:|
| Frontier Shelter | `public/models/frontier.glb` | 556 | 53 KB | PASS |
| Settler Home | `public/models/settler.glb` | 776 | 61 KB | PASS |
| Insulated Home | `public/models/insulated.glb` | 1,096 | 68 KB | PASS |
| Climate Residence | `public/models/climate.glb` | 1,396 | 74 KB | PASS |
| Water Tower | `public/models/watertower.glb` | 1,428 | 74 KB | PASS |
| School | `public/models/school.glb` | 1,072 | 72 KB | PASS |
| Medical Post | `public/models/medical.glb` | 716 | 59 KB | PASS |
| High Noon Station | `public/models/station.glb` | 1,640 | 84 KB | PASS |
| Betting Hall | `public/models/betting.glb` | 1,276 | 71 KB | PASS |
| Hunter's Lodge | `public/models/hunter.glb` | 524 | 60 KB | PASS |
| Lumber Camp | `public/models/lumber.glb` | 636 | 50 KB | PASS |
| Quarry | `public/models/quarry.glb` | 420 | 60 KB | PASS |
| Community Office | `public/models/office.glb` | 896 | 68 KB | PASS |
| Trade Depot | `public/models/depot.glb` | 860 | 68 KB | PASS |
| Canyon Farm | `public/models/farm.glb` | 624 | 47 KB | PASS |
| Iron Mine | `public/models/mine.glb` | 540 | 52 KB | PASS |
| Aether Plant | `public/models/refinery.glb` | 2,120 | 86 KB | PASS |
| Steam Generator | `public/models/generator.glb` | 532 | 50 KB | PASS |
| Reclamation Works | `public/models/reclaim.glb` | 1,084 | 65 KB | PASS |
| Utility Depot | `public/models/utility.glb` | 1,104 | 71 KB | PASS |
| Cooling Pavilion | `public/models/shade.glb` | 276 | 41 KB | PASS |

All 21 Blender-built buildings (plus the 5 existing Meshy buildings and 7-part Heartwell = 100% of major structures) render as 1 draw call per building type, inherit chimney smoke & night lantern pools from `src/models.js`, use GLB geometry for placement ghosts, join the shared `joinAtmosphere()` lighting/haze/night-window glow shader, and preserve the classic procedural fallback under `Menu > Buildings > Old`.

## BlackHouse World Engine (BHWE) Subsystem (`src/bhwe.js`)

Reusable living-settlement layer adapted from Hood Hero's BHWE (`src/sim/schedules.ts`, `groupSessions.ts`, `worldEvents.ts`, and the Player Information Contract):
- **Named Valley Residents**: Deterministic frontier roster synced with `Sim`'s workforce & housing assignments.
- **Daily Schedules**: Staggered dawn commute, work shifts, midday heat/Noon Curfew sheltering (seeking Cooling Pavilions or home), evening gatherings, and night rest.
- **Capacity-Bounded Group Sessions**: Dynamic gatherings at Market Stalls, Betting Hall, Cooling Pavilions, Heartwell Plaza, and High Noon Station (on train arrivals).
- **Player Information Contract**: `queryValleyLife()` exposes only player-observable valley life (never internal trait weights or RNG seeds), surfaced in the **People → Valley life** panel with tap-to-focus navigation.
