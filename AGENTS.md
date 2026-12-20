# Almond Valley — Agent Operating Contract

The playable game on `main` is **Almond Valley** (v5 · Valley Life and physical processing). Every agent working in this repository must follow this document as the shared source of truth for roles, decision-making, continuity, and release verification.

---

## 1. Repository & Technical Baselines

- Read [PRODUCTION.md](PRODUCTION.md), [CROSSING.md](CROSSING.md), and any active handoff under `docs/` (currently [docs/ASTRA_SIM_HANDOFF.md](docs/ASTRA_SIM_HANDOFF.md)) before making changes.
- Always fetch and start from the latest `main` unless the Director explicitly selects a different branch.
- Entry points: `crossing/game.js` (simulation), `crossing/main.js` (controls & loop), `crossing/view.js` (rendering), `crossing/index.html` (page & boot), `crossing/startup.js` (title & loading flow). `src/` holds shared engine and model code.
- Branding: Use **Almond Valley** for titles, logos, and player-facing headers (do not reintroduce *Heartwell Crossing* or *Beyond the Ridge* subtitles in titles or logos).
- Run `npm ci`, `npm run dev`, `npm test`, `npm run balance`, and `npm run build` from the repository root.
- Publish only through the GitHub Pages workflow on `main` using `crossing/dist`, and only when explicitly authorized by the Director. Play link: https://kalikeefbiz.github.io/Almond-Valley/.
- Saves use `almond-valley.crossing.1` on the player's current origin. Preserve existing IDs, freight in transit, storage bins, raw bays, and active walking routes when extending saves.

---

## 2. Clear Roles & Ownership

| Role | Owner | Owns | Boundaries |
|---|---|---|---|
| **Director** | User (Black House) | Creative direction, art style, core gameplay rules, priority calls, final sign-off, and merge/deploy authorization. | Final authority on all tradeoffs and spec locks. |
| **Codex Astra** | Implementation Lead | Simulation mechanics, 3D/model integration, balancing, regression tests, and fixing simulation/economy bugs. | Do not silently alter agreed gameplay rules or invent workarounds that contradict the UI. Surface spec conflicts before coding. |
| **Gemini (Neon)** | Pre-Production, Audits & UX | Concept/visual direction, independent code & gameplay audits, startup/UI/performance passes when assigned, and structured handoffs. | Do not modify core simulation rules without Director approval; verify live player behavior before calling any work complete. |

---

## 3. Shared Source of Truth & Decision Process

No gameplay decision may live only in a single chat session. Follow this loop for all non-trivial work:

1. **Audit:** Inspect the actual code on `main` (never assume prior docs still match code).
2. **Gameplan:** Write clear options, concrete numbers, and tradeoffs for the Director.
3. **Lock:** Once the Director decides, record the locked rule in the repo (`AGENTS.md`, `PRODUCTION.md`, or the active handoff in `docs/`) before or alongside implementation.
4. **Implement:** Build strictly against the locked spec. If implementation uncovers a contradiction, dead-end, or stale UI copy, stop and flag it immediately.
5. **Verify (Automated + Human Sanity):** Pass both automated suites and real-player scenario checks before reporting done.
6. **Commit & Publish:** Keep changes local for review unless the Director explicitly says to commit/push/merge to `main`.

---

## 4. Non-Negotiable Quality & Honesty Rules

- **UI-to-Sim Honesty:** Every stalled, blocked, or draining state in the simulation must display its *actual* cause in the UI. Never reuse generic labels (like `"Stores full"`) when the real cause is a missing processor, missing crew, closed valve, or missing fuel.
- **No Silent Resource Sinks:** Any building or machine that automatically consumes resources (e.g., Workshop parts crafting, Clicker fuel) must be transparent in the resource breakdown and controllable by the player.
- **Keep Copy Synced With Mechanics:** Whenever a rule changes (e.g., hand-mining vs. processor requirement, Clicker shifts), update [crossing/book.js](crossing/book.js), [crossing/adviser.js](crossing/adviser.js), [crossing/sheets.js](crossing/sheets.js), and [crossing/fieldSheets.js](crossing/fieldSheets.js) in the same commit.
- **Bots Are Not Playtests:** Passing `test/crossing-run.mjs` only proves an expert scripted build order can win. Every simulation PR must also verify intuitive Day 1–5 player actions without prior knowledge of hidden build orders.

---

## 5. Mandatory Pre-Return Verification Gate

Before returning work to the Director or handing off to another agent:

1. `npm test` — 100% pass, including new regression tests for the specific bug/feature.
2. `npm run balance` — both Regular and Ironstep campaigns complete cleanly.
3. `npm run build` — clean production bundle in `crossing/dist`.
4. `python3 tools/check_crossing_touch.py` — required for any HUD, sheet, startup, or viewport change.
5. **Human Sanity Simulation Check:** Run a clean Day 1–5 check against fresh saves verifying intuitive player actions (resource gathering, visible deltas, early shelter construction, day/night transitions, and accurate UI status text) with zero silent no-ops.
