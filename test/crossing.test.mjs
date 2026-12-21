import assert from 'node:assert/strict'
import test from 'node:test'
import {Crossing} from '../crossing/game.js'
import {play} from './crossing-run.mjs'
import {range,plots,door,route} from '../crossing/land.js'

test('Orders need walking crews and materials. Cancelling restores the site.',()=>{
  const sim=new Crossing(),s=sim.S
  assert.equal(s.people.length,24)
  assert.equal(s.unhoused,4)
  const wood=s.res.wood
  assert.equal(sim.build('farm',10),'')
  assert.ok(sim.build('farm',10))
  sim.advance(.25)
  assert.equal(sim.byId(10).progress,0)
  assert(s.people.some(p=>p.task&&p.path.length))
  assert(s.res.wood<wood)
  sim.cancel(s.jobs[0].uid)
  assert(!sim.byId(10))
  assert.equal(sim.canBuild('farm',10),'')
  assert(s.res.wood>=wood-1)
})
test('Roads never cross the central plant',()=>{
  for(const a of plots)for(const b of plots){
    const path=route(door(a.id),door(b.id))
    assert.ok(path.every(p=>range(p,plots[0])>13.6))
  }
})
test('Ignoring the west wheel brings down the founding party',()=>{
  const c=new Crossing()
  c.advance(48)
  assert.ok(c.S.sick)
  c.advance(96)
  if(c.S.incident)c.resolve(0)
  c.advance(96)
  assert.ok(c.S.lost)
})
test('Water is restored through repair, learning competes with making parts',()=>{
  const c=new Crossing()
  c.repair('turA')
  c.study('irrigation')
  c.advance(24)
  assert.ok(!c.S.hw.broken.turA)
  assert.ok(c.S.study.done>0)
  assert.equal(c.S.res.parts,7)
  assert.ok(c.S.res.water>18)
  c.advance(36)
  assert.ok(c.S.tech.irrigation)
  assert.ok(c.S.res.parts>3)
})
test('Save at a shift change reproduces the next day, including real people',()=>{
  const a=new Crossing()
  a.repair('turA');a.build('farm',10);a.advance(9.75)
  const b=new Crossing(JSON.parse(a.serialize()))
  for(const sim of [a,b])sim.advance(24)
  assert.deepEqual(a.S.res,b.S.res)
  assert.deepEqual(a.S.people,b.S.people)
})
test('Early diversification and a staffed council sustain a campaign well past victory',()=>{
  const c=play(),s=c.S
  assert.equal(s.ending,true)
  assert.equal(s.summers,2)
  const n=s.people.length,aq=s.hw.aq
  s.ending=false
  c.advance(48*24*2)
  assert.ok(s.hw.aq<aq*.25)
  assert(s.res.water>140)
  assert.equal(s.people.length,n)
  assert.equal(s.sick,0)
})

test('The wash responds to real staffing, sends four people, and saves the alternative',()=>{
  const c=new Crossing()
  c.repair('turA')
  c.advance(80)
  const s=c.S
  assert.equal(s.incident,'slip')
  assert.ok(s.dust>0)
  const b=new Crossing(JSON.parse(c.serialize()))
  assert.equal(c.resolve(1),'')
  const herd=b.S.stocks.herd
  assert.equal(b.resolve(0),'')
  assert(b.byId(14).breach&&b.S.stocks.herd<herd)
  c.advance(1)
  assert.equal(s.people.filter(p=>p.note.includes('fence')).length,4)
  c.advance(6)
  assert(!s.people.some(p=>p.note.includes('fence')))
  const noHunter=new Crossing()
  noHunter.repair('turA')
  noHunter.slots(14,0)
  noHunter.advance(80)
  assert.equal(noHunter.S.incident,null)
})

