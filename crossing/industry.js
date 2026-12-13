import {collect,unload,freight,depot,maintain,supplyLabel,lineEfficiency} from './frontier.js'
import {sourceId,clamp,route,door,move,radial,regions} from './land.js'
import {parts,clicker,partLabel} from './projects.js'
import {types,studies,rigs} from './book.js'

function wearTargets(S) {
  const ordered=parts.map(k=>({obj:S.hw.cond,key:k,label:partLabel[k],id:k}))
  for(const c of S.clickers)ordered.push({obj:c,key:'cond',label:'Clicker '+(c.id+1),id:c.id})
  return ordered.filter(a=>!S.jobs.some(j=>j.kind==='repair'&&j.part===a.id)).sort((a,b)=>a.obj[a.key]-b.obj[b.key])
}

function service(sim,points) {
  const S=sim.S,weak=wearTargets(S)[0]
  if(!weak||weak.obj[weak.key]>=77)return
  const applied=Math.min(points,S.res.parts*18)
  if(applied<=0)return
  sim.flow('parts',-applied/18)
  weak.obj[weak.key]+=applied
  if(weak.obj[weak.key]>35) {
    if(typeof weak.id==='number')S.clickers[weak.id].broken=false
    else delete S.hw.broken[weak.id]
  }
}

function drive(sim,c,tag,end,dt){
  if(c.task!==tag){
    c.path=route(c,end)
    c.task=tag
  }
  const distance=move(c,dt*19)
  c.moving=distance>.02
  c.stride+=distance*2.51
  c.acting=!c.path.length
  if(!c.acting)c.note='En route · '+c.note
  return c.acting
}

function workRig(sim,c,dt) {
  const S=sim.S
  if(c.broken){c.note='Out of service';c.acting=false;c.moving=false;return}
  const rig=rigs[c.rig]
  const job=c.rig==='master'&&S.jobs[0]
  const at=sim.byId(c.target)
  const salvaging=(c.rig==='hauling'||c.rig==='master')&&S.scrap>0&&S.res.metal<sim.cap('metal')-5
  const errand=!job&&!c.cargo&&(c.rig==='master'||c.rig==='hauling')&&freight(sim,c.rig==='hauling'?216:128)
  if(c.load){
    c.note='Delivering '+supplyLabel(c.load)
    const at=depot(sim,c.load.key)
    if(drive(sim,c,'drop'+at,door(at),dt))unload(sim,c)
  }else if(job){
    c.note=job.label
    const dest=job.id===0?radial(-.42,15.36):door(job.id)
    if(drive(sim,c,'job'+job.uid,dest,dt)){
      c.face=Math.atan2(sim.plot(job.id).x-c.x,sim.plot(job.id).z-c.z)
      job.rate+=1.68*(1-S.dust*.28)
      job.rig=true
    }
  }else if(rig.type&&at&&at.progress==null){
    c.note='Working · '+types[at.type].name
    if(drive(sim,c,'rig'+at.id,door(at.id),dt)){
      c.face=sim.plot(at.id).a
      at.labor+=.285*types[at.type].crew
    }
  }else if(c.rig==='maintenance'){
    c.note='Preventive service'
    if(drive(sim,c,'fit',door(0),dt)){
      c.face=Math.PI
      service(sim,dt*.36)
      if(!S.res.parts)c.note='Waiting for parts'
    }
  }else if(errand){
    c.note='Loading '+(errand.key==='wood'?'logs':'ore')+' at '+regions[errand.zone].name
    if(drive(sim,c,'cache'+errand.zone,door(sourceId(errand.zone)),dt))collect(sim,c,errand,c.rig==='hauling'?66:36)
  }else if(c.cargo||salvaging||(c.rig==='hauling'&&sim.online('station'))){
    if(!c.cargo){
      c.note='Collecting rail salvage'
      if(drive(sim,c,'get',{x:0,z:-49},dt)) {
        const amount=S.scrap>0?Math.min(6,S.scrap):3
        S.scrap=Math.max(0,S.scrap-amount)
        c.cargo=amount
      }
    }else{
      c.note='Carrying '+c.cargo+' iron'
      const warehouse=S.buildings.find(b=>b.type==='warehouse'&&b.progress==null)
      if(drive(sim,c,'haul',door(warehouse?.id??0),dt)){
        sim.flow('metal',c.cargo)
        c.cargo=0
      }
    }
  }else {
    c.note='Standing by at the Heartwell'
    if(drive(sim,c,'rest',radial(.22+c.id*.19,15.49),dt)){
      c.face=-.92;c.acting=false
      return
    }
  }
  c.cond=Math.max(0,c.cond-dt*(S.tech.governor?.028:.055)*(1+S.heat*.64+S.dust*.7))
  if(!c.cond) {
    c.broken=true
    sim.log('Clicker '+(c.id+1)+' stalled. Dispatch a repair crew.','bad')
  }
}

