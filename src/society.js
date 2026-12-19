import { B, YEAR, N, POP, HW } from './data.js';
import { protectedBreak } from './bhwe.js';
import { Residents, remember, connect } from './residents.js';
import { Compact, demands, trust } from './compact.js';

export const customs = {
  vigil: 'The Second Shadow',
  memorial: 'Names in the Mist',
  dance: 'Copper Reel',
  supper: 'Long Supper',
  welcome: 'The Returning Bell',
  assembly: 'Tools Down',
  relief: 'Cup Line',
  sewing: 'Raising the Suncloth',
};

const soundBuilding = (b) => b.progress == null && b.on && !b.broken;
const outdoor = (s, r) => !!B[s.byId(r.workId)?.type]?.outdoor;

// Find room for two staggered rows on the apron facing the player. Use the
// opposite frontage if the original approach has been built over.
function frontage(sim, b) {
  const d = B[b.type],
    w = b.w || (b.rot & 1 ? d.d : d.w),
    h = b.d || (b.rot & 1 ? d.w : d.d);
  const mid = Math.floor(b.x + w / 2) - (b.type === 'heartwell' ? 3 : 0);
  let best = [];
  for (const side of [1, -1]) {
    const cells = [];
    for (let row = 0; row < 3; row++)
      for (const dx of [0, -1, 1, -2, 2]) {
        const x = mid + dx,
          z = b.z + (side > 0 ? h + row : -1 - row);
        if (x < 1 || x >= N - 1 || z < 1 || z >= N - 1 || sim.C.blocked[z * N + x]) continue;
        cells.push({ x, z, hours: 0, offset: -0.235 });
        cells.push({ x, z, hours: 0, offset: 0.235 });
      }
    if (cells.length > best.length) best = cells;
    if (best.length >= 9) break;
  }
  return best;
}

export class Society extends Residents {
  constructor(sim, seed) {
    const S = sim.S;
    S.society ||= {
      people: [],
      next: 0,
      seed,
      summers: S.summers,
      history: [],
      customs: {},
      rest: false,
      quiet: false,
      spirit: 0,
      kept: 0,
      broken: 0,
      streak: 0,
      calm: 0,
      table: null,
      meeting: null,
      promise: null,
      issue: null,
    };
    super(sim, S.society);
    this.compact = new Compact(this);
    this.compact.succession();
    if (!S.society.schedule) this.schedule();
  }

  witness(dilemma, choice) {
    const s = this.sim;
    const risky = ['forage', 'push', 'push_day', 'excavate', 'overdrive'].includes(choice.id);
    const generous = ['aid', 'buy_crates', 'rebuild', 'cisterns', 'mouth', 'feast'].includes(choice.id);
    for (const r of this.residents) {
      if (!r.active) continue;
      const worker = r.role === dilemma.speakerRole || (dilemma.id === 'double_noon_ultimatum' && outdoor(s, r));
      const charity = dilemma.id === 'stranded_caravan' && r.belief === 'Open Cup';
      const caretaker = r.belief === 'Keepers' && ['dry_well_surge', 'turbine_knock'].includes(dilemma.id);
      if (!worker && !charity && !caretaker) continue;
      remember(r, s.day(), 'Witnessed the order · ' + choice.label);
      if (risky) r.hardship++;
      if (generous || risky || charity) trust(r, generous ? 1 : -1);
    }
    this.force = true;
  }

  record(text) {
    const c = this.state;
    c.history.unshift({ day: this.sim.day() + 1, text });
    if (c.history.length > 28) c.history.pop();
    this.sim.log(text);
  }

