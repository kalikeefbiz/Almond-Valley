// The population ledger owns head counts. BHWE owns the identity in each adult seat.
// Jobs are reservations, retained across priority changes wherever possible.
import { B, N } from './data.js';
import { ValleyWorldEngine, ROLE_BY_TYPE } from './bhwe.js';
import { findPath } from './path.js';

export function remember(r, day, text) {
  if (r.memories[0]?.text === text) return;
  r.memories.unshift({ day: day + 1, text });
  r.memories.length = Math.min(6, r.memories.length);
}

export function connect(a, b, day) {
  if (!a || !b || a === b) return;
  for (const [r, other] of [
    [a, b],
    [b, a],
  ]) {
    if (!r.bonds[other.id]) remember(r, day, 'Met ' + other.name);
    r.bonds[other.id] = Math.min(10, (r.bonds[other.id] || 0) + 1);
    if (!r.friend || r.bonds[other.id] > r.bonds[r.friend]) r.friend = other.id;
  }
}

function retain(list, seats, key) {
  for (const r of list) {
    if (seats.get(r[key]) > 0) seats.set(r[key], seats.get(r[key]) - 1);
    else r[key] = null;
  }
  const ids = [...seats.keys()].reverse();
  for (const r of list)
    if (!r[key]) {
      while (ids.length && !seats.get(ids.at(-1))) ids.pop();
      if (!ids.length) break;
      r[key] = ids.at(-1);
      seats.set(r[key], seats.get(r[key]) - 1);
    }
}

export class Residents extends ValleyWorldEngine {
  constructor(sim, state) {
    super(0, state.seed);
    this.sim = sim;
    this.state = state;
    this.residents = state.people;
    this.byId = new Map(this.residents.map((r) => [r.id, r]));
    this.goal = new Uint8Array(N * N);
    // Loading between decisions must not advance someone's commute to the
    // next shift. Restore the last schedule and its staffing snapshot intact.
    const last = state.schedule;
    if (last) {
      this.slot = last.slot;
      this.activeEvents = last.events;
      this.sessions = last.sessions;
      this.staff = last.staff;
      this.hwHands = last.hwHands;
      this.able = last.able;
      this.away = last.away;
      this.maxAgents = state.people.length;
      this.mapVersion = sim.version;
    } else this.assign();
  }

  get force() {
    return this.state.replan;
  }
  set force(value) {
    this.state.replan = value;
  }

  addAdult() {
    const r = this.makeResident(this.state.next++);
    // Middle initials distinguish neighbours who share both names.
    const [first, last] = r.name.split(' ');
    let letter = 0;
    while (this.residents.some((p) => p.name === r.name)) {
      const initial = String.fromCharCode(65 + ((r.index + letter) % 26));
      r.name = first + ' ' + initial.repeat(1 + Math.floor(letter / 26)) + '. ' + last;
      letter++;
    }
    Object.assign(r, {
      since: this.sim.day() + 1,
      memories: [],
      bonds: {},
      trust: 0,
      hardship: 0,
      reputation: 0,
      led: 0,
      belief: null,
      gatherings: 0,
      route: [],
      dir: 0,
    });
    this.residents.push(r);
    this.byId.set(r.id, r);
    return r;
  }

  loseAdult(died) {
    const list = this.residents;
    const r =
      list.find((p) => p.status === (died ? 'sick' : 'idle')) ||
      list
        .slice()
        .reverse()
        .find((p) => p.status !== 'away') ||
      list.at(-1);
    if (!r) return;
    this.force = true;
    list.splice(list.indexOf(r), 1);
    this.byId.delete(r.id);
    if (this.state.illCrew) this.state.illCrew = this.state.illCrew.filter((id) => id !== r.id);
    for (const p of list)
      if (p.bonds[r.id] || p.homeId === r.homeId) {
        remember(p, this.sim.day(), (died ? 'Lost ' : 'Said goodbye to ') + r.name);
        if (died) {
          p.hardship += 2;
          p.bereaved = true;
          p.loss = r.name;
        }
        delete p.bonds[r.id];
        if (p.friend === r.id) p.friend = Object.keys(p.bonds).sort((a, b) => p.bonds[b] - p.bonds[a])[0];
      }
    if (died) this.state.loss = r.name;
  }

