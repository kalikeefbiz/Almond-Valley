import assert from 'node:assert/strict'
import test from 'node:test'
import {Crossing,SAVE} from '../crossing/game.js'
import {structure} from '../crossing/projects.js'
import {patchCost,types} from '../crossing/book.js'
import {processFacilities,receive,receiver} from '../crossing/facilities.js'
import {deliver,beginHarvest,stepMachines} from '../crossing/fields.js'
import {distribute,valve} from '../crossing/supply.js'
import {consume,utility} from '../crossing/industry.js'
import {wagonLimit} from '../crossing/transport.js'
import {basins} from '../crossing/land.js'
import {industrialModel,industrial} from '../crossing/industrialModels.js'

const reload=c=>new Crossing(JSON.parse(c.serialize()))
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b)
function add(c,type,id){
  const b=structure(type,id)
  c.S.buildings.push(b)
  c.index()
  return b
}

test('New settlers get the locked buffer and repair price. Existing stock never resets',()=>{
  const c=new Crossing()
  assert.equal(SAVE,'almond-valley.crossing.1')
  assert.equal(c.S.res.parts,14)
  assert.deepEqual(patchCost,{parts:5})
  assert.deepEqual(types.foundry.cost,{wood:36,metal:14,parts:2})
  assert.deepEqual(types.salvage.cost,{wood:28,metal:8,parts:0})
  c.grant('parts',-14)
  assert.equal(c.build('salvage',19),'')
  assert.equal(reload(c).S.res.parts,0)
  assert.match(c.build('generator',17),/basin/)
})

test('Freight v1 migration keeps packs, paths and all queued loads across repeated saves',()=>{
  const c=new Crossing(),b=c.byId(7),r=c.S.clickers[1]
  c.S.freightVersion=1
  b.yard={wood:21,metal:15,coal:4,crops:6,spring:2}
  r.pack={site:55,key:'wood',raw:'wood',n:8,ready:true}
  r.path=[{x:1,z:3}]
  r.task='unload7'
  delete r.bed
  const d=reload(c),e=reload(d)
  assert.equal(d.S.freightVersion,2)
  assert.equal(e.S.clickers[1].bed,'logs')
  assert.deepEqual(e.S.clickers[1].path,r.path)
  assert.deepEqual(e.S.clickers[1].pack,r.pack)
  assert.equal(e.byId(13).inBay.wood,24)
  assert.equal(e.byId(0).inBay.spring,2)
  assert.equal(e.byId(7).yard,undefined)
  assert.deepEqual(e.byId(7).legacyRaw,{wood:9,metal:15,coal:4,crops:6})
  assert.deepEqual(e.S.res,c.S.res)
  assert.deepEqual(e.byId(7).bins,b.bins)
})

test('Torque is capacity limited. Closing a drive frees its allocation without bypassing filtering',()=>{
  const c=new Crossing(),s=c.S
  for(const id of [17,18,19])add(c,'foundry',id)
  distribute(c)
  assert.equal(s.power.cap,69)
  assert(s.power.used<=69&&s.power.demand>69)
  assert(c.byId(0).steam&&c.byId(17).steam&&!c.byId(18).steam)
  valve(c,17)
  assert(c.byId(18).steam&&!c.byId(17).steam)
  s.hw.cond.turA=100;s.hw.cond.turB=100;delete s.hw.broken.turA
  s.hw.lv.tur=2;s.hw.overdrive=true
  distribute(c)
  assert.equal(s.power.cap,359)
  s.machine.fuel=0;distribute(c)
  assert.equal(s.power.used,0)
  assert.equal(s.power.gridUsed,0)
})

test('A basin loses traction but keeps local steam through a washout',()=>{
  const c=new Crossing(),s=c.S,z=1,r=s.regions[z]
  Object.assign(r,{stage:3,integrity:100,pass:2,paved:true})
  const [a,b,d]=basins[z].lots
  const store=add(c,'warehouse',a),tower=add(c,'watertower',b),gen=add(c,'generator',d)
  const seam=c.byId(basins[z].fields[0])
  Object.assign(seam,{automated:true,bay:0})
  c.flow('water',3,b)
  store.bins.coal=1;store.bins.wood=2;gen.here=1
  distribute(c,.25)
  assert.equal(wagonLimit(r),56)
  assert.equal(r.steamCap,50)
  assert.equal(r.steamUsed,14)
  close(tower.bins.water,2.95)
  close(store.bins.coal,.9375)
  const town=s.res.coal
  r.integrity=0
  distribute(c,.25)
  assert.equal(r.grid,false)
  assert.equal(wagonLimit(r),28)
  assert.equal(s.res.coal,town)
  assert.equal(seam.steam,true)
  stepMachines(c,.25)
  assert(seam.bay>0)
  store.bins.coal=0
  distribute(c,.25)
  assert(store.bins.wood<2)
  store.bins.wood=0
  distribute(c,.25)
  assert(!seam.steam&&!gen.active)
  r.integrity=100;distribute(c)
  assert(r.grid&&!seam.steam)
})

