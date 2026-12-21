import test from 'node:test'
import assert from 'node:assert/strict'
import {Crossing} from '../crossing/game.js'
import {structure} from '../crossing/projects.js'
import {intakeState,processFacilities,processLabel,recipes} from '../crossing/facilities.js'
import {buffer,remaining,pickUp,beginHarvest,hasRoom,stow} from '../crossing/fields.js'
import {deposit} from '../crossing/fieldSheets.js'
import {works,partsSupply,partsTarget} from '../crossing/industry.js'
import {valve} from '../crossing/supply.js'

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b)
const load=c=>new Crossing(JSON.parse(c.serialize()))
const panel=(c,id,tab='Shift')=>deposit({c,S:c.S,page:{tab}},c.byId(id))
function facility(c,type,id=21){
  const b=structure(type,id)
  c.S.buildings.push(b);c.index()
  return b
}
function until(c,predicate,hours=48){
  for(let i=0;i<hours*4&&!predicate();i++)c.step()
  assert(predicate(),'Condition not reached by day '+c.S.day+' at '+c.S.hour)
}

for(const [id,type,title] of [[54,'foundry','Iron Foundry'],[53,'mine','Pithead'],[57,'salvage','Reclamation Workshop']]){
  test(title+' gates processing only. The raw pile survives saving, then drains via the starter Hauler',()=>{
    const c=new Crossing(),f=c.byId(id),raw=f.kind,initial=remaining(c.S,f)
    c.slots(id,5);c.postFrame(0,id)
    c.advance(6)
    assert(f.bay>0)
    assert.match(panel(c,id),new RegExp('Needs '+title))
    assert.doesNotMatch(panel(c,id),/Stores full|Storage full|per hand/)
    c.advance(16)
    close(f.bay,buffer(f))
    close(initial-remaining(c.S,f),f.bay)
    assert.equal(f.delivered,0)
    assert.match(panel(c,id),/stockpile full/)
    assert.match(panel(c,id,'Freight'),new RegExp('Needs '+title))
    c.slots(id,0);c.postFrame(0,null)
    const d=load(c),site=d.byId(id),b=facility(d,type),driver=d.S.clickers[1]
    if(type==='mine')b.fieldId=id
    d.slots(21,0)
    driver.parked=true
    assert.match(panel(d,id),/No transport/)
    driver.parked=false
    until(d,()=>driver.pack?.site===id)
    assert.equal(driver.pack.raw,raw)
    assert.equal(driver.pack.to,21)
    close(site.bay+driver.pack.n,buffer(f))
    close(hasRoom(d,site),0)
    assert.match(intakeState(d,id,raw).label,/reserved/)
    assert.match(panel(d,id,'Freight'),/in transit/)
    driver.parked=true
    assert.match(panel(d,id,'Freight'),/Clicker 2 · Parked/)
    assert.match(processLabel(d,b),/Clicker 2 · Parked/)
    driver.parked=false
    assert.match(d.remove(21),/freight/)
    const e=load(d),plant=e.byId(21)
    until(e,()=>plant.inBay?.[raw]>0)
    close(e.byId(id).bay+plant.inBay[raw],buffer(f))
    assert.match(intakeState(e,id,raw).label,/intake full/)
    assert.match(processLabel(e,plant),/No shift assigned/)
    assert.match(panel(e,id),/No shift assigned/)
  })
}