  // Dates, membership and outcomes live here, independent of camera & frame rate.
  update(dt) {
    const s = this.sim,
      S = s.S,
      c = this.state;
    const slot = Math.floor((S.time + 1e-8) * 4);
    if (S.thirst > 0.08 || S.rawDrink > 0.08) c.dry = true;
    const changed =
      this.force ||
      this.able !== S.able ||
      this.residents.length !== S.adults ||
      this.away !== S.away ||
      this.staffingChanged();
    if (changed || this.slot !== slot) {
      this.slot = slot;
      if (changed) this.syncRoster();
      const day = s.day(),
        h = (slot % 96) / 4;
      if (h >= 6 && c.dawn !== day) {
        c.dawn = day;
        this.compact.dawn();
        c.calm = !c.issue && S.morale >= 53 && S.res.food > S.pop * POP.food * 2 && !S.homeless ? c.calm + 1 : 0;
      }
      this.checkMeeting();
      if (c.meeting && S.time >= c.meeting.end - 1e-7) this.finish(c.meeting);
      if (!c.meeting && h >= 7 && h < 8 && c.morning !== day) {
        c.morning = day;
        if (
          c.issue &&
          c.promise?.issue !== c.issue &&
          c.streak >= 2 &&
          this.compact.trouble() === c.issue &&
          (!c.table || c.streak % 3 === 0 || c.table.seized) &&
          !s.curfewOn
        )
          this.begin('assembly', demands[c.issue].title + ' · ' + demands[c.issue].request);
      }
      if (!c.meeting && h >= 18.5 && h < 19.5 && c.evening !== day) {
        c.evening = day;
        this.evening();
      }
      this.schedule();
      if (h >= 20 || (h >= 13 && h < 15)) this.mingle();
    }
    this.walk(dt);
    this.compact.check(dt);
    c.spirit *= Math.exp(-dt / 36);
    this.attendance();
  }

  syncRoster() {
    this.assign();
    this.force = false;
    this.able = this.sim.S.able;
    this.away = this.sim.S.away;
    this.compact.succession();
  }

  // Refresh a change made between clock ticks without a second walk, dawn,
  // promise check or meal. This also keeps mid-event saves consistent.
  refreshRoster() {
    this.syncRoster();
    this.checkMeeting();
    this.schedule();
    this.attendance();
  }

  checkMeeting() {
    const s = this.sim,
      S = s.S,
      c = this.state;
    if (c.meeting) {
      const m = c.meeting,
        place = s.byId(m.place);
      m.seats = m.seats.filter((a) => {
        const r = this.byId.get(a.id);
        return (
          r?.active &&
          !s.C.blocked[a.z * N + a.x] &&
          (m.kind === 'assembly' ? outdoor(s, r) : !S.policies.nightshift || !outdoor(s, r))
        );
      });
      if (
        !place ||
        !soundBuilding(place) ||
        m.seats.length < 3 ||
        !m.seats.some((a) => a.id === m.lead) ||
        (m.kind === 'vigil' && c.quiet) ||
        (m.kind === 'assembly' && (this.compact.trouble() !== m.issue || s.curfewOn || c.promise?.issue === m.issue))
      ) {
        c.meeting = null;
        this.record(m.name + ' dispersed early.');
      }
    }
  }

  attendance() {
    const s = this.sim,
      S = s.S,
      c = this.state;
    // Keep assigned jobs occupied. The production pass sees only the hands
    // actually present, and Clicker equivalents remain independent.
    const m = c.meeting;
    const rest = protectedBreak(S, (s.hour() + 1e-8) % 24);
    this.absent = 0;
    for (const b of s.C.staffList) {
      b.offDuty = rest && B[b.type].outdoor ? b.staff : 0;
      if (m?.kind === 'assembly' && !b.offDuty && B[b.type].outdoor)
        for (const a of m.seats) if (this.byId.get(a.id)?.workId === b.id) b.offDuty++;
      b.offDuty = Math.min(b.staff, b.offDuty);
      this.absent += b.offDuty;
    }
  }

  evening() {
    const s = this.sim,
      S = s.S,
      c = this.state,
      day = s.day();
    const past = c.customs;
    if (c.loss) return this.begin('memorial', 'For ' + c.loss + ' · neighbours carry low lamps.');
    if (c.returned) return this.begin('welcome', c.returned + ' came home.');
    const believers = this.residents.filter((r) => r.active && r.belief);
    const anniversary = past.vigil && (day - past.vigil.first) % YEAR === 0;
    if (!c.quiet && believers.length >= 4 && (!past.vigil || anniversary || day - past.vigil.last >= (c.issue ? 2 : 5)))
      return this.begin(
        'vigil',
        anniversary ? 'Anniversary of the first watch.' : 'Survivors of heat and thirst return to the pumps.',
      );
    if (c.table?.food >= 1 && S.res.food < S.pop * POP.food && !c.table.seized)
      return this.begin('relief', 'The Common Table is bringing its jars to the market.');
    if (s.T >= 42 || S.thirst > 0.05 || S.hunger > 0.05 || c.issue) return;
    // Repeated guests lend a hand to the least protected household among them.
    const guest =
      c.calm >= 3 &&
      S.res.wood > S.pop * 2 + 4 &&
      (!past.sewing || day - past.sewing.last >= 6) &&
      this.residents
        .filter((r) => {
          const b = s.byId(r.homeId);
          return (
            r.active &&
            r.gatherings >= 2 &&
            r.friend &&
            b &&
            B[b.type].housing &&
            !b.suncloth &&
            soundBuilding(b) &&
            !(S.policies.nightshift && outdoor(s, r))
          );
        })
        .sort((a, b) => s.byId(a.homeId).prot - s.byId(b.homeId).prot)[0];
    if (guest)
      return this.begin(
        'sewing',
        guest.name + ' and friends are stitching a shade canopy. Four timber will support it.',
        guest,
      );
    if (c.calm >= 2 && (!past.dance || day - past.dance.last >= 3))
      return this.begin('dance', 'Two settled days. Neighbours hang pennants and teach the reel.');
    if (
      (c.calm || S.policies.feast) &&
      S.res.food > S.pop * POP.food * 2 + 5 &&
      (!past.supper || day - past.supper.last >= (S.policies.feast ? 1 : 3))
    )
      this.begin('supper', 'With food to spare, households bring bowls to the market.');
  }

