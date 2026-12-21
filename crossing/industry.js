import {running,stopReason,pumpOnline} from './supply.js'
import {available} from './stores.js'
import {workFieldRig,bayCapacity,pipeFeeds} from './fields.js'
import {unload,depot,maintain,supplyLabel,lineEfficiency,jobFront,progressPoint} from './frontier.js'
import {springId,clamp,route,door,move,radial,regions} from './land.js'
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
  sim.flow('parts',-applied/18,null,'Maintenance')
  weak.obj[weak.key]+=applied
  if(weak.obj[weak.key]>35) {
    if(typeof weak.id==='number')S.clickers[weak.id].broken=false
    else delete S.hw.broken[weak.id]
  }
}

function drive(sim,c,tag,end,dt){
  if(c.task!==tag){
    c.path=route(c,end,0,sim.S)
    c.task=tag
  }
  const distance=move(c,dt*19,sim.S)
  c.moving=distance>.02
  c.stride+=distance*2.51
  c.acting=!c.path.length
  if(!c.acting)c.note=c.stranded?'Waiting for a bridge repair':'En route · '+c.note
  return c.acting
}

export const rigFuel=S=>S.tech.governor?1:1.5
function workRig(sim,c,dt) {
  const S=sim.S
  c.outOfFuel=false
  c.moving=c.acting=false
  if(c.broken){c.note='Out of service';return}
  if(c.parked){c.note='Parked';return}
  const fuel=dt*rigFuel(S)/24
  const ready=S.res.coal+S.res.wood/2.6>=fuel
  if(!ready){
    c.outOfFuel=true
    c.note='Out of fuel'
    return
  }
  runRig(sim,c,dt)
  if(!c.moving&&!c.acting)return
  const coal=Math.min(S.res.coal,fuel)
  sim.flow('coal',-coal,null,'Clicker '+(c.id+1))
  sim.flow('wood',-(fuel-coal)*2.6,null,'Clicker '+(c.id+1))
  c.cond=Math.max(0,c.cond-dt*(S.tech.governor?.028:.055)*(1+S.heat*.64+S.dust*.7))
  if(!c.cond){
    c.broken=true;c.note='Out of service';c.acting=c.moving=false
    sim.log('Clicker '+(c.id+1)+' stalled. Dispatch a repair crew.','bad')
  }
}