for(const type of ['foundry','salvage']){
  test(type+' has a half-rate shift during delivery and reports an isolated valve immediately',()=>{
    const c=new Crossing(),b=facility(c,type),r=recipes[type]
    c.slots(21,2)
    b.inBay={[r.raw]:15};b.outBay=9;b.operators=2
    const p=c.S.people.find(a=>a.post===21)
    pickUp(c,p,b)
    assert.equal(p.pack.n,9)
    b.operators=1
    processFacilities(c,1)
    close(b.throughput,r.rate/2)
    close(b.outBay,r.rate/2)
    close(b.inBay[r.raw],15-r.rate/2/r.yield)
    assert.equal(valve(c,21),'')
    assert.equal(processLabel(c,b),'Valve closed')
    processFacilities(c,1)
    assert.equal(b.throughput,0)
    assert.equal(valve(c,21),'')
    b.operators=0
    assert.match(processLabel(c,b),/delivering/)
  })
}
test('The last coal load has a Pithead operator even after the miners leave',()=>{
  const c=new Crossing(),s=c.S,b=facility(c,'mine',20)
  b.fieldId=53;s.stocks.coal=1;c.slots(20,3)
  until(c,()=>b.delivered>0)
  close(c.byId(53).delivered,1)
  close(b.delivered,1)
  assert.equal(b.slots,1)
})
test('Auto-forging accounts for pending parts, obeys pause on reload and records actual consumption',()=>{
  const c=new Crossing()
  c.advance(72)
  close(partsSupply(c),partsTarget)
  close(c.S.res.metal,34)
  const d=new Crossing()
  d.byId(3).forgePaused=true
  const e=load(d)
  e.advance(6);close(e.S.res.metal,40)
  e.byId(3).forgePaused=false
  e.advance(4)
  const used=k=>e.S.stockReadings.reduce((n,r)=>n+(r.use?.[k]?.['Workshop 3']||0),0)
  assert(used('metal')>0)
  close(40-e.S.res.metal,used('metal'))
  close(used('wood'),used('metal')/2)
})
test('Night extraction burns coal then timber. Standby, parking and dry tanks preserve cargo and condition',()=>{
  for(const [rig,id] of [['master',54],['harvesting',55],['excavation',53],['hauling',54]]){
    const c=new Crossing(),s=c.S,f=c.byId(id),a=s.clickers[0]
    s.hour=23;s.clickers[1].parked=true
    if(rig==='master')c.postFrame(0,id)
    else if(rig==='hauling'){
      a.rig=rig;f.bay=20;facility(c,'foundry')
    }else{
      const b=rig==='harvesting'?c.byId(13):facility(c,'mine',20)
      b.fieldId=id;a.target=b.id;a.rig=rig
    }
    a.task='face'+id
    const before=s.res.coal
    works(c,.25)
    assert(a.acting&&a.cond<100&&s.res.coal<before,rig)
    if(rig==='hauling')assert.equal(a.pack.n,20)
    else assert(f.bay>0)
    c.grant('coal',-s.res.coal)
    const wood=s.res.wood
    works(c,.25)
    assert(s.res.wood<wood)
    a.parked=true
    const state=[a.cond,s.res.wood,f.bay,a.pack?.n]
    works(c,.25)
    assert.deepEqual([a.cond,s.res.wood,f.bay,a.pack?.n],state)
    a.parked=false;c.grant('wood',-s.res.wood)
    works(c,.25)
    assert.equal(a.note,'Out of fuel')
    close(a.cond,state[0])
    c.grant('coal',5)
    works(c,.25)
    assert(a.cond<state[0])
  }
})
test('A full pile stops the posted Master without fuel or wear, then resumes after collection',()=>{
  const c=new Crossing(),f=c.byId(54),r=c.S.clickers[0]
  c.postFrame(0,54);r.task='face54';f.bay=buffer(f)
  works(c,.25)
  close(r.cond,100)
  const b=facility(c,'foundry')
  beginHarvest(c)
  stow(c,c.S.clickers[1],f,'metal',recipes[b.type].size)
  works(c,.25)
  assert(f.extracted>0&&r.cond<100)
})
test('Three free builders finish early shelter in one day with the Master posted',()=>{
  const c=new Crossing()
  c.slots(54,6);c.postFrame(0,54)
  assert.equal(c.S.spare,3)
  assert.equal(c.build('frontier',11),'')
  until(c,()=>c.byId(11).progress==null,24)
  assert.equal(c.S.beds,24)
  assert.equal(c.S.clickers[0].fieldId,54)
})
test('A lone miner starts the pile by hand without a Clicker, then carries ore to a real intake',()=>{
  const c=new Crossing(),f=c.byId(54)
  for(const r of c.S.clickers)r.parked=true
  c.slots(54,1)
  until(c,()=>f.bay>4,12)
  assert.equal(f.delivered,0)
  const b=facility(c,'foundry')
  c.slots(21,0)
  until(c,()=>c.S.people.some(p=>p.pack?.site===54),12)
  assert(c.S.people.find(p=>p.pack?.site===54).pack.to===21)
  until(c,()=>f.delivered>0,12)
  close(b.inBay.metal,f.delivered)
  close(f.bay+f.delivered+c.S.stocks.metal,386)
})

test('A full parts bin cannot strand recovered iron, and a blocked output names the finished resource',()=>{
  const c=new Crossing(),b=facility(c,'salvage')
  c.slots(21,2)
  const worker=c.S.people.find(p=>p.post===21)
  b.spares=2;b.outBay=recipes.salvage.cap
  c.grant('parts',c.cap('parts'))
  assert.equal(processLabel(c,b),'Iron output bay full')
  pickUp(c,worker,b)
  assert.equal(worker.pack.key,'metal')
  close(worker.pack.n+b.outBay,recipes.salvage.cap)
  close(b.spares,2)
  c.grant('metal',c.cap('metal'))
  assert.match(panel(c,57,'Freight'),/Iron bins full/)
})

test('Releasing a crew while paused removes the live work claim while preserving the previous tick',()=>{
  const c=new Crossing(),f=c.byId(54)
  c.slots(54,2)
  until(c,()=>f.extracted>0)
  c.slots(54,0)
  assert.match(panel(c,54),/No extraction crew/)
  assert.match(panel(c,54),/gathered in the last 15 min/)
  const b=facility(c,'foundry')
  b.inBay={metal:12}
  b.operators=2
  c.slots(21,1)
  assert.match(processLabel(c,b),/up to 3\/h/)
  c.slots(21,0)
  assert.equal(processLabel(c,b),'No shift assigned')
})
