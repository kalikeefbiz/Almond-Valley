// One independent institution at most. Concern groups are temporary petitions,
// never a parallel set of organizations. All dates are absolute simulation hours.
import { B, POP } from './data.js';
import { remember } from './residents.js';

export const demands = {
  heat: {
    title: 'Unsafe shifts',
    shift: 12,
    request: 'Protect the noon break, equip every outdoor hand or run a noon curfew.',
    met: (s, c) => c.rest || s.S.rigs >= s.S.outdoor || s.S.policies.curfew,
  },
  water: {
    title: 'Thin water reserves',
    request: 'Keep the Heartwell reserve at least one third full.',
    met: (s) => s.S.res.water >= s.C.waterCap / 3,
  },
  food: {
    title: 'Empty shelves',
    request: 'Keep two days of standard rations in public stores.',
    met: (s) => s.S.res.food >= s.S.pop * POP.food * 2,
  },
  hours: {
    title: 'Night work',
    shift: 0,
    request: 'End night shifts or guarantee a two-hour break.',
    met: (s, c) => !s.S.policies.nightshift || c.rest,
  },
  pumps: {
    title: 'The Keepers’ warning',
    request: 'End Overdrive or bring every Heartwell component to 65% condition.',
    met: (s) => !s.S.hw.overdrive || Math.min(...Object.values(s.S.hw.cond)) >= 65,
  },
  access: { title: 'Closed apron', request: 'Restore public Heartwell rites.', met: (s, c) => !c.quiet },
  custody: {
    title: 'Seized provisions',
    request: 'Recognize the Common Table and return eight rations.',
    met: (s, c) => !c.table?.seized,
  },
};

const standing = (r) => r.reputation + r.traits.sociability + Object.keys(r.bonds).length * 0.25;
export const trust = (r, n) => {
  r.trust = Math.max(-5, Math.min(5, r.trust + n));
};

export class Compact {
  constructor(life) {
    this.life = life;
    this.sim = life.sim;
    this.c = life.state;
  }

  trouble() {
    const { sim: s, c } = this,
      S = s.S;
    if (c.table?.seized) return 'custody';
    if (S.res.water < 0.18 * s.C.waterCap || S.thirst > 0.12) return 'water';
    if (S.res.food < S.pop * POP.food * 1.2 || S.hunger > 0.12) return 'food';
    if (s.temp(24 * s.day() + 14) >= 39 && !demands.heat.met(s, c)) return 'heat';
    if (!demands.hours.met(s, c) && S.outdoor) return 'hours';
    if (c.customs.vigil?.count >= 2) {
      if (c.quiet && c.people.some((r) => r.belief)) return 'access';
      if (!demands.pumps.met(s, c) && c.people.some((r) => r.belief === 'Keepers')) return 'pumps';
    }
    return null;
  }

  // After a breach, witnesses wait three days before they
  // will accept another delay of the same demand. Unrelated issues never get a free truce.
  canPromise() {
    const c = this.c;
    return (
      !!c.issue &&
      !c.promise &&
      this.trouble() === c.issue &&
      (!c.rejected || c.rejected !== c.issue || this.sim.S.time >= c.retryAt)
    );
  }