  assign() {
    const sim = this.sim,
      S = sim.S,
      people = this.residents;
    while (people.length > S.adults) this.loseAdult(false);
    while (people.length < S.adults) this.addAdult();
    const homes = new Map();
    for (const b of S.buildings) if (B[b.type].housing && b.progress == null) homes.set(b.id, B[b.type].housing.cap);
    retain(people, homes, 'homeId');
    const jobs = new Map([[sim.C.hw.id, Object.values(S.hw.staff).reduce((a, b) => a + b, 0)]]);
    for (const b of sim.C.staffList) if (b.staff) jobs.set(b.id, b.staff);
    // Keep absent identities stable when the workforce expands.
    const away = new Set();
    for (const trip of S.expeditions) {
      trip.people = (trip.people || []).filter((id) => this.byId.has(id));
      for (const id of trip.people) away.add(id);
    }
    for (const trip of S.expeditions)
      if (trip.people.length < trip.crew) {
        const available = people
          .filter((r) => !away.has(r.id) && r.status !== 'sick')
          .sort((a, b) => !!a.workId - !!b.workId);
        for (const r of available.slice(0, trip.crew - trip.people.length)) {
          trip.people.push(r.id);
          away.add(r.id);
        }
      }
    // Leave seats for the explorers who actually came back ill. The
    // population model still decides when a sick-leave seat opens up.
    const illCrew = this.state.illCrew || [];
    const roster = people
      .slice()
      .sort(
        (a, b) =>
          away.has(a.id) - away.has(b.id) ||
          illCrew.indexOf(a.id) - illCrew.indexOf(b.id) ||
          (a.status === 'sick') - (b.status === 'sick') ||
          !a.workId - !b.workId,
      );
    retain(roster.slice(0, S.able), jobs, 'workId');
    for (let i = 0; i < roster.length; i++) {
      const r = roster[i];
      r.homeId ||= sim.C.hw.id;
      r.active = i < S.able;
      if (!r.active) {
        r.workId = null;
        r.status = away.has(r.id) ? 'away' : 'sick';
        r.observedNote = r.status === 'away' ? 'On expedition' :
          illCrew.includes(r.id) ? 'Recovering from expedition heat sickness' : 'On sick leave';
        r.sessionId = r.targetId = r.dest = null;
        r.route = [];
        continue;
      }
      r.status = r.workId ? 'employed' : 'idle';
      r.role = ROLE_BY_TYPE[sim.byId(r.workId)?.type] || 'Labourer';
      if (r.x == null || sim.C.blocked[Math.floor(r.z) * N + Math.floor(r.x)]) {
        const home = sim.byId(r.homeId);
        const [x, z] = sim.nearestOpen(r.x ?? home.x, r.z ?? home.z + B[home.type].d);
        r.x = x + 0.5;
        r.z = z + 0.5;
        r.dest = null;
      }
    }
    if (illCrew.length)
      this.state.illCrew = illCrew.filter((id) => {
        const r = this.byId.get(id);
        if (r?.active) remember(r, sim.day(), 'Recovered from expedition heat sickness');
        return r?.status === 'sick';
      });
    this.maxAgents = people.length;
    this.mapVersion = sim.version;
    this.staff = sim.C.staffList.map((b) => ({ id: b.id, count: b.staff }));
    this.hwHands = Object.values(S.hw.staff).reduce((a, b) => a + b, 0);
  }

  atStation(crew) {
    const station = this.sim.S.buildings.find((b) => b.type === 'station');
    for (const [i, r] of crew.entries()) {
      const [x, z] = this.sim.nearestOpen(station.x + (i % B.station.w), station.z + B.station.d);
      r.x = x + 0.5;
      r.z = z + 0.5;
      r.dest = null;
    }
  }

  arrive(count) {
    const newcomers = Array.from({ length: count }, () => this.addAdult());
    this.atStation(newcomers);
    for (const r of newcomers) remember(r, this.sim.day(), 'Arrived on the High Noon train');
  }

  homecoming(e, name, cases = 0) {
    const crew = (e.people || []).map((id) => this.byId.get(id)).filter(Boolean);
    const ill = cases ? crew.slice().sort((a, b) => a.traits.heatCaution - b.traits.heatCaution).slice(0, cases) : [];
    this.atStation(crew);
    for (const r of crew) {
      r.trips = (r.trips || 0) + 1;
      if (ill.includes(r)) {
        (this.state.illCrew ||= []).push(r.id);
        r.hardship++;
        remember(r, this.sim.day(), 'Came home heat-sick from ' + name);
      } else remember(r, this.sim.day(), 'Returned from ' + name);
    }
    this.state.returned = name;
    this.state.travelers = crew.map((r) => r.id);
    this.force = true;
    return ill.map((r) => r.name);
  }

