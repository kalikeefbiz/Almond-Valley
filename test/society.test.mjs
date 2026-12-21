import assert from 'node:assert/strict'
import test from 'node:test'
import {Crossing} from '../crossing/game.js'
import {play} from './crossing-run.mjs'
import {range} from '../crossing/land.js'
import {consume} from '../crossing/industry.js'
import {shiftCrew} from '../crossing/compact.js'

const resume=c=>new Crossing(JSON.parse(c.serialize()))
const total=c=>c.S.res.food+(c.S.society.table?.food||0)+c.S.society.unclaimed
const bins=c=>c.stores.reduce((sum,b)=>sum+b.bins.food,0)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
function runTo(c,day,hour){
  const t=(day-1)*24+hour
  while(c.S.time<t&&!c.S.lost){
    if(c.S.incident)assert.equal(c.resolve(c.S.incident==='exhausted'?2:0),'')
    c.step()
  }
  assert.equal(c.S.time,t)
}
function longShift(day=2,hour=7){
  const c=new Crossing()
  c.repair('turA');c.build('farm',6);c.build('frontier',11)
  // Supply these labor disputes independently of the new kitchen shift.
  c.grant('food',120)
  c.policy('long',true)
  runTo(c,day,hour)
  return c
}

test('Devotion grows out of real exposure. Only those who reached the apron keep a watch',()=>{
  const c=play(5),s=c.S,q=s.society
  runTo(c,6,18.5)
  const m=q.meeting
  assert.equal(m.kind,'vigil')
  assert(m.seats.every(a=>c.person(a.id).hardship>=2&&c.person(a.id).belief))
  assert(m.seats.some(a=>c.person(a.id).path.length))
  assert(c.engine.sessions.some(g=>g.kind==='vigil'&&g.count===m.seats.length))
  runTo(c,6,21.75)
  const present=m.seats.filter(a=>a.hours>=.5)
  assert(present.length>=3&&present.every(a=>range(c.person(a.id),a)<.3))
  const copy=resume(c)
  for(const sim of [copy,c])runTo(sim,6,23)
  assert.deepEqual(copy.S.society,q)
  assert.deepEqual(copy.S.people,s.people)
  assert.equal(q.customs.vigil.guests,present.length)
  assert.equal(c.person(m.lead).rites,1)
  assert(!s.people.some(p=>p.ceremony))
})

test('Prosperity creates a circle, an actual supper bill, a new friendship network and permanent shade',()=>{
  const c=play(4,false,false,{housingFirst:true}),q=c.S.society
  runTo(c,5,21)
  const m=q.meeting
  assert.equal(m.kind,'dance')
  assert.equal(new Set(m.seats.map(p=>p.x+','+p.z)).size,m.seats.length)
  runTo(c,5,22.5)
  assert.equal(q.customs.dance.first,5)
  const leader=c.person(m.lead)
  assert(leader.led&&Object.keys(leader.bonds).length>=3)
  // Hold a surplus through the next cool evenings, with room for guests.
  const d=resume(c)
  d.grant('food',180);d.grant('water',120)
  d.policy('gates',true)
  for(let day=6;day<=24;day++){
    runTo(d,day,22.25)
    if(d.S.society.meeting?.kind==='supper')break
  }
  assert.equal(d.S.society.meeting?.kind,'supper')
  const food=d.S.res.food
  d.step()
  near(food-d.S.res.food,Math.ceil(d.S.society.customs.supper.guests/2)+d.S.people.length/96)
  near(bins(d),d.S.res.food)
  const mature=resume(d)
  mature.grant('wood',200)
  for(let day=mature.S.day+1;day<=36&&!mature.S.society.customs.sewing;day++){
    mature.grant('food',40);mature.grant('water',40)
    runTo(mature,day,23)
  }
  const home=mature.S.buildings.find(b=>b.suncloth)
  assert(home&&mature.S.society.customs.sewing)
  assert.deepEqual(resume(mature).byId(home.id).suncloth,home.suncloth)
  assert(!mature.S.society.table)
})

