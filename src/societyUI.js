import { customs } from './society.js';
import { demands } from './compact.js';

const section = (text) => `<div class="sec">${text}</div>`;
const desc = (text) => `<p class="desc">${text}</p>`;
const button = (label, action, style = '') => `<button class="btn ${style}" data-a="${action}">${label}</button>`;
const timeline = (entries) =>
  entries.map((e) => `<div class="lg"><i>Day ${e.day}</i><span>${e.text}</span></div>`).join('');
const tabs = (i) =>
  ['Life', 'Agreements', 'Journal', 'Residents']
    .map((name, j) => `<button class="${i === j ? 'on' : ''}" data-a="open:society:${j}">${name}</button>`)
    .join('');
const person = (r, note) =>
  !r
    ? ''
    : `<button class="rowl citizen" data-a="open:resident:${r.index}"><span class="nm"><b>${r.name} · ${r.role}</b><small>${note || r.observedNote}</small></span>›</button>`;
const due = (t) => {
  const minutes = Math.floor(t * 60 + 1e-6);
  return (
    'Day ' +
    (Math.floor(minutes / 1440) + 1) +
    ' at ' +
    String(Math.floor(minutes / 60) % 24).padStart(2, '0') +
    ':' +
    String(minutes % 60).padStart(2, '0')
  );
};

export function headline(sim) {
  const c = sim.S.society,
    m = c.meeting;
  if (m) return m.name + ' · ' + m.seats.filter((a) => a.hours > 0).length + '/' + m.seats.length + ' here';
  if (c.promise) return 'Pledge due in ' + Math.ceil(c.promise.due - sim.S.time) + 'h';
  if (c.issue && sim.society.compact.trouble() === c.issue) return demands[c.issue].title;
  return c.table ? 'Common Table' : '';
}

export function entry(sim) {
  return `<button class="rowl citizen life-link" data-a="open:society"><span class="nm"><b>Valley life</b><small>${headline(sim) || 'Residents, traditions and agreements'}</small></span>›</button>`;
}

const shiftHours = (start) => (start === 0 ? '00:00–02:00' : '12:00–14:00');

function agreements(sim, confirm) {
  const c = sim.S.society,
    p = c.promise,
    t = c.table,
    life = sim.society;
  let h = section('Your word · ' + c.kept + ' kept · ' + c.broken + ' broken');
  if (p) {
    h +=
      desc(demands[p.issue].request) +
      `<b>${Math.min(6, p.held).toFixed(1)} / 6 consecutive hours</b>` +
      (p.shift == null ? '' : desc((life.compact.coveredShift() ? 'Covered ' : 'Must cover ') + shiftHours(p.shift))) +
      desc('Due ' + due(p.due) + ' · ' + p.witnesses.length + ' witnesses');
  } else if (c.issue && life.compact.trouble() === c.issue) {
    h +=
      '<b>' +
      demands[c.issue].title +
      '</b>' +
      desc(demands[c.issue].request) +
      desc(
        'Hold for at least six consecutive hours within two days. ' +
          (demands[c.issue].shift == null ? '' : 'Include the full ' + shiftHours(demands[c.issue].shift) + ' period. ') +
          'Crews will suspend walkouts over this issue while they wait.',
      ) +
      (life.compact.canPromise()
        ? button('Give your word', 'soc:promise', 'pri')
        : desc('After the breach, witnesses will hear another promise on ' + due(c.retryAt) + '.'));
  } else h += desc('No outstanding demands. Neighbours meet at dawn to compare working conditions and supplies.');
  if (t) {
    h +=
      section('Common Table · ' + (t.recognized ? 'recognized' : 'independent')) +
      person(life.byId.get(t.lead), 'Founded on day ' + t.founded + ' over ' + demands[t.origin].title.toLowerCase()) +
      desc(t.members.length + ' members · ' + t.food.toFixed(1) + ' sealed · ' + t.served.toFixed(1) + ' released') +
      desc(
        (t.limit ? 'The speaker aims to hold ' + t.limit + ' rations. ' : '') +
          (t.members.length >= Math.max(8, sim.S.adults * 0.35)
            ? 'Enough members support walkouts until noon.'
            : 'Walkouts end at 11.'),
      ) +
      desc(
        'Members set aside surplus above two days of food. They cover missed meals. Recognition keeps the Table in office and opens its stores to joint relief.',
      );
    h += '<div class="btns">';
    if (!t.recognized) h += button(t.seized ? 'Recognize & repay 8 food' : 'Recognize', 'soc:recognize');
    if (t.food >= 1 && !t.seized) {
      if (t.recognized) h += button('Joint relief', 'soc:share');
      h += button(confirm === 'seize' ? 'Confirm seizure' : 'Seize stores', 'soc:seize', 'red');
    }
    h += '</div>';
    if (confirm === 'seize')
      h += desc('Take all that fits. Members will resist and demand repayment. Recognition ends.');
    if (!t.recognized) h += desc('Five quiet mornings without a pledge let members return their jars and disband.');
  }
  h += section('Standing laws');
  h +=
    desc(
      'Outdoor crews rest from 12:00 to 14:00, or 00:00 to 02:00 on night shifts. This cuts exposure and costs two hours of human output.',
    ) + button(c.rest ? 'Repeal Noon Charter' : 'Adopt Noon Charter', 'soc:rest', c.rest ? '' : 'pri');
  h +=
    section('Heartwell access') +
    desc(
      'Public rites allow volunteer repairs using parts. Closing the apron ends the vigils and costs believers’ trust.',
    ) +
    button(c.quiet ? 'Restore public rites' : 'Restrict public rites', 'soc:rites');
  return h;
}