test('No unaffordable crisis charge or phantom rail visit',()=>{
  const c=new Crossing(),s=c.S
  s.incident='boiler'
  s.res.metal=2
  assert(c.resolve(1))
  assert.equal(s.res.metal,2)
  assert.equal(s.incident,'boiler')
  assert.equal(c.resolve(0),'')
  assert.equal(c.nextTrain(),15)
  c.repair('turA')
  c.advance(74)
  assert.equal(s.day,4)
  assert.equal(c.trainHere(),false)
  assert.equal(c.nextTrain(),12)
})

test('Shifts create friendships, illness brings visits, losses survive the save',()=>{
  const c=new Crossing(),s=c.S
  c.repair('turA')
  c.advance(53)
  const mina=c.person('s1'),sibling=c.person(mina.kin)
  assert.equal(sibling.name,'Tomas Shen')
  assert.equal(c.person(mina.friend).friend,mina.id)
  sibling.health=32
  c.advance(8)
  assert.equal(mina.activity,'visiting')
  assert.equal(mina.social,sibling.id)
  sibling.health=-5
  c.advance(.25)
  const saved=new Crossing(JSON.parse(c.serialize()))
  assert.equal(saved.person('s1').mourning.name,sibling.name)
  assert(saved.S.memorial.at(-1).mourners.includes('Mina Shen'))
})

test('Forecast estimates shortages without consuming supplies or advancing the live save',async()=>{
  const {project}=await import('../crossing/forecast.js')
  const c=new Crossing(),before=c.serialize(),dry=project(c)
  assert(dry.warnings.some(w=>w.kind==='water'&&w.at<24))
  assert.equal(c.serialize(),before)
  c.repair('turA')
  const secure=project(c)
  c.advance(48)
  assert.deepEqual(secure.samples.at(-1),c.S.res)
  assert(c.S.res.water>20)
})
test('A storm shutters order protects the filters at the cost of pressure',()=>{
  const a=new Crossing(),b=new Crossing()
  b.policy('storm',true)
  for(const c of [a,b]){
    c.repair('turA')
    c.advance(80);c.resolve(0)
    c.advance(5)
  }
  assert(a.S.hw.clog>b.S.hw.clog)
  assert(a.S.hw.capacity>b.S.hw.capacity)
  const wet=a.S.res.water
  assert.equal(a.flush(),'')
  assert.equal(a.S.hw.clog,0)
  assert.equal(a.S.res.water,wet-12)
})

test('Rim stores only reach town via carriers and reinforced roads take less damage', async()=>{
  const {collect,unload,openRoad,maintain}=await import('../crossing/frontier.js')
  const c=new Crossing(),s=c.S,actor=s.clickers[0],stock=s.stocks.wood
  for(const zone of [1,3]){
    s.regions[zone].stage=2
    openRoad(c,{zone,raised:zone===1})
  }
  assert.equal(s.stocks.wood,stock)
  collect(c,actor,{zone:3,key:'wood'},36)
  assert.equal(s.stocks.wood,stock)
  const d=new Crossing(JSON.parse(c.serialize()))
  unload(d,d.S.clickers[0])
  assert.equal(d.S.stocks.wood,stock)
  assert.equal(d.byId(13).inBay.wood,24)
  assert.equal(d.S.clickers[0].load.n,24)
  assert.equal(d.S.regions[3].delivered,12)
  unload(d,d.S.clickers[0])
  assert.equal(d.S.clickers[0].load.n,24)
  d.S.dust=1
  maintain(d,24)
  assert(d.S.regions[3].integrity<d.S.regions[1].integrity)
})

