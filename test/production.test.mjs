import test from 'node:test'
import assert from 'node:assert/strict'
import {Crossing} from '../crossing/game.js'

test('Game goes to the lodge, survives a reload during cooking and only feeds town after delivery',()=>{
  const c=new Crossing()
  c.repair('turA')
  c.slots(14,1)
  const p=c.S.people.find(p=>p.post===14)
  for(let i=0;i<70&&!p.pack?.cooking;i++)c.step()
  assert(p.pack.game&&p.pack.cooking)
  assert.equal(p.drop,14)
  assert.equal(p.path.length,0)
  const f=c.byId(p.pack.site),d=new Crossing(JSON.parse(c.serialize()))
  assert.equal(f.delivered,0)
  for(const sim of [c,d]){
    const cook=sim.person(p.id)
    for(let i=0;i<8&&cook.pack?.game;i++)sim.step()
    assert(cook.pack&&!cook.pack.game)
    assert(sim.byId(14).cooked>0)
    assert.equal(sim.byId(f.id).delivered,0)
    sim.advance(4)
    assert(sim.byId(f.id).delivered>0)
  }
  assert.deepEqual(c.S.res,d.S.res)
})

test('A grove stops at capacity without freight. Only Clickers can lift raw logs',async()=>{
  const {stow}=await import('../crossing/fields.js')
  const c=new Crossing(),s=c.S,f=c.byId(55),mill=c.byId(13)
  c.repair('turA');c.slots(3,0);c.fit(1,'maintenance')
  assert.equal(mill.inBay.wood,12)
  const standing=s.stocks.wood
  for(let i=0;i<280&&f.bay!==36;i++){
    c.step()
    assert(!s.people.some(p=>p.pack?.raw==='wood'))
  }
  stow(c,s.people[0],f,'wood',4)
  assert.equal(f.bay,36)
  assert(Math.abs(standing-s.stocks.wood-36)<1e-6)
  c.fit(1,'hauling')
  const r=s.clickers[1]
  for(let i=0;i<64&&!r.pack;i++)c.step()
  assert.equal(r.pack.raw,'wood')
  assert.equal(r.pack.to,13)
  assert.equal(r.bed,'logs')
  assert.equal(r.pack.n,24)
  assert.equal(c.inTransit['raw:wood:13'],24)
  const copy=new Crossing(JSON.parse(c.serialize()))
  for(const sim of [c,copy]){
    for(let i=0;i<60&&sim.S.clickers[1].pack;i++)sim.step()
    assert.equal(sim.byId(13).delivered>0,true)
    assert(sim.byId(13).inBay.wood>0)
    assert(!sim.stores.some(b=>b.yard))
  }
  assert.deepEqual(c.S.res,copy.S.res)
})

test('Only staffed facilities transform raw inputs, with bounded outputs and hand recovery',async()=>{
  const {processFacilities}=await import('../crossing/facilities.js')
  const {structure}=await import('../crossing/projects.js')
  const c=new Crossing(),s=c.S
  const b=structure('foundry',21),mill=c.byId(13)
  b.inBay={metal:5}
  s.buildings.push(b);c.index()
  s.hw.broken.turB=true
  mill.here=1;b.here=2
  const before={...s.res}
  processFacilities(c,1)
  assert.equal(mill.outBay,1.5)
  assert.equal(b.inBay.metal,5)
  assert.deepEqual(s.res,before)
  delete s.hw.broken.turB
  b.here=1;processFacilities(c,1)
  assert.equal(b.inBay.metal,1.25)
  assert.equal(b.throughput,3)
  assert.equal(b.outBay,3)
  b.here=2;b.outBay=19;b.inBay.metal=5
  processFacilities(c,1)
  assert.equal(b.outBay,20)
  assert.equal(b.inBay.metal,3.75)
  assert.equal(s.res.metal,before.metal)
  assert.equal(s.res.water,before.water-1)
  assert(Math.abs(s.res.coal-(before.coal-1.4))<1e-7)
  processFacilities(c,1)
  assert.equal(b.inBay.metal,3.75)
})

test('A hot upgraded forge needs a supplied arbor and a live steam branch',async()=>{
  const {valve,stopReason}=await import('../crossing/supply.js')
  const {structure}=await import('../crossing/projects.js')
  const {industry}=await import('../crossing/industry.js')
  const {gap}=await import('../crossing/siting.js')
  const {plots}=await import('../crossing/land.js')
  const c=new Crossing(),s=c.S,b=c.byId(3)
  const empty=Object.keys(plots).map(Number).filter(i=>i>0&&i<40&&!c.byId(i))
  const arbor=empty.find(i=>gap(i,3)<=17)
  const tower=empty.find(i=>i!==arbor&&gap(i,arbor)<=26)
  s.temp=44
  b.lv=2;b.labor=3
  assert.match(stopReason(c,b),/mist/)
  industry(c,.25)
  assert(!b.bay)
  s.buildings.push(structure('watertower',tower),structure('shade',arbor))
  c.index()
  c.flow('water',30,tower)
  assert.equal(stopReason(c,b),'')
  industry(c,.25)
  assert(b.bay>0)
  const parts=b.bay
  for(const id of [arbor,tower,3]){
    assert.equal(valve(c,id),'')
    assert(stopReason(c,b))
    industry(c,.25)
    assert.equal(b.bay,parts)
    assert(new Crossing(JSON.parse(c.serialize())).byId(id).isolated)
    valve(c,id)
  }
  s.hw.broken.turB=true
  assert(!c.shaded(b))
  assert.equal(stopReason(c,b),'No steam')
})

test('Installing a mill saves the logs already cut and only the posted Master can lift them without a Hauler',()=>{
  const c=new Crossing(),s=c.S,f=c.byId(55)
  c.repair('turA')
  c.fit(1,'maintenance')
  c.advance(13)
  const logs=f.bay
  assert(logs>0)
  c.finish({kind:'machine',id:55})
  assert.equal(f.bay,logs)
  assert.match(c.slots(13,1),/Hauler/)
  c.advance(12)
  assert.equal(f.delivered,0)
  assert.equal(c.postFrame(0,55),'')
  for(let i=0;i<80&&!s.clickers[0].pack;i++)c.step()
  assert.equal(s.clickers[0].pack.raw,'wood')
  assert(!s.people.some(p=>p.pack?.raw==='wood'))
})

test('Old fleets receive one freight frame without changing the posted Master or duplicating it on reload',()=>{
  const c=new Crossing()
  c.postFrame(0,53)
  const saved=JSON.parse(c.serialize())
  delete saved.freightVersion
  saved.clickers.pop()
  const d=new Crossing(saved)
  const loaded=new Crossing(JSON.parse(d.serialize()))
  assert.equal(loaded.S.clickers.length,2)
  assert.equal(loaded.S.clickers[0].fieldId,53)
  assert.equal(loaded.S.clickers[1].rig,'hauling')
  assert.deepEqual(loaded.S.res,c.S.res)
})
