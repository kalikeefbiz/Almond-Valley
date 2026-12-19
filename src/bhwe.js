// BlackHouse World Engine (BHWE) — Almond Valley Living Settlement Subsystem.
// Adapted from Hood Hero's BHWE architecture (schedules, groupSessions, worldEvents,
// and the Player Information Contract) for a mobile-first frontier settlement builder.
// Pure simulation/observation module (no Three.js) so it runs in Node tests as well as the browser.
import { B } from './data.js';

const FIRST_NAMES = [
  'Maren', 'Vance', 'Toma', 'Sera', 'Dax', 'Nola', 'Oren', 'Kessa', 'Bram', 'Talia',
  'Caleb', 'Rina', 'Jorin', 'Veda', 'Kael', 'Hana', 'Garrick', 'Lina', 'Soren', 'Mina',
  'Dorian', 'Asha', 'Corin', 'Pia', 'Elden', 'Yara', 'Ronan', 'Zara', 'Hollis', 'Tessa',
  'Milo', 'Nadia', 'Gideon', 'Freya', 'Alden', 'Kira', 'Bryn', 'Orla', 'Silas', 'Wren',
];
const LAST_NAMES = [
  'Cole', 'Harlan', 'Reyes', 'Pike', 'Mercer', 'Calder', 'Boone', 'Frost', 'Voss', 'Kerr',
  'Sloan', 'Marsh', 'Hale', 'Dunn', 'Shaw', 'Vane', 'Cross', 'Warden', 'Rowe', 'flint',
].map(s => s[0].toUpperCase() + s.slice(1));

export const ROLE_BY_TYPE = {
  heartwell: 'Heartwell Crew',
  hunter: 'Hunter',
  farm: 'Grower',
  smokehouse: 'Curer',
  lumber: 'Sawyer',
  quarry: 'Quarryman',
  mine: 'Miner',
  workshop: 'Machinist',
  fabrication: 'Fabricator',
  refinery: 'Aether Tech',
  generator: 'Stoker',
  reclaim: 'Filter Tech',
  warehouse: 'Hauler',
  utility: 'Maintenance',
  medical: 'Medic',
  school: 'Teacher',
  office: 'Clerk',
  market: 'Merchant',
  betting: 'House Hand',
  depot: 'Freight Hand',
};