test('Tools Down leaves the actual job vacant. A single independent Table needs a repeat organizer',()=>{
  const c=longShift(3,7),s=c.S,q=s.society
  assert.equal(q.meeting.kind,'assembly')
  assert(!q.table)
  const lead=c.person(q.meeting.lead)
  assert(q.meeting.seats.every(a=>{
    const p=c.person(a.id)
    return p.ceremony==='assembly'&&!p.task&&p.dig==null&&!p.pack&&shiftCrew(c,p)
  }))
  const jobs=q.meeting.seats.map(a=>c.person(a.id).post)
  runTo(c,3,10.5)
  assert.deepEqual(q.meeting.seats.map(a=>c.person(a.id).post),jobs)
  assert(q.meeting.seats.every(a=>c.person(a.id).activity!=='working'))
  runTo(c,3,11)
  assert(!q.table&&lead.assemblies===1)
  runTo(c,4,11)
  assert.equal(q.table.lead,lead.id)
  assert.equal(q.table.origin,'hours')
  assert.equal(q.table.members.length,5)
  assert.equal(q.table.food,0)
  runTo(c,6,9)
  const t=q.table
  assert(t.members.length>5&&t.collected===t.food&&t.food>0)
  near(bins(c),s.res.food)
  runTo(c,7,12)
  assert.equal(q.table,t)
  assert.equal(t.founded,4)
  assert(t.broad)
})

test('Recognizing, confiscating and using the pantry conserve food and change public trust',()=>{
  const c=longShift(6,9),d=resume(c),s=c.S,q=s.society
  const stock=total(c),leader=c.person(q.table.lead)
  assert(c.community('share'))
  assert.equal(c.community('recognize'),'')
  assert.equal(c.community('share'),'')
  near(total(c),stock);near(bins(c),s.res.food)
  assert(q.table.served>0&&!q.table.food)
  assert.equal(d.community('seize'),'')
  near(total(d),stock)
  assert(d.person(leader.id).trust<leader.trust)
  runTo(d,7,6)
  assert.equal(d.S.society.issue,'custody')
  const before=total(d)
  assert.equal(d.community('recognize'),'')
  near(total(d),before)
  assert.equal(d.S.society.table.food,8)
  assert(!d.S.society.table.seized)
})

test('A controlled shortage draws only the missed fraction of a meal from actual jars',()=>{
  const c=longShift(6,9),s=c.S,t=s.society.table
  const need=s.people.length*1.12/96
  c.flow('food',need/2-s.res.food)
  const before=total(c)
  near(consume(c,.25).meal,1)
  near(before-total(c),need)
  near(t.served,need/2)
  near(t.collected,t.food+t.served)
  near(0,bins(c))
})

test('A signed promise requires six continuous hours and the whole protected noon window',()=>{
  const c=longShift(),q=c.S.society
  assert.equal(c.community('promise'),'')
  const d=resume(c)
  c.community('rest')
  runTo(c,2,13.5)
  assert(q.promise&&q.promise.held>6)
  const resting=c.S.people.filter(p=>p.note.startsWith('Noon Charter'))
  assert(resting.length>=5&&resting.every(p=>p.activity==='sheltering'&&!p.task&&p.dig==null))
  const copy=resume(c)
  runTo(c,2,14);runTo(copy,2,14)
  assert.equal(q.kept,1)
  assert.equal(q.promise,null)
  assert.deepEqual(copy.S.society,q)
  assert.deepEqual(copy.S.res,c.S.res)
  runTo(d,4,7)
  const broken=d.S.society
  assert.equal(broken.broken,1)
  assert(!broken.promise&&!d.society.compact.canPromise())
  const witness=resting[0]
  assert(d.person(witness.id).broken&&c.person(witness.id).kept)
  assert(c.person(witness.id).trust>d.person(witness.id).trust)
  assert.equal(resume(d).person(witness.id).lastPledge.day,4)
  assert(!broken.table)
})

test('Prevention and reconciliation leave room for a valley without independent authority',()=>{
  const c=longShift()
  c.policy('long',false)
  runTo(c,8,12)
  assert(!c.S.society.table&&!c.S.society.issue)
  assert(!c.S.people.some(p=>p.assemblies))
  const d=longShift(6,9)
  d.policy('long',false);d.policy('rest',true)
  runTo(d,12,12)
  assert(!d.S.society.table)
  near(d.S.res.food,bins(d))
  assert(d.S.society.history.some(e=>e.text.includes('stood down')))
})