function live(sim) {
  const c = sim.S.society,
    life = sim.society,
    m = c.meeting;
  let h = '';
  if (m) {
    const lead = life.byId.get(m.lead),
      b = sim.byId(m.place);
    h += `<div class="gather"><b>${m.name}</b>${desc(m.reason)}${button('Watch', 'watch', 'pri')}
      <small>${b ? sim.bname(b) : 'Plaza'} · until ${due(m.end).split(' at ')[1]}</small></div>`;
    h += person(
      lead,
      'Organizer · ' + m.seats.filter((a) => a.hours > 0).length + ' of ' + m.seats.length + ' arrived',
    );
  } else
    h +=
      section('Around the valley') +
      desc(
        'Follow neighbours after 18:30. A good pantry brings supper to the market. A second comfortable day can bring music.',
      );
  if (c.issue || c.promise || c.table)
    h += button(
      'Agreements · ' + (c.promise ? 'Pledge in progress' : c.issue ? demands[c.issue].title : 'Common Table'),
      'open:society:1',
    );
  if (m) {
    h += section('Taking part');
    for (const a of m.seats)
      if (a.id !== m.lead) h += person(life.byId.get(a.id), a.hours > 0 ? 'At the gathering' : 'On the way');
  }
  for (const session of life.sessions)
    if (session.id !== 'public') {
      h += `<div class="rowl" data-a="focusb:${session.buildingId}"><div class="nm"><b>${session.label} · ${session.count}</b><small>${session.names.join(', ')}</small></div>›</div>`;
    }
  h += section('Latest entries') + (timeline(c.history.slice(0, 3)) || desc('The first page is still blank.'));
  return h;
}

export function societyPanel(sim, index = 0, confirm) {
  const c = sim.S.society;
  let h = '';
  if (index === 1) h = agreements(sim, confirm);
  else if (index === 2) {
    h = section('Traditions');
    for (const [key, k] of Object.entries(c.customs))
      h +=
        '<b>' +
        customs[key] +
        ' · ' +
        k.count +
        '</b>' +
        desc('First led by ' + k.founder + ' on day ' + (k.first + 1) + ' · last held on day ' + (k.last + 1));
    if (!Object.keys(c.customs).length) h += desc('First gatherings and their founders will be remembered here.');
    if (c.people.some((r) => r.belief))
      h +=
        section('Water vows') +
        desc(
          'Keepers tend the machinery. Those of the Open Cup comfort the grieving and carry spare water to sickbeds. Both gather for the Second Shadow.',
        );
    h += section('Valley Journal') + timeline(c.history);
  } else if (index === 3) {
    const order = c.people.slice().sort((a, b) => b.reputation - a.reputation || a.name.localeCompare(b.name));
    h += section('Neighbours · ' + order.length + ' adults');
    for (const r of order)
      h += person(
        r,
        c.table?.lead === r.id
          ? 'Speaker of the Common Table'
          : r.led
            ? 'Led ' + r.led + ' gatherings · ' + r.observedNote
            : '',
      );
  } else h = live(sim);
  return { title: 'Valley life', tabs: tabs(index), body: h };
}

export function portrait(sim, index) {
  const life = sim.society,
    c = life.state,
    r = c.people.find((a) => a.index === index);
  if (!r) return societyPanel(sim, 3);
  const home = sim.byId(r.homeId),
    work = sim.byId(r.workId);
  let h = section(r.role + ' · since day ' + r.since) + '<b>' + r.observedNote + '</b>';
  if (c.table?.members.includes(r.id))
    h += desc(c.table.lead === r.id ? 'Speaks for the Common Table' : 'Member of the Common Table');
  if (r.loss) h += desc('Remembers ' + r.loss);
  if (r.belief)
    h += desc(
      r.belief === 'Keepers' ? 'Keeper · tends the Heartwell at dusk' : 'Open Cup · comforts neighbours at vigils',
    );
  if (r.trips) h += desc('Expeditions completed · ' + r.trips);
  if (r.led) h += desc('Led ' + r.led + ' gatherings · attended ' + r.gatherings);
  if (r.trust || r.broken)
    h += desc(
      (r.trust < 0 ? 'Wary of your word' : r.trust > 0 ? 'Trusts your word' : 'Watching your decisions') +
        (r.broken ? ' · witnessed ' + r.broken + ' broken pledges' : ''),
    );
  h += '<div class="btns">';
  if (r.active) h += button('Follow', 'follow:' + index, 'pri');
  if (r.sessionId === 'public') h += button('Watch', 'watch', 'pri');
  if (home && home.type !== 'heartwell') h += button('Home', 'focusb:' + home.id);
  if (work) h += button('Work', 'focusb:' + work.id);
  h += '</div>';
  if (home && home.type !== 'heartwell') {
    const mates = c.people.filter((a) => a.homeId === home.id && a.id !== r.id);
    if (mates.length) h += section('Household') + mates.map((a) => person(a)).join('');
  }
  const ties = Object.keys(r.bonds).sort((a, b) => r.bonds[b] - r.bonds[a]);
  if (ties.length)
    h +=
      section('Connections') +
      ties
        .slice(0, 4)
        .map((id) => person(life.byId.get(id), r.bonds[id] >= 3 ? 'Close friend' : 'Met at a gathering'))
        .join('');
  h += section('Memories') + (timeline(r.memories) || desc('No recorded milestones yet.'));
  return { title: r.name, tabs: tabs(3), body: h };
}
