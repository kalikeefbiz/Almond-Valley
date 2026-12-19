// All fixtures advance the real simulation, never the camera. Drought, policies
// and stock manipulations below are controlled inputs, not playthrough claims.
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';
import { B, N } from '../src/data.js';
import { societyPanel, portrait } from '../src/societyUI.js';

const clone = (s) => new Sim(JSON.parse(s.serialize()));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b);
const outdoor = (s) => s.C.staffList.filter((b) => B[b.type].outdoor);
function run(s, hours, before = () => {}) {
  for (let i = 0; i < hours; i++) {
    before(s);
    s.advance(1);
    const c = s.S.society;
    assert.equal(s.S.adults, s.S.pop - s.S.kids);
    assert.equal(c.people.length, s.S.adults);
    assert.equal(c.people.filter((r) => r.active).length, s.S.able);
    assert.equal(c.people.filter((r) => r.status === 'away').length, s.S.away);
    assert.equal(new Set(c.people.map((r) => r.id)).size, c.people.length);
    assert.ok(!c.table || (c.table.food >= 0 && s.society.byId.has(c.table.lead)));
    for (const b of s.C.staffList) {
      assert.ok(b.offDuty >= 0 && b.offDuty <= b.staff);
      assert.equal(c.people.filter((r) => r.workId === b.id).length, b.staff);
    }
    if (c.meeting) {
      const positions = new Set();
      for (const a of c.meeting.seats) {
        const r = s.society.byId.get(a.id);
        assert.ok(r?.active);
        assert.equal(r.sessionId, 'public');
        if (a.hours > 0) {
          assert.ok(!s.C.blocked[a.z * N + a.x]);
          close(r.x, a.x + 0.5 + a.offset);
          close(r.z, a.z + 0.5);
          assert.ok(!positions.has(r.x + ',' + r.z));
          positions.add(r.x + ',' + r.z);
        }
      }
    }
  }
  return s;
}

const low = (s) => {
  s.S.res.water = 50;
};
const night = () => {
  const s = new Sim();
  s.setPolicy('nightshift', true);
  return s;
};