test('Extended shifts bring a petition. Rest is visible, survives a save and buys quiet.',()=>{
  const c=new Crossing(),s=c.S
  c.repair('turA');c.build('farm',6);c.build('frontier',11);c.policy('long',true)
  c.advance(96)
  assert.equal(s.incident,'exhausted')
  const d=new Crossing(JSON.parse(c.serialize()))
  assert.equal(d.resolve(0),'')
  const {witness,at}=d.S.decisions[0]
  assert.equal(d.S.policy.long,false)
  assert.equal(d.person(witness).activity,'resting')
  assert(d.person(witness).restUntil>at)
  d.advance(36)
  assert.equal(d.S.incident,null)
  assert.equal(d.S.decisions.length,1)
})
test('Reinforcement and reliable water can avert petitions. A real rupture offers real work.',async()=>{
  const {seasonalEvents}=await import('../crossing/incidents.js')
  const c=new Crossing(),s=c.S
  Object.assign(s,{day:56,year:2,hour:10,time:1330,dust:0})
  s.hw.aq=790;s.hw.drawn=24
  for(const id of [41,44]){
    Object.assign(s.regions[c.plot(id).zone],{stage:3,integrity:90})
    s.buildings.push({id,type:'intake',fit:2})
  }
  c.index()
  seasonalEvents(c)
  assert.equal(s.incident,null)
  s.regions[0].integrity=14;s.dust=.9
  seasonalEvents(c)
  assert.equal(s.incident,'crossing')
  const iron=s.res.metal
  assert.equal(c.resolve(0),'')
  assert.equal(s.jobs[0].kind,'mend')
  assert.equal(s.res.metal,iron-6)
  s.time+=9*24;s.dust=0
  seasonalEvents(c)
  assert.equal(s.incident,'fault')
})

test('Intake meters and the map report only water entering a reservoir with room',async()=>{
  const {utility}=await import('../crossing/industry.js')
  const c=new Crossing(),s=c.S
  const b={type:'intake',id:41,tank:42,fit:2,labor:0,lv:1}
  s.buildings.push(b)
  s.regions[0]={stage:3,integrity:100}
  s.hw.broken={};s.hw.cond.turA=90
  c.index()
  s.res.water=c.cap('water')
  utility(c,.25)
  assert.equal(b.delivery,0)
  assert(b.flow>0)
  s.res.water-=5
  utility(c,.25)
  assert(b.delivery>0&&b.delivery===s.hw.edge)
  delete b.delivery
  const d=new Crossing(JSON.parse(c.serialize()))
  assert.equal(d.byId(41).delivery,d.S.hw.edge)
})

test('Independent government has elected stewards, paid repairs and a continuous six-day watch',()=>{
  const c=play(110,false,false,{stopAtWatch:true}),s=c.S
  assert(s.stable>0&&!s.won)
  assert.equal(new Set(Object.values(s.hall.members).map(m=>m.id)).size,3)
  const d=new Crossing(JSON.parse(c.serialize()))
  assert.deepEqual(d.S.hall,s.hall)
  c.intervene()
  assert.equal(s.stable,0)
  c.advance(143)
  assert(!s.won)
  c.advance(1)
  assert(s.won&&s.legacy.sources.length>=2)
  const p=d.S.hall.members.water
  assert(p.votes>0&&d.person(p.id))
  assert.equal(d.delegate('water'),'')
  assert(!d.S.council&&!d.S.hall.members.water)
  d.S.hw.broken.turA=true;d.S.hw.cond.turA=0
  const parts=d.S.res.parts
  assert.equal(d.delegate('water'),'')
  assert(d.S.council&&d.S.hall.members.water)
  assert(d.S.jobs.some(j=>j.part==='turA'))
  assert(d.S.res.parts<parts)
})

test('Blackstep crews compete with a Master on equal shifts and roads',async()=>{
  const {structure}=await import('../crossing/projects.js')
  const delivered=n=>{
    const c=new Crossing()
    c.repair('turA')
    c.slots(13,0)
    for(const id of [20,21,22])c.S.buildings.push({...structure('mine',id),slots:0})
    c.index()
    if(n)c.slots(53,n)
    else assert.equal(c.postFrame(0,53),'')
    c.advance(24)
    return c.byId(53).delivered
  }
  const master=delivered(0)
  assert(delivered(5)<master&&master<delivered(10))
})

