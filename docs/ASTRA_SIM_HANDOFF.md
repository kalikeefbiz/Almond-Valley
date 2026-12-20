# Astra Handoff — v5 Simulation Failures & Verification Gate

**Prepared by:** Gemini (Audit on `main` @ `0bd759e`)  
**Assigned to:** Codex Astra  
**Status:** Pending Director sign-off on Section 3 before code changes begin.

---

## 1. Why This Handoff Exists

Live playtesting on `main` exposed four major simulation and UX failures that passed `npm test` and `npm run balance` only because the automated campaign bots follow an expert scripted build order. A real player playing intuitively on Days 1–5 hits silent zero-output traps, unexplained resource drains, multi-day basic construction stalls, and machines shutting down at night.

---

## 2. Documented Failures (Exact Code Locations)

### Failure 1 — Iron Extraction Blocked Silently + False UI Status
- **Symptom:** Player assigned `5` settlers + the Master Clicker to **Cinder Lode** (`metal`) for 3 full days without building or researching. Zero ore was mined (`386.0` remaining, `0` delivered), and iron only dropped.
- **Root Cause:**
  1. `crossing/facilities.js:6-13` requires an **Iron Foundry** (`foundry`) to receive `metal` ore, a **Reclamation Workshop** (`salvage`) for `scrap`, and a **Pithead** (`mine`) for `coal`. None of those three exist in `starting` (`crossing/land.js:101-104`), making **3 of 5 Day-1 deposits silent no-op traps**.
  2. In `crossing/fields.js:140-144`, `hasRoom(sim, f)` returns `0` whenever `receiver(sim, f.id, f.kind)` is `undefined`, causing `harvest()` (`fields.js:274-275`) to return `0` every tick.
  3. **False UI:** `crossing/people.js:209` and `crossing/fields.js:468` label `hasRoom < 0.001` as **`"Stores full"`** even when iron bins are `40/240`. Meanwhile `crossing/fieldSheets.js:128` checks finished `roomFor()` instead of `hasRoom()` and displays **`"Cutting iron · 0.66 per hand / h"`** while output is `0`.
  4. **Stale Copy:** `crossing/book.js:18` still claims *"Any seam can also be worked by hand"*, and `crossing/adviser.js:51` still advises *"Post workers to a seam or salvage crew"* while checking `!c.online('mine')`.
- **Related Chain Bugs Found in Same Audit:**
  - **Foundry / Salvage Self-Stall (`crossing/facilities.js:101`):** Requires `b.operators >= r.crew` (`2`). When 1 of 2 workers leaves via `pickUp()` (`people.js:298`) to deliver finished iron, `b.operators` drops to `1` and the entire facility halts (`"No crew"`) instead of scaling to 50%.
  - **Starter Hauler Ignores Ore/Coal (`crossing/fields.js:235`):** `heavy` stacking into `f.bay` only activates when `>= 2` Hauler Clickers exist, so the starter Hauler never helps haul iron ore or coal.

### Failure 2 — Silent Workshop Auto-Crafting Drain
- **Symptom:** With no building or research active, iron fell from `40.0 → 34.8 → 29.6 → 28.9` over 3 days with no indication of why.
- **Root Cause:**
  - Plot 3 (`workshop`) starts built and fully staffed (`3/3`) on Day 1 (`crossing/land.js:102`, `crossing/projects.js:10`).
  - Whenever `S.study == null`, `crossing/industry.js:248-257` + `craft()` (`industry.js:214-219`) automatically burns up to **`-6 iron/day`** and **`-3 timber/day`** into Spare Parts with no stock cap, no pause toggle, and no per-consumer breakdown on the resource HUD.

### Failure 3 — Bunkhouse Build Duration & Builder Starvation
- **Symptom:** A basic 4-bed **Bunkhouse** took multiple in-game days just to reach 80%, stopped completely at night, and barely moved during the day.
- **Root Cause:**
  1. **Disproportionate work cost:** Bunkhouse requires `work: 22` worker-hours (`crossing/book.js:10`), nearly identical to a Storehouse (`23`).
  2. **Master Clicker hard-locked:** `crossing/fields.js:407-408` and `crossing/industry.js:47-48` forbid a posted Master (`fieldId != null`) from helping construction—even when frozen at a blocked deposit or idle at night.
  3. **Invisible builder starvation:** `15/24` starting settlers are auto-staffed (`4` Heartwell, `3` Workshop, `4` Lumber, `4` Hunter), leaving only `9` free builders (`S.spare`). Assigning `5` to a deposit + sickness from the `4` unhoused Day-1 settlers drops free builders to `1–2` (or `0`) with no warning on the Build card or HUD.
  4. **Daytime interruptions + 12h night freeze:** Human builders only build `06:00–18:00` (`crossing/people.js:218`), lose up to `-63%` build rate in dust (`people.js:308`), stop for Heat Rest curfew (`temp >= 35°C`), Noon Charter (`12:00–14:00`), and gatherings, and split 2:1 when 2 jobs are queued.