  staffingChanged() {
    const s = this.sim,
      hw = s.S.hw.staff;
    return (
      this.mapVersion !== s.version ||
      this.staff.length !== s.C.staffList.length ||
      this.hwHands !== hw.ext + hw.pur + hw.tur ||
      s.C.staffList.some((b, i) => this.staff[i]?.id !== b.id || this.staff[i].count !== b.staff)
    );
  }

  mingle() {
    const day = this.sim.day();
    for (const group of this.anchors) {
      if (!['plaza', 'market', 'social', 'cooling'].includes(group.kind)) continue;
      const present = group.members.filter((r) => !r.stranded && !r.route.length && r.metDay !== day);
      for (let i = 1; i < present.length; i += 2) {
        const a = present[i - 1],
          b = present[i];
        connect(a, b, day);
        a.metDay = b.metDay = day;
        a.metWith = b.id;
        b.metWith = a.id;
        a.observedNote += ' with ' + b.name;
        b.observedNote += ' with ' + a.name;
      }
    }
  }

  schedule() {
    const sim = this.sim,
      m = this.state.meeting;
    this.tick(sim);
    this.state.schedule = {
      slot: this.slot,
      events: this.activeEvents,
      sessions: this.sessions,
      staff: this.staff,
      hwHands: this.hwHands,
      able: this.able,
      away: this.away,
    };
    for (const r of this.residents) {
      if (!r.active) continue;
      if (r.metDay === sim.day() && r.sessionId && r.sessionId !== 'public') {
        const friend = this.byId.get(r.metWith);
        if (friend?.sessionId === r.sessionId) r.observedNote += ' with ' + friend.name;
      }
      const seat = r.sessionId === 'public' && m.seats.find((s) => s.id === r.id);
      const target = sim.byId(r.targetId);
      if (!target) continue;
      const key = seat ? 'seat-' + m.start : target.id;
      if (r.dest === key && !r.stranded && !r.route.some(([x, z]) => sim.C.blocked[z * N + x])) continue;
      r.dest = key;
      const d = B[target.type],
        rotated = target.rot & 1;
      let mask;
      if (seat) {
        mask = this.goal;
        mask.fill(0);
        mask[seat.z * N + seat.x] = 1;
      } else {
        mask = sim._goalMask({
          x: target.x,
          z: target.z,
          w: target.w || (rotated ? d.d : d.w),
          d: target.d || (rotated ? d.w : d.d),
        });
      }
      const route = findPath(N, sim.C.blocked, sim.S.roads, Math.floor(r.x), Math.floor(r.z), mask);
      r.route = route || [];
      r.stranded = !route;
      if (!route) r.observedNote = 'No open path to ' + sim.bname(target);
      if (seat && route && !route.length) r.route.push([seat.x, seat.z]);
    }
  }

  walk(dt) {
    const m = this.state.meeting;
    for (const r of this.residents) {
      if (!r.active) continue;
      const publicEvent = r.sessionId === 'public';
      const spot = publicEvent && m?.seats.find((a) => a.id === r.id);
      let step = dt * (publicEvent ? 14 : 10);
      while (step > 0 && r.route.length) {
        const [x, z] = r.route[0];
        const dx =
          x + 0.5 + (publicEvent ? (r.route.length === 1 ? spot.offset : 0) : ((r.index % 5) - 2) * 0.08) - r.x;
        const dz = z + 0.5 + (publicEvent ? 0 : ((r.index % 3) - 1) * 0.1) - r.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001) r.dir = Math.atan2(dx, dz);
        if (dist <= step) {
          r.x += dx;
          r.z += dz;
          step -= dist;
          r.route.shift();
        } else {
          r.x += (dx * step) / dist;
          r.z += (dz * step) / dist;
          break;
        }
      }
      if (publicEvent && m && !r.route.length && !r.stranded) {
        const seat = m.seats.find((s) => s.id === r.id);
        if (seat) {
          seat.hours += dt;
          r.dir = Math.atan2(m.x - r.x, m.z - r.z);
        }
      }
    }
  }
}