test('A posted Master stays put through full bins, a night and a new order until recalled',()=>{
  const c=new Crossing()
  c.repair('turA');c.advance(4)
  c.grant('metal',c.cap('metal'));c.slots(3,0)
  c.slots(54,c.S.spare)
  c.postFrame(0,54)
  const posted=c.S.people.filter(p=>p.post===54).map(p=>p.id)
  assert(posted.length)
  assert(c.fit(0,'maintenance'))
  assert.equal(c.build('farm',6),'')
  c.advance(21)
  const d=new Crossing(JSON.parse(c.serialize()))
  assert.equal(d.S.clickers[0].fieldId,54)
  assert.equal(d.byId(6).progress,0)
  assert.deepEqual(d.S.people.filter(p=>p.post===54).map(p=>p.id),posted)
  assert.equal(d.postFrame(0,null),'')
  d.advance(9)
  assert(d.byId(6).progress>0)
  assert.deepEqual(d.S.people.filter(p=>p.post===54).map(p=>p.id),posted)
})

test('Ore stays in the load until delivered, full finished bins still allow raw staging and releases preserve the last pack',async()=>{
  const {setDestination}=await import('../crossing/stores.js')
  const c=new Crossing(),s=c.S
  c.repair('turA');c.slots(3,0)
  const {structure}=await import('../crossing/projects.js')
  s.buildings.push({...structure('foundry',21),slots:0});c.index()
  s.stocks.metal=1
  c.slots(54,1);c.postFrame(0,54)
  setDestination(c,54,7,'metal')
  const original=s.res.metal
  for(let i=0;i<48&&s.stocks.metal>0;i++)c.step()
  assert.equal(s.stocks.metal,0)
  assert.equal(s.res.metal,original)
  assert(s.clickers[0].pack||s.people.some(p=>p.pack?.site===54))
  const d=new Crossing(JSON.parse(c.serialize()))
  d.advance(12)
  assert.equal(d.byId(54).slots,0)
  assert.equal(d.S.clickers[0].fieldId,54)
  assert.equal(d.byId(21).inBay.metal,1)
  assert.equal(d.S.res.metal,original)
  d.slots(21,2)
  d.advance(26)
  assert(Math.abs(d.S.res.metal-original-.8)<1e-7)
  assert(Math.abs(d.byId(7).bins.metal-original-.8)<1e-7)
  assert(d.slots(54,1))
  d.grant('metal',300)
  d.postFrame(0,null);d.postFrame(0,57)
  const scrap=d.S.scrap
  d.advance(26)
  assert.equal(d.byId(57).bay,20)
  assert(Math.abs(d.S.scrap+20-scrap)<1e-6)
  assert.equal(d.byId(7).bins.metal,120)
})

test('Industry branches require their parent, machine bays stop at capacity, and only a hauler credits storage',async()=>{
  const {buffer}=await import('../crossing/fields.js')
  const c=new Crossing(),s=c.S
  c.repair('turA')
  assert(c.techBlock('borer').includes('Block and tackle'))
  c.grant('parts',30)
  assert(c.automate(53))
  s.tech.winch=true;s.tech.borer=true
  assert.equal(c.automate(53),'')
  c.advance(70)
  const f=c.byId(53),r=s.clickers[0]
  assert(f.automated)
  assert(Math.abs(f.bay-buffer(f))<1e-7)
  assert(!f.assigned&&!f.delivered)
  assert(Math.abs(s.stocks.coal-(186-f.bay))<1e-6)
  const loaded=new Crossing(JSON.parse(c.serialize()))
  assert.equal(loaded.byId(53).bay,f.bay)
  const {structure}=await import('../crossing/projects.js')
  s.buildings.push({...structure('mine',20),slots:0});c.index()
  c.fit(1,'maintenance')
  assert.equal(c.postFrame(0,f.id),'')
  for(let i=0;i<100&&!r.pack;i++){
    if(s.incident)c.resolve(0)
    c.step()
  }
  assert(r.pack&&r.pack.site===53&&r.pack.ready)
  assert.equal(f.delivered,0)
  const n=r.pack.n
  c.postFrame(0,null)
  c.advance(6)
  assert.equal(f.delivered,n)
  assert(!r.pack)
  assert(f.bay>0)
  assert(Math.abs(186-s.stocks.coal-f.bay-f.delivered)<1e-6)
})
test('A secured spring can supply a tanker before a pipeline and feed an intake autonomously afterwards',async()=>{
  const {springId}=await import('../crossing/land.js')
  const c=new Crossing(),s=c.S
  s.regions[0]={stage:2,integrity:100}
  c.index()
  const id=springId(0),bank=c.byId(id)
  c.repair('turA')
  s.tech.survey=true;s.tech.pumps=true;s.tech.pipes=true
  c.grant('parts',24);c.grant('metal',68)
  assert.equal(c.automate(id),'')
  c.advance(20)
  assert(bank.bay>0&&bank.delivered===0)
  assert.equal(c.postFrame(0,id),'')
  c.advance(18)
  assert(bank.delivered>0)
  c.postFrame(0,null)
  assert.equal(c.voyage(0),'')
  c.advance(36)
  assert.equal(c.byId(41).slots,0)
  assert(c.byId(41).flow>0)
  assert(c.byId(41).delivery>0)
  assert.equal(bank.assigned,0)
})

