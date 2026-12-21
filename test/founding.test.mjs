import test from 'node:test'
import assert from 'node:assert/strict'
import {Crossing} from '../crossing/game.js'
import {plots,outerLots,openPlot,route,move,streetPlan,junction,junctions,roadDistance,range} from '../crossing/land.js'
import {remaining,faceActivity} from '../crossing/fields.js'
import {intakeState} from '../crossing/facilities.js'
import {horizon,foundingTasks} from '../crossing/founding.js'
import {outlook} from '../crossing/adviser.js'
import {project} from '../crossing/forecast.js'

const ok=issue=>assert.equal(issue,'')
const reload=c=>new Crossing(JSON.parse(c.serialize()))
function checkBins(c){
  for(const [key,n] of Object.entries(c.S.res)){
    assert.ok(Number.isFinite(n)&&n>=0,key+' invalid stock')
    assert.ok(Math.abs(c.stores.reduce((sum,b)=>sum+(b.bins[key]||0),0)-n)<1e-5,key+' bin discrepancy')
  }
}

test('Founding is chosen by new game. Established saves retain buildings, cargo and addresses',()=>{
  const old=new Crossing(),c=Crossing.found()
  assert.equal(c.S.beds,20)
  assert.equal(c.S.people.length,24)
  assert.deepEqual(new Set(c.S.buildings.map(b=>b.type)),new Set(['workshop','heartwell','frontier']))
  assert.equal(c.byId(3).forgePaused,true)
  assert.ok(outerLots.length>120)
  for(const id of outerLots){
    assert.ok(openPlot(c.S,plots[id]))
    assert.ok(!openPlot(old.S,plots[id]))
    assert.ok(plots.every(p=>p.id===id||range(plots[id],p)>10))
  }
  assert.equal(old.byId(7).type,'warehouse')
  assert.equal(old.byId(13).inBay.wood,12)
  assert.equal(reload(old).byId(56).kind,'herd')
  assert.equal(c.byId(56),undefined)
  assert.equal(c.byId(127).kind,'herd')
  assert.ok(plots[127].r>120)
  checkBins(c)
})

test('Only completed road sections consume travel time at half rate and routes survive a reload',()=>{
  let c=Crossing.found()
  const a=junction(0),b=junction(96),plan=streetPlan(c.S,0,96)
  const regular=route(a,b,0,c.S)
  assert.ok(!regular.some(x=>x.road))
  const before=c.S.res.wood
  ok(c.street(0,96))
  assert.equal(c.S.res.wood,before-plan.cost.wood)
  assert.match(c.street(48,96),/already/)
  c.cancel(c.S.jobs[0].uid)
  assert.equal(c.S.res.wood,before)
  ok(c.street(0,96))
  c=reload(c)
  assert.ok(!route(a,b,0,c.S).some(x=>x.road))
  c.advance(10)
  assert.equal(c.S.jobs.length,0)
  assert.deepEqual(Object.keys(c.S.streets),plan.edges)
  assert.match(c.street(96,0),/Already/)
  const slow={...a,path:regular},fast={...a,path:route(a,b,0,reload(c).S)}
  move(slow,14,c.S);move(fast,14,c.S)
  assert.ok(slow.path.length)
  assert.equal(fast.path.length,0)
  assert.ok(streetPlan(c.S,0,junctions.at(-1)).length>80)
  assert.ok(roadDistance(0,127,c.S)>100)
  checkBins(c)
})

test('Repair, crops, cooking, industry, shelter, ore, coal and research can coexist through the first heat',()=>{
  let c=Crossing.found()
  assert.equal(outlook(c).act,'well')
  ok(c.repair('turA'))
  ok(c.build('lumber',13,55))
  ok(c.build('mine',19,53))
  ok(c.build('kitchen',7))
  ok(c.build('farm',6))
  ok(c.study('irrigation'))
  ok(c.build('frontier',11))
  ok(c.build('foundry',21))
  ok(c.slots(54,2))
  assert.equal(c.S.res.metal,6)
  for(let i=0;i<8;i++){
    c.advance(24)
    if(i===1)c=reload(c)
    assert.equal(c.S.day,i+2)
    assert.ok(c.S.res.water>0&&c.S.res.food>0&&c.S.res.coal>0)
    checkBins(c)
  }
  assert.ok(c.S.tech.irrigation)
  assert.equal(c.S.unhoused,0)
  assert.equal(c.S.jobs.length,0)
  for(const id of [7,13,19,21,53,54,55])assert.ok(c.byId(id).delivered>0,'undelivered at '+id)
  assert.ok(c.S.res.metal>14)
  const before=c.serialize()
  assert.ok(project(c).hours>0)
  assert.equal(c.serialize(),before)
})

test('Fresh outdoor hunt crosses a night, reloads, cooks and returns meals to a real bin',()=>{
  let c=Crossing.found()
  ok(c.repair('turA'))
  ok(c.build('hunter',249,127))
  c.advance(26)
  assert.ok(c.S.people.some(p=>p.huntId===127&&p.track>0))
  assert.equal(c.byId(127).delivered,0)
  c=reload(c)
  c.advance(41)
  assert.ok(c.byId(249).cooked>0)
  assert.ok(c.byId(127).delivered>0)
  assert.ok(c.S.res.food>144-67)
  checkBins(c)
})

test('First kits are refundable, reclamation remains affordable after a real iron spend',()=>{
  const c=Crossing.found()
  ok(c.build('lumber',13,55))
  assert.equal(c.buildCost('lumber').wood,26)
  c.cancel(c.S.jobs[0].uid)
  assert.deepEqual(c.buildCost('lumber'),{})
  ok(c.repair('turA'));ok(c.study('irrigation'))
  ok(c.build('farm',6));ok(c.build('kitchen',7));ok(c.build('watertower',10))
  assert.equal(c.S.res.metal,5)
  assert.equal(c.shortage(c.buildCost('salvage')),'')
  ok(c.slots(57,2))
  ok(c.build('salvage',23))
  c.advance(72)
  assert.ok(c.byId(57).delivered>0&&c.byId(23).delivered>0)
  assert.ok(c.S.res.metal>5)
  checkBins(c)
})

test('Unprocessed ore stays raw. Opening supply at another seam does not deduct from the local face',()=>{
  const c=Crossing.found()
  ok(c.repair('turA'));ok(c.slots(54,6));ok(c.slots(123,3))
  const old=c.S.stocks.coal
  c.advance(46)
  assert.equal(c.S.stocks.coal,old)
  assert.ok(remaining(c.S,c.byId(123))<plots[123].limit)
  assert.equal(c.S.res.metal,40)
  assert.match(faceActivity(c,c.byId(54)),/stockpile full/)
  assert.match(intakeState(c,54,'metal').label,/Iron Foundry/)
  assert.ok(horizon(c.S,'food'))
  assert.equal(horizon(c.S,'metal'),'')
  assert.ok(foundingTasks(c).some(t=>t.act==='plan:foundry'))
  checkBins(c)
})

test('No research soft lock at the Workshop and no automatic spending below the reserve',()=>{
  const c=Crossing.found()
  ok(c.repair('turA'));ok(c.build('farm',6));ok(c.build('watertower',10))
  ok(c.study('irrigation'));ok(c.slots(3,0))
  c.advance(15)
  assert.ok(foundingTasks(c).some(t=>t.title==='Research interrupted'))
  ok(c.slots(3,3));ok(c.forging(3,true));c.advance(65)
  assert.ok(c.S.tech.irrigation)
  assert.equal(c.S.res.metal,7)
  checkBins(c)
})
