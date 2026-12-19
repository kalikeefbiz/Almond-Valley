// Almond Valley simulation. Pure state + rules, no rendering. Runs in the browser and in node tests.
import {
  N, YEAR, RES, BASE_CAP, WAREHOUSE_CAP, ZONES, BUILD_PACE, NODES, NODE_RANGE, B, PRIO_ORDER, HW, CLICKERS,
  RIG_COST, TECH, LEVELS, PRICES, EXPEDITIONS, seasonTemp, seasonName, START_BUILDINGS, START_ROADS, START_PIPES,
  NODE_STOCK, GAME, AQ, POP,
} from './data.js';
import { Society } from './society.js';
import { civ } from './civ.js';
import { findPath } from './path.js';
import { CANYON, PIER_CELLS } from './terrain.js';
import { checkDilemmas, getDilemmaView, resolveDilemma } from './dilemmas.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const SAVE_VERSION = 4;

export function footprint(b) {
  const def = B[b.type];
  const sw = b.rot & 1;
  return { x: b.x, z: b.z, w: b.w || (sw ? def.d : def.w), d: b.d || (sw ? def.w : def.d) };
}
function rectDist(f, x, z) { // euclid distance from cell to rect, in cells
  const dx = x < f.x ? f.x - x : x > f.x + f.w - 1 ? x - (f.x + f.w - 1) : 0;
  const dz = z < f.z ? f.z - z : z > f.z + f.d - 1 ? z - (f.z + f.d - 1) : 0;
  return Math.sqrt(dx * dx + dz * dz);
}
function rectRectCheb(a, b) {
  const dx = Math.max(0, a.x - (b.x + b.w - 1), b.x - (a.x + a.w - 1));
  const dz = Math.max(0, a.z - (b.z + b.d - 1), b.z - (a.z + a.d - 1));
  return Math.max(dx, dz);
}
export function cellZone(x, z) {
  if (x < 0 || z < 0 || x >= N || z >= N || CANYON[z * N + x]) return null;
  if (PIER_CELLS.has(z * N + x)) return 'pier';
  for (const k in ZONES) { if (k === 'core') continue; const q = ZONES[k]; if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) return k; }
  return 'core';
}
export function costText(cost) { return Object.entries(cost || {}).map(([k, v]) => `${v} ${k}`).join(', '); }

export function nodeCap(nd) { return NODE_STOCK[nd.type].stock * nd.rich; }

function newState() {
  const S = {
    v: SAVE_VERSION, rng: 987654321, time: 6, speed: 1,
    res: { water: 580, food: 210, wood: 220, stone: 155, metal: 125, parts: 28, aether: 24, scrip: 100 },
    flow: {}, pop: 50, kids: POP.kidsStart, sick: 0, recov: 0, skilled: 8, deaths: 0, grief: 0, morale: 58, thirst: 0, hunger: 0, rigs: 2,
    acc: { sick: 0, death: 0, heal: 0, edu: 0, birth: 0, grow: 0, recov: 0 },
    yr: { births: 0, arrived: 0, left: 0, deaths: 0, grown: 0 }, last: {},
    nodes: {}, game: GAME.core * 0.8, reports: [], dn: null, rank: 0, tasks: {}, effBase: 0.85,
    buildings: [], nextId: 1, roads: new Array(N * N).fill(0), pipes: new Array(N * N).fill(0),
    zones: { core: true }, expeditions: [],
    hw: {
      lv: { ext: 1, pur: 1, tur: 1, pool: 1 }, slots: { ext: 4, pur: 3, tur: 3 }, staff: { ext: 0, pur: 0, tur: 0 },
      cond: { drill: 78, turA: 72, turB: 76, silo: 80, pump: 74 }, broken: {}, raw: 90, coolant: 85, aq: AQ.max * AQ.start, overdrive: false,
    },
    clickers: [], nextCid: 1,
    tech: { done: {}, cur: null, rp: 0 },
    policies: { curfew: false, nightshift: false, ration: false, feast: false, closed: false },
    dilemmas: { seen: {}, active: null, cooldown: 28 },
    trade: { cargo: 40, px: {} }, train: { next: 34, at: -99 },
    obj: {}, log: [], hist: [], dayDeaths: 0, summers: 0, over: false, season: 'Early Spring', lastDay: 0,
  };
  for (const r of RES) S.flow[r] = 0;
  for (const nd of NODES) S.nodes[nd.id] = nodeCap(nd);
  return S;
}

export class Sim {
  constructor(saved, societySeed = 4207) {
    this.events = [];   // transient events for the UI/renderer
    this.version = 0;   // bumps whenever the map changes
    this.C = {};
    if (saved) { this.S = migrate(saved); this._migrated = true; }
    else {
      this.S = newState();
      for (const [t, x, z, r] of START_BUILDINGS) this._addBuilding(t, x, z, r, true);
      this._rebuildOcc();
      for (const [x, z] of START_ROADS) if (!this.C.occ[z * N + x]) this.S.roads[z * N + x] = 1;
      for (const [x, z] of START_PIPES) this.S.pipes[z * N + x] = 1;
      this.S.clickers.push(this._newClicker('master', 26.5, 37.5));
    }
    this.fd = {}; for (const r of RES) this.fd[r] = 0;
    this.powerGen = 0; this.powerUse = 0; this.powerRatio = 1; this.hwPower = 1; this.workMult = 1;
    this.T = this.temp(); this.h = this.heatOf(this.T); this.curfewOn = this.S.policies.curfew && this.h > .2; this.pumpBudget = 0; this.hwRates = { ext: 0, pur: 0, demand: 0 };
    this.inCare = 0; this.beds = 0; this.medCover = 0; this.expo = 0; this.reclaimShare = 0; this.pf = 1; this.recharge = 0;
    this.rebuild();
    this._assign();
    this._housing();
    this.society = new Society(this, societySeed);
  }