{
  const s = run(new Sim(), 39, low),
    c = s.S.society;
  assert.equal(c.meeting.kind, 'vigil');
  assert.ok(c.meeting.seats.every((a) => a.hours > 0));
  const founder = s.society.byId.get(c.meeting.lead);
  assert.ok(founder.hardship >= 2 && founder.belief);
  const quiet = clone(s);
  quiet.society.compact.act('rites');
  run(quiet, 2, low);
  run(s, 2, low);
  assert.equal(quiet.S.society.customs.vigil, undefined);
  assert.equal(c.customs.vigil.founder, founder.name);
  assert.ok(founder.rites && founder.led && Object.keys(founder.bonds).length);
  assert.ok(s.S.res.parts < quiet.S.res.parts);
  assert.ok(Object.keys(s.S.hw.cond).some((k) => s.S.hw.cond[k] > quiet.S.hw.cond[k]));
  run(s, 48, low);
  assert.equal(c.customs.vigil.count, 2);
  console.log('A · repeated low reserves → two vigils, real repair inputs, a remembered founder');
}
{
  const s = run(new Sim(), 15),
    c = s.S.society;
  assert.equal(c.meeting.kind, 'supper');
  const cost = Math.ceil(c.meeting.seats.length / 2);
  const before = s.S.res.food;
  let paid = 0;
  const add = s.add.bind(s);
  s.add = (k, v) => {
    const net = add(k, v);
    if (k === 'food' && v === -cost) paid -= net;
    return net;
  };
  run(s, 2);
  close(paid, cost);
  assert.ok(before > 0 && c.spirit > 0);
  run(s, 22);
  assert.equal(c.meeting.kind, 'dance');
  assert.match(societyPanel(s).body, /Watch/);
  run(s, 2);
  assert.equal(c.customs.dance.count, 1);
  assert.equal(c.meeting, null);
  assert.ok(c.people.every((r) => r.sessionId !== 'public'));
  assert.ok(c.people.some((r) => r.friend));
  assert.equal(c.table, null);
  console.log('B · first supper debits ' + cost + ' rations, then Copper Reel builds friendships');
}
{
  const s = run(night(), 28),
    c = s.S.society;
  assert.equal(c.meeting.kind, 'assembly');
  assert.equal(
    outdoor(s).reduce((n, b) => n + b.offDuty, 0),
    c.meeting.seats.length,
  );
  const working = clone(s);
  working.setPolicy('nightshift', false);
  run(working, 1);
  run(s, 1);
  assert.ok(outdoor(s).some((b) => b.eff < working.byId(b.id).eff));
  run(s, 44);
  const t = c.table;
  assert.equal(t.origin, 'hours');
  assert.ok(t.food > 0 && t.members.includes(t.lead));
  assert.equal(c.history.filter((e) => e.text.includes('founded the Common Table')).length, 1);
  const seized = clone(s),
    council = seized.society.compact;
  const total = s.S.res.food + t.food;
  assert.equal(council.act('share'), false);
  assert.ok(council.act('seize'));
  close(seized.S.res.food, total);
  assert.equal(council.trouble(), 'custody');
  assert.ok(council.act('recognize'));
  close(seized.S.res.food + seized.S.society.table.food, total);
  const joint = clone(s);
  joint.society.compact.act('recognize');
  assert.ok(joint.society.compact.act('share'));
  close(joint.S.res.food, total);
  const pantry = t.food;
  s.S.res.food = 0;
  const hungry = clone(s);
  hungry.S.society.table.food = 0;
  s.advance(0.1);
  hungry.advance(0.1);
  assert.ok(s.S.hunger < hungry.S.hunger);
  close(t.food + t.served, pantry);
  const first = t.lead;
  s.society.byId.get(first).status = 'sick';
  s.society.loseAdult(true);
  s.S.pop--;
  s.society.compact.succession();
  assert.notEqual(t.lead, first);
  assert.ok(t.members.includes(t.lead));
  console.log('C · walkout, formation, transfers, real hunger relief and succession');
}
{
  const s = run(night(), 1);
  assert.ok(s.society.compact.act('promise'));
  const broken = clone(s);
  assert.ok(s.society.compact.act('rest'));
  run(s, 6);
  run(broken, 6);
  assert.equal(s.S.society.kept, 0);
  assert.match(societyPanel(s, 1).body, /Must cover 00:00–02:00/);
  assert.ok(outdoor(s).every((b) => b.offDuty === 0));
  const repealed = clone(s);
  repealed.society.compact.act('rest');
  run(repealed, 42);
  assert.equal(repealed.S.society.broken, 1);
  const midnight = clone(s);
  run(midnight, 12);
  assert.ok(outdoor(midnight).every((b) => b.offDuty === b.staff));
  assert.equal(midnight.S.society.kept, 0);
  const secondHour = run(clone(midnight), 1);
  assert.equal(secondHour.S.society.kept, 1);
  s.setPolicy('nightshift', false);
  s.advance(0.1);
  assert.equal(
    outdoor(s).reduce((n, b) => n + b.offDuty, 0),
    s.S.outdoor,
  );
  assert.ok(outdoor(s).some((b) => b.eff < broken.byId(b.id).eff));
  assert.ok(s.society.residents.some((r) => r.activity === 'sheltering'));
  run(broken, 42);
  assert.equal(broken.S.society.broken, 1);
  assert.ok(broken.society.residents.some((r) => r.trust < 0 && r.broken));
  run(s, 72);
  assert.ok(!s.S.society.table && !s.S.society.promise);
  assert.equal(s.S.society.kept, 1);
  console.log('D · noon rest and a kept promise versus a breach after 48 hours');
}
{
  const s = run(night(), 29);
  s.setPolicy('nightshift', false);
  run(s, 120);
  assert.equal(s.S.society.table, null);
  assert.ok(s.S.society.customs.dance);
  console.log('E · addressing the first walkout prevents a permanent organization');
}
{
  const s = run(new Sim(), 87, low);
  assert.ok(s.S.society.table && s.S.society.meeting);
  assert.ok(s.society.compact.act('promise'));
  const restored = clone(s);
  const snapshot = (sim) => JSON.parse(JSON.stringify(sim.S.society));
  assert.deepEqual(snapshot(s), snapshot(restored));
  run(s, 50, low);
  run(restored, 50, low);
  assert.deepEqual(snapshot(s), snapshot(restored));
  assert.ok(restored.S.society.broken);
  const lead = restored.society.byId.get(restored.S.society.table.lead);
  assert.match(portrait(restored, lead.index).body, /Common Table/);
  for (let i = 0; i < 4; i++) assert.doesNotMatch(societyPanel(restored, i).body, /undefined|NaN|traits|seed/);
  const old = JSON.parse(s.serialize());
  delete old.society;
  const migrated = new Sim(old);
  assert.equal(migrated.S.society.people.length, old.pop - old.kids);
  console.log('F · live gathering, promises, leadership, customs and bonds survive replay');
}