function runRig(sim,c,dt) {
  const S=sim.S
  const rig=rigs[c.rig]
  const job=c.rig==='master'&&S.jobs[0]
  const at=sim.byId(c.target)
  const posted=!c.load&&!c.cargo?workFieldRig(sim,c,dt,drive):null
  if(posted===false)return
  if(posted===true){
    // The rig spent this tick walking, extracting or unloading.
  }else if(c.cargo){
    c.note='Carrying '+c.cargo+' iron'
    const warehouse=S.buildings.find(b=>b.type==='warehouse'&&b.progress==null)
    if(drive(sim,c,'haul',door(warehouse?.id??0),dt)){
      c.cargo-=sim.flow('metal',c.cargo,warehouse?.id??0)
    }
  }else if(c.load){
    c.note='Delivering '+supplyLabel(c.load)
    const at=depot(sim,c.load.key)
    if(drive(sim,c,'drop'+at,door(at),dt))unload(sim,c)
  }else if(job){
    c.note=job.label
    const road=job.kind==='road'||job.kind==='street'
    const dest=road?jobFront(job):job.kind==='mend'?door(job.id,0,Math.hypot(c.x,c.z)>45.5?0:-6):job.id===0?radial(-.42,15.36):door(job.id)
    if(drive(sim,c,'job'+job.uid+(road?'-'+progressPoint(job):''),dest,dt)){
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
      const before=S.res.parts
      service(sim,dt*.36)
      if(before===S.res.parts){c.acting=false;c.note=before?'No service needed':'Waiting for parts'}
    }
  }else {
    c.note='Standing by at the Heartwell'
    // Leave room on the south apron. A posted or loaded Master never
    // abandons its assignment to make way for a gathering.
    const plaza=S.society.meeting?.place===0
    if(drive(sim,c,plaza?'yield':'rest',radial((plaza?.63:.22)+c.id*.26,15.49),dt)){
      c.face=-.92;c.acting=false
      return
    }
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
  S.waterUse={}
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
  const coal=Math.min(S.res.coal,fuel)
  const wood=Math.min(S.res.wood,(fuel-coal)*2.6)
  const feed=Math.min(1,(coal+wood/2.6)/fuel)
  sim.flow('coal',-coal,null,'Heartwell boiler')
  sim.flow('wood',-wood,null,'Heartwell boiler')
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
    const r=S.regions[zone],bank=sim.byId(springId(zone))
    const automated=bank?.automated
    const supply=automated?bank.bay:r.head
    const speed=automated?(pipeFeeds(S,bank)?1/24:0):b.labor/24
    // Both the loading bank and the intake draw from the same spring.
    const amount=Math.max(0,Math.min(supply,def.water*mult*speed*(b.lv===1?1:1.4)*dt,def.water*1.5-(b.tank||0)))
    if(automated)bank.bay-=amount
    else r.head-=amount
    b.output=amount/dt
    // The header tank fills on the day shift and keeps gravity-feeding the
    // line overnight. A full tank cuts the pumps out.
    b.tank=Math.min(def.water*1.5,(b.tank||0)+b.output*dt)
    b.flow=Math.min(b.tank*24/dt,def.water*mult*(b.lv===1?1:1.4))
    edge+=b.flow
  }
  // Always take renewable sources first, and leave the oldest reservoir alone
  // when full. The measured flows also drive the actual BHLab animation.
  const queued=well.inBay?.spring||0
  const want=well.steam===false?0:Math.max(0,Math.min(available(S,well,'water'),waterCap-S.res.water))/.95*24/dt
  const hauled=Math.min(want,filtering,queued*24/dt)
  if(hauled){
    well.inBay.spring=Math.max(0,queued-hauled*dt/24)
    hw.clog=Math.min(100,hw.clog+hauled*dt/24*.05)
  }
  const surface=Math.min(want-hauled,filtering-hauled,edge)
  for(const b of S.buildings)if(b.type==='intake'){
    b.delivery=edge?surface*b.flow/edge:0
    b.tank=Math.max(0,b.tank-b.delivery*dt/24)
  }
  const drawn=Math.min(want-hauled-surface,filtering-hauled-surface,raw,hw.aq*24/dt)
  hw.aq=Math.max(0,hw.aq-drawn*dt/24)
  sim.flow('water',.95*(drawn+surface+hauled)*dt/24,0)
  for(const t of sim.stores)if(t.type==='watertower'){
    t.filling=false
    if(!pumpOnline(S,t)||t.draining)continue
    const n=Math.min(available(S,t,'water'),Math.max(0,well.bins.water-S.people.length*.5),(t.steam?6:3)*dt)
    t.filling=n>0
    well.bins.water-=n;t.bins.water+=n
  }
  S.waterUse.Aquifer=drawn*.95;S.waterUse.Springs=(surface+hauled)*.95
  hw.drawn=drawn;hw.edge=surface;hw.recharge=recharge;hw.capacity=raw;hw.filter=filtering
  well.output=.95*(drawn+surface+hauled)/24
  S.machine={turA:turA*(.36+.64*load),turB:turB*(.36+.64*load),broken:hw.broken,cond:hw.cond,
    ext:drawn/52,pur:(drawn+surface)/72,pump:S.res.water>0?Math.min(1.5,pressure+.3):0,
    reserve:S.res.water/waterCap,fuel:feed,aquifer:hw.aq/hw.size,heat:S.heat,overdrive:over,lv,
    coolant:clamp(.35+S.res.water/90),filters:hw.clog<85}
}

export const partsTarget=20
export function partsSupply(sim){
  return sim.S.res.parts+(sim.inTransit?.parts||0)+sim.S.buildings.reduce((n,b)=>n+(b.type==='workshop'?b.bay||0:0),0)
}
export function forgeHold(sim,b){
  const S=sim.S
  if(S.study)return 'Research in progress'
  if(b.forgePaused)return 'Forging paused'
  if(b.isolated)return 'Valve closed'
  if(b.bay>=bayCapacity(b))return 'Parts bay full'
  if(partsSupply(sim)>=partsTarget-1e-7)return 'Parts target reached'
  if(S.founding&&!b.spendReserve&&S.res.metal<=14)return 'Holding 14 iron in reserve'
  if(!S.res.metal)return 'Needs finished iron'
  if(!S.res.wood)return 'Needs timber'
  if(S.policy.fuel&&S.res.wood<=12)return 'Timber reserved for fuel'
  if(b.lv>1&&S.temp>=43&&!sim.shaded(b))return 'Too hot · needs mist'
  return ''
}
function craft(sim,b,dt) {
  const S=sim.S
  const amount=Math.max(0,Math.min(b.output*dt,S.res.metal-(S.founding&&!b.spendReserve?14:0),S.res.wood*2,bayCapacity(b)-(b.bay||0),partsTarget-partsSupply(sim)))
  b.bay=(b.bay||0)+amount
  sim.flow('metal',-amount,null,'Workshop '+b.id)
  sim.flow('wood',-.5*amount,null,'Workshop '+b.id)
  b.output=amount/dt
}