export function works(sim,dt){
  const S=sim.S
  maintain(sim,dt)
  for(const j of S.jobs)j.rig=false
  for(const c of S.clickers)workRig(sim,c,dt)
  for(const j of S.jobs){
    j.done+=j.rate*dt
    if(j.kind==='build')sim.byId(j.id).progress=clamp(j.done/j.work)
  }
  if(S.jobs.some(j=>j.done>=j.work)){
    const done=S.jobs.filter(j=>j.done>=j.work)
    S.jobs=S.jobs.filter(j=>j.done<j.work)
    for(const job of done)sim.finish(job)
  }
}

export function utility(sim,dt) {
  const S=sim.S,hw=S.hw,lv=hw.lv
  const well=sim.byId(0)
  const shuttered=S.policy.storm&&S.dust>.08
  const old=hw.clog||0
  const yard=sim.onDuty('utility')
  hw.clog=clamp(old+dt/24*(.41+S.dust*(shuttered?7:43)*(hw.overdrive?1.7:1)-yard*32),0,100)
  if(old<60&&hw.clog>=60)sim.log('Sand in the filters. Send a crew or spend water to flush them.','warn',0)
  const over=hw.overdrive
  const multiplier=(over?1.52:1)*(shuttered?.82:1)
  const waterCap=sim.cap('water')
  const load=clamp(2*(1-S.res.water/waterCap),.22,1)
  const fuel=(S.tech.governor?3.75:5.6)*dt/24*(over?2.1:1)*(.51+load*.49)
  const feed=Math.min(1,S.res.wood/fuel)
  sim.flow('wood',-feed*fuel)
  const manning=well.fit/4
  // A small flywheel carries the boilers through the night. The day shift
  // recharges it in person. A gap on shift slowly drains the head of steam.
  hw.steam=clamp(hw.steam+(well.labor*.066-.099)*dt,0,2.16)
  const torque=feed*multiplier*(.19+.81*Math.min(manning,hw.steam*1.7))*(1+.18*(lv.tur-1))
  for(const k of parts){
    if(hw.broken[k])continue
    const strain=(S.tech.governor?.49:1)*(over?7:1)*(1+S.heat*.94+S.dust*2)
    hw.cond[k]=Math.max(0,hw.cond[k]-strain*(.6+.4*load)*feed*dt/24*1.38)
    if(hw.cond[k]<=0) {
      hw.broken[k]=true
      sim.log(partLabel[k]+' seized. The other wheel cannot carry this load.','bad',0)
      sim.dirty=true
    }
  }
  const turA=hw.broken.turA?0:torque,turB=hw.broken.turB?0:torque
  // A single turbine runs the purifier, but has little torque left to lift.
  const pressure=(turA+turB)*.5*(turA*turB?1:.34)
  const yearsLate=Math.max(0,S.time/24-48)
  const collapse=1-Math.min(.96,yearsLate*.052)
  const recharge=(16+6*Math.cos(sim.doy()/48*Math.PI*2))*collapse
  hw.aq=clamp(hw.aq+(recharge-hw.aq*(1-collapse)*.033)*dt/24,0,hw.size)
  const head=clamp(hw.aq/(hw.size*.49),.04,1)
  const raw=52*pressure*head*(1+.22*(lv.ext-1))
  const filtering=(72+25*(lv.pur-1))*clamp((turA+turB)*.7,0,1.62)*(1-.84*(hw.clog/100)**2)
  hw.shuttered=!!shuttered
  let edge=0
  for(const b of S.buildings){
    if(b.type!=='intake')continue
    const zone=sim.plot(b.id).zone,def=regions[zone]
    const mult=lineEfficiency(S.regions[zone])
    b.output=def.water*mult*b.labor/12/2*(b.lv===1?1:1.4)
    // The header tank fills on the day shift and keeps gravity-feeding the
    // line overnight. If pressure backs up, the small tank can spill over.
    b.tank=Math.min(def.water*1.5,(b.tank||0)+b.output*dt)
    b.flow=Math.min(b.tank*24/dt,def.water*mult*(b.lv===1?1:1.4))
    edge+=b.flow
  }
  // Always take renewable sources first, and leave the oldest reservoir alone
  // when full. The measured flows also drive the actual BHLab animation.
  const want=Math.max(0,waterCap-S.res.water)*24/dt
  const surface=Math.min(want,filtering,edge)
  for(const b of S.buildings)if(b.type==='intake'){
    b.delivery=edge?surface*b.flow/edge:0
    b.tank=Math.max(0,b.tank-b.delivery*dt/24)
  }
  const drawn=Math.min(want-surface,filtering-surface,raw,hw.aq*24/dt)
  hw.aq=Math.max(0,hw.aq-drawn*dt/24)
  sim.flow('water',(drawn+surface)*dt/24)
  hw.drawn=drawn;hw.edge=surface;hw.recharge=recharge;hw.capacity=raw;hw.filter=filtering
  well.output=(drawn+surface)/24
  S.machine={turA:turA*(.36+.64*load),turB:turB*(.36+.64*load),broken:hw.broken,cond:hw.cond,
    ext:drawn/52,pur:(drawn+surface)/72,pump:S.res.water>0?Math.min(1.5,pressure+.3):0,
    reserve:S.res.water/waterCap,fuel:feed,aquifer:hw.aq/hw.size,heat:S.heat,overdrive:over,lv,
    coolant:clamp(.35+S.res.water/90),filters:hw.clog<85}
}