  // ------------------------------------------------------------------ helpers
  rand() {
    let t = (this.S.rng += 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // decide: the player has to act (the game pauses itself); warn/crit without it drop fast-forward back to 1x.
  log(msg, kind = 'info', decide = false) {
    const S = this.S;
    S.log.unshift({ d: this.day() + 1, msg, kind });
    if (S.log.length > 40) S.log.length = 40;
    this.events.push({ type: 'log', msg, kind, decide });
  }
  day() { return Math.floor(this.S.time / 24); }
  hour() { return this.S.time % 24; }
  doy() { return (this.S.time / 24) % YEAR; }
  year() { return Math.floor(this.S.time / 24 / YEAR); }
  temp(time = this.S.time) {
    const d = time / 24, doy = d % YEAR, yr = Math.floor(d / YEAR), hr = time % 24;
    const wob = Math.sin(Math.floor(d) * 12.9898) * 1.3;
    return seasonTemp(doy, yr) + 5 * Math.sin((hr - 9) / 24 * Math.PI * 2) + wob;
  }
  heatOf(T) { return clamp((T - 32) / 17, 0, 1.5); }
  seasonName() { return seasonName(this.doy()); }
  daysToDoubleNoon() { const d = this.doy(); return d < 20 ? 20 - d : d < 30 ? 0 : YEAR - d + 20; }
  def(b) { return B[b.type]; }
  // per-building upgrade level (1 = as placed) and its totals
  lvDef(b) { const L = LEVELS[b.type]; return L ? L[Math.min(L.length, b.lv || 1) - 1] : null; }
  maxLv(b) { const L = LEVELS[b.type]; return L ? L.length : 1; }
  workersOf(b) { const l = this.lvDef(b); return (l && l.workers) || B[b.type].workers || 0; }
  lvMul(b, k) { const l = this.lvDef(b); return (l && l[k]) || 1; }
  byId(id) { return this.C.byId.get(id); }
  count(type, done = true) { let n = 0; for (const b of this.S.buildings) if (b.type === type && (!done || b.progress == null)) n++; return n; }
  hasTech(t) { return !t || !!this.S.tech.done[t]; }
  cap(r) { return r === 'water' ? this.C.waterCap : (this.C.caps[r] ?? Infinity); }
  canAfford(cost) { for (const k in cost) if ((this.S.res[k] || 0) < cost[k]) return false; return true; }
  pay(cost) { for (const k in cost) this.S.res[k] -= cost[k]; }
  refund(cost, f = 1) { for (const k in cost) this.S.res[k] = Math.min(this.cap(k), this.S.res[k] + Math.floor(cost[k] * f)); }
  add(r, amt) { // tracked flow, clamped to storage
    const S = this.S, before = S.res[r];
    S.res[r] = clamp(before + amt, 0, this.cap(r));
    const d = S.res[r] - before;
    this.fd[r] += d;
    return d;
  }
  level() { return 1 + Math.floor(this.S.pop / 40) + Math.floor(Object.keys(this.S.tech.done).length / 3); }

  // ------------------------------------------------------------------ map cache
  _rebuildOcc() {
    const occ = new Int32Array(N * N);
    for (const nd of NODES) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) occ[(nd.z + dz) * N + nd.x + dx] = -1;
    const byId = new Map();
    for (const b of this.S.buildings) {
      byId.set(b.id, b);
      const f = footprint(b);
      for (let z = f.z; z < f.z + f.d; z++) for (let x = f.x; x < f.x + f.w; x++) occ[z * N + x] = b.id;
    }
    this.C.occ = occ; this.C.byId = byId;
  }
  rebuild() {
    const S = this.S, C = this.C;
    this._rebuildOcc();
    const occ = C.occ;
    const hwB = S.buildings.find(b => b.type === 'heartwell');
    const hwF = footprint(hwB);
    C.hw = hwB; C.hwF = hwF;
    // --- water network
    const net = new Uint8Array(N * N), stack = [];
    const touches = (f, grid) => {
      for (let x = f.x; x < f.x + f.w; x++) { if (grid[(f.z - 1) * N + x] || grid[(f.z + f.d) * N + x]) return true; }
      for (let z = f.z; z < f.z + f.d; z++) { if (grid[z * N + f.x - 1] || grid[z * N + f.x + f.w]) return true; }
      return false;
    };
    for (let i = 0; i < N * N; i++) {
      if (!S.pipes[i]) continue;
      const x = i % N, z = (i / N) | 0;
      if (rectDist(hwF, x, z) <= 1.01) { net[i] = 1; stack.push(i); }
    }
    while (stack.length) {
      const i = stack.pop(), x = i % N, z = (i / N) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const j = nz * N + nx;
        if (S.pipes[j] && !net[j]) { net[j] = 1; stack.push(j); }
      }
    }
    C.pipeNet = net;
    const waterCov = new Uint8Array(N * N), powerCov = new Uint8Array(N * N);
    const paint = (grid, f, r) => {
      for (let z = Math.max(0, f.z - r); z <= Math.min(N - 1, f.z + f.d - 1 + r); z++)
        for (let x = Math.max(0, f.x - r); x <= Math.min(N - 1, f.x + f.w - 1 + r); x++)
          if (rectDist(f, x, z) <= r + 0.3) grid[z * N + x] = 1;
    };
    paint(waterCov, hwF, HW.radius);
    let waterCap = HW.pool.cap[S.hw.lv.pool - 1];
    const caps = { ...BASE_CAP };
    C.onNet = {};
    for (const b of S.buildings) {
      const def = B[b.type]; if (b.progress != null) continue;
      const f = footprint(b);
      if (def.waterCap) waterCap += def.waterCap;
      if (def.storage) for (const k in WAREHOUSE_CAP) caps[k] += Math.round(WAREHOUSE_CAP[k] * this.lvMul(b, 'cap'));
      if (def.waterRadius && !b.broken) {
        const on = touches(f, net) || (S.pipes[f.z * N + f.x] && net[f.z * N + f.x]);
        C.onNet[b.id] = !!on;
        if (on) paint(waterCov, f, def.waterRadius);
      }
    }
    C.waterCap = waterCap; C.caps = caps;
    // --- power network
    const emit = [{ f: hwF, r: HW.powerRadius }];
    for (const b of S.buildings) if (b.type === 'generator' && b.progress == null && !b.broken) emit.push({ f: footprint(b), r: B.generator.powerRadius });
    const pylons = S.buildings.filter(b => b.type === 'pylon' && b.progress == null && !b.broken).map(b => ({ b, f: footprint(b), on: false }));
    C.pylonOn = {};
    let changed = true;
    while (changed) {
      changed = false;
      for (const p of pylons) {
        if (p.on) continue;
        for (const e of emit) {
          if (rectRectCheb(p.f, e.f) <= 9) {
            p.on = true; emit.push({ f: p.f, r: B.pylon.powerRadius }); changed = true; C.pylonOn[p.b.id] = true; break;
          }
        }
      }
    }
    for (const e of emit) paint(powerCov, e.f, e.r);
    C.waterCov = waterCov; C.powerCov = powerCov;
    // --- road links (roads connected to a drop point)
    const linkNet = new Uint8Array(N * N); const st2 = [];
    const seed = f => {
      for (let x = f.x - 1; x <= f.x + f.w; x++) for (const z of [f.z - 1, f.z + f.d]) { const i = z * N + x; if (S.roads[i] && !linkNet[i]) { linkNet[i] = 1; st2.push(i); } }
      for (let z = f.z; z < f.z + f.d; z++) for (const x of [f.x - 1, f.x + f.w]) { const i = z * N + x; if (S.roads[i] && !linkNet[i]) { linkNet[i] = 1; st2.push(i); } }
    };
    C.drops = [];
    for (const b of S.buildings) {
      const def = B[b.type];
      if (b.progress == null && (def.storage || def.dropPoint)) { seed(footprint(b)); C.drops.push(b); }
    }
    if (!C.drops.length) { seed(hwF); C.drops.push(hwB); }
    while (st2.length) {
      const i = st2.pop(), x = i % N, z = (i / N) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (z + dz) * N + x + dx;
        if (S.roads[j] && !linkNet[j]) { linkNet[j] = 1; st2.push(j); }
      }
    }
    C.linkNet = linkNet;
    // --- per building info
    const shades = S.buildings.filter(b => b.type === 'shade' && b.progress == null).map(b => footprint(b));
    C.info = {};
    for (const b of S.buildings) {
      const def = B[b.type], f = footprint(b);
      const info = { watered: false, powered: false, linked: false, rich: 0, shaded: false };
      for (let z = f.z; z < f.z + f.d; z++) for (let x = f.x; x < f.x + f.w; x++) {
        if (waterCov[z * N + x]) info.watered = true;
        if (powerCov[z * N + x]) info.powered = true;
      }
      info.linked = def.storage || def.dropPoint || touches(f, linkNet);
      if (def.node) { info.rich = this.nodeRich(def.node, f); info.node = this.pickNode(def.node, f); }
      if (def.housing) {
        for (const s of shades) if (rectRectCheb(f, s) <= B.shade.shadeRadius) info.shaded = true;
        // heavy industry next door radiates heat into homes
        let heat = 0; for (const o of S.buildings) { const hd = B[o.type].heat; if (hd && o.progress == null && rectRectCheb(f, footprint(o)) <= 3) heat += hd; }
        info.heat = Math.min(2.5, heat);
      }
      C.info[b.id] = info;
    }
    // --- walk grid
    const blocked = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) if (occ[i] || CANYON[i] || PIER_CELLS.has(i)) blocked[i] = 1;
    C.blocked = blocked;
    C.staffList = S.buildings.filter(b => B[b.type].workers).sort((a, b) => (b.prio - a.prio) || ((PRIO_ORDER[a.type] || 9) - (PRIO_ORDER[b.type] || 9)) || (a.id - b.id));
    C.equiv = C.equiv || {};
    this.version++;
    if (this.society) this.society.force = true;
    this.dirty = false;
  }
  // the deposit a worksite draws on: the best one in range by richness x what is left of it
  pickNode(type, f) {
    let best = null, bv = -1;
    for (const nd of NODES) {
      if (nd.type !== type || rectRectCheb(f, { x: nd.x, z: nd.z, w: 2, d: 2 }) > NODE_RANGE) continue;
      const v = nd.rich * (0.05 + this.nodeFactor(nd));
      if (v > bv) { bv = v; best = nd; }
    }
    return best;
  }
  nodeLeft(nd) { const cap = nodeCap(nd); return cap === Infinity ? 1 : clamp((this.S.nodes[nd.id] ?? cap) / cap, 0, 1); }
  nodeFactor(nd) { // yield multiplier from what is left
    const left = this.nodeLeft(nd);
    return nd.type === 'forest' ? clamp(left / 0.45, 0.1, 1) : clamp(left / 0.15, 0, 1);
  }
  gameCap() { return GAME.core + (this.S.zones.north ? GAME.north : 0); }
  gameFactor() { return clamp(this.S.game / (0.45 * this.gameCap()), 0.1, 1); }
  nodeRich(type, f) {
    let best = 0;
    for (const nd of NODES) {
      if (nd.type !== type) continue;
      if (rectRectCheb(f, { x: nd.x, z: nd.z, w: 2, d: 2 }) <= NODE_RANGE) best = Math.max(best, nd.rich);
    }
    return best;
  }

  // ------------------------------------------------------------------ player actions
  canPlace(type, x, z, rot = 0, opts = {}) {
    const def = B[type], S = this.S;
    if (!def || def.unique) return { ok: false, reason: 'Cannot build' };
    if (!this.hasTech(def.tech)) return { ok: false, reason: `Research ${TECH[def.tech].name}` };
    if (def.limit && this.count(type, false) >= def.limit) return { ok: false, reason: `Limit of ${def.limit}` };
    const f = footprint({ type, x, z, rot });
    for (let cz = f.z; cz < f.z + f.d; cz++) for (let cx = f.x; cx < f.x + f.w; cx++) {
      if (cx < 1 || cz < 1 || cx >= N - 1 || cz >= N - 1) return { ok: false, reason: 'Outside the valley floor' };
      const zone = cellZone(cx, cz);
      if (!zone) return { ok: false, reason: 'Canyon rock — the valley floor ends here' };
      if (zone === 'pier') return { ok: false, reason: 'Railway pier in the way' };
      if (!S.zones[zone]) return { ok: false, reason: `Survey needed: claim ${ZONES[zone].name} from Expedition` };
      const i = cz * N + cx;
      if (type === 'pipe') { if (S.pipes[i]) return { ok: false, reason: 'Main already here' }; if (this.C.occ[i] === -1) return { ok: false, reason: 'Blocked by deposit' }; continue; }
      if (this.C.occ[i]) return { ok: false, reason: this.C.occ[i] === -1 ? 'Blocked by deposit' : 'Space occupied' };
      if (type === 'road' && S.roads[i]) return { ok: false, reason: 'Road already here' };
    }
    if (def.node && this.nodeRich(def.node, f) <= 0) {
      const nm = { forest: 'a timber stand', rock: 'a stone shelf', ore: 'an iron seam', vent: 'an aether vent' }[def.node];
      return { ok: false, reason: `Needs ${nm} within ${NODE_RANGE} tiles` };
    }
    if (type === 'valve') {
      const P = S.pipes; const i = z * N + x;
      if (!(P[i] || P[i - 1] || P[i + 1] || P[i - N] || P[i + N])) return { ok: false, reason: 'Must touch a water main' };
    }
    if (!opts.free && !this.canAfford(def.cost)) return { ok: false, reason: 'Not enough ' + Object.keys(def.cost).filter(k => S.res[k] < def.cost[k]).join(', ') };
    return { ok: true };
  }
  place(type, x, z, rot = 0) {
    const chk = this.canPlace(type, x, z, rot);
    if (!chk.ok) return chk;
    const def = B[type], S = this.S;
    this.pay(def.cost);
    if (def.line) {
      (type === 'road' ? S.roads : S.pipes)[z * N + x] = 1;
      this.dirty = true;
      this.events.push({ type: 'placed', kind: type, x, z });
      return { ok: true };
    }
    const b = this._addBuilding(type, x, z, rot, false);
    const f = footprint(b);
    for (let cz = f.z; cz < f.z + f.d; cz++) for (let cx = f.x; cx < f.x + f.w; cx++) S.roads[cz * N + cx] = 0;
    this.rebuild();
    this.events.push({ type: 'placed', kind: type, id: b.id });
    return { ok: true, id: b.id };
  }
  _addBuilding(type, x, z, rot, done) {
    const def = B[type], S = this.S;
    const b = { id: S.nextId++, type, x, z, rot, cond: done ? 85 + Math.floor(this.rand() * 12) : 100, slots: def.workers || 0, lv: 1, staff: 0, sk: 0, prio: 0, progress: done ? null : 0, out: {}, on: true, broken: false, eff: 0, issue: '' };
    if (type === 'fabrication') b.queue = [];
    S.buildings.push(b);
    return b;
  }
  removeLine(kind, x, z) {
    const g = kind === 'road' ? this.S.roads : this.S.pipes, i = z * N + x;
    if (!g[i]) return false;
    g[i] = 0; this.dirty = true; return true;
  }
  demolish(id) {
    const S = this.S, b = this.byId(id); if (!b || B[b.type].unique) return false;
    const def = B[b.type];
    this.refund(def.cost, b.progress != null ? 1 : 0.5);
    if (b.upgrade) this.refund(b.upgrade.to ? B[b.upgrade.to].upCost : b.upgrade.cost, 1);
    for (const r in b.out) this.S.res[r] = Math.min(this.cap(r), this.S.res[r] + b.out[r]);
    S.buildings.splice(S.buildings.indexOf(b), 1);
    for (const c of S.clickers) if (c.task && c.task.bid === id) { c.task = null; c.path = []; }
    for (const c of S.clickers) if (c.pin === id) c.pin = null;
    this.rebuild();
    this.events.push({ type: 'removed', id });
    return true;
  }
  // Upgrades are per building: housing moves up a tier (type change); other buildings gain a level.
  // Either way the player pays materials up front and construction labour finishes the job.
  nextUpgrade(b) {
    const def = B[b.type];
    if (def.upgradeTo) { const to = B[def.upgradeTo]; return { kind: 'tier', to: def.upgradeTo, name: to.name, tech: to.tech, cost: to.upCost, work: to.upWork }; }
    const L = LEVELS[b.type], lv = b.lv || 1;
    if (L && lv < L.length) { const n = L[lv]; return { kind: 'level', lv: lv + 1, name: n.name, tech: n.tech, cost: n.cost, work: n.work, def: n }; }
    return null;
  }
  canUpgrade(b) {
    const n = this.nextUpgrade(b);
    if (!n) return { ok: false, reason: 'Fully upgraded' };
    if (b.progress != null) return { ok: false, reason: 'Finish construction first' };
    if (b.upgrade) return { ok: false, reason: 'Upgrade under way' };
    if (!this.hasTech(n.tech)) return { ok: false, reason: `Research ${TECH[n.tech].name}` };
    if (!this.canAfford(n.cost)) return { ok: false, reason: 'Not enough ' + Object.keys(n.cost).filter(k => this.S.res[k] < n.cost[k]).join(', ') };
    return { ok: true };
  }
  upgrade(id) {
    const b = this.byId(id); if (!b) return false;
    const chk = this.canUpgrade(b); if (!chk.ok) return false;
    const n = this.nextUpgrade(b);
    this.pay(n.cost);
    b.upgrade = n.kind === 'tier' ? { to: n.to, progress: 0, work: n.work } : { lv: n.lv, progress: 0, work: n.work, cost: n.cost };
    this.version++;
    return true;
  }
  setSlots(id, n) { const b = this.byId(id); if (!b) return; b.slots = clamp(n, 0, this.workersOf(b)); }
  setPrio(id, p) { const b = this.byId(id); if (!b) return; b.prio = p; this.C.staffList.sort((a, c) => (c.prio - a.prio) || ((PRIO_ORDER[a.type] || 9) - (PRIO_ORDER[c.type] || 9)) || (a.id - c.id)); }
  toggle(id) { const b = this.byId(id); if (!b) return; b.on = !b.on; this.version++; }
  patchCost(b) { const d = B[b.type]; return { parts: Math.max(3, Math.round((d.w * d.d) * 1.2)) }; }
  patch(id, comp) { // emergency repair
    const S = this.S;
    if (comp) {
      const cost = { parts: 8 }; if (!this.canAfford(cost)) return false; this.pay(cost);
      S.hw.cond[comp] = Math.min(100, S.hw.cond[comp] + 30); if (S.hw.cond[comp] >= 45) delete S.hw.broken[comp];
      return true;
    }
    const b = this.byId(id); if (!b) return false;
    const cost = this.patchCost(b); if (!this.canAfford(cost)) return false; this.pay(cost);
    b.cond = Math.min(100, b.cond + 30);
    if (b.cond >= 45 && b.broken) { b.broken = false; this.dirty = true; }
    return true;
  }
  hwSetSlots(role, n) { const hw = this.S.hw; hw.slots[role] = clamp(n, 0, HW[role].workers[hw.lv[role] - 1]); }
  hwCanUpgrade(part) {
    const lv = this.S.hw.lv[part]; if (lv >= 3) return { ok: false, reason: 'Maximum level' };
    if (!this.hasTech(HW.upTech[lv])) return { ok: false, reason: `Research ${TECH[HW.upTech[lv]].name}` };
    if (!this.canAfford(HW.upCost[lv])) return { ok: false, reason: 'Not enough materials' };
    return { ok: true };
  }
  hwUpgrade(part) {
    if (!this.hwCanUpgrade(part).ok) return false;
    const hw = this.S.hw, lv = hw.lv[part];
    this.pay(HW.upCost[lv]); hw.lv[part] = lv + 1;
    if (HW[part].workers) hw.slots[part] = HW[part].workers[lv];
    this.log(`Heartwell ${HW[part].name} raised to level ${lv + 1}.`, 'good');
    this.rebuild();
    return true;
  }
  canResearch(id) {
    const t = TECH[id], T = this.S.tech;
    if (T.done[id]) return { ok: false, reason: 'Complete' };
    if (T.cur) return { ok: false, reason: T.cur === id ? 'In progress' : 'Another project is under way' };
    for (const r of t.req || []) if (!T.done[r]) return { ok: false, reason: `Needs ${TECH[r].name}` };
    if (t.facility && !this.count(t.facility)) return { ok: false, reason: `Needs a completed ${B[t.facility].name}` };
    if (!this.canAfford(t.cost)) return { ok: false, reason: 'Not enough materials' };
    return { ok: true };
  }
  startResearch(id) { if (!this.canResearch(id).ok) return false; this.pay(TECH[id].cost); this.S.tech.cur = id; this.S.tech.rp = 0; return true; }
  // Research comes from staffed Schools (and, less, Community Offices). A settlement with neither still keeps
  // a slow trickle from settlers' notebooks so old saves are never stuck; it stops once a research building stands.
  researchSources() {
    const out = []; let infra = false;
    for (const b of this.S.buildings) {
      if (b.progress != null) continue;
      if (b.type !== 'school' && b.type !== 'office') continue;
      infra = true; if (b.broken || !b.on) continue;
      const per = b.type === 'school' ? 3 * (0.5 + 0.5 * b.cond / 100) : 1.5;
      const v = b.staff * per * this.lvMul(b, 'rp');
      out.push({ id: b.id, name: this.lvDef(b).name, v, staff: b.staff, max: this.workersOf(b) });
    }
    if (!infra) out.push({ id: null, name: "Settlers' notebooks (no School yet)", v: 1.5 });
    return out;
  }
  researchRate() { let r = 0; for (const s of this.researchSources()) r += s.v; return r; }
  setPolicy(k, v) {
    if (k === 'curfew' && !this.hasTech('heatshift')) return false;
    this.S.policies[k] = v; this.society.force = true; return true;
  }
  canClaim(zone) {
    const q = ZONES[zone], S = this.S;
    if (S.zones[zone]) return { ok: false, reason: 'Claimed' };
    if (S.expeditions.some(e => e.zone === zone)) return { ok: false, reason: 'Survey under way' };
    if (!this.canAfford(q.cost)) return { ok: false, reason: 'Not enough supplies' };
    if (S.idle < q.crew) return { ok: false, reason: `Needs ${q.crew} unassigned workers` };
    return { ok: true };
  }
  claim(zone) {
    if (!this.canClaim(zone).ok) return false;
    const q = ZONES[zone];
    this.pay(q.cost);
    this.S.expeditions.push({ kind: 'claim', zone, crew: q.crew, left: q.days * 24, total: q.days * 24 });
    this._refreshWorkforce();
    return true;
  }
  canExpedition(kind) {
    const e = EXPEDITIONS[kind], S = this.S;
    if (S.expeditions.some(x => x.kind === kind)) return { ok: false, reason: 'Party already out' };
    if (!this.canAfford(e.cost)) return { ok: false, reason: 'Not enough supplies' };
    if (S.idle < e.crew) return { ok: false, reason: `Needs ${e.crew} unassigned workers` };
    return { ok: true };
  }
  expedition(kind) {
    if (!this.canExpedition(kind).ok) return false;
    const e = EXPEDITIONS[kind]; this.pay(e.cost);
    this.S.expeditions.push({ kind, crew: e.crew, left: e.days * 24, total: e.days * 24 });
    this._refreshWorkforce();
    return true;
  }
  tradeInfo() {
    const S = this.S;
    return { cargo: S.trade.cargo, next: Math.max(0, S.train.next - S.time), here: S.time - S.train.at < 5 };
  }
  // rail prices: the season sets a premium on water and food, and your own buying or selling moves the market
  price(res) {
    const px = this.S.trade.px[res] || 1;
    const hot = (res === 'water' || res === 'food') ? 1 + 0.5 * Math.min(1, this.heatOf(seasonTemp(this.doy(), this.year()))) : 1;
    return PRICES[res] * px * hot;
  }
  trade(res, qty) { // qty > 0 buy, < 0 sell
    const S = this.S, n = Math.abs(qty), P = this.price(res);
    const move = (d) => { S.trade.px[res] = clamp((S.trade.px[res] || 1) + d * n * 0.004, 0.5, 2.5); };
    if (n > S.trade.cargo) return { ok: false, reason: 'No cargo space left on this train' };
    if (qty > 0) {
      const cost = Math.ceil(P * n);
      if (S.res.scrip < cost) return { ok: false, reason: 'Not enough scrip' };
      if (S.res[res] + n > this.cap(res)) return { ok: false, reason: 'Storage full' };
      S.res.scrip -= cost; S.res[res] += n; move(1);
    } else {
      if (S.res[res] < n) return { ok: false, reason: 'Not enough stock' };
      S.res[res] -= n; S.res.scrip += Math.floor(P * n * 0.5); move(-1);
    }
    S.trade.cargo -= n;
    return { ok: true };
  }
  canQueueClicker(bid, role) {
    const b = this.byId(bid), c = CLICKERS[role];
    if (!b || b.type !== 'fabrication' || b.progress != null) return { ok: false, reason: 'No plant' };
    if (!this.hasTech(c.tech)) return { ok: false, reason: `Research ${TECH[c.tech].name}` };
    if (b.queue.length >= 3) return { ok: false, reason: 'Queue full' };
    if (!this.canAfford(c.cost)) return { ok: false, reason: 'Not enough materials' };
    return { ok: true };
  }
  queueClicker(bid, role) {
    if (!this.canQueueClicker(bid, role).ok) return false;
    this.pay(CLICKERS[role].cost);
    this.byId(bid).queue.push({ role, progress: 0 });
    return true;
  }
  pinClicker(cid, bid) { const c = this.S.clickers.find(k => k.id === cid); if (c) { c.pin = bid; c.task = null; c.path = []; } }
  canCraftRig() {
    if (!this.S.buildings.some(b => b.type === 'workshop' && b.progress == null && b.staff > 0)) return { ok: false, reason: 'Needs a staffed Workshop' };
    if (!this.canAfford(RIG_COST)) return { ok: false, reason: 'Not enough materials' };
    return { ok: true };
  }
  craftRig() { if (!this.canCraftRig().ok) return false; this.pay(RIG_COST); this.S.rigs++; return true; }
  setOverdrive(on) { this.S.hw.overdrive = !!on; this.log(on ? 'Heartwell Overdrive engaged: +35% output, heavy machinery wear.' : 'Heartwell returned to standard RPM.', on ? 'warn' : 'info'); }
  activeDilemma() { return getDilemmaView(this); }
  resolveDilemma(choiceId) {
    const result = resolveDilemma(this, choiceId);
    if (result.ok) this._refreshWorkforce();
    return result;
  }
  _newClicker(role, x, z) { return { id: this.S.nextCid++, role, x, z, cond: 90, broken: false, task: null, path: [], pin: null, carry: null, state: 'idle', think: 0, dormant: false }; }

  // ------------------------------------------------------------------ main loop
  advance(hours) {
    if (this.S.over) return;
    let left = hours;
    while (left > 1e-9) {
      const dt = Math.min(0.1, left);
      this.step(dt);
      left -= dt;
    }
  }
  step(dt) {
    const S = this.S;
    S.time += dt;
    this.T = this.temp(); this.h = this.heatOf(this.T);
    if (this.dirty) this.rebuild();
    const d = this.day();
    if (d !== S.lastDay) { S.lastDay = d; this._daily(); }
    this._assign();
    this._housing();
    this.curfewOn = S.policies.curfew && this.h > .2;
    this.society.update(dt);
    this._power();
    this._heartwell(dt);
    const pop = S.pop, sick = S.sick, recov = S.recov, trips = S.expeditions.length;
    this._people(dt);
    this._production(dt);
    this._wear(dt);
    this._construction(dt);
    this._clickers(dt);
    this._research(dt);
    this._world(dt);
    // This interval has already paid out. Publish its final workforce now
    // so a train, illness, birthday or returning crew is visible immediately.
    if (S.pop !== pop) this._housing();
    if (S.pop !== pop || S.pop - S.kids !== S.adults || S.sick !== sick || S.recov !== recov ||
        S.expeditions.length !== trips || this.society.force) this._refreshWorkforce();
    checkDilemmas(this, dt);
    // reserve warning (with hysteresis so it fires once per shortage)
    const wf = S.res.water / Math.max(1, this.C.waterCap);
    if (!S.lowWater && wf < 0.2) { S.lowWater = true; this.log('Water reserves below 20%. Cut use or raise extraction.', 'warn'); }
    else if (S.lowWater && wf > 0.35) S.lowWater = false;
    // flows (per day, smoothed over ~6 game hours)
    const k = 1 - Math.exp(-dt / 6);
    for (const r of RES) { S.flow[r] += ((this.fd[r] / dt * 24) - S.flow[r]) * k; this.fd[r] = 0; }
  }

  _refreshWorkforce() {
    this._assign();
    this.society.refreshRoster();
  }

  _assign() {
    const S = this.S, hw = S.hw;
    let away = 0; for (const e of S.expeditions) away += e.crew;
    S.kids = clamp(S.kids, 0, S.pop);
    const adults = S.pop - S.kids, share = S.pop > 0 ? adults / S.pop : 0;
    // the sick and the convalescent cannot work; children do not work
    // Expedition casualties are known adults, even in valleys with many children.
    const known = Math.min(S.sick + S.recov, S.society?.illCrew?.length || 0);
    const sickA = Math.min(adults, S.sick, Math.max(known, Math.round(S.sick * share)));
    const recovA = Math.min(adults - sickA, Math.max(known - sickA, Math.round(S.recov * share)));
    const able = Math.max(0, adults - sickA - recovA - away);
    let left = able, skLeft = Math.min(S.skilled, able), jobs = 0, filled = 0;
    for (const r of ['ext', 'pur', 'tur']) {
      const want = Math.min(hw.slots[r], HW[r].workers[hw.lv[r] - 1]);
      const got = Math.min(want, left); hw.staff[r] = got; left -= got; jobs += want; filled += got;
    }
    let outdoor = 0;
    for (const b of this.C.staffList) {
      const def = B[b.type];
      if (b.progress != null || !b.on || b.broken) { b.staff = 0; b.sk = 0; continue; }
      const got = Math.min(b.slots, left); b.staff = got; left -= got; jobs += b.slots; filled += got;
      if (def.skilled) { b.sk = Math.min(def.skilled, got, skLeft); skLeft -= b.sk; }
      if (def.outdoor) outdoor += got;
    }
    S.idle = left; S.able = able; S.outdoor = outdoor; S.away = away;
    S.adults = adults; S.sickA = sickA; S.recovA = recovA; S.jobs = jobs; S.unfilled = jobs - filled;
  }

  _housing() {
    const S = this.S, h = this.h;
    let cap = 0;
    for (const b of S.buildings) if (B[b.type].housing && b.progress == null) cap += B[b.type].housing.cap;
    const occ = cap > 0 ? Math.min(1, S.pop / cap) : 0;
    let expo = 0, mor = 0, eff = 0, housed = 0, tierSum = 0;
    for (const b of S.buildings) {
      const def = B[b.type]; if (!def.housing || b.progress != null) continue;
      const info = this.C.info[b.id] || {};
      const res = def.housing.cap * occ;
      let prot = def.housing.prot * (0.6 + 0.4 * b.cond / 100);
      if (def.wantsWater && !info.watered) prot *= 0.6;
      if (def.tier === 4 && (!info.powered || this.powerRatio < 0.5 || S.res.aether <= 0)) prot *= 0.6;
      if (info.shaded && this.shadeOn) prot += (1 - prot) * 0.4;
      if (b.suncloth) prot += (1 - prot) * .20;
      b.res = res; b.prot = prot;
      expo += res * h * Math.min(1, (1 - prot) + 0.07 * (info.heat || 0));
      mor += res * def.housing.morale; eff += res * def.housing.eff; housed += res; tierSum += res * def.tier;
    }
    const homeless = Math.max(0, S.pop - cap);
    expo += homeless * h * 1.05;
    S.housingCap = cap; S.homeless = homeless;
    const pop = Math.max(1, S.pop);
    this.homeExpo = expo / pop;
    this.houseMorale = mor / pop; this.houseEff = eff / pop; this.avgTier = housed ? tierSum / housed : 0;
  }

  _power() {
    const S = this.S, hw = S.hw, h = Math.min(1, this.h);
    const cool = this.hasTech('cooling');
    let gen = 0;
    const turStaff = hw.staff.tur / HW.tur.workers[hw.lv.tur - 1];
    const fuel = S.res.wood > 0 ? 1 : 0.3;
    this.turOut = {};
    const od = hw.overdrive ? 1.35 : 1;
    for (const t of ['turA', 'turB']) {
      const out = hw.broken[t] ? 0 : HW.tur.base * HW.turMult[hw.lv.tur - 1] * od * (0.4 + 0.6 * hw.cond[t] / 100) * Math.min(1, turStaff) * fuel * (hw.coolant > 1 ? 1 : 0.55) * (1 - 0.12 * h) * (cool ? 1.15 : 1);
      this.turOut[t] = out; gen += out;
    }
    let use = 0;
    for (const b of S.buildings) {
      const def = B[b.type]; if (b.progress != null) continue;
      if (def.gen) gen += def.gen * (b.eff || 0);
      if (def.power && b.on && !b.broken && this.C.info[b.id].powered && (!def.workers || b.staff > 0 || this.C.equiv[b.id])) use += def.power;
    }
    const hwUse = (hw.staff.ext > 0 ? HW.ext.power[hw.lv.ext - 1] : 0) + (hw.staff.pur > 0 ? HW.pur.power[hw.lv.pur - 1] : 0);
    this.hwPower = hwUse > 0 ? Math.min(1, gen / hwUse) : 1;
    const rest = Math.max(0, gen - hwUse);
    this.powerRatio = use > 0 ? Math.min(1, rest / use) : 1;
    this.powerGen = gen; this.powerUse = use + hwUse; this.hwUse = hwUse;
  }

  aqMax() { return AQ.max * (1 + AQ.deepBonus * (this.S.hw.lv.ext - 1)); }
  aqLevel() { return clamp(this.S.hw.aq / this.aqMax(), 0, 1); }
  // natural recharge per day: seasonal, a little less each year as the summers grow hotter
  aqRecharge(season = this.seasonName()) {
    return AQ.recharge * (AQ.season[season] || 1) * (1 + AQ.deepRecharge * (this.S.hw.lv.ext - 1)) * (this.hasTech('aquifer') ? 1 + AQ.mapBonus : 1) * (1 - 0.025 * Math.min(6, this.year()));
  }
  // a low water table cuts what the drill can lift; deeper extraction levels suffer less
  aqPressure(level = this.aqLevel()) { return clamp(0.2 + level * (1.6 + 0.4 * (this.S.hw.lv.ext - 1)), 0.2, 1); }
  _heartwell(dt) {
    const S = this.S, hw = S.hw, h = Math.min(1, this.h), f = dt / 24;
    const condF = c => 0.4 + 0.6 * hw.cond[c] / 100;
    const pw = 0.25 + 0.75 * this.hwPower;
    const od = hw.overdrive ? 1.35 : 1, odBurn = hw.overdrive ? 1.4 : 1;
    // aquifer
    this.recharge = this.aqRecharge();
    hw.aq = Math.min(this.aqMax(), hw.aq + this.recharge * f);
    this.pf = this.aqPressure();
    // extraction
    const extStaff = hw.staff.ext / HW.ext.workers[hw.lv.ext - 1];
    const ext = hw.broken.drill ? 0 : HW.ext.base * HW.mult[hw.lv.ext - 1] * od * extStaff * pw * condF('drill') * (1 - 0.18 * h) * this.pf;
    const rawCap = this.rawCap = 300 * HW.mult[hw.lv.pur - 1];
    let got = Math.max(0, Math.min(ext * f, rawCap - hw.raw + 60, hw.aq));
    hw.aq -= got;
    const load = ext > 0 ? got / (ext * f) : 0;
    this.hwLoad = (this.hwLoad ?? load) + (load - (this.hwLoad ?? load)) * (1 - Math.exp(-dt / 6));
    this.drawn = (this.drawn || 0) + ((got / f) - (this.drawn || 0)) * (1 - Math.exp(-dt / 6));
    // coolant basins fill first
    const coolNeed = Math.min(120 - hw.coolant, got * 0.5);
    hw.coolant += coolNeed; got -= coolNeed;
    hw.raw = Math.min(rawCap, hw.raw + got);
    const coolUse = 10 * (1 + 2 * h) * HW.turMult[hw.lv.tur - 1] * odBurn * f * (hw.staff.tur > 0 ? 1 : 0.2);
    hw.coolant = Math.max(0, hw.coolant - coolUse);
    // purification: needs crew, power and filter media (parts)
    const purStaff = hw.staff.pur / HW.pur.workers[hw.lv.pur - 1];
    const media = HW.pur.parts[hw.lv.pur - 1] * odBurn * f;
    this.noFilters = purStaff > 0 && S.res.parts < media;
    const pur = hw.broken.silo ? 0 : HW.pur.base * HW.mult[hw.lv.pur - 1] * od * purStaff * pw * condF('silo') * (this.noFilters ? 0.7 : 1);
    const moved = Math.min(pur * f, hw.raw, this.C.waterCap - S.res.water);
    if (moved > 0) { hw.raw -= moved; this.add('water', moved); if (!this.noFilters) this.add('parts', -media * Math.min(1, moved / (pur * f))); }
    // turbine fuel
    if (hw.staff.tur > 0) this.add('wood', -HW.tur.wood[hw.lv.tur - 1] * odBurn * f);
    // pumps
    const pumpCap = 520 * HW.mult[hw.lv.pur - 1] * (hw.broken.pump ? 0.25 : condF('pump')) * (0.35 + 0.65 * this.hwPower);
    this.pumpBudget = pumpCap * f;
    this.hwRates.ext = ext; this.hwRates.pur = pur; this.hwRates.pump = pumpCap;
  }
  drawWater(need) {
    if (need <= 0) return 0;
    const got = Math.min(need, this.S.res.water, this.pumpBudget);
    if (got > 0) { this.pumpBudget -= got; this.add('water', -got); if (this.S.dn) this.S.dn.waterUsed += got; }
    return got;
  }

  _people(dt) {
    const S = this.S, h = this.h, f = dt / 24, P = S.policies, hw = S.hw;
    const pop = S.pop; if (pop <= 0) return;
    const ema = (cur, v, tau) => cur + (v - cur) * (1 - Math.exp(-dt / tau));
    // ---- water: reserve first, then (in desperation) the untreated basins
    const wNeed = pop * POP.water * (1 + POP.heatWater * Math.min(1.2, h)) * (P.ration ? 0.75 : 1) * f;
    const wGot = this.drawWater(wNeed);
    if (this.reclaimShare > 0) hw.raw = Math.min(this.rawCap || 300, hw.raw + wGot * this.reclaimShare);
    let rawDrunk = 0;
    if (wGot < wNeed * 0.98 && hw.raw > 1) { rawDrunk = Math.min(wNeed - wGot, hw.raw); hw.raw -= rawDrunk; }
    S.rawDrink = ema(S.rawDrink || 0, rawDrunk / wNeed, 3);
    S.thirst = ema(S.thirst, 1 - (wGot + rawDrunk) / wNeed, 3);
    this.hwRates.demand = wNeed / f;
    // ---- food and cooking fuel
    const fNeed = pop * (POP.food || 1) * (P.feast ? 1.3 : 1) * f;
    const fGot = Math.min(fNeed, S.res.food); this.add('food', -fGot);
    const relief = this.society.compact.feed(fNeed - fGot);
    S.hunger = ema(S.hunger, 1 - (fGot + relief) / fNeed, 8);
    const cNeed = pop * POP.cookWood * f, cGot = Math.min(cNeed, S.res.wood); this.add('wood', -cGot);
    S.cold = ema(S.cold || 0, 1 - cGot / cNeed, 8);
    // spoilage
    let keep = 0;
    for (const b of S.buildings) if (b.type === 'smokehouse') keep += 700 * (b.eff || 0);
    const spoilRate = 0.015 + 0.035 * Math.min(1, h);
    const prot = Math.min(S.res.food, keep);
    this.spoil = (S.res.food - prot) * spoilRate + prot * spoilRate * 0.5;
    this.add('food', -this.spoil * f);
    // shade pavilions need water
    let shadeNeed = 0; for (const b of S.buildings) if (b.type === 'shade' && b.progress == null && b.on) shadeNeed += B.shade.in.water * f * (0.3 + h);
    this.shadeOn = shadeNeed > 0 && (!P.ration || S.res.water > this.C.waterCap * 0.25) && this.drawWater(shadeNeed) >= shadeNeed * 0.9;

    // ---- exposure
    const curfewOn = this.curfewOn;
    const nightOn = !!P.nightshift;
    const rigShare = S.outdoor > 0 ? Math.min(1, S.rigs / S.outdoor) : 0;
    this.rigShare = rigShare;
    this.outExpo = ((S.outdoor - this.society.absent) / pop) * 0.45 * h * (curfewOn ? 0.3 : 1) * (nightOn ? 0.55 : 1) * (1 - 0.5 * rigShare);
    const e = this.expo = Math.max(0, this.homeExpo + this.outExpo + S.thirst * 0.8 + (P.ration ? 0.05 * h : 0) - (P.feast ? 0.03 : 0));

    // ---- medical care: staffed beds
    const med = this.hasTech('medicine');
    let beds = 0, best = 1;
    for (const b of S.buildings) {
      if (b.type !== 'medical' || b.progress != null || b.broken || !b.on) continue;
      const l = this.lvDef(b), sr = b.staff / this.workersOf(b);
      beds += l.beds * Math.min(1, sr) * (0.5 + 0.5 * b.cond / 100) * (0.65 + 0.35 * Math.min(1, b.sk / (B.medical.skilled || 1)));
      if ((b.lv || 1) >= 3 && sr > 0) best = 0.65;
    }
    beds = Math.floor(beds + 0.001);
    this.beds = beds; this.inCare = Math.min(S.sick, beds);
    const untreated = S.sick - this.inCare;
    this.medCover = Math.min(1, beds / Math.max(1, pop * 0.12));
    // ---- sickness -> care -> convalescence -> back to work
    const healthy = Math.max(0, pop - S.sick - S.recov);
    const sickRate = (0.004 + 0.04 * e + 0.15 * e * e + S.hunger * 0.3 + S.thirst * 0.4 + S.rawDrink * 0.25 + S.cold * 0.02) * (med ? 0.7 : 1);
    this.sickRate = sickRate;
    S.acc.sick += healthy * sickRate * f;
    S.acc.heal += (this.inCare * POP.bedCure * (med ? 1.5 : 1) + untreated * POP.selfCure * (e < 0.25 ? 1 : 0.35)) * f;
    S.acc.recov += S.recov * POP.convalesce * (0.8 + 0.1 * this.avgTier) * (S.hunger > 0.2 ? 0.5 : 1) * f;
    const D = 0.008 + 0.06 * e + S.thirst * 0.4 + S.hunger * 0.15;
    const dUn = untreated * D, dCare = this.inCare * D * 0.3 * best;
    const dWant = pop * (Math.max(0, S.hunger - 0.5) * 0.05 + Math.max(0, S.thirst - 0.4) * 0.12);
    S.acc.death += (dUn + dCare + dWant) * f;
    if (S.dn) { const n = S.dn; n.sickPeak = Math.max(n.sickPeak, S.sick); n.sickDays += S.sick * f; n.bedShort += untreated * f; n.care += this.inCare * f; }
    while (S.acc.sick >= 1) { S.acc.sick -= 1; if (S.sick + S.recov < S.pop) { S.sick++; S.last.fell = (S.last.fell || 0) + 1; if (S.dn) S.dn.cases++; } }
    while (S.acc.heal >= 1) { S.acc.heal -= 1; if (S.sick > 0) { S.sick--; S.recov++; } else S.acc.heal = 0; }
    while (S.acc.recov >= 1) { S.acc.recov -= 1; if (S.recov > 0) { S.recov--; S.last.back = (S.last.back || 0) + 1; } else S.acc.recov = 0; }
    while (S.acc.death >= 1) {
      S.acc.death -= 1;
      if (S.pop > 0) {
        if (S.sick < 1) S.sick = 1;
        if (this.rand() < S.kids / S.pop) { S.kids--; S.society.loss = 'a child of the valley'; }
        else {
          this.society.loseAdult(true);
          if (this.rand() < S.skilled / Math.max(1, S.pop - S.kids)) S.skilled--;
        }
        const un = this.rand() < (dUn + dWant) / Math.max(1e-9, dUn + dCare + dWant);
        S.sick--; S.pop--; S.deaths++; S.dayDeaths++; S.yr.deaths++; S.grief = Math.min(32, S.grief + 4);
        if (S.dn) { S.dn.deaths++; if (un) S.dn.untreated++; }
        this.events.push({ type: 'death' });
      }
    }
    if (S.pop <= 3 && !S.over) { S.over = true; this.log('Almond Valley has been abandoned.', 'crit'); this.events.push({ type: 'over' }); }

    // ---- births and growing up
    const adults = S.pop - S.kids, foodDays = S.res.food / Math.max(1, pop);
    const room = S.housingCap - S.pop;
    this.birthFactor = (room > 0 ? 1 : 0.1) * (foodDays > 3 ? 1 : foodDays > 1.5 ? 0.5 : 0) * (S.thirst < 0.05 ? 1 : 0) * clamp((S.morale - 35) / 30, 0, 1.3)
      * (0.8 + 0.1 * this.avgTier) * (0.8 + 0.3 * this.medCover) * (h > 0.6 ? 0.5 : 1);
    S.acc.birth += adults * POP.birth * this.birthFactor * f;
    while (S.acc.birth >= 1) { S.acc.birth -= 1; S.pop++; S.kids++; S.yr.births++; S.last.births = (S.last.births || 0) + 1; }
    let teachers = 0; for (const b of S.buildings) if (b.type === 'school' && b.progress == null && !b.broken && b.on) teachers += b.staff * (0.65 + 0.35 * Math.min(1, b.sk));
    this.seats = Math.round(teachers * POP.seatPerTeacher);
    S.acc.grow += S.kids * POP.mature * f;
    while (S.acc.grow >= 1) {
      S.acc.grow -= 1; if (S.kids <= 0) break;
      S.kids--; S.yr.grown++; S.last.grown = (S.last.grown || 0) + 1;
      if (this.rand() < Math.min(1, this.seats / Math.max(1, S.kids + 1)) * 0.75) S.skilled++;   // schooled children start skilled
    }
    // adult training
    if (teachers > 0 && S.skilled < Math.floor(adults * 0.5)) { S.acc.edu += teachers * 0.25 * (this.hasTech('apprentice') ? 1.5 : 1) * f; while (S.acc.edu >= 1) { S.acc.edu -= 1; S.skilled++; } }
    S.skilled = clamp(S.skilled, 0, Math.max(0, S.pop - S.kids));

    // ---- morale
    let market = 0, bet = 0, office = 0;
    for (const b of S.buildings) {
      if (b.progress != null || b.broken) continue;
      const sr = B[b.type].workers ? b.staff / this.workersOf(b) : 0;
      if (b.type === 'market') market += sr * 60; else if (b.type === 'betting') bet += sr * 90; else if (b.type === 'office') office = sr;
    }
    const jobless = S.able > 0 ? Math.max(0, S.idle - (this.sites && this.sites.length ? 6 : 0) - 4) / S.able : 0;
    const m = this.moraleParts = {
      Base: 50,
      Community: S.society.spirit,
      Housing: this.houseMorale,
      Food: S.hunger > 0.05 ? -25 * S.hunger : foodDays > 4 ? 5 : foodDays > 1.5 ? 0 : -6,
      Water: -30 * S.thirst + (P.ration ? -6 : 0) - 10 * S.rawDrink,
      Fuel: -6 * S.cold,
      Market: 6 * Math.min(1, market / pop),
      'Betting Hall': 5 * Math.min(1, bet / pop),
      Health: -25 * (S.sick + 0.3 * S.recov) / pop + 3 * this.medCover,
      Heat: -12 * Math.min(1.2, e),
      Grief: -S.grief,
      Homeless: -35 * S.homeless / pop,
      'No work': -18 * jobless,
      Policies: (P.feast ? 6 : 0) + (curfewOn ? 2 : 0) + (P.nightshift ? -7 : 0) + office * 3,
    };
    let target = 0; for (const k in m) target += m[k];
    target = clamp(target, 0, 100);
    S.morale += (target - S.morale) * (1 - Math.exp(-f * 0.9));
    this.moraleTarget = target;
    this.workMult = (0.8 + 0.4 * S.morale / 100) * (1 + this.houseEff) * (1 + 0.08 * office) * (S.hunger > 0.3 ? 0.8 : 1);
    S.grief = Math.max(0, S.grief - S.grief * 0.08 * f - 0.3 * f);
  }

  outMult(b) {
    const t = b.type; let m = 1;
    const info = this.C.info[b.id];
    if (B[t].node) m *= (info.rich || 0) * (info.node ? this.nodeFactor(info.node) : 1);
    if (this.hasTech('tools') && (t === 'hunter' || t === 'lumber' || t === 'quarry' || t === 'mine')) m *= 1.15;
    if (this.hasTech('irrigation') && t === 'farm') m *= 1.2;
    if (this.hasTech('automation') && (t === 'workshop' || t === 'mine')) m *= 1.2;
    if (t === 'hunter') m *= this.gameFactor();
    return m * this.lvMul(b, 'out');
  }
  inRate(b, r) { let v = B[b.type].in[r] * (B[b.type].housing ? 1 : this.lvMul(b, 'out')); if (b.type === 'farm' && r === 'water') v *= (this.hasTech('irrigation') ? 0.5 : 1) * (1 + 0.8 * Math.min(1, this.h)); return v; }
  bufCap(b, r) { return Math.max(20, B[b.type].out[r] * this.outMult(b) * 1.5); }

  _production(dt) {
    const S = this.S, f = dt / 24, h = Math.min(1, this.h);
    let reclaim = 0, effSum = 0, effN = 0;
    for (const b of S.buildings) {
      const def = B[b.type];
      if (def.housing || def.unique || b.type === 'shade') {
        if (b.type === 'climate' && b.progress == null) this.add('aether', -def.in.aether * f);
        b.eff = b.progress == null ? 1 : 0; continue;
      }
      const info = this.C.info[b.id];
      let e = 1, issue = '';
      if (b.progress != null) { b.eff = 0; b.issue = 'Under construction'; continue; }
      if (b.broken) { b.eff = 0; b.issue = 'Broken down'; continue; }
      if (!b.on) { b.eff = 0; b.issue = 'Paused'; continue; }
      if (def.workers) {
        const eq = this.C.equiv[b.id] || 0;
        const r = Math.min(1.3, (b.staff - b.offDuty + eq) / this.workersOf(b));
        if (r <= 0) { b.eff = 0; b.issue = b.offDuty ? 'Crew off shift' : 'No workers'; continue; }
        if (r < 0.99) issue = b.offDuty ? b.offDuty + ' off shift' : 'Short-staffed';
        e *= r;
        if (def.skilled) {
          const sr = b.sk / def.skilled;
          if (def.strictSkill) {
            if (sr <= 0) { b.eff = 0; b.issue = 'Needs skilled workers'; continue; }
            e *= 0.25 + 0.75 * sr; if (sr < 1) issue = 'Needs more skilled workers';
          } else { e *= 0.65 + 0.35 * sr; if (sr < 1) issue = 'No skilled hand (−' + Math.round(35 * (1 - sr)) + '%)'; }
        }
        e *= this.workMult;
      }
      if (def.power) {
        if (!info.powered) { b.eff = 0; b.issue = 'No power connection'; continue; }
        if (this.powerRatio < 0.99) issue = 'Power shortage';
        e *= this.powerRatio;
      }
      e *= 0.5 + 0.5 * b.cond / 100;
      if (def.tool) { if (S.res.parts < def.tool * f) { e *= 0.6; issue = 'No spare parts for tooling'; } else this.add('parts', -def.tool * f); }
      if (def.outdoor) { e *= 1 - 0.3 * h; if (this.curfewOn && !b.offDuty) e *= 0.7; e *= 1 + 0.25 * (this.rigShare || 0); }
      if (def.wantsWater && !info.watered) { e *= 0.4; issue = 'Off the water network'; }
      // inputs
      let fac = 1;
      if (def.in) for (const r in def.in) {
        const need = this.inRate(b, r) * e * f; if (need <= 0) continue;
        let have = S.res[r];
        if (r === 'water') { have = Math.min(have, this.pumpBudget); if (S.policies.ration && b.type === 'farm' && S.res.water < this.C.waterCap * 0.3) have = 0; }
        if (have < need) { fac = Math.min(fac, have / need); issue = `Out of ${r}`; }
      }
      // output room
      const mult = this.outMult(b);
      if (def.out) for (const r in def.out) {
        if (r === 'scrip') continue;
        const cap = this.bufCap(b, r), cur = b.out[r] || 0;
        const want = def.out[r] * mult * e * f;
        if (want > 0 && cur + want > cap) { fac = Math.min(fac, Math.max(0, (cap - cur) / want)); if (cap - cur < want * 0.5) issue = 'Output full — needs hauling'; }
      }
      e *= fac;
      if (def.node && info.node && this.nodeFactor(info.node) < 0.5) issue = issue || (def.node === 'forest' ? 'Timber stand over-cut' : 'Deposit running out');
      if (b.type === 'hunter' && this.gameFactor() < 0.6) issue = issue || 'Game is scarce — over-hunted';
      if (def.in) for (const r in def.in) { const need = this.inRate(b, r) * e * f; if (r === 'water') this.drawWater(need); else this.add(r, -need); }
      if (def.out) for (const r in def.out) {
        const amt = def.out[r] * mult * e * f;
        if (r === 'scrip') this.add('scrip', amt); else b.out[r] = (b.out[r] || 0) + amt;
        if (def.node && info.node && S.nodes[info.node.id] !== Infinity) S.nodes[info.node.id] = Math.max(0, (S.nodes[info.node.id] ?? nodeCap(info.node)) - amt);
        if (b.type === 'hunter') S.game = Math.max(0, S.game - amt);
      }
      if (b.type === 'reclaim') reclaim += 0.22 * e;
      if (def.workers && (def.out || def.gen)) { effSum += e; effN++; }
      // carriers walk goods to storage
      if (def.out) for (const r in def.out) {
        if (r === 'scrip' || !b.out[r]) continue;
        const move = Math.min(b.out[r], this.bufCap(b, r) * (info.linked ? 1.3 : 0.4) * f);
        const stored = this.add(r, move);
        b.out[r] -= stored;
      }
      b.eff = e; b.issue = e > 0 ? issue : (issue || 'Idle');
      // fabrication queue
      if (b.type === 'fabrication' && b.queue.length && e > 0) {
        const q = b.queue[0];
        q.progress += 5 * e * this.lvMul(b, 'speed') * dt;
        if (q.progress >= CLICKERS[q.role].work) {
          b.queue.shift();
          const fp = footprint(b);
          const c = this._newClicker(q.role, fp.x + fp.w / 2, fp.z + fp.d + 0.5); c.cond = 100;
          S.clickers.push(c); S.madeClickers = (S.madeClickers || 0) + 1;
          this.log(`${CLICKERS[q.role].name} rolled out of the Fabrication Plant.`, 'good');
          this.events.push({ type: 'clicker', id: c.id });
        }
      }
    }
    this.reclaimShare = Math.min(0.5, reclaim);
    this.meanEff = effN ? effSum / effN : 1;
    // spring output is the yardstick the summer is measured against
    if (!S.dn && this.h < 0.1) S.effBase = Math.max(0.4, S.effBase + (this.meanEff - S.effBase) * (1 - Math.exp(-dt / 48)));
    if (S.dn) { const n = S.dn, hrs = dt; n.hours += hrs; n.effSum += this.meanEff * hrs; n.unfilled += S.unfilled * hrs / 24; n.lostWork += (S.sickA + S.recovA) * hrs / 24;
      if (this.curfewOn) n.curfewH += hrs; if (S.policies.ration) n.rationH += hrs; n.protSum += (1 - (this.h > 0 ? this.homeExpo / this.h : 0)) * hrs; n.rigSum += (this.rigShare || 0) * hrs;
      n.minWater = Math.min(n.minWater, S.res.water / this.C.waterCap); n.thirstH += S.thirst > 0.1 ? hrs : 0; n.rawH += S.rawDrink > 0.05 ? hrs : 0; n.peakT = Math.max(n.peakT, this.T); }
  }

  _wear(dt) {
    const S = this.S, f = dt / 24, h = Math.min(1.3, this.h);
    const heatWear = 1 + 1.8 * h;
    for (const b of S.buildings) {
      const def = B[b.type]; if (!def.wear || b.progress != null) continue;
      const active = def.workers ? (b.eff > 0 ? 1 : 0.3) : 1;
      b.cond = Math.max(0, b.cond - def.wear * 1.25 * heatWear * active * f);
    }
    const hw = S.hw;
    const odWear = hw.overdrive ? 2.4 : 1;
    const hwWear = 1.30 * odWear * (1 + 1.8 * h * (this.hasTech('cooling') ? 0.6 : 1)) * f;
    for (const c in hw.cond) {
      let w = hwWear;
      if ((c === 'turA' || c === 'turB') && hw.coolant <= 1) w *= 3;
      if (c === 'drill' || c === 'pump') w *= 0.55 + 0.75 * (this.hwLoad ?? 0.6);   // running the well hard wears it faster
      hw.cond[c] = Math.max(0, hw.cond[c] - w);
    }
    // utility depot crews: global repair pool on the worst item
    let pool = 0;
    for (const b of S.buildings) if (b.type === 'utility' && b.progress == null && !b.broken) pool += b.staff * 16 * this.workMult;
    this.repairPool = pool;
    pool *= f;
    let guard = 0;
    while (pool > 0.001 && S.res.parts > 0.05 && guard++ < 4) {
      let worst = null, wc = 85, comp = null, clk = null;
      for (const c in hw.cond) if (hw.cond[c] < wc - 5) { wc = hw.cond[c] + 5; worst = hw; comp = c; clk = null; }
      for (const b of S.buildings) if (b.progress == null && B[b.type].wear && b.cond < wc) { wc = b.cond; worst = b; comp = null; clk = null; }
      for (const c of S.clickers) if (c.cond < wc - 10) { wc = c.cond + 10; worst = c; clk = c; comp = null; }
      if (!worst) break;
      const pts = Math.min(pool, 10);
      const used = this._repair(worst, comp, pts);
      if (used <= 0) break;
      pool -= pts;
    }
  }
  _repair(target, comp, pts) { // returns points applied; costs parts
    const S = this.S;
    const can = Math.min(pts, S.res.parts * 12);
    if (can <= 0) return 0;
    this.add('parts', -can / 12);
    if (comp) {
      S.hw.cond[comp] = Math.min(100, S.hw.cond[comp] + can);
      if (S.hw.broken[comp] && S.hw.cond[comp] >= 45) { delete S.hw.broken[comp]; this.log(`${HW.comps[comp]} is back in service.`, 'good'); }
    } else {
      target.cond = Math.min(100, target.cond + can);
      if (target.broken && target.cond >= 45) { target.broken = false; this.dirty = true; if (target.type) this.log(`${B[target.type].name} repaired and running.`, 'good'); }
    }
    return can;
  }

  _construction(dt) {
    const S = this.S;
    const sites = this.sites = S.buildings.filter(b => b.progress != null || b.upgrade);
    if (!sites.length) { this.buildIdle = 0; return; }
    sites.sort((a, b) => (b.prio - a.prio) || (a.id - b.id));
    const labour = (1 - 0.3 * Math.min(1, this.h)) * (this.curfewOn ? 0.7 : 1);
    let humans = S.idle;
    const builders = {};
    for (const c of S.clickers) if (c.task && c.task.kind === 'build' && c.state === 'act' && !c.dormant && !c.broken) builders[c.task.bid] = (builders[c.task.bid] || 0) + CLICKERS[c.role].build * (this.hasTech('automation') ? 1.35 : 1);
    for (const b of sites) {
      const crew = Math.min(6, humans); humans -= crew;
      const pts = (crew * 1.0 * labour + (builders[b.id] || 0)) * BUILD_PACE * dt;
      b.crew = crew;
      if (b.progress != null) {
        b.progress += pts;
        if (b.progress >= B[b.type].work) {
          b.progress = null; b.crew = 0; this.dirty = true;
          this.log(`${B[b.type].name} completed.`, 'good');
          this.events.push({ type: 'built', id: b.id });
        }
      } else if (b.upgrade) {
        b.upgrade.progress += pts;
        if (b.upgrade.progress >= b.upgrade.work) {
          const u = b.upgrade; b.upgrade = null; b.cond = 100; b.crew = 0; this.dirty = true;
          if (u.to) { b.type = u.to; this.log(`Home upgraded to ${B[b.type].name}.`, 'good'); }
          else { b.lv = u.lv; b.slots = this.workersOf(b); this.log(`${B[b.type].name} upgraded: ${this.lvDef(b).name}.`, 'good'); }
          this.events.push({ type: 'built', id: b.id });
        }
      }
    }
  }

  // ------------------------------------------------------------------ clickers
  _goalMask(f) {
    const g = this._gm || (this._gm = new Uint8Array(N * N)); g.fill(0);
    const bl = this.C.blocked;
    for (let x = f.x - 1; x <= f.x + f.w; x++) for (let z = f.z - 1; z <= f.z + f.d; z++) {
      if (x >= f.x && x < f.x + f.w && z >= f.z && z < f.z + f.d) continue;
      if (x < 1 || z < 1 || x >= N - 1 || z >= N - 1) continue;
      const i = z * N + x; if (!bl[i]) g[i] = 1;
    }
    return g;
  }
  nearestOpen(x, z, maxR = 6) {
    const bl = this.C.blocked;
    const cx = clamp(Math.floor(x), 1, N - 2), cz = clamp(Math.floor(z), 1, N - 2);
    if (!bl[cz * N + cx]) return [cx, cz];
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 1 || nz < 1 || nx >= N - 1 || nz >= N - 1) continue;
        if (!bl[nz * N + nx]) return [nx, nz];
      }
    }
    return [cx, cz];
  }
  clampOutsideHeartwell(x, z, pad = 0.35) {
    const f = this.C.hwF;
    if (!f) return [x, z];
    const cx = f.x + f.w * 0.5, cz = f.z + f.d * 0.5;
    const minR = Math.max(f.w, f.d) * 0.5 + pad;
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    if (d < minR) {
      if (d < 1e-4) return [cx, cz + minR];
      return [cx + (dx / d) * minR, cz + (dz / d) * minR];
    }
    return [x, z];
  }
  pathTo(x, z, f) {
    const [sx, sz] = this.nearestOpen(x, z);
    const p = findPath(N, this.C.blocked, this.S.roads, sx, sz, this._goalMask(f));
    if (p) return p;
    return [[sx, sz]];
  }
  _send(c, task) {
    const b = this.byId(task.bid); if (!b) { c.task = null; return; }
    c.task = task; c.state = 'move'; c.path = this.pathTo(c.x, c.z, footprint(b));
  }
  _clickers(dt) {
    const S = this.S;
    const equiv = {};
    const auto = this.hasTech('automation') ? 1.35 : 1;
    const noAether = S.res.aether <= 0;
    if (noAether && !this._aetherWarned && S.clickers.length) { this._aetherWarned = true; this.log('Aether cells exhausted — Clickers have gone dormant.', 'crit', true); }
    if (!noAether) this._aetherWarned = false;
    const claimed = {};
    for (const c of S.clickers) if (c.task && c.task.kind !== 'idle' && c.task.kind !== 'work') claimed[c.task.kind + c.task.bid + (c.task.comp || '')] = (claimed[c.task.kind + c.task.bid + (c.task.comp || '')] || 0) + 1;
    for (const c of S.clickers) {
      const def = CLICKERS[c.role];
      c.dormant = noAether;
      if (c.broken) { // workshop crews drag it back to life, slowly
        if (S.res.parts > 0.5 && S.buildings.some(b => (b.type === 'workshop' || b.type === 'utility') && b.staff > 0)) { const can = 22 * dt / 24; this.add('parts', -can / 12); c.cond += can; }
        if (c.cond >= 45) c.broken = false;
        continue;
      }
      if (c.dormant) continue;
      const working = c.task && c.task.kind !== 'idle';
      this.add('aether', -def.aether * (working ? 1 : 0.35) * dt / 24);
      c.cond = Math.max(0, c.cond - 1.1 * (1 + 1.5 * Math.min(1, this.h)) * (working ? 1 : 0.3) * dt / 24);
      if (c.cond < 12) { c.broken = true; c.task = null; c.path = []; this.log(`${def.name} has broken down.`, 'warn'); continue; }
      // think
      c.think -= dt;
      if ((!c.task || c.task.kind === 'idle') && c.think <= 0) { c.think = 0.4; this._pickTask(c, claimed); }
      if (c.task && c.task.kind === 'work' && c.think <= 0) { c.think = 6; const b = this.byId(c.task.bid); if (!b || b.progress != null || b.broken) c.task = null; }
      if (!c.task) continue;
      // move
      if (c.state === 'move') {
        let stepLeft = def.speed * auto * dt;
        while (stepLeft > 0 && c.path.length) {
          const tx = c.path[0][0] + 0.5, tz = c.path[0][1] + 0.5;
          const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
          if (d > 1e-4) c.dir = Math.atan2(dx, dz);
          if (d <= stepLeft) { c.x = tx; c.z = tz; stepLeft -= d; c.path.shift(); }
          else { c.x += dx / d * stepLeft; c.z += dz / d * stepLeft; stepLeft = 0; }
        }
        const [cx, cz] = this.clampOutsideHeartwell(c.x, c.z, 0.35);
        c.x = cx; c.z = cz;
        if (!c.path.length) { c.state = 'act'; this._arrive(c); }
        continue;
      }
      // act
      const t = c.task, b = this.byId(t.bid);
      if (!b) { c.task = null; continue; }
      { const f = footprint(b); c.dir = Math.atan2(f.x + f.w / 2 - c.x, f.z + f.d / 2 - c.z); }
      if (t.kind === 'build') { if (b.progress == null && !b.upgrade) c.task = null; }
      else if (t.kind === 'repair') {
        const pts = def.repair * auto * dt / 24;
        const cur = t.comp ? S.hw.cond[t.comp] : b.cond;
        if (cur >= 97) { c.task = null; continue; }
        t.stalled = this._repair(b, t.comp, pts) <= 0;
      } else if (t.kind === 'service') {
        if (c.cond >= 95) { c.task = null; continue; }
        const can = Math.min(60 * dt / 24, S.res.parts * 12);
        if (can > 0) { this.add('parts', -can / 12); c.cond += can; }
      } else if (t.kind === 'work') {
        equiv[b.id] = (equiv[b.id] || 0) + def.equiv * auto * (0.5 + 0.5 * c.cond / 100);
      }
    }
    this.C.equiv = equiv;
  }
  _arrive(c) {
    const S = this.S, t = c.task, def = CLICKERS[c.role];
    const b = this.byId(t.bid); if (!b) { c.task = null; return; }
    if (t.kind === 'haul') {
      let total = 0; for (const r in b.out) total += b.out[r];
      if (total < 1) { c.task = null; return; }
      const k = Math.min(1, def.load / total);
      c.carry = {};
      for (const r in b.out) { const a = b.out[r] * k; c.carry[r] = a; b.out[r] -= a; }
      let best = null, bd = 1e9;
      for (const d of this.C.drops) { const f = footprint(d); const dist = Math.hypot(f.x + f.w / 2 - c.x, f.z + f.d / 2 - c.z); if (dist < bd) { bd = dist; best = d; } }
      this._send(c, { kind: 'drop', bid: best.id });
    } else if (t.kind === 'drop') {
      for (const r in c.carry) this.add(r, c.carry[r]);
      c.carry = null; c.task = null; c.think = 0;
    } else if (t.kind === 'idle') { c.state = 'act'; }
  }
  _pickTask(c, claimed) {
    const S = this.S, role = c.role, def = CLICKERS[role];
    const take = (kind, bid, comp) => { const k = kind + bid + (comp || ''); claimed[k] = (claimed[k] || 0) + 1; this._send(c, { kind, bid, comp }); return true; };
    const free = (kind, bid, comp, max = 1) => (claimed[kind + bid + (comp || '')] || 0) < max;
    // self service
    if (c.cond < 35 && S.res.parts > 2) {
      const shop = S.buildings.find(b => (b.type === 'utility' || b.type === 'fabrication' || b.type === 'workshop') && b.progress == null);
      if (shop) { this._send(c, { kind: 'service', bid: shop.id }); return; }
    }
    if (def.build) {
      for (const b of (this.sites || [])) if (free('build', b.id, '', 2)) return take('build', b.id);
    }
    if (def.repair) {
      const thr = role === 'master' ? 66 : 82;
      let best = null, bc = thr, comp = null;
      for (const k in S.hw.cond) if (S.hw.cond[k] < bc - 4 && free('repair', this.C.hw.id, k)) { bc = S.hw.cond[k] + 4; best = this.C.hw; comp = k; }
      for (const b of S.buildings) if (b.progress == null && B[b.type].wear && (b.cond < bc || (b.broken && bc > 0)) && free('repair', b.id)) { bc = b.broken ? -1 : b.cond; best = b; comp = null; }
      if (best && S.res.parts > 1) return take('repair', best.id, comp);
    }
    if (def.load) {
      let best = null, bf = role === 'master' ? 0.3 : 0.2;
      for (const b of S.buildings) {
        const d = B[b.type]; if (!d.out || b.progress != null) continue;
        let fill = 0, tot = 0;
        for (const r in d.out) { if (r === 'scrip') continue; fill = Math.max(fill, (b.out[r] || 0) / this.bufCap(b, r)); tot += b.out[r] || 0; }
        if (tot >= 12 && fill > bf && free('haul', b.id)) { bf = fill; best = b; }
      }
      if (best) return take('haul', best.id);
    }
    if (def.equiv) {
      let best = null, bn = 99;
      const pin = c.pin && this.byId(c.pin);
      if (pin && B[pin.type].auto === role && pin.progress == null) best = pin;
      else {
        const counts = {};
        for (const k of S.clickers) if (k.task && k.task.kind === 'work') counts[k.task.bid] = (counts[k.task.bid] || 0) + 1;
        for (const b of S.buildings) if (B[b.type].auto === role && b.progress == null && !b.broken && (counts[b.id] || 0) < bn) { bn = counts[b.id] || 0; best = b; }
      }
      if (best) { this._send(c, { kind: 'work', bid: best.id }); c.think = 6; return; }
    }
    // idle: stand by the Heartwell
    if (!c.task) {
      const f = this.C.hwF;
      const spot = { x: f.x - 2 + ((c.id * 3) % (f.w + 3)), z: c.id % 2 ? f.z + f.d + 1 : f.z - 2, w: 1, d: 1 };
      if (Math.hypot(spot.x - c.x, spot.z - c.z) > 2.5) { c.task = { kind: 'idle', bid: this.C.hw.id }; c.state = 'move'; c.path = this.pathTo(c.x, c.z, spot); }
      else c.task = { kind: 'idle', bid: this.C.hw.id }, c.state = 'act';
    }
  }

  _research(dt) {
    const T = this.S.tech; if (!T.cur) return;
    T.rp += this.researchRate() * dt / 24;
    if (T.rp >= TECH[T.cur].rp) {
      const id = T.cur; T.done[id] = true; T.cur = null; T.rp = 0;
      this.log(`Research complete: ${TECH[id].name}.`, 'good');
      this.events.push({ type: 'tech', id });
      this._objectives();
    }
  }

  _world(dt) {
    const S = this.S;
    // season announcements
    const sn = this.seasonName();
    if (sn !== S.season) {
      const prev = S.season; S.season = sn;
      if (sn === 'Double Noon') { this._dnStart(); this.log(`Double Noon has begun. Both suns stand overhead.`, 'crit'); }
      else if (sn === 'High Summer') this.log('High Summer. The heat is climbing toward Double Noon.', 'warn');
      else if (prev === 'Double Noon') { S.summers++; this.log(`Double Noon has passed. The valley endured its ${ord(S.summers)} summer.`, 'good'); this._dnEnd(); this._objectives(); }
      else this.log(`${sn} has arrived.`, 'info');
      this.events.push({ type: 'season', name: sn });
    }
    // deposits: timber regrows, herds recover
    const f = dt / 24;
    for (const nd of NODES) {
      const k = NODE_STOCK[nd.type]; if (!k.regen) continue;
      const cap = nodeCap(nd), st = S.nodes[nd.id] ?? cap;
      S.nodes[nd.id] = Math.min(cap, st + (k.regen * st * (1 - st / cap) + cap * 0.002) * f);
    }
    { const cap = this.gameCap(); S.game = Math.min(cap, S.game + (GAME.regen * S.game * (1 - S.game / cap) + cap * 0.003) * f); }
    // train: freight, settlers arriving, and people giving up
    if (S.time >= S.train.next) {
      S.train.at = S.train.next; S.train.next += 48;
      let depots = 0; for (const b of S.buildings) if (b.type === 'depot' && b.progress == null && b.staff > 0) depots++;
      S.trade.cargo = 40 + depots * 160;
      for (const r in S.trade.px) S.trade.px[r] = 1 + (S.trade.px[r] - 1) * 0.6;   // prices drift back between trains
      const pros = this.prosperity().score, free = S.housingCap - S.pop;
      let leave = 0, why = '';
      if (S.morale < 25) { leave += 1 + Math.ceil(S.pop * 0.12 * (25 - S.morale) / 25); why = S.thirst > 0.2 ? 'there is no water' : S.hunger > 0.2 ? 'there is no food' : 'morale has collapsed'; }
      if (S.homeless > 2) { leave += Math.ceil(S.homeless / 3); why = why || 'there is no roof for them'; }
      if (S.idle > Math.max(6, S.able * 0.25) && !(this.sites && this.sites.length)) { leave += Math.floor(S.idle / 4); why = why || 'there is no work'; }
      if (leave > 0 && S.pop > 8) {
        const n = Math.min(S.pop - 8, leave), k = Math.min(S.kids, Math.round(n * S.kids / S.pop));
        S.pop -= n; S.kids -= k; S.sick = Math.min(S.sick, S.pop); S.recov = Math.min(S.recov, S.pop - S.sick); S.skilled = Math.min(S.skilled, S.pop - S.kids);
        S.yr.left += n;
        this.log(`${n} resident${n > 1 ? 's' : ''} left on the train: ${why}.`, 'warn');
      } else if (pros >= 45 && free > 0 && S.thirst < 0.2 && S.hunger < 0.1 && !S.policies.closed) {
        // settlers come for a roof and for work; a prosperous valley draws more of them
        let n = clamp(Math.round((pros - 42) / 14), 0, 3) + Math.min(1, depots);
        n = Math.max(0, Math.min(n, free, Math.max(1, S.unfilled + 2 - S.idle)));
        if (n > 0) {
          let k = 0, sk = 0; for (let i = 0; i < n; i++) { if (this.rand() < 0.25) k++; else if (this.rand() < 0.2) sk++; }
          S.pop += n; S.kids += k; S.skilled += sk; S.yr.arrived += n; S.last.arrived = (S.last.arrived || 0) + n;
          this.society.arrive(n - k);
          this.log(`The High Noon train brought ${n} new settler${n > 1 ? 's' : ''}${k ? ` (${k} ${k > 1 ? 'children' : 'child'})` : ''}.`, 'good');
        }
      }
      this.events.push({ type: 'train' });
    }
    // expeditions
    for (let i = S.expeditions.length - 1; i >= 0; i--) {
      const e = S.expeditions[i]; e.left -= dt;
      if (e.left > 0) continue;
      S.expeditions.splice(i, 1);
      if (e.kind === 'claim') {
        S.zones[e.zone] = true; this.dirty = true;
        this.log(`${ZONES[e.zone].name} surveyed and claimed. New ground is open for building.`, 'good');
        this.events.push({ type: 'zone', zone: e.zone });
        this._objectives();
      } else {
        const def = EXPEDITIONS[e.kind]; const got = [];
        const bonus = (1 + 0.3 * Math.min(1, S.rigs / def.crew)) * (this.hasTech('caravans') ? 1.25 : 1);
        for (const r in def.gain) { const [a, b] = def.gain[r]; const n = Math.round((a + this.rand() * (b - a)) * bonus); this.S.res[r] = Math.min(this.cap(r), this.S.res[r] + n); got.push(`${n} ${r}`); }
        let msg = `${def.name} returned with ${got.join(', ')}.`;
        const overheated = this.h > 0.5 && this.rand() < 0.35 * (1 - 0.6 * Math.min(1, S.rigs / def.crew));
        const cases = overheated ? clamp(S.pop - S.sick - S.recov, 0, 2) : 0;
        const patients = this.society.homecoming(e, def.name, cases);
        if (patients.length) {
          S.sick += patients.length;
          if (S.dn) S.dn.cases += patients.length;
          S.last.fell = (S.last.fell || 0) + patients.length;
          msg += ' ' + patients.join(' and ') + ' came back heat-sick.';
        }
        this.log(msg, 'good');
      }
    }
  }

  _daily() {
    const S = this.S, hw = S.hw;
    if (S.dayDeaths > 0) { this.log(`${S.dayDeaths} resident${S.dayDeaths > 1 ? 's' : ''} died yesterday.`, 'crit', true); S.dayDeaths = 0; }
    // breakdowns
    for (const b of S.buildings) {
      if (b.progress != null || b.broken || !B[b.type].wear || B[b.type].housing) continue;
      if (b.cond < 30 && this.rand() < (30 - b.cond) / 30 * 0.6) { b.broken = true; this.dirty = true; if (S.dn) S.dn.breaks++; this.log(`${B[b.type].name} has broken down.`, 'warn'); this.events.push({ type: 'broke', id: b.id }); }
    }
    for (const c in hw.cond) {
      if (!hw.broken[c] && hw.cond[c] < 30 && this.rand() < (30 - hw.cond[c]) / 30 * 0.6) { hw.broken[c] = true; if (S.dn) S.dn.breaks++; this.log(`Heartwell failure: ${HW.comps[c]} is down.`, 'crit', true); this.events.push({ type: 'broke', id: this.C.hw.id }); }
    }
    for (const b of S.buildings) { const def = B[b.type]; if (def.node && this.C.info[b.id]) this.C.info[b.id].node = this.pickNode(def.node, footprint(b)); }
    this._digest();
    if (this.doy() < 1 && S.yr.y !== this.year()) { S.yrPrev = S.yr; S.yr = { y: this.year(), births: 0, arrived: 0, left: 0, deaths: 0, grown: 0 }; }
    if (S.dn) this.log(`Double Noon, day ${Math.min(10, Math.floor(this.doy() - 20) + 1)} of 10: ${S.sick} sick (${this.inCare} in beds), reserve ${Math.round(S.res.water / this.C.waterCap * 100)}%, aquifer ${Math.round(this.aqLevel() * 100)}%.`, 'info');
    S.hist.push({ d: this.day(), t: Math.round(seasonTemp(this.doy(), this.year())), w: Math.round(S.res.water), f: Math.round(S.res.food), p: S.pop, m: Math.round(S.morale), x: S.deaths, a: Math.round(this.aqLevel() * 100), s: S.sick + S.recov, pr: Math.round(this.prosperity().score) });
    if (S.hist.length > 120) S.hist.shift();
    this._objectives();
    this.events.push({ type: 'day' });
  }

  serialize() { return JSON.stringify(this.S); }
}

