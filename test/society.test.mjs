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
  const c=play(2),q=c.S.society
  runTo(c,3,21)
  const m=q.meeting
  assert.equal(m.kind,'dance')
  assert.equal(new Set(m.seats.map(p=>p.x+','+p.z)).size,m.seats.length)
  runTo(c,3,22.5)
  assert.equal(q.customs.dance.first,3)
  const leader=c.person(m.lead)
  assert(leader.led&&Object.keys(leader.bonds).length>=3)
  const d=play(4)
  runTo(d,5,22.25)
  const food=d.S.res.food
  d.step()
  near(food-d.S.res.food,Math.ceil(d.S.society.customs.supper.guests/2)+d.S.people.length/96)
  near(bins(d),d.S.res.food)
  const mature=play(16)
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
  d.policy('long',false)
  runTo(d,11,12)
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