export function industry(sim,dt){
  const S=sim.S
  const studying=S.study
  let school=0,science=0
  for(const b of S.buildings){
    if(b.type==='heartwell'||b.type==='intake'||b.fieldId!=null)continue
    const def=types[b.type]
    const shift=dt*b.labor*(b.lv===1?1:1.4)
    b.output=0
    if(b.type==='farm')b.limited=false
    if(!shift||b.progress!=null)continue
    if(b.type==='utility'&&!b.isolated)service(sim,shift*.38*(running(S,b)?1:.3))
    if(b.type==='school')school+=shift
    if(b.type==='workshop'&&studying){if(!stopReason(sim,b))science+=shift;continue}
    if(b.type==='fabrication'&&stopReason(sim,b))continue
    if(b.type==='fabrication'&&S.frame){
      if(S.res.water<.5*dt||S.res.coal<.2*dt)continue
      sim.flow('water',-.5*dt);sim.flow('coal',-.2*dt,null,'Clicker foundry')
      S.frame.done+=shift
      if(S.frame.done>=89){
        const p=door(b.id)
        S.clickers.push(clicker(S.clickers.length,p.x,p.z))
        S.frame=null;S.revision++
        sim.log('A new Clicker stepped out of the foundry.','good',b.id)
      }
    }
    if(!def.resource)continue
    let amount=Math.min(shift*def.rate/(def.crew*12),Math.max(0,bayCapacity(b)-(b.bay||0)))
    if(b.type==='workshop'){
      if(forgeHold(sim,b))continue
      const fault=stopReason(sim,b)
      if(fault){
        if(b.isolated||b.lv>1&&S.temp>=43&&!sim.shaded(b))continue
        amount*=.3
      }
      b.output=amount/dt
      craft(sim,b,dt)
      continue
    }
    if(b.type==='farm'){
      const irrigated=S.tech.irrigation
      const seeds=S.tech.terraces?1.22:1
      amount=Math.min(bayCapacity(b)-(b.bay||0),amount*seeds*(1-S.heat*(irrigated?.035:.18)))
      const wet=(irrigated?.234:.47)*(1+S.heat*.38)/seeds
      const floor=S.people.length*(S.founding?1:S.policy.ration?.82:.18)
      b.limited=amount*wet>Math.max(0,S.res.water-floor)
      amount=Math.min(amount,Math.max(0,S.res.water-floor)/wet)
      sim.flow('water',-amount*wet)
      if(S.waterUse)S.waterUse.Farms=(S.waterUse.Farms||0)-amount*wet*24/dt
      if(sim.active('market'))S.gleanings=Math.min(Math.ceil(S.people.length*.5),(S.gleanings||0)+amount*.09)
      b.bay=(b.bay||0)+amount
    }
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
    const regrow=Math.min(18*dt/24,Math.max(0,480-S.stocks.wood),S.founding?(S.res.water-S.people.length)*18/4:Infinity)
    S.stocks.wood+=regrow
    sim.flow('water',-regrow*4/18)
  }
}

export function consume(sim,dt){
  const S=sim.S
  const n=S.people.length,step=dt/24
  const reclamation=Math.min(.42,S.buildings.reduce((v,b)=>b.type==='reclaim'&&running(S,b)?v+b.labor*.125:v,0))
  const heat=S.heat
  const wet=n*(1.08+heat*1.03)*(S.policy.ration?.68:1)*(1-reclamation)*(S.policy.long?1.08:1)*step
  const eat=n*(S.policy.long?1.12:1)*step
  const drink=Math.min(1,S.res.water/wet)
  const publicFood=-sim.flow('food',-eat)
  const meal=Math.min(1,(publicFood+sim.society.compact.feed(eat-publicFood))/eat)
  sim.flow('water',-wet*drink)
  const beforeMist=S.res.water
  if(heat>.12&&S.res.water>n)for(const a of sim.arbors)sim.flow('water',-Math.min(3*step,Math.max(0,S.res.water-n)),a.tower)
  if(S.waterUse){S.waterUse.Drinking=-wet*drink/step;S.waterUse.Mist=(S.res.water-beforeMist)/step}
  if(drink<.99||meal<.99)S.lastShortage=S.time
  return {drink,meal}
}