test('Continuity keeps a speaker, the petition, vows, bonds and actual stores across a reload and succession',()=>{
  const c=longShift(6,9),q=c.S.society
  assert.equal(c.community('promise'),'')
  const d=resume(c)
  for(const g of [c,d])runTo(g,7,8)
  assert.deepEqual(c.S.society,d.S.society)
  assert.deepEqual(c.S.people,d.S.people)
  assert.deepEqual(c.S.res,d.S.res)
  const t=q.table,id=t.lead
  c.person(id).health=-2
  c.step()
  assert(!t.members.includes(id)&&t.lead!==id&&c.person(t.lead))
  assert.equal(resume(c).S.society.table.lead,t.lead)
  assert(q.losses.length&&c.S.memorial.some(p=>p.id===id))
  runTo(c,7,19)
  assert.equal(q.meeting?.kind,'memorial')
})

test('A pre-society Crossing save keeps every resident, freight assignment, resource and Clicker',()=>{
  const c=new Crossing()
  c.postFrame(0,53)
  c.advance(4)
  const saved=JSON.parse(c.serialize())
  delete saved.society
  for(const p of saved.people)for(const k of ['bonds','gatherings','reputation','hardship','led','rites','assemblies','kept','broken'])delete p[k]
  const d=new Crossing(saved)
  assert.equal(d.S.society.table,null)
  assert.deepEqual(d.S.res,c.S.res)
  assert.deepEqual(d.S.clickers,c.S.clickers)
  for(const p of d.S.people){
    const original=c.person(p.id)
    assert(p.bonds&&p.post===original.post&&p.homeId===original.homeId&&p.kin===original.kin)
  }
})

test('Paid Commons guests use separate places and never pay for the same food twice',()=>{
  const c=play(35),s=c.S
  s.tech.commons=true
  c.grant('wood',54);c.grant('parts',3);c.grant('metal',12)
  assert.equal(c.build('market',26),'')
  runTo(c,38,10)
  if(s.supper<s.time||s.supper==null)assert.equal(c.supper(),'')
  runTo(c,38,21.25)
  const m=s.society.meeting
  assert(m?.paid&&m.kind==='supper'&&m.seats.length>20)
  assert.equal(new Set(m.seats.map(a=>a.id)).size,m.seats.length)
  for(let i=0;i<m.seats.length;i++)for(const b of m.seats.slice(i+1))assert(range(m.seats[i],b)>.84)
  const present=m.seats.filter(a=>a.hours>0)
  assert(present.length>10&&present.every(a=>c.person(a.id).ate===s.supper))
  const food=s.res.food
  c.step()
  assert.equal(s.society.customs.supper.guests,present.length)
  near(food-s.res.food,s.people.length/96)
})

test('Keepers pay from parts above the repair reserve. The Open Cup has to reach a patient',()=>{
  const c=play(35),s=c.S
  runTo(c,36,22.25)
  const m=s.society.meeting
  const patient=s.people.find(p=>p.homeId!=null&&!m.seats.some(a=>a.id===p.id))
  patient.health=42;patient.sick=true;c.dirty=true
  c.grant('parts',12)
  const stock=s.res.parts
  const water=s.res.water
  const people=m.seats.map(a=>c.person(a.id))
  const keepers=people.filter(p=>p.belief==='Keepers')
  assert(keepers.length&&people.length>keepers.length)
  c.step()
  near(stock-s.res.parts,keepers.length*1.5/18)
  assert(s.res.parts>=7)
  const courier=people.find(p=>p.cup)
  assert(courier&&courier.cup.patient===patient.id&&courier.activity==='visiting')
  assert(water>s.res.water&&patient.health<43)
  const copy=resume(c)
  for(const sim of [c,copy])runTo(sim,37,2.75)
  assert(patient.health>43)
  assert(!courier.cup&&courier.bonds[patient.id])
  assert.deepEqual(copy.S.people,s.people)
  assert.deepEqual(copy.S.res,s.res)
})

test('Closing the apron disperses public worship, moves the watch home and produces an access demand',()=>{
  const c=play(5),s=c.S,q=s.society
  runTo(c,6,20)
  assert.equal(q.meeting.kind,'vigil')
  c.community('rites')
  assert(!q.meeting&&!s.people.some(p=>p.ceremony))
  runTo(c,7,5.5)
  assert(s.people.some(p=>p.praying&&p.targetId===p.homeId))
  runTo(c,7,6)
  assert.equal(q.issue,'access')
  assert.equal(c.community('rites'),'')
  assert(!q.quiet&&!q.issue)
  runTo(c,7,19)
  assert.equal(q.meeting?.kind,'vigil')
})