  dawn() {
    const { life, sim: s, c } = this,
      S = s.S,
      t = c.table;
    const issue = this.trouble();
    c.streak = issue && issue === c.issue ? c.streak + 1 : issue ? 1 : 0;
    c.issue = issue;
    const survivors = S.summers > c.summers;
    c.summers = S.summers;
    for (const r of life.residents) {
      if (r.status === 'away') {
        r.concern = null;
        continue;
      }
      const field = B[s.byId(r.workId)?.type]?.outdoor;
      const affected =
        issue &&
        (!['heat', 'hours'].includes(issue) || field) &&
        (issue !== 'access' || r.belief) &&
        (issue !== 'pumps' || r.belief === 'Keepers');
      r.concern = affected ? issue : null;
      if (affected) {
        if (c.streak === 1) remember(r, s.day(), demands[issue].title);
        if (c.streak >= 2 && c.promise?.issue !== issue) trust(r, -1);
      } else if (!issue && r.trust < 0 && s.day() % 3 === 0) trust(r, 1);
      if (survivors || c.dry || issue === 'water' || (issue === 'heat' && field)) {
        r.hardship += survivors ? 2 : 1;
        remember(
          r,
          s.day(),
          survivors
            ? 'Survived Double Noon'
            : c.dry || issue === 'water'
              ? 'Waited at the water line'
              : 'Worked through the heat',
        );
      }
      if (!r.belief && r.hardship >= 2 && (r.traits.heatCaution > 0.44 || r.bereaved)) {
        r.belief = r.bereaved || r.traits.sociability > r.traits.diligence ? 'Open Cup' : 'Keepers';
        remember(r, s.day(), r.belief === 'Keepers' ? 'Vowed to tend the pumps' : 'Vowed to share the last cup');
      }
    }
    c.dry = false;
    const voices = life.residents.filter((r) => r.active && r.concern);
    if (issue && c.streak === 1 && voices.length >= 4)
      life.record(
        demands[issue].title +
          ' · ' +
          (t ? 'The Common Table asks for action.' : 'Neighbours are collecting names. See People.'),
      );
    if (!t) return;
    // The speaker's priorities affect the size of the pantry. A cautious
    // speaker saves more, while the Open Cup puts more on public shelves.
    const speaker = life.byId.get(t.lead);
    t.limit = speaker.belief === 'Open Cup' ? 16 : speaker.traits.heatCaution >= 0.65 ? 32 : 24;
    t.quiet = issue ? 0 : t.quiet + 1;
    t.issue = issue || 'relief';
    if (issue) {
      const recruits = voices.filter(
        (r) => r.trust < 0 && !t.members.includes(r.id) && Object.keys(r.bonds).some((id) => t.members.includes(id)),
      );
      t.members.push(...recruits.slice(0, t.served >= 8 ? 5 : 3).map((r) => r.id));
      if (t.members.length >= Math.max(8, S.adults * 0.35) && !t.broad) {
        t.broad = true;
        life.record(speaker.name + ' has won the ear of a third of the valley. The Table can call longer walkouts.');
      }
    }
    // A fraction of the surplus goes into sealed jars, never duplicated in storage.
    if (!t.seized && (t.recognized || t.quiet < 5) && S.time >= (t.embargo || 0)) {
      const n = Math.max(
        0,
        Math.floor(Math.min(t.limit - t.food, t.members.length / 2, S.res.food - S.pop * POP.food * 2)),
      );
      if (n) {
        s.add('food', -n);
        t.food += n;
        if (!t.collected) life.record('The Common Table sealed its first ' + n + ' rations from public surplus.');
        t.collected = true;
      }
    }
    if (!t.recognized && t.quiet >= 5 && !c.promise && this.transfer() && !t.food) {
      life.record('Five quiet mornings. The Common Table returned its stores and disbanded.');
      c.table = null;
    }
  }

  succession() {
    const { life, c } = this,
      t = c.table;
    if (!t) return;
    t.members = t.members.filter((id) => life.byId.has(id));
    if (t.members.length < 3) {
      this.transfer();
      c.unclaimed = (c.unclaimed || 0) + t.food;
      c.table = null;
      life.record('Too few hands remain at the Common Table. Its pantry passes to public stores.');
      return;
    }
    if (life.byId.has(t.lead)) return;
    const heir = t.members.map((id) => life.byId.get(id)).sort((a, b) => standing(b) - standing(a))[0];
    t.lead = heir.id;
    life.record(heir.name + ' now speaks for the Common Table.');
  }

  assembly(lead, crowd) {
    const { life, c, sim: s } = this;
    lead.assemblies = (lead.assemblies || 0) + 1;
    const voices = life.residents.filter((r) => r.active && r.concern === c.issue && r.trust < 0);
    if (
      !c.table &&
      c.issue &&
      c.streak >= 3 &&
      c.promise?.issue !== c.issue &&
      this.trouble() === c.issue &&
      lead.assemblies >= 2 &&
      lead.traits.sociability >= 0.6 &&
      Object.keys(lead.bonds).length >= 3 &&
      voices.length >= Math.max(5, s.S.able * 0.21)
    ) {
      c.table = {
        lead: lead.id,
        members: crowd.map((r) => r.id),
        founded: s.day() + 1,
        origin: c.issue,
        issue: c.issue,
        food: 0,
        quiet: 0,
        served: 0,
        recognized: false,
      };
      life.record(lead.name + ' founded the Common Table over ' + demands[c.issue].title.toLowerCase() + '.');
    }
  }

  transfer() {
    const { c, sim: s } = this,
      t = c.table;
    const n = Math.min(t.food, s.cap('food') - s.S.res.food);
    if (n > 0) {
      t.food -= n;
      s.add('food', n);
    }
    return !t.food;
  }