### Failure 4 — Clickers Sleeping at Night & Zero Fuel Economics
- **Symptom:** Clickers stopped working overnight at deposits, and have no continuous fuel/wear tradeoff for 24/7 operation.
- **Root Cause:**
  - `crossing/fields.js:234` gates `harvest()` on `if (!shiftOpen(S)) return 0` and `fields.js:468` shows `"Off shift"`. As a result, **Master (at deposit), Excavator, and Harvester** sit idle for 12 hours every night, while **Master (building), Cultivator, and Fitter** (`crossing/industry.js:61-82`) run 24/7.
  - `crossing/industry.js:93` applies only mild condition wear (`0.055/h` ≈ `1.3%/day`) and **zero fuel (`coal`/`wood`) consumption** to Clickers.
- **Director Requirement:** Clickers are machines and do not need rest. They must operate **around the clock (24/7)**, consuming real **wear & tear and fuel** continuously while active (with a standby/park option to stop fuel and wear when idle).

---

## 3. Open Design Calls (Wait for Director Lock Before Implementing)

1. **Unprocessed Deposits (`metal`, `coal`, `scrap`) Before Processor Exists:**
   - Option A: Allow workers/Clickers to stage raw output into a bounded on-site pile (`f.bay`, e.g., `16–24`) with a clear `"Needs Iron Foundry"` / `"Needs Pithead"` / `"Needs Reclamation"` build prompt.
   - Option B: Block crew assignment until a matching processor exists.
2. **Workshop Parts Forging:**
   - Option A: Default spare-parts stock cap (e.g., hold iron once town parts reach `16–20`) plus a manual Pause/Auto toggle and resource-panel consumption line.
   - Option B: Off by default unless toggled on by the player.
3. **Master Clicker Posted to a Blocked/Idle Deposit:**
   - Option A: Keep strict posting, but surface a 1-tap `"Recall Master to build"` alert directly on active build orders when free builders are low.
   - Option B: Auto-lend a posted Master to construction whenever its deposit has `0` valid work.
4. **Target Tuning Numbers:**
   - Bunkhouse `work` hours (proposed `10`, down from `22`, with tiered scaling across light/standard/heavy buildings).
   - Active Clicker fuel burn rate (coal first, timber fallback; proposed `1.5–2.5 coal/day` per active rig, reduced by Engine Governor) and 24/7 wear multiplier.

---

## 4. Mandatory Verification Steps Before Returning Work

Astra must pass **every** item below on `main` (locally before pushing) and report concrete outputs:

### A. Automated Release Suite
- `npm test` (all existing tests + new regression tests below passing)
- `npm run balance` (Regular and Ironstep independence runs passing)
- `npm run build` (clean `crossing/dist`)
- `python3 tools/check_crossing_touch.py` (all 5 viewports passing)

### B. Required New Regression Tests (`test/`)
1. **Deposit Honesty Test:** Assigning crew + Master to `Cinder lode` / `Broken siding` / `Blackstep seam` on Day 1 never reports `"Stores full"` or false extraction rates; it accurately surfaces the missing processor (and stages to `f.bay` if Option A is locked).
2. **Workshop Iron Conservation Test:** Starting a fresh game with no builds/research does not silently drain iron past the locked cap/toggle; resource breakdown explicitly reports Workshop iron consumption when active.
3. **Foundry & Salvage Continuity Test:** A 2-worker `foundry` or `salvage` continues processing at partial rate when 1 worker leaves to deliver finished goods (`pickUp()`), never hard-stalling with `"No crew"`.
4. **Bunkhouse Pacing Test:** Queuing a Bunkhouse completes within the target window (sub-day with small builder crew / rapid with Master Clicker) and surfaces free-builder count & ETA clearly.
5. **Clicker 24/7 + Fuel/Wear Test:** Master (deposit), Excavator, Harvester, and Hauler continue operating between `18:00–06:00`, burn fuel (`coal` → `wood`), accumulate wear continuously, stall cleanly with `"Out of fuel"` if fuel hits `0`, and stop burning fuel/wear when parked.

### C. Human Day 1–5 Sanity Check & Copy Audit
- Run a clean 3-day fresh-save simulation replicating the exact failure case (no research, iron seam staffed, then Bunkhouse queued) and confirm every resource delta, job progress rate, and UI status string matches reality.
- Audit `crossing/book.js`, `crossing/adviser.js`, `crossing/sheets.js`, and `crossing/fieldSheets.js` to confirm zero stale pre-v5 text remains.