function craft(sim,b,dt) {
  const S=sim.S
  const amount=Math.max(0,Math.min(b.output*dt,S.res.metal,S.res.wood*2,sim.cap('parts')-S.res.parts))
  sim.flow('parts',amount);sim.flow('metal',-amount);sim.flow('wood',-.5*amount)
  b.output=amount/dt
}

export function industry(sim,dt){
  const S=sim.S
  const studying=S.study
  let school=0,science=0
  for(const b of S.buildings){
    if(b.type==='heartwell'||b.type==='intake')continue
    const def=types[b.type]
    const shift=dt*b.labor*(b.lv===1?1:1.4)
    b.output=0
    if(!shift||b.progress!=null)continue
    if(b.type==='utility')service(sim,shift*.38)
    if(b.type==='school')school+=shift
    if(b.type==='workshop'&&studying){science+=shift;continue}
    if(b.type==='fabrication'&&S.frame){
      S.frame.done+=shift
      if(S.frame.done>=89){
        const p=door(b.id)
        S.clickers.push(clicker(S.clickers.length,p.x,p.z))
        S.frame=null;S.revision++
        sim.log('A new Clicker stepped out of the foundry.','good',b.id)
      }
    }
    if(!def.resource)continue
    let amount=Math.min(shift*def.rate/(def.crew*12),Math.max(0,sim.cap(def.resource)-S.res[def.resource]))
    if(b.type==='workshop'){
      if(S.policy.fuel&&S.res.wood<=12)continue
      b.output=amount/dt
      craft(sim,b,dt)
      continue
    }
    if(b.type==='farm'){
      const irrigated=S.tech.irrigation
      amount*=1-S.heat*(irrigated?.035:.18)
      const wet=(irrigated?.234:.47)*(1+S.heat*.38)
      const floor=S.people.length*(S.policy.ration?.82:.18)
      amount=Math.min(amount,Math.max(0,S.res.water-floor)/wet)
      sim.flow('water',-amount*wet)
      if(sim.active('market'))S.gleanings=Math.min(Math.ceil(S.people.length*.5),(S.gleanings||0)+amount*.09)
    }else {
      const deposit=b.type==='hunter'?'herd':def.resource
      amount=Math.min(amount,S.stocks[deposit])
      S.stocks[deposit]-=amount
    }
    sim.flow(def.resource,amount)
    b.output=amount/dt
  }
  sim.taught=school>0
  if(studying) {
    studying.done+=science+school*.73
    const entry=studies[studying.key]
    if(studying.done>=entry.hours){
      S.tech[studying.key]=true;S.study=null;S.revision++
      sim.log(entry.name+' researched. '+entry.text,'good')
    }
  }
  S.stocks.herd=Math.min(188,S.stocks.herd+(S.stocks.herd<18?.62:3.7)*dt/24)
  const grove=S.tech.forestry&&S.res.water>S.people.length
  if(grove) {
    const regrow=Math.min(18*dt/24,Math.max(0,480-S.stocks.wood))
    S.stocks.wood+=regrow
    sim.flow('water',-regrow*4/18)
  }
}

export function consume(sim,dt){
  const S=sim.S
  const n=S.people.length,step=dt/24
  const reclamation=Math.min(.42,sim.onDuty('reclaim')*.25)
  const heat=S.heat
  const wet=n*(1.08+heat*1.03)*(S.policy.ration?.68:1)*(1-reclamation)*(S.policy.long?1.08:1)*step
  const eat=n*(S.policy.long?1.12:1)*step
  const drink=Math.min(1,S.res.water/wet),meal=Math.min(1,S.res.food/eat)
  sim.flow('food',-eat*meal);sim.flow('water',-wet*drink)
  if(heat>.12&&S.res.water>n)sim.flow('water',-sim.arbors.length*3*step)
  if(drink<.99||meal<.99)S.lastShortage=S.time
  return {drink,meal}
}