// Anchors where BHWE Group Sessions form (capacity-bounded, matching Hood Hero's groupSessions.ts).
const ANCHOR_TUNING = {
  market:    { kind: 'market',  label: 'Market Stalls',     cap: 6, hours: [17.5, 21.5] },
  betting:   { kind: 'social',  label: 'Betting Hall',      cap: 5, hours: [18.0, 22.5] },
  shade:     { kind: 'cooling', label: 'Cooling Pavilion',  cap: 6, hours: [10.5, 17.5] },
  heartwell: { kind: 'plaza',   label: 'Heartwell Plaza',   cap: 5, hours: [17.0, 21.0] },
  station:   { kind: 'transit', label: 'High Noon Station', cap: 6, hours: [0, 24] },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One protected interval per actual shift. A night crew is already home at noon.
export function protectedBreak(S, hour) {
  return !!S.society?.rest && (S.policies.nightshift ? hour < 2 : hour >= 12 && hour < 14);
}

export class ValleyWorldEngine {
  constructor(maxAgents = 84, seed = 4207) {
    this.maxAgents = maxAgents;
    this.seed = seed;
    this.residents = [];
    this.sessions = [];
    this.activeEvents = [];
    this._initResidents();
  }

  _initResidents() {
    this.residents = [];
    for (let i = 0; i < this.maxAgents; i++) {
      this.residents.push(this.makeResident(i));
    }
  }

  makeResident(i) {
    // Each identity consumes five draws. Jump directly to its part of the
    // original BHWE sequence so existing valleys keep familiar faces.
    const rng = mulberry32(this.seed + Math.imul(i * 5, 0x6D2B79F5));
    const first = FIRST_NAMES[(i + Math.floor(rng() * 7)) % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 3 + Math.floor(rng() * 5)) % LAST_NAMES.length];
    return {
      id: `res-${String(i + 1).padStart(2, '0')}`,
      index: i,
      name: `${first} ${last}`,
      modelIndex: i % 10,
      role: 'Labourer',
      homeId: null,
      workId: null,
      // Internal BHWE traits (never leaked directly to player surface per Player Information Contract)
      traits: {
        sociability: 0.25 + rng() * 0.70,
        diligence: 0.30 + rng() * 0.65,
        heatCaution: 0.20 + rng() * 0.75,
      },
      // Observable live state
      active: false,
      activity: 'resting',
      targetId: null,
      sessionId: null,
      observedNote: 'Resting at home',
    };
  }

  /**
   * Synchronize resident roster assignments with Sim's live buildings & workforce.
   */
  syncAssignments(sim, count, jobs, homes) {
    const hwId = sim.C.hw ? sim.C.hw.id : null;
    for (let i = 0; i < this.maxAgents; i++) {
      const r = this.residents[i];
      if (i >= count) {
        r.active = false;
        r.workId = null;
        r.sessionId = null;
        r.activity = 'resting';
        continue;
      }
      r.active = true;
      const jobId = jobs.length ? jobs[Math.floor((i * jobs.length) / count)] : 0;
      r.workId = jobId || null;
      const jb = jobId ? sim.byId(jobId) : null;
      r.role = jb ? (ROLE_BY_TYPE[jb.type] || 'Worker') : 'Labourer';
      const fallbackHome = homes.length ? homes[(i * 5) % homes.length] : hwId;
      if (!r.homeId || !sim.byId(r.homeId)) r.homeId = fallbackHome;
    }
  }

  /**
   * Evaluate live BHWE world events (Double Noon heatwave, Heartwell failure, train arrival)
   * and form capacity-bounded Group Sessions at settlement anchors.
   */
  tick(sim) {
    const S = sim.S;
    const hour = (sim.hour()+1e-8)%24;
    const temp = sim.T ?? 24;
    const isHot = temp >= 36 || (sim.seasonName && sim.seasonName() === 'Double Noon');
    const trainDocked = sim.tradeInfo().here;
    const hwBroken = Object.keys(S.hw.broken || {});

    // 1) World events (observable settlement-wide cues)
    const events = [];
    if (hwBroken.length) {
      events.push({ id: 'hw-outage', kind: 'emergency', label: 'Heartwell repair crew mobilized' });
    }
    if (isHot && hour >= 10.5 && hour <= 17.5) {
      events.push({ id: 'heat-peak', kind: 'weather', label: sim.curfewOn ? 'Noon Curfew in effect' : 'Peak canyon heat — seeking shade' });
    }
    if (trainDocked) {
      events.push({ id: 'train-in', kind: 'transit', label: 'High Noon train at the platform' });
    }
    this.activeEvents = events;

    // 2) Build available hangout anchors from completed buildings
    const anchors = [];
    for (const b of S.buildings) {
      if (b.progress != null || !b.on || b.broken) continue;
      const tune = ANCHOR_TUNING[b.type];
      if (!tune) continue;
      if (b.type === 'station' && !trainDocked) continue;
      if (b.type === 'shade' && !sim.shadeOn) continue;
      if (b.id === S.society?.meeting?.place) continue;
      if (b.type === 'shade' && !isHot && (hour < 11 || hour > 17)) continue;
      if (b.type !== 'station' && b.type !== 'shade' && (hour < tune.hours[0] || hour > tune.hours[1])) continue;
      anchors.push({
        id: `sess-${b.id}`,
        buildingId: b.id,
        type: b.type,
        kind: tune.kind,
        label: b.type === 'station' ? 'Train arrival at Station' : tune.label,
        cap: tune.cap,
        members: [],
      });
    }

    const sites = sim.sites || [];
    const coolingAnchors = anchors.filter(a => a.type === 'shade');
    const socialAnchors = anchors.filter(a => a.type === 'market' || a.type === 'betting' || a.type === 'heartwell');
    const stationAnchor = anchors.find(a => a.type === 'station');

    const meeting = S.society?.meeting;
    const gathering = meeting && { id: 'public', buildingId: meeting.place, kind: meeting.kind,
      label: meeting.name, cap: meeting.seats.length, members: [] };
    if (gathering) anchors.unshift(gathering);

    // 3) Resolve each active resident's BHWE schedule slot
    for (const r of this.residents) {
      if (!r.active) continue;
      r.sessionId = null;

      const seat = meeting?.seats.find(s => s.id === r.id);
      if (seat) {
        gathering.members.push(r);
        r.sessionId = gathering.id;
        r.targetId = meeting.place;
        r.activity = 'gathering';
        r.observedNote = (seat.id === meeting.lead ? 'Leading ' : 'Joining ') + meeting.name;
        continue;
      }
      const jb = r.workId ? sim.byId(r.workId) : null;
      const wakeHour = 5.7 + (1 - r.traits.diligence) * 0.9; // staggered dawn commute
      const endWork = 17.6 + r.traits.diligence * 0.8;
      const outdoor = jb && B[jb.type].outdoor;
      const night = S.policies.nightshift && outdoor;
      const onShift = night ? hour >= 22 || hour < 11 : hour >= wakeHour && hour < endWork;
      const breakTime = protectedBreak(S,hour) && outdoor;
      const curfewRest = breakTime || (sim.curfewOn && hour > 11 && hour < 16 && outdoor);
      const heatSeek = isHot && hour > 11.5 && hour < 16.0 && (curfewRest || (!jb && r.traits.heatCaution > 0.45));

      let targetId = r.homeId;
      let activity = 'resting';
      let note = 'Resting at home';

      if (trainDocked && stationAnchor && !jb && stationAnchor.members.length < stationAnchor.cap) {
        stationAnchor.members.push(r);
        r.sessionId = stationAnchor.id;
        targetId = stationAnchor.buildingId;
        activity = 'welcoming_train';
        note = 'Meeting the High Noon train';
      } else if (heatSeek && coolingAnchors.length) {
        const pick = coolingAnchors.find(a => a.members.length < a.cap);
        if (pick) {
          pick.members.push(r);
          r.sessionId = pick.id;
          targetId = pick.buildingId;
          activity = 'sheltering';
          note = 'Cooling off under the misting pavilion';
        } else {
          targetId = r.homeId;
          activity = 'sheltering';
          note = 'Sheltering indoors from the midday heat';
        }
      } else if (curfewRest) {
        targetId = r.homeId;
        activity = 'sheltering';
        note = breakTime ? 'On the protected shift break' : 'Off shift for Noon Curfew';
      } else if (night && onShift) {
        targetId = jb.id;
        activity = 'working';
        note = 'Night shift at ' + sim.bname(jb);
      } else if (night && hour >= 11 && hour < 20) {
        note = 'Sleeping after night work';
      } else if (hour >= 18.5 && hour < 21 && r.friend && sim.society?.byId.get(r.friend)?.status === 'sick') {
        const friend = sim.society.byId.get(r.friend);
        targetId = friend.homeId;
        activity = 'gathering';
        note = 'Bringing news to ' + friend.name + ' on sick leave';
      } else if (r.belief && hour >= 18.5 && hour < 20 && S.society?.quiet) {
        note = 'Keeping the Second Shadow at home';
      } else if (onShift) {
        if (jb) {
          targetId = jb.id;
          activity = 'working';
          note = `On shift at ${sim.bname(jb)}`;
          // Deliveries are visual trips within a paid shift. Only the economy
          // transfers inventory, so showing a crate cannot create supplies.
          if (B[jb.type].out && sim.C.drops.length && (r.index + sim.day()) % 4 === 0 &&
              hour >= 9 + r.index%4 && hour < 11 + r.index%4) {
            const drop = sim.C.drops[(r.index + sim.day())%sim.C.drops.length];
            if (drop.id !== jb.id) {
              targetId = drop.id;
              note = 'Hauling from ' + sim.bname(jb) + ' to ' + sim.bname(drop);
            }
          }
        } else if (sites.length) {
          const site = sites[r.index % sites.length];
          targetId = site.id;
          activity = 'working';
          note = `Building ${sim.bname(site)}`;
        } else if (socialAnchors.length && r.traits.sociability > 0.45) {
          const pick = socialAnchors.find(a => a.members.length < a.cap);
          if (pick) {
            pick.members.push(r);
            r.sessionId = pick.id;
            targetId = pick.buildingId;
            activity = 'gathering';
            note = `Spending time at ${pick.label}`;
          }
        }
      } else if (hour >= endWork && hour < 21.8 && socialAnchors.length && r.traits.sociability > 0.35) {
        // Evening BHWE Group Sessions
        const friend = sim.society?.byId.get(r.friend);
        const pref = socialAnchors.find(a => a.id === friend?.sessionId && a.members.includes(friend)) ||
          socialAnchors[(r.homeId + sim.day()) % socialAnchors.length];
        const pick = pref.members.length < pref.cap ? pref : socialAnchors.find(a => a.members.length < a.cap);
        if (pick) {
          pick.members.push(r);
          r.sessionId = pick.id;
          targetId = pick.buildingId;
          activity = 'gathering';
          note = pick.type === 'betting' ? 'At the Betting Hall tables' : pick.type === 'market' ? 'Browsing evening stalls' : 'Gathering at Heartwell Plaza';
        }
      }

      r.targetId = targetId;
      r.activity = activity;
      r.observedNote = note;
    }

    // Connect only people who actually finish a visit, not everyone invited.
    this.anchors = anchors;
    // Keep only populated group sessions (>= 2 people)
    this.sessions = anchors
      .filter(a => a.members.length >= 2)
      .map(a => ({
        id: a.id,
        buildingId: a.buildingId,
        kind: a.kind,
        label: a.label,
        count: a.members.length,
        cap: a.cap,
        names: a.members.slice(0, 4).map(m => m.name),
      }));
  }

  /**
   * Return schedule target for visual agent `i` in render.js.
   */
  intentFor(index) {
    const r = this.residents[index];
    if (!r || !r.active) return null;
    return {
      want: r.targetId || r.homeId,
      mode: r.activity === 'working' ? 'work' : (r.activity === 'gathering' || r.activity === 'sheltering' || r.activity === 'welcoming_train') ? 'leisure' : 'home',
      activity: r.activity,
      name: r.name,
      role: r.role,
    };
  }

  /**
   * BHWE Player Information Contract projection:
   * Exposes ONLY player-observable settlement life (no internal trait weights or RNG seeds).
   */
  queryValleyLife(limit = 8) {
    const active = this.residents.filter(r => r.active);
    const counts = { working: 0, gathering: 0, sheltering: 0, resting: 0, welcoming_train: 0 };
    for (const r of active) counts[r.activity] = (counts[r.activity] || 0) + 1;

    // Pick a representative observable sample with diverse roles (prioritizing active gatherings & outdoor/working crew)
    const sorted = active.slice().sort((a, b) => {
      const prio = x => x.activity === 'gathering' ? 0 : x.activity === 'sheltering' ? 1 : x.activity === 'working' ? 2 : 3;
      return prio(a) - prio(b);
    });
    const picked = [];
    const seenRole = new Map();
    for (const r of sorted) {
      if (picked.length >= limit) break;
      const n = seenRole.get(r.role) || 0;
      if (n >= 1) continue;
      seenRole.set(r.role, n + 1);
      picked.push(r);
    }
    for (const r of sorted) {
      if (picked.length >= limit) break;
      if (!picked.includes(r)) picked.push(r);
    }
    const sample = picked.map(r => ({
      id: r.id,
      name: r.name,
      role: r.role,
      activity: r.activity,
      note: r.observedNote,
      focusBuildingId: r.targetId || r.homeId,
    }));

    return {
      events: this.activeEvents.map(e => ({ kind: e.kind, label: e.label })),
      sessions: this.sessions.map(s => ({
        buildingId: s.buildingId,
        kind: s.kind,
        label: s.label,
        count: s.count,
        names: s.names,
      })),
      counts,
      sample,
    };
  }

  /**
   * Observable residents currently scheduled at or gathering around a specific building.
   */
  queryAtBuilding(buildingId, limit = 5) {
    const here = this.residents
      .filter(r => r.active && (r.targetId === buildingId || r.workId === buildingId || r.homeId === buildingId))
      .sort((a, b) => (a.targetId === buildingId ? 0 : 1) - (b.targetId === buildingId ? 0 : 1));
    return {
      total: here.length,
      people: here.slice(0, limit).map(r => ({
        id: r.id,
        name: r.name,
        role: r.role,
        note: r.observedNote,
        hereNow: r.targetId === buildingId,
      })),
    };
  }
}
