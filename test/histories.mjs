// Compare the same twelve BHWE rosters with different starts. No meetings,
// outcomes, relationships or leaders are supplied by this harness.
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';

const seeds = Array.from({ length: 12 }, (_, i) => (i + 1) * 421 + 17);
const rows = {};
for (const treatment of ['Steady', 'Night work', 'Low reserve', 'Protected night work']) {
  const hosts = new Set();
  const totals = { supper: 0, dance: 0, sewing: 0, vigil: 0, walkout: 0, table: 0 };
  for (const seed of seeds) {
    const s = new Sim(null, seed);
    const c = s.S.society;
    if (treatment === 'Night work' || treatment === 'Protected night work') s.setPolicy('nightshift', true);
    for (let hour = 0; hour < 72; hour++) {
      if (treatment === 'Low reserve') s.S.res.water = 50;
      if (treatment === 'Protected night work' && hour === 25) assert.ok(s.society.compact.act('rest'));
      s.advance(1);
      if (c.meeting) hosts.add(s.society.byId.get(c.meeting.lead).name);
      assert.equal(c.people.length, s.S.adults);
      assert.equal(c.people.filter((r) => r.active).length, s.S.able);
    }
    for (const key of ['supper', 'dance', 'sewing', 'vigil']) if (c.customs[key]) totals[key]++;
    if (c.people.some((r) => r.assemblies)) totals.walkout++;
    if (c.table) totals.table++;
  }
  rows[treatment] = { ...totals, hosts: hosts.size };
}
console.log('Controlled first 72 hours. Counts are settlements out of 12, except hosts (distinct names).');
console.table(rows);
assert.ok(rows.Steady.dance && rows.Steady.supper && rows.Steady.hosts > 1);
assert.equal(rows.Steady.table, 0);
assert.ok(rows['Low reserve'].vigil > rows.Steady.vigil);
assert.ok(rows['Night work'].walkout > rows['Protected night work'].walkout);
assert.ok(rows['Night work'].table > rows['Protected night work'].table);