test('A controlled collapse of confidence can transfer power only after majority support and real relief',()=>{
  const c=longShift(9,8),s=c.S,t=s.society.table
  assert(t.members.length>s.people.length/2)
  const control=resume(c)
  c.flow('food',-s.res.food)
  for(let i=0;i<25;i++)consume(c,.25)
  assert(t.fed>s.people.length/4)
  assert(c.society.compact.alternative()&&!s.lost)
  for(const sim of [c,control]){
    sim.trust(-100)
    sim.advance(24)
    if(!sim.S.lost)sim.advance(.5)
    assert(sim.S.lost)
  }
  assert(s.removed&&s.lost.includes(c.person(t.lead).name))
  assert(!control.S.removed)
})

test('A signed reserve target stays fixed. Returning sealed food never exceeds public bin capacity',()=>{
  const c=longShift(6,9),s=c.S,t=s.society.table
  c.grant('food',c.cap('food')-s.res.food-2)
  const n=t.food,totalMeals=total(c)
  c.community('recognize');c.community('share')
  near(t.food,n-2);near(total(c),totalMeals)
  near(s.res.food,c.cap('food'));near(bins(c),s.res.food)
  c.flow('water',-s.res.water)
  c.society.compact.dawn()
  assert.equal(c.community('promise'),'')
  const p=s.society.promise
  assert.equal(p.issue,'water')
  const goal=p.goal
  c.grant('water',goal)
  c.society.compact.check(.25)
  near(p.held,.25)
  c.flow('water',-.1)
  c.society.compact.check(.25)
  assert.equal(p.held,0)
  assert.equal(resume(c).S.society.promise.goal,goal)
})

test('The Cup Line opens one actual jar per volunteer who reaches the apron',()=>{
  const c=longShift(6,18.25),s=c.S,q=s.society,t=q.table
  const stock=t.food
  // Controlled shortage, with enough in the bins to avoid automatic relief.
  c.flow('food',16-s.res.food)
  c.step()
  const m=q.meeting
  assert.equal(m.kind,'relief')
  assert(m.seats.every(a=>t.members.includes(a.id)))
  runTo(c,6,22.25)
  near(t.food,stock)
  const volunteers=m.seats.filter(a=>a.hours>=.5).length,before=bins(c)
  assert(volunteers>=3)
  c.step()
  near(t.served,volunteers)
  near(t.food,stock-volunteers)
  near(bins(c)-before,volunteers-s.people.length*1.12/96)
  assert.equal(q.customs.relief.guests,volunteers)
})

test('A walkout changes work at the actual hunting ground before its freight reaches storage',()=>{
  const walkout=longShift(3,6.75),working=resume(walkout)
  assert.equal(working.community('promise'),'')
  for(const c of [walkout,working])runTo(c,3,10.5)
  const lodge=walkout.byId(14),other=working.byId(14)
  assert.equal(lodge.assigned,other.assigned)
  assert(lodge.here<other.here&&lodge.labor<other.labor)
  assert(walkout.S.stocks.herd>working.S.stocks.herd)
  // No abstract production fine. Neither crew has delivered the difference yet.
  near(walkout.S.res.food,working.S.res.food)
})

test('The same overdrive order draws a specific objection only after a tradition is established',()=>{
  const c=play(16),s=c.S,q=s.society
  assert(q.customs.vigil.count>=2&&s.hw.cond.turB<65)
  const early=play(2)
  early.S.hw.overdrive=true
  early.S.hw.cond.turB=s.hw.cond.turB
  s.hw.overdrive=true
  runTo(c,17,6);runTo(early,3,6)
  assert.equal(q.issue,'pumps')
  assert(!early.S.society.issue)
  assert(s.people.some(p=>p.belief==='Keepers'&&p.concern==='pumps'))
  assert(s.people.every(p=>p.belief==='Keepers'||!p.concern))
  s.hw.overdrive=false
  c.step()
  assert(!q.issue)
})