test('Only the linked tank feeds mist, even with another full tower',()=>{
  const c=new Crossing(),s=c.S
  const tower=add(c,'watertower',16),other=add(c,'watertower',25),a=add(c,'shade',40)
  c.flow('water',16,tower.id);c.flow('water',25,other.id)
  s.heat=.8
  assert.equal(a.tower,16)
  consume(c,.25)
  close(tower.bins.water,16-3/96)
  close(other.bins.water,25)
  c.flow('water',-20,16)
  assert(s.res.water>s.people.length&&!c.arbors.includes(a))
  valve(c,16);utility(c,.25)
  assert.equal(tower.bins.water,0)
})

test('No warehouse conversion. The central filter loses 5% and clogs under spring loads',()=>{
  const c=new Crossing(),s=c.S,well=c.byId(0)
  for(const kind of ['metal','coal','wood','scrap','spring','crops'])assert.equal(receive(c.byId(7),kind,4),0)
  assert.equal(receiver(c,55,'wood').id,13)
  assert.equal(receive(well,'spring',4),4)
  s.hw.aq=0;s.hw.broken.turB=true
  utility(c,.25)
  assert.equal(well.inBay.spring,4)
  delete s.hw.broken.turB
  const start=s.res.water,clog=s.hw.clog
  utility(c,.25)
  assert(well.inBay.spring<4&&s.hw.clog>clog)
  close(s.res.water-start,(4-well.inBay.spring+s.hw.drawn/96)*.95)
})

test('Lodge admits two batches, charges once and returns 1.15 meals per game',()=>{
  const c=new Crossing(),s=c.S,crew=s.people.slice(0,3)
  const start=s.res.wood
  for(const p of crew){
    Object.assign(p,{drop:14,pack:{game:true,site:56,key:'food',n:2,ready:true}})
    deliver(c,p,14)
  }
  assert.equal(crew[2].pack.cooking,undefined)
  close(s.res.wood,start-.3)
  deliver(c,crew[0],14)
  close(crew[0].pack.n,2.3)
  close(s.res.wood,start-.3)
  deliver(c,crew[2],14)
  close(s.res.wood,start-.45)
})

test('Process recipes conserve fuel and outputs. Raw freight does not reserve finished space',()=>{
  const c=new Crossing(),s=c.S
  const kitchen=add(c,'kitchen',18),salvage=add(c,'salvage',21)
  const mill=c.byId(13)
  kitchen.here=mill.here=1;salvage.here=2
  receive(kitchen,'crops',8);receive(salvage,'scrap',10)
  s.clickers[1].pack={site:55,key:'wood',raw:'wood',n:4,to:13}
  beginHarvest(c)
  assert.equal(c.inTransit.wood,undefined)
  const before={...s.res}
  processFacilities(c,1)
  close(kitchen.outBay,10);close(salvage.outBay,5);close(mill.outBay,10)
  close(mill.inBay.wood,12-10/1.2)
  close(salvage.spares,.25)
  close(before.wood-s.res.wood,1.75)
  close(before.water-s.res.water,2)
  close(before.food,s.res.food)
})

test('Procedural plot bodies stay inside the street envelope in both detail modes',()=>{
  for(const type of industrial)for(const lite of [false,true]){
    const {geo,motion}=industrialModel(type,lite)
    const box=geo.boundingBox
    assert(box.max.x<=3.73&&box.min.x>=-3.73&&box.min.z>=-3.73&&box.max.z<=3.73,type)
    if(type==='shade')assert(box.max.y<5.401)
    assert((geo.attributes.position.count+(motion?.attributes.position.count||0))/3<=3200,type)
  }
})

test('An unpiped basin tower needs a real cistern trip, which survives a save',async()=>{
  const {workFieldRig}=await import('../crossing/fields.js')
  const c=new Crossing(),s=c.S
  Object.assign(s.regions[1],{stage:2,integrity:100,pass:2})
  const tower=add(c,'watertower',84)
  c.grant('water',70)
  const hauler=s.clickers[1]
  const before=s.res.water
  workFieldRig(c,hauler,.25,()=>true)
  assert.equal(hauler.bed,'cistern')
  assert.equal(hauler.pack.tank,84)
  assert.equal(tower.bins.water,0)
  close(before-s.res.water,40)
  const d=reload(c)
  workFieldRig(d,d.S.clickers[1],.25,()=>false)
  assert.equal(d.byId(84).bins.water,0)
  workFieldRig(d,d.S.clickers[1],.25,()=>true)
  close(d.byId(84).bins.water,40)
  close(d.S.res.water,before)
})