  // Only cover the part of today's ration that public distribution could not supply.
  feed(shortfall) {
    const { c, life } = this,
      t = c.table;
    if (!t || !t.food || shortfall <= 0 || t.seized) return 0;
    const n = Math.min(shortfall, t.food);
    t.food -= n;
    const before = t.served;
    t.served += n;
    if (!before) life.record('The Common Table opened its jars to feed hungry households.');
    if (Math.floor(before / 4) < Math.floor(t.served / 4)) {
      const speaker = life.byId.get(t.lead);
      if (speaker) speaker.reputation++;
    }
    return n;
  }

  // Work pledges must cover an entire vulnerable period. Use absolute
  // hours so crossing midnight or loading mid-shift cannot reset the test.
  coveredShift() {
    const p = this.c.promise;
    if (p?.shift == null) return true;
    const now = this.sim.S.time;
    const start = p.shift + Math.floor((now + 1e-7 - p.shift - 2) / 24) * 24;
    return now - p.held <= start + 1e-7;
  }

  check(dt) {
    const { c, sim: s, life } = this,
      p = c.promise;
    if (c.unclaimed > 0 && s.S.res.food < s.cap('food')) c.unclaimed -= s.add('food', c.unclaimed);
    if (!p) return;
    p.held = demands[p.issue].met(s, c) ? p.held + dt : 0;
    const kept = p.held >= 6 - 1e-7 && this.coveredShift();
    if (!kept && s.S.time < p.due - 1e-7) return;
    const msg = (kept ? 'Word kept' : 'Broken pledge') + ' · ' + demands[p.issue].title;
    for (const r of life.residents)
      if (p.witnesses.includes(r.id)) {
        remember(r, s.day(), msg);
        trust(r, kept ? 3 : -3);
        if (!kept) r.broken = (r.broken || 0) + 1;
      }
    c[kept ? 'kept' : 'broken']++;
    c.spirit = kept ? 4 : -5;
    if (!kept) {
      c.rejected = p.issue;
      c.retryAt = s.S.time + 72;
    }
    if (kept && c.issue === p.issue) {
      c.streak = 0;
      c.issue = null;
    }
    c.promise = null;
    life.record(msg);
  }

  act(action) {
    const { life, c, sim: s } = this,
      t = c.table,
      S = s.S;
    if (action === 'rest') {
      c.rest = !c.rest;
      life.record(
        c.rest ? 'Noon Charter · outdoor crews get a two-hour break per shift.' : 'Protected breaks were repealed.',
      );
    } else if (action === 'rites') {
      c.quiet = !c.quiet;
      life.record(
        c.quiet
          ? 'The Heartwell apron is reserved for work. Worship moves home.'
          : 'Public rites may resume at the Heartwell.',
      );
      for (const r of life.residents)
        if (r.belief && c.quiet) {
          trust(r, -1);
          remember(r, s.day(), 'Turned away from the Heartwell');
        }
    } else if (action === 'promise' && this.canPromise()) {
      c.promise = {
        issue: c.issue,
        due: S.time + 48,
        // Save the agreed terms. Existing six-hour pledges keep theirs.
        shift: demands[c.issue].shift ?? null,
        held: 0,
        witnesses: life.residents.filter((r) => r.concern === c.issue).map((r) => r.id),
      };
      life.record('Pledged within two days · ' + demands[c.issue].request);
    } else if (action === 'recognize' && t && (!t.recognized || t.seized)) {
      if (t.seized) {
        if (S.res.food < 8) return false;
        s.add('food', -8);
        t.food += 8;
        t.seized = false;
      }
      t.recognized = true;
      life.record('The Common Table has a permanent seat and will share its pantry on request.');
    } else if (
      (action === 'share' || action === 'seize') &&
      t &&
      t.food >= 1 &&
      S.res.food + 1 <= s.cap('food') &&
      ((action === 'seize' && !t.seized) || t.recognized)
    ) {
      const before = t.food;
      this.transfer();
      t.embargo = S.time + 48;
      if (action === 'share') t.served += before - t.food;
      if (action === 'seize') {
        t.seized = true;
        t.recognized = false;
        for (const id of t.members) {
          const r = life.byId.get(id);
          trust(r, -3);
          remember(r, s.day(), 'Our pantry was seized');
        }
        c.spirit = -4;
      }
      life.record(
        (action === 'share' ? 'Joint relief' : 'Pantry seized') +
          ' · ' +
          (before - t.food).toFixed(1) +
          ' rations moved to public stores.',
      );
    } else return false;
    life.force = true;
    return true;
  }
}