  begin(kind, reason, host) {
    const s = this.sim,
      S = s.S,
      c = this.state,
      march = kind === 'assembly';
    const type = kind === 'welcome' ? 'station' : ['supper', 'dance', 'relief'].includes(kind) ? 'market' : 'heartwell';
    const place =
      (host && s.byId(host.homeId)) || S.buildings.find((b) => b.type === type && soundBuilding(b)) || s.C.hw;
    const cells = frontage(s, place);
    let list = this.residents.filter((r) => r.active);
    if (march) list = list.filter((r) => outdoor(s, r) && r.concern === c.issue);
    else if (S.policies.nightshift) list = list.filter((r) => !outdoor(s, r));
    if (kind === 'vigil') list = list.filter((r) => r.belief);
    if (kind === 'relief') list = list.filter((r) => c.table.members.includes(r.id));
    if (list.length < 3 || cells.length < 3) return;
    const local = ['dance', 'supper', 'welcome', 'memorial', 'sewing'].includes(kind);
    const rank = (r) =>
      (r === host ? 100 : 0) +
      (march && r.traits.sociability < 0.6 ? -30 : 0) +
      (kind === 'memorial' && r.bereaved ? 8 : 0) +
      (kind === 'welcome' && c.travelers?.includes(r.id) ? 15 : 0) +
      (march || kind === 'relief' ? (r.id === c.table?.lead ? 12 : 0) + (r.assemblies || 0) * 2 - r.trust : 0) +
      (kind === 'vigil' ? r.hardship + (r.rites || 0) : 0) +
      (local ? Math.sin(r.index * 9.7 + s.day() * 1.73) - 0.65 * r.led : Math.min(4, r.reputation) * 0.45) +
      r.traits.sociability * 2;
    list.sort((a, b) => rank(b) - rank(a));
    const lead = list.shift();
    const affinity = (r) =>
      Math.min(3, r.bonds[lead.id] || 0) * 0.35 +
      rank(r) +
      Math.sin(r.index * 19 + s.day() * 4) +
      (host && r.bonds[host.id] ? 8 : 0) -
      (local ? Math.min(r.gatherings, 12) * 0.12 : 0);
    list.sort((a, b) => affinity(b) - affinity(a));
    list.unshift(lead);
    const mandate = c.table?.members.length >= Math.max(8, S.adults * 0.35);
    let seatsWanted = host ? 5 : 9;
    if (march) seatsWanted = c.table ? 8 : 5;
    if (kind === 'vigil') seatsWanted = Math.min(11, 5 + (c.customs.vigil?.count || 0));
    const n = Math.min(list.length, cells.length, seatsWanted);
    const seats = cells.slice(0, n).map((cell, i) => ({ ...cell, id: list[i].id }));
    c.meeting = {
      kind,
      name: customs[kind],
      reason,
      place: place.id,
      seats,
      lead: lead.id,
      start: S.time,
      end: s.day() * 24 + (march ? (mandate ? 12 : 11) : 22.5),
      issue: c.issue,
      x: seats[0].x + 0.5,
      z: seats[0].z + 0.5,
      loss: c.loss,
      returned: c.returned,
    };
    s.events.push({ type: 'gathering', kind });
    s.log(lead.name + ' called ' + customs[kind] + ' at ' + s.bname(place) + '.');
  }