test('Automated iron freight uses the hopper and cannot unload directly at a store',async()=>{
  const {workFieldRig}=await import('../crossing/fields.js')
  const c=new Crossing(),a=c.S.clickers[1],seam=c.byId(54)
  const foundry=add(c,'foundry',21)
  Object.assign(seam,{automated:true,bay:21})
  workFieldRig(c,a,.25,()=>true)
  assert.equal(a.bed,'hopper')
  assert.equal(a.pack.key,'metal')
  assert.equal(a.pack.to,21)
  deliver(c,a,7)
  assert.equal(a.pack.n,21)
  deliver(c,a,21)
  close(foundry.inBay.metal,21)
})

test('Hauler has four articulated legs, four interchangeable beds and a single chassis draw',async()=>{
  const {freightChassis,cargoBeds,attachBed}=await import('../crossing/hauler.js')
  const {poseMasterClicker}=await import('../src/clickerModel.js')
  const {makeMaterial}=await import('../src/models.js')
  const chassis=freightChassis(),beds=cargoBeds(),mat=makeMaterial(),rig=chassis.instantiate(mat)
  assert.equal(rig.legs.length,4)
  assert(chassis.geo.attributes.position.count/3<=3600)
  assert.deepEqual(Object.keys(beds),['logs','hopper','crates','cistern'])
  attachBed(rig,beds,mat)
  for(const [bed,{frame,cargo}] of Object.entries(beds)){
    assert((frame.attributes.position.count+cargo.attributes.position.count)/3<=700)
    rig.bed({bed,pack:{n:24}},1)
    poseMasterClicker(rig,{walk:1,moving:true,dt:.2,act:1})
    rig.root.updateMatrixWorld(true)
    assert(rig.legs.every(l=>Math.abs(l.thigh.rotation.x)>0))
    assert.equal(rig.root.getObjectByName('bed_slot').children[0].geometry,frame)
  }
  rig.bed({bed:'hopper',unloadUntil:2},1.75)
  close(rig.root.getObjectByName('bed_slot').rotation.x,-.663)
  rig.bed({bed:'logs',broken:true},3)
  assert.equal(rig.lights.scale.x,0)
  rig.release()
  mat.dispose()
})

test('Legacy walkers finish an active leg before redirecting raw freight to the new processor',()=>{
  const c=new Crossing(),p=c.S.people[0]
  c.S.freightVersion=1
  const mill=add(c,'mine',21)
  Object.assign(p,{pack:{site:53,raw:'coal',key:'coal',n:3,ready:true},drop:7,
    dest:'7:drop',path:[{x:-1,z:15},{x:4,z:13}]})
  const d=reload(c),q=d.person(p.id)
  assert.deepEqual(q.path,p.path)
  assert.deepEqual(q.pack,p.pack)
  q.path=[]
  deliver(d,q,7)
  assert.equal(q.pack.n,3)
  assert.equal(d.byId(7).yard,undefined)
  assert.equal(receiver(d,53,'coal').id,mill.id)
  deliver(d,q,mill.id)
  assert.equal(d.byId(mill.id).inBay.coal,3)
  assert.equal(q.pack,null)
})

test('Industry surfaces carry aligned finish and UV data in both quality modes',()=>{
  for(const type of industrial)for(const lite of [true,false]){
    const {geo,motion}=industrialModel(type,lite,2)
    for(const g of [geo,motion]){
      const a=g.attributes
      for(const key of ['finish','skinTile','glow','uv','normal']){
        assert.equal(a[key].count,a.position.count,type+' '+key)
        assert(a[key].array.every(Number.isFinite),type+' '+key)
      }
      for(let i=0;i<a.skinTile.count;i+=3){
        const id=a.skinTile.getX(i)
        assert(Number.isInteger(id)&&id>=-1&&id<16)
        assert.equal(a.skinTile.getX(i+1),id)
        assert.equal(a.skinTile.getX(i+2),id)
      }
    }
  }
})

test('Partial log racks keep whole logs and independent draw ranges on shared beds',async()=>{
  const {freightChassis,cargoBeds,attachBed}=await import('../crossing/hauler.js')
  const {makeMaterial}=await import('../src/models.js')
  const chassis=freightChassis(),beds=cargoBeds(),mat=makeMaterial()
  const loads=[10,40].map(n=>{
    const rig=chassis.instantiate(mat)
    attachBed(rig,beds,mat)
    rig.bed({bed:'logs',pack:{n},maxLoad:40},0)
    const cargo=rig.root.getObjectByName('bed_slot').children[1]
    assert.equal(cargo.scale.y,1)
    rig.release()
    return cargo.geometry
  })
  assert.equal(loads[0].drawRange.count*4,loads[1].drawRange.count)
  assert.equal(loads[1].drawRange.count,beds.logs.cargo.attributes.position.count)
  assert.equal(loads[0].attributes.position,loads[1].attributes.position)
  mat.dispose()
})