{
  const s = run(new Sim(), 63),
    m = s.S.society.meeting;
  assert.equal(m.kind, 'sewing');
  const home = s.byId(m.place);
  const before = home.prot;
  run(s, 2);
  assert.ok(home.suncloth && home.prot > before);
  const saved = clone(s);
  assert.deepEqual(saved.byId(home.id).suncloth, home.suncloth);
  s._housing(); // Refresh protection after the last wear pass.
  close(saved.byId(home.id).prot, home.prot);
  console.log('Suncloth · friends raise permanent heat protection at a real home');
}
{
  const s = new Sim();
  s.setSlots(s.S.buildings.find((b) => b.type === 'quarry').id, 0);
  s.setSlots(s.S.buildings.find((b) => b.type === 'lumber').id, 0);
  s.advance(0.1);
  assert.ok(s.expedition('hunt'));
  const crew = s.S.expeditions[0].people;
  assert.equal(crew.length, 4);
  assert.ok(crew.every((id) => s.society.byId.get(id).status === 'away'));
  const rt = clone(s);
  run(rt, 63);
  assert.equal(rt.S.society.meeting.kind, 'welcome');
  assert.ok(crew.includes(rt.S.society.meeting.lead));
  assert.ok(crew.every((id) => rt.society.byId.get(id).trips === 1));
  run(rt, 2);
  assert.equal(rt.S.society.customs.welcome.count, 1);
  console.log('Homecoming · the same named crew comes back after loading');
}
{
  const s = new Sim(),
    c = s.S.society;
  s.S.sick = 1;
  s.S.acc.death = 1;
  run(s, 15);
  assert.equal(c.meeting.kind, 'memorial');
  const grief = s.S.grief;
  const id = c.next;
  run(s, 2);
  assert.ok(grief - s.S.grief > 1 && !c.loss);
  s.S.pop++;
  run(s, 1);
  assert.equal(c.people.at(-1).index, id);
  assert.equal(c.people.at(-1).hardship, 0);
  console.log('Memorial · grief eases, new arrivals do not inherit a departed identity');
}
{
  const s = run(new Sim(), 89, low),
    c = s.S.society;
  assert.equal(c.customs.vigil.count, 2);
  run(s, 48, (s) => {
    s.S.res.water = 900;
    s.S.hw.overdrive = true;
    s.S.hw.cond.drill = 50;
  });
  assert.equal(c.issue, 'pumps');
  assert.ok(c.history.some((e) => e.text.includes('refused to service')));
  assert.ok(c.table.origin === 'water' && c.table.issue === 'pumps');
  console.log('Customs · established Keepers withhold repairs under unsafe Overdrive');
}
{
  const s = run(night(), 76);
  s.setPolicy('nightshift', false);
  run(s, 120);
  assert.equal(s.S.society.table, null);
  assert.ok(s.S.society.history.some((e) => e.text.includes('disbanded')));
  const b = run(night(), 1);
  b.society.compact.act('promise');
  run(b, 48);
  assert.equal(b.society.compact.act('promise'), false);
  run(b, 54);
  assert.ok(b.S.society.table);
  console.log('Reconciliation · pantry returns, a failed pledge cannot indefinitely stall a walkout');
}
{
  const s = run(new Sim(), 14),
    m = s.S.society.meeting;
  assert.ok(s.demolish(m.place));
  run(s, 4);
  assert.equal(s.S.society.customs.supper, undefined);
  assert.equal(s.S.society.meeting, null);
  assert.ok(s.society.residents.every((r) => r.sessionId !== 'public'));
  console.log('Cancellation · losing a venue ends the meeting without charging supper');
}
{
  const s = new Sim();
  s.S.dilemmas.active = 'stranded_caravan';
  const hunter = s.society.residents.find((r) => r.role === 'Hunter');
  assert.ok(s.resolveDilemma('aid').ok);
  assert.ok(hunter.trust > 0 && hunter.memories.some((m) => m.text.includes('Share Water')));
  const legacy = new Sim(null, 4207),
    other = new Sim(null, 57231);
  assert.notEqual(legacy.society.residents[0].name, other.society.residents[0].name);
  assert.equal(clone(other).S.society.seed, 57231);
  console.log('Dilemmas · witnesses carry choices forward and town seeds persist');
}
{
  const outcomes = [];
  for (const mult of [1, 2, 4]) {
    const s = night();
    const dt = (mult * 24) / 570 / 8;
    for (let tick = 0; tick < (8 * 570 * 3) / mult; tick++) s.advance(dt);
    const c = s.S.society;
    outcomes.push([c.table?.lead, c.table?.origin, c.history.map((e) => e.text)]);
  }
  assert.ok(outcomes[0][0]);
  assert.deepEqual(outcomes[0], outcomes[1]);
  assert.deepEqual(outcomes[0], outcomes[2]);
  console.log('Clock · identical walkout history and speaker at 1×, 2× and 4×');
}
{
  const s = new Sim(null, 77);
  for (let i = 0; i < 48; i++) {
    s.advance(1.037);
    const b = clone(s);
    assert.deepEqual(JSON.parse(JSON.stringify(s.S.society)), b.S.society);
    assert.deepEqual(s.society.queryValleyLife(), b.society.queryValleyLife());
  }
  console.log('Mid-shift reloads preserve routes, session rosters and observations');
}
{
  const s = run(night(), 74);
  s.setPolicy('nightshift', false);
  s.S.res.food = 22;
  const t = s.S.society.table,
    before = t.food;
  run(s, 13);
  const m = s.S.society.meeting;
  assert.equal(m.kind, 'relief');
  assert.ok(m.seats.every((a) => t.members.includes(a.id)));
  run(s, 2);
  assert.ok(t.served > 0);
  close(t.food + t.served, before);
  console.log('Cup Line · only actual members carry sealed provisions back to the market');
}