test('Placement and cooling share one tower connection, protection radius and drinking reserve',()=>{
  const c=new Crossing(),s=c.S
  const before={...s.res}
  assert.match(c.build('shade',40),/tower/)
  assert.deepEqual(s.res,before)
  assert.equal(c.build('watertower',16),'')
  assert(c.build('shade',40))
  c.advance(12)
  assert.equal(c.cap('water'),350)
  const parts={...s.res}
  assert.match(c.build('shade',25),/26 m/)
  assert.deepEqual(s.res,parts)
  assert.equal(c.build('shade',40),'')
  c.advance(18)
  assert.equal(c.byId(40).tower,16)
  c.grant('water',100)
  assert(c.shaded(c.byId(16)))
  assert(!c.shaded(c.byId(7)))
  assert.match(c.remove(16),/arbor/)
  c.grant('water',-200)
  assert(!c.shaded(c.byId(16)))
})
test('A pithead must equip one real seam in reach and keeps that seam through a reload',()=>{
  const c=new Crossing()
  assert(c.canBuild('mine',10))
  assert(c.canBuild('mine',20,54))
  assert.equal(c.build('mine',20,53),'')
  assert.equal(c.byId(20).fieldId,53)
  assert.match(c.canBuild('mine',21,53),/equipment/)
  assert.equal(new Crossing(JSON.parse(c.serialize())).byId(20).fieldId,53)
})

test('Porters physically relocate bins before a storehouse can be reclaimed',async()=>{
  const {drain,loadSize}=await import('../crossing/stores.js')
  const c=new Crossing(),s=c.S
  const store=c.byId(7)
  assert(c.remove(7))
  assert.equal(drain(c,7),'')
  c.advance(2)
  assert(s.people.some(p=>p.pack?.transfer&&p.pack.site===7))
  assert(loadSize(store)>0)
  const loaded=new Crossing(JSON.parse(c.serialize()))
  assert(loaded.byId(7).draining)
  loaded.advance(38)
  assert(loadSize(loaded.byId(7))<.001)
  assert(loaded.byId(0).bins.wood>0)
  assert.equal(loaded.remove(7),'')
  for(const k of Object.keys(s.res))assert(Math.abs(loaded.S.res[k]-loaded.byId(0).bins[k])<.0001)
})