Object.assign(Sim.prototype, civ);

export function ord(n) { return n === 1 ? 'first' : n === 2 ? 'second' : n === 3 ? 'third' : n + 'th'; }

function migrate(S) {
  const base = newState();
  for (const k in base) if (S[k] === undefined) S[k] = base[k];
  for (const b of S.buildings) { if (b.type === 'fabrication' && !b.queue) b.queue = []; if (!b.out) b.out = {}; }
  for (const c of S.clickers) { c.path = c.path || []; }
  S.over = !!S.over;
  // v2: slower days. Speeds are now pause/1x/2x/4x; the map grew around the existing settlement, so
  // buildings, roads and claims carry over untouched.
  if (!(S.v >= 2)) { if (![0, 1, 2, 4].includes(S.speed)) S.speed = 1; S.v = 2; }
  // v3: per-building upgrade levels; research now comes from buildings (with a fallback when there are none)
  if (!(S.v >= 3)) { for (const b of S.buildings) b.lv = b.lv || 1; S.v = 3; }
  // v4: explicit children and convalescents, deposits with reserves, the aquifer, charter ranks
  if (!(S.v >= 4)) {
    S.kids = Math.round(S.pop * 0.15); S.recov = 0; S.skilled = Math.min(S.skilled, S.pop - S.kids);
    for (const k in base.acc) if (S.acc[k] === undefined) S.acc[k] = 0;
    S.hw.aq = AQ.max * (1 + AQ.deepBonus * (S.hw.lv.ext - 1)) * AQ.start;
    S.trade.px = {}; S.nodes = base.nodes; S.game = base.game;
    S.rank = 0; S.tasks = {};
    S.v = 4;
  }
  for (const nd of NODES) if (S.nodes[nd.id] == null) S.nodes[nd.id] = nodeCap(nd);
  const hw = S.buildings.find(b => b.type === 'heartwell');
  if (hw && hw.x === 28 && hw.z === 28 && !hw.w) { hw.w = 8; hw.d = 8; }
  return S;
}