  finish(m) {
    const s = this.sim,
      S = s.S,
      c = this.state,
      day = s.day();
    c.meeting = null;
    const people = m.seats.filter((a) => a.hours >= 0.5).map((a) => this.byId.get(a.id));
    const lead = this.byId.get(m.lead);
    if (!people.includes(lead) || people.length < 3) return this.record(m.name + ' fell short of three witnesses.');
    const n = people.length;
    let result = '';
    switch (m.kind) {
      case 'sewing': {
        const home = s.byId(m.place);
        if (home.suncloth || S.res.wood < S.pop * 2 + 4 || !people.some((r) => r.bonds[lead.id]))
          return this.record('The sewing circle put its plans aside.');
        s.add('wood', -4);
        home.suncloth = { day: day + 1, by: lead.name, color: lead.modelIndex % 3 };
        s.version++;
        result = 'Four timber became a permanent shade canopy.';
        break;
      }
      case 'supper': {
        const cost = Math.ceil(n / 2);
        if (S.res.food < cost + S.pop * POP.food)
          return this.record('The supper was called off to protect tomorrow’s rations.');
        s.add('food', -cost);
        c.spirit = Math.min(6, c.spirit + 2);
        result = cost + ' rations shared.';
        break;
      }
      case 'dance':
        c.spirit = Math.min(6, c.spirit + 3);
        result = people[1].name + ' learned the reel.';
        break;
      case 'memorial':
        S.grief = Math.max(0, S.grief - n * 0.35);
        if (m.loss === c.loss) c.loss = null;
        result = 'Remembered ' + m.loss + '.';
        break;
      case 'welcome':
        if (m.returned === c.returned) {
          c.returned = null;
          c.travelers = [];
        }
        c.spirit = Math.min(6, c.spirit + 2);
        result = m.returned + ' welcomed home.';
        break;
      case 'relief': {
        const t = c.table;
        if (!t || t.seized) return;
        const food = Math.min(n, t.food, Math.max(0, s.cap('food') - S.res.food));
        t.food -= food;
        t.served += food;
        s.add('food', food);
        result = food.toFixed(1) + ' rations returned to public stores.';
        break;
      }
      case 'vigil': {
        const keepers = people.filter((r) => r.belief === 'Keepers').length;
        const part = Object.keys(S.hw.cond).sort((a, b) => S.hw.cond[a] - S.hw.cond[b])[0];
        const refusing = c.customs.vigil?.count >= 2 && !demands.pumps.met(s, c);
        const fixed = refusing ? 0 : s._repair(null, part, Math.min(100 - S.hw.cond[part], keepers * 1.5));
        S.grief = Math.max(0, S.grief - (n - keepers) * 0.45);
        c.spirit = Math.min(6, c.spirit + (n - keepers) * 0.4);
        result =
          (fixed ? HW.comps[part] + ' mended with ' + (fixed / 12).toFixed(2) + ' parts. ' : '') +
          (n - keepers) +
          ' shared the Cup.';
        if (refusing && keepers) result += ' Keepers refused to service worn machinery in Overdrive.';
        // The Open Cup carries clean water to the sick after prayers. Use the
        // normal healing accumulator, never create a recovery or a bed.
        const visits = Math.min(S.sick, n - keepers, Math.floor(Math.max(0, S.res.water - S.pop * POP.water)));
        if (visits > 0) {
          s.add('water', -visits);
          S.acc.heal += visits * 0.1;
          result += ' ' + visits + ' water carried to sickbeds.';
        }
        for (const r of people) r.rites = (r.rites || 0) + 1;
        break;
      }
      case 'assembly':
        result = demands[m.issue].request;
        break;
    }
    lead.led++;
    lead.reputation += 2;
    for (let i = 0; i < n; i++) {
      const r = people[i];
      if (i > 1 && i < n - 1) connect(lead, r, day);
      connect(r, people[(i + 1) % n], day);
      r.gatherings++;
      remember(r, day, (r === lead ? 'Led ' : 'Joined ') + m.name + (r === lead ? '' : ' with ' + lead.name));
    }
    if (m.kind === 'assembly') this.compact.assembly(lead, people);
    else {
      const custom = (c.customs[m.kind] ||= { first: day, founder: lead.name, count: 0 });
      custom.count++;
      custom.last = day;
    }
    this.record(m.name + ' · ' + lead.name + ' and ' + (n - 1) + ' neighbours. ' + result);
  }
}