test('A survey does not unlock the outer deposits. Builders have to walk the pass and finish a road',async()=>{
  const {basins}=await import('../crossing/land.js')
  const c=new Crossing(),s=c.S,d=basins[1]
  const [lot]=d.lots
  assert(c.canBuild('frontier',lot))
  assert(c.road(1,'cut'))
  s.regions[1]={stage:2,integrity:100};c.index()
  c.repair('turA')
  assert(!c.byId(d.fields[0]))
  assert(c.road(1,'trail'))
  assert.equal(c.road(1,'cut'),'')
  let reached=false
  for(let tick=0;tick<100&&!s.regions[1].pass;tick++){
    c.step()
    if(s.people.some(p=>p.x>70&&p.task))reached=true
  }
  assert(reached&&s.regions[1].pass===1)
  assert(c.canBuild('frontier',lot))
  assert.match(c.road(1,'pave'),/Tow rails/)
  assert.equal(c.road(1,'trail'),'')
  c.advance(23)
  assert.equal(s.regions[1].pass,2)
  assert.equal(c.canBuild('frontier',lot),'')
  assert.equal(c.byId(d.fields[1]).name,'Mother lode')
  assert(Math.hypot(plots[lot].x,plots[lot].z)>150)
  assert(!s.stocks.coal||s.stocks.coal<=186)
})

test('Local shifts feed a satellite. A loaded wagon waits through a washout and unloads just once',async()=>{
  const {basins}=await import('../crossing/land.js')
  const {structure}=await import('../crossing/projects.js')
  const {census}=await import('../crossing/transport.js')
  const c=new Crossing(),s=c.S,d=basins[2]
  const [store,home]=d.lots,face=d.fields[0]
  s.regions[2]={stage:2,integrity:100,pass:2,paved:false}
  s.buildings.push(structure('warehouse',store),structure('frontier',home),structure('mine',20))
  c.index()
  c.repair('turA')
  assert.equal(c.cap('coal'),200)
  c.slots(face,4)
  const r=s.regions[2],w=c.byId(store).wagon
  const shift=census(c,2)
  assert.equal(shift.neighbors.length,4)
  assert(shift.neighbors.every(p=>p.z>-50))
  for(let i=0;i<110&&!w.pack;i++)c.step()
  assert(r.satellite)
  assert(w.pack&&w.z<-160)
  assert(shift.neighbors.every(p=>p.z<-150))
  const n=w.pack.n
  assert(n>0&&c.byId(face).delivered>=n)
  const total=s.res.coal
  r.integrity=0
  c.advance(10)
  assert(w.stranded&&s.res.coal<=total&&w.z<-44)
  assert.equal(w.shipped,0)
  const load=new Crossing(JSON.parse(c.serialize()))
  const cart=load.byId(store).wagon
  assert.equal(cart.pack.n,n)
  assert.equal(load.mend(2),'')
  for(let tick=0;tick<96&&!cart.returning;tick++)load.step()
  assert.equal(cart.shipped,n)
  assert(load.S.regions[2].integrity>90)
  assert(cart.returning)
  assert.equal(load.S.regions[2].shipped,n)
  const sum=load.stores.reduce((a,b)=>a+(b.bins.coal||0),0)
  assert(Math.abs(sum-load.S.res.coal)<1e-6)
})

test('An original arbor keeps its supply through migration until a new tower takes over',async()=>{
  const {structure}=await import('../crossing/projects.js')
  const before=new Crossing()
  const s=JSON.parse(before.serialize())
  delete s.fields;delete s.res.coal;delete s.stocks.coal
  for(const b of s.buildings)delete b.bins
  s.buildings.push(structure('shade',40))
  const migrated=new Crossing(s)
  migrated.grant('water',95)
  assert.equal(migrated.byId(40).tower,0)
  assert.equal(migrated.arbors.length,1)
  assert.equal(migrated.byId(7).bins.coal,32)
  assert.equal(migrated.byId(7).bins.wood,106)
  assert(migrated.canBuild('shade',39))
  const reload=new Crossing(JSON.parse(migrated.serialize()))
  assert.equal(reload.byId(40).tower,0)
  reload.build('watertower',16)
  reload.advance(14)
  assert.equal(reload.byId(40).tower,16)
  assert(!reload.byId(40).legacyFeed)
})