{
  const s = run(new Sim(), 27);
  const next = s.S.society.next;
  run(s, 1);
  const newcomer = s.S.society.people.find((r) => r.index === next);
  assert.ok(newcomer?.active && newcomer.homeId && newcomer.targetId);
  assert.match(newcomer.memories[0].text, /High Noon train/);
  assert.ok(!s.C.blocked[Math.floor(newcomer.z) * N + Math.floor(newcomer.x)]);
  const station = s.S.buildings.find((b) => b.type === 'station');
  assert.equal(Math.floor(newcomer.z), station.z + B.station.d);
  assert.ok(s.society.activeEvents.some((e) => e.id === 'train-in'));
  const saved = clone(s);
  assert.deepEqual(saved.S.society, JSON.parse(JSON.stringify(s.S.society)));
  run(s, 1);
  run(saved, 1);
  assert.deepEqual(saved.S.society, s.S.society);
  console.log('Census · named train arrivals have a home, route and job status on the arrival tick');
}

{
  const s = new Sim();
  s.S.time = 24 * 22 + 6; // Double Noon
  run(s, 1);
  assert.equal(s.S.society.issue, 'heat');
  assert.match(societyPanel(s, 1).body, /full 12:00–14:00/);
  s.society.compact.act('promise');
  s.society.compact.act('rest');
  const old = clone(s);
  delete old.S.society.promise.shift;
  assert.equal(run(clone(old), 6).S.society.kept, 1);
  run(s, 6);
  assert.equal(s.S.society.kept, 0);
  assert.equal(s.society.absent, s.S.outdoor);
  run(s, 1);
  assert.equal(s.S.society.kept, 1);
  console.log('Shift pledges · six hours include the full danger period, earlier saves keep their terms');
}

{
  const s = new Sim();
  for (const type of ['quarry', 'lumber']) s.setSlots(s.S.buildings.find((b) => b.type === type).id, 0);
  s.S.time = 22 * 24 + 14;
  s.S.train.next = s.S.time + 12;
  s.advance(0.1);
  assert.ok(s.expedition('hunt'));
  const trip = s.S.expeditions[0];
  trip.left = 0.01;
  s.rand = () => 0.03; // Trigger the existing heat incident on this return.
  s.advance(0.1);
  const patients = s.S.society.people.filter((r) => r.status === 'sick');
  assert.equal(s.S.sick, 2);
  assert.equal(patients.length, 2);
  for (const r of patients) {
    assert.ok(trip.people.includes(r.id));
    assert.ok(s.S.log.some((entry) => entry.msg.includes(r.name + ' ') && entry.msg.includes('heat-sick')));
    assert.match(r.memories[0].text, /heat-sick from Long Hunt/);
  }
  const restored = clone(s);
  restored.S.acc.heal = 2;
  restored.advance(0.1);
  assert.equal(restored.S.recov, 2);
  assert.ok(patients.every((r) => !restored.society.byId.get(r.id).active));
  restored.S.acc.recov = 2;
  restored.advance(0.1);
  for (const { id } of patients) {
    const r = restored.society.byId.get(id);
    assert.ok(r.active && r.trips === 1);
    assert.match(r.memories[0].text, /Recovered/);
  }
  assert.equal(restored.S.society.illCrew.length, 0);
  console.log('Heat sickness · the two named hunters stay on leave through convalescence and return to work');
}
