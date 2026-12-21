import {rawNames,intakeState,receiver,receive,recipes,room,slot,rawSlot} from './facilities.js'
import {running,towerPiped} from './supply.js'
import {chooseStore,storeName,localRelays,available,isRelay} from './stores.js'
import {plots,wildFields,localFields,basins,springId,sourceId,regions,door,range} from './land.js'
import {goods,types} from './book.js'

// Production per worker-hour at the face. A Master works around the clock with the strength of six and a half hands.
export const masterHands=6.5
export const reach=34
export const operations={
  coal:{key:'coal',name:'Raw coal',role:'Collier',verb:'Mining coal',rate:.78,tool:'excavation',works:'mine'},
  metal:{key:'metal',name:'Iron ore',role:'Miner',verb:'Mining iron ore',rate:.655,tool:'excavation',works:'mine'},
  wood:{key:'wood',name:'Logs',role:'Cutter',verb:'Felling junipers',rate:.885,tool:'harvesting',works:'lumber'},
  herd:{key:'food',name:'Game',role:'Hunter',verb:'Gathering game',rate:.80,works:'hunter'},
  spring:{key:'water',name:'Water',role:'Water carrier',verb:'Drawing water',rate:1.39,tool:'hauling'},
  scrap:{key:'metal',name:'Scrap',role:'Salvager',verb:'Recovering scrap',rate:.56,tool:'hauling'}
}
export const worksAt=type=>['mine','hunter','lumber'].includes(type)
export const localId=kind=>localFields.find(id=>plots[id].kind===kind)
export const stockpiled=f=>['wood','metal','coal','scrap'].includes(f.kind)
export function makeField(id){
  const {name,kind}=plots[id]
  return {type:'field',name,kind,id,lv:1,progress:null,slots:0,assigned:0,fit:0,here:0,labor:0,delivered:0}
}
export function initFields(S){
  S.res.coal??=32
  S.stocks.coal??=plots[localId('coal')].limit
  for(const read of S.stockReadings||[])read.coal??=S.res.coal
  S.fields??=S.founding?[...localFields.filter(id=>plots[id].kind!=='herd'),...wildFields].map(id=>{
    const f=makeField(id),p=plots[id]
    if(p.wild&&f.kind!=='herd')f.reserve=p.limit
    return f
  }):localFields.map(makeField)
  for(const f of S.fields)if(f.automated&&f.kind==='wood'){
    f.slots=0
    for(const b of S.buildings)if(b.fieldId===f.id)b.slots=0
  }
}
export function remaining(S,f){
  if(!f)return 0
  if(f.reserve!=null)return f.reserve
  const p=plots[f.id]
  if(p.far)return S.regions[p.zone].cache[f.kind]
  if(f.kind==='spring')return S.regions[plots[f.id].zone].head
  if(f.kind==='scrap')return S.scrap
  return S.stocks[f.kind]
}
function deduct(S,f,amount){
  if(f.reserve!=null){f.reserve=Math.max(0,f.reserve-amount);return}
  const p=plots[f.id]
  if(p.far){
    const r=S.regions[p.zone]
    r.cache[f.kind]=Math.max(0,r.cache[f.kind]-amount)
    return
  }
  if(f.kind==='spring'){
    const r=S.regions[plots[f.id].zone]
    r.head=Math.max(0,r.head-amount)
  }else if(f.kind==='scrap')S.scrap=Math.max(0,S.scrap-amount)
  else S.stocks[f.kind]=Math.max(0,S.stocks[f.kind]-amount)
}
export function nearby(S,type,id,limit=reach){
  return S.fields.filter(f=>operations[f.kind].works===type&&range(plots[f.id],plots[id])<=limit)
    .sort((a,b)=>range(plots[a.id],plots[id])-range(plots[b.id],plots[id]))[0]
}
export function linkCamps(S){
  for(const [zone,r] of S.regions.entries())if(r.stage>=2){
    const id=springId(zone)
    r.pass??=0
    if(r.pass>=2){
      r.cache??={}
      for(const face of basins[zone].fields){
        const p=plots[face]
        r.cache[p.kind]??=p.limit
        if(!S.fields.some(f=>f.id===face))S.fields.push(makeField(face))
      }
    }
    r.head??=plots[id].limit
    if(!S.fields.some(f=>f.id===id))S.fields.push(makeField(id))
  }
  for(const b of S.buildings)if(worksAt(b.type)&&b.fieldId==null){
    const field=nearby(S,b.type,b.id)||nearby(S,b.type,b.id,Infinity)
    if(field)b.fieldId=field.id
  }
}
export function fieldOf(sim,post){
  const b=sim.byId(post)
  return b?.type==='field'?b:sim.byId(b?.fieldId)
}
export const crewAt=(sim,f)=>sim.S.people.filter(p=>fieldOf(sim,p.post)===f)
export const framesAt=(sim,f)=>sim.S.clickers.filter(r=>rigField(sim,r)===f)
export const freeMaster=r=>r.rig==='master'&&!r.broken&&!r.outOfFuel&&!r.parked&&!r.pack&&r.fieldId==null
export const activeRig=r=>!r.parked&&!r.outOfFuel&&!r.broken&&!r.stranded
export function rigField(sim,r){
  if(r.fieldId!=null)return sim.byId(r.fieldId)
  if(r.rig==='hauling'){
    if(r.pack)return sim.S.fields.find(f=>f.id===r.pack.site)
    if(r.parked||r.broken||r.outOfFuel)return
    const fields=sim.S.fields.filter(f=>stockpiled(f)&&f.bay>0&&hasRoom(sim,f)>.00001&&
      (r.task==='face'+f.id||loadReady(sim,f,16)||!f.automated&&!crewAt(sim,f).length&&!sim.S.clickers.some(a=>a.fieldId===f.id&&!a.broken&&!a.parked)))
    return fields.find(f=>r.task==='face'+f.id)||fields.sort((a,b)=>Number(b.kind==='wood')-Number(a.kind==='wood')||b.bay-a.bay)[0]
  }
  if(r.rig==='excavation'||r.rig==='harvesting')return fieldOf(sim,r.target)
}
export function campAt(sim,f){
  return sim.S.buildings.filter(b=>b.fieldId===f.id&&b.progress==null).sort((a,b)=>b.lv-a.lv)[0]
}
export function faceBonus(sim,f){
  const camp=campAt(sim,f)
  return !camp?1:camp.lv>1?1.75:1.25
}
export function workSpot(f,i=0){
  const p=plots[f.id],r=p.street-(i<0?2.26:Math.floor(i/8)*1.14)
  return door(f.id,i<0?(i+1)*3.4:(i%8-3.5)*.95,r-p.street)
}
export function shiftOpen(S){
  return S.hour>=(S.policy.long?5:6)&&S.hour<(S.policy.long?21:18)&&!(S.policy.rest&&S.temp>=35)
}
export function haulTo(sim,post,key=operations[post.kind]?.key){
  return chooseStore(sim,post,key)
}
export function destination(sim,actor){
  const pack=actor.pack
  if(actor.legacyDrop!=null){
    if(actor.path.length&&sim.byId(actor.legacyDrop))return {target:actor.legacyDrop,note:'Finishing freight route'}
    delete actor.legacyDrop
  }
  if(pack.tank!=null){
    const tank=sim.byId(pack.tank)
    const target=tank&&!tank.draining&&available(sim.S,tank,'water')>0?tank.id:0
    return {target,note:target?'Refilling tower '+target:'Returning clean water'}
  }
  if(pack.game){
    const lodge=campAt(sim,sim.byId(pack.site))
    return {target:lodge?.id??pack.site,note:!lodge?'Waiting for a hunting lodge':pack.cooking?'Cooking game at the lodge':'Returning game to the lodge'}
  }
  if(pack.raw){
    let b=sim.byId(pack.to)
    if(!b||!room(b,pack.raw))b=receiver(sim,pack.site,pack.raw)
    pack.to=b?.id
    return {target:b?.id??pack.site,note:b?'Taking '+manifest(actor)+' to '+(b.wagon?storeName(b):types[b.type].name+' '+b.id):intakeState(sim,pack.site,pack.raw).label+' · '+manifest(actor)}
  }
  const target=haulTo(sim,sim.byId(pack.lodge) || sim.byId(pack.site)||sim.byId(0),pack.key)
  const store=sim.byId(target)
  return {target,note:available(sim.S,store,pack.key)<.0001?goods[pack.key]+' bins full · holding '+manifest(actor):
    'Taking '+manifest(actor)+' to '+storeName(store)}
}
export function roomFor(sim,key,site){
  const staging=localRelays(sim,site).reduce((n,b)=>n+available(sim.S,b,key),0)
  return Math.max(0,sim.cap(key)-sim.S.res[key]+staging-(sim.inTransit?.[key]||0))
}
export function storageHold(sim,key,site){
  if(roomFor(sim,key,site)>.00001)return ''
  const open=sim.cap(key)-sim.S.res[key]+localRelays(sim,site).reduce((n,b)=>n+available(sim.S,b,key),0)
  return goods[key]+(open>.00001?' bin space reserved for incoming freight':' bins full')
}
export function hasRoom(sim,f){
  if(f.kind==='herd')return Math.min((sim.S.founding?48:16)-(sim.inTransit?.['raw:game']||0),roomFor(sim,'food',f.id)/1.15)
  const b=receiver(sim,f.id,f.kind)
  return b?room(b,f.kind)-(sim.inTransit?.[rawSlot(f.kind,b.id)]||0):0
}
export function faceActivity(sim,f,working=f.extracted>0){
  const S=sim.S
  if(f.id===55&&S.tech.forestry&&S.res.water<=S.people.length&&!remaining(S,f))return 'Regrowth paused · needs water'
  if(spent(S,f))return 'Deposit exhausted'
  if(stockpiled(f)&&f.bay>=buffer(f)-1e-7)return operations[f.kind].name+' stockpile full'
  if(f.automated)return f.paused?'Motor stopped':f.motor==='Running'?'Machine running':f.motor
  if(f.kind==='herd'&&!campAt(sim,f))return 'Needs Hunting lodge'
  if(f.kind==='herd'&&S.founding){
    const party=crewAt(sim,f).filter(p=>p.track>0)
    const first=Math.max(0,...party.map(p=>p.track))
    if(first&&first<30)return (shiftOpen(S)?'Tracking herd':'Camping overnight')+' · '+Math.ceil(30-first)+' h left'
    const cooking=S.people.filter(p=>p.pack?.site===f.id&&p.pack.game&&p.drop!=null&&!p.path.length)
    if(cooking.length){
      if(cooking.some(p=>p.pack.cooking))return 'Cooking at the lodge'
      if(S.res.water<.2)return 'Lodge needs water'
      if(S.res.wood<.15&&S.res.coal<.15)return 'Lodge needs timber or coal'
    }
  }
  if(!remaining(S,f))return f.kind==='spring'?'Spring recharging':f.bay?'Last loads waiting':'Waiting for regrowth'
  if(!stockpiled(f)&&hasRoom(sim,f)<.00001)return f.kind==='herd'?
    (roomFor(sim,'food',f.id)<.001?'Meal bins full':'Lodge batches reserved'):intakeState(sim,f.id,f.kind).label
  const crew=crewAt(sim,f),rigs=framesAt(sim,f).filter(r=>r.rig!=='hauling')
  if(working&&(rigs.some(activeRig)||crew.some(p=>!p.sick&&p.dig===f.id)))return operations[f.kind].verb
  if(rigs.some(r=>r.stranded)||crew.some(p=>p.stranded))return 'Bridge repair needed'
  if(rigs.some(r=>r.pack)||crew.some(p=>p.pack))return 'Carrying freight'
  if(rigs.some(r=>r.moving)||crew.some(p=>p.dig===f.id&&p.path.length))return 'Crew en route'
  if(!crew.length&&!rigs.length)return 'No extraction crew'
  if(!rigs.some(r=>!r.broken&&!r.parked&&!r.outOfFuel)){
    if(rigs.length&&!crew.some(p=>!p.sick))return rigs.find(r=>r.outOfFuel)?'Out of fuel':rigs.some(r=>r.parked)?'Clicker parked':'Clicker needs repair'
    if(!crew.some(p=>!p.sick))return 'No fit workers'
    if(!shiftOpen(S))return S.policy.rest&&S.temp>=35?'Heat rest':'Off shift'
  }
  if(crew.some(p=>p.activity==='sheltering'))return 'Crew sheltering'
  if(crew.some(p=>p.activity==='gathering'))return 'Crew at a gathering'
  if(crew.some(p=>p.restUntil>S.time))return 'Crew resting'
  if(crew.some(p=>p.post!==f.id&&p.targetId===p.post))return 'Crew at processing site'
  return f.here?'Awaiting pickup':'No crew at the deposit'
}
export function beginHarvest(sim){
  const S=sim.S
  sim.inTransit={}
  for(const list of [S.people,S.clickers,sim.relays.map(b=>b.wagon)])for(const a of list){
    if(!a.pack)continue
    const k=slot(a.pack)
    sim.inTransit[k]=(sim.inTransit[k]||0)+a.pack.n
  }
  for(const f of S.fields)f.here=f.labor=f.extracted=0
  for(const b of S.buildings)if(b.fieldId!=null)b.output=0
}
export function haulDue(sim,a,f){
  return a.pack&&(a.pack.ready||f?.id!==a.pack.site||(!a.rig&&!shiftOpen(sim.S))||remaining(sim.S,f)<=0||hasRoom(sim,f)<.001)
}
export function spent(S,f){
  if(f.kind==='wood'&&f.reserve==null&&!plots[f.id].far&&S.tech.forestry&&(S.founding||S.res.water>S.people.length))return false
  return f.kind!=='spring'&&remaining(S,f)<1e-7&&!(f.bay>1e-7)
}
export function releaseSpent(sim,f){
  const S=sim.S
  if(!spent(S,f)||f.released)return
  f.released=true
  f.slots=0
  // A linked Pithead or Lumber Camp still has a processing job, including
  // the final shipment that just left the face and freight from other sites.
  for(const b of S.buildings)if(b.fieldId===f.id)b.slots=recipes[b.type]?Math.min(1,b.slots):0
  const retained=new Set()
  for(const p of crewAt(sim,f)){
    if(p.post!==f.id&&sim.byId(p.post).slots&&!retained.has(p.post)){
      retained.add(p.post)
      continue
    }
    p.post=null
    if(p.pack)p.pack.ready=true
    sim.memory(p,'Worked the last shift at '+f.name+'.')
  }
  sim.log(f.name+' depleted. '+(retained.size?'One worker stays to process deliveries.':'Crew released.')+(S.clickers.some(r=>r.fieldId===f.id)?' Recall the Master.':''),'warn',f.id)
  sim.dirty=true
}
export const machines={
  wood:{name:'Lumber mill',tech:'mill',cost:{wood:29,metal:18,parts:5},work:51,rate:18},
  coal:{name:'Coal mine',tech:'borer',cost:{wood:25,metal:21,parts:6},work:59,rate:14},
  metal:{name:'Iron mine',tech:'borer',cost:{wood:25,metal:21,parts:6},work:59,rate:15},
  spring:{name:'Automatic pump',tech:'pumps',cost:{wood:18,metal:16,parts:5},work:44}
}
export function machineRate(sim,f){
  const def=machines[f.kind]
  if(!def)return 0
  if(f.kind==='spring'){
    const i=plots[f.id].zone
    return regions[i].water*(sim.byId(sourceId(i))?.lv===2?1.4:1)
  }
  return def.rate*faceBonus(sim,f)
}
export const buffer=f=>f.kind==='scrap'?20:f.kind==='spring'?Math.ceil(plots[f.id].limit):machines[f.kind].rate*2
export const loadFactor=S=>S.tech.winch?1.4:1
export function automate(sim,id){
  const f=sim.byId(id),def=machines[f?.kind]
  if(f?.type!=='field'||!def)return 'No machine for this site'
  if(spent(sim.S,f)&&f.kind!=='wood')return 'Deposit exhausted'
  if(f.automated||sim.S.jobs.some(j=>j.id===id))return 'Machine already installed or ordered'
  if(!sim.S.tech[def.tech])return 'Research this machinery first'
  return sim.createJob('machine',id,'Install '+def.name.toLowerCase(),def.cost,def.work)
}
export function pipeFeeds(S,f){
  return f.kind==='spring'&&f.automated&&S.regions[plots[f.id].zone].stage===3&&!f.haulOnly
}
export function lineStaffed(sim,b){
  if(!b||b.type!=='intake')return false
  const pump=sim.byId(springId(plots[b.id].zone))
  return pump?.automated?pipeFeeds(sim.S,pump)&&!pump.paused&&pump.motor!=='No steam':b.fit>=2
}
export function stepMachines(sim,dt){
  const S=sim.S
  for(const f of S.fields){
    const p=plots[f.id],r=S.regions[p.zone]
    if(f.released&&remaining(S,f)>0)f.released=false
    if(f.kind==='spring'){
      const intake=sim.byId(sourceId(p.zone))
      const recharge=regions[p.zone].water*(intake?.lv===2?1.4:1)*(r.hamlet?1.2:1)
      r.head=Math.min(p.limit,r.head+recharge*dt/24)
    }
    if(!f.automated)continue
    const max=buffer(f)
    // Aether drives run from either turbine. The motor cuts out on back
    // pressure, so leaving a machine unattended cannot waste a whole seam.
    const power=running(S,f)
    const n=Math.max(0,Math.min(remaining(S,f),max-f.bay,machineRate(sim,f)*dt/24))
    f.motor=f.paused?'Stopped':!power?(f.kind==='spring'?'No grid':'No steam'):f.bay>=max-1e-7?'Bay full':n<=0?(f.kind==='spring'?'Recharging':'Exhausted'):'Running'
    if(f.motor!=='Running')continue
    deduct(S,f,n)
    f.extracted=n
    f.bay+=n
  }
}
// Intake space reserves a trip, never permission to dig. Clear partial
// loads at shift end, on depletion and when a machine is paused.
function loadReady(sim,f,batch){
  const S=sim.S
  const closing=shiftOpen(S)&&S.hour>=(S.policy.long?20:17)
  return f.bay>=Math.min(batch,buffer(f))||remaining(S,f)<1e-7||
    closing||!shiftOpen(S)&&!f.automated||f.paused
}
export function harvest(sim,a,f,dt,hands=1,efficiency=1){
  const S=sim.S,op=operations[f.kind]
  const hunt=S.founding&&f.kind==='herd'
  if(hunt?!(a.track>=30):!a.rig&&!shiftOpen(S))return 0
  if(stockpiled(f)){
    const driver=a.rig==='master'||a.rig==='hauling'
    const canCarry=driver||(!a.rig&&f.kind!=='wood')
    const size=(driver?40:7.5)*loadFactor(S)
    const batch=driver?16:op.rate*5.5*loadFactor(S)
    function collect(){
      if(!canCarry||a.pack||!f.bay||!loadReady(sim,f,batch))return 0
      const n=Math.min(f.bay,size,hasRoom(sim,f))
      if(n<1e-7||n<batch&&n<f.bay&&f.bay<buffer(f)&&remaining(S,f)>0&&!f.paused)return 0
      stow(sim,a,f,op.key,n)
      releaseSpent(sim,f)
      return n
    }
    const loaded=collect()
    if(loaded||f.automated||a.rig==='hauling')return loaded
    const pile=f.bay||0
    const rate=op.rate*(f.kind==='wood'?.78:1)*hands*faceBonus(sim,f)*efficiency*(1-.36*S.dust)
    const n=Math.min(remaining(S,f),Math.max(0,buffer(f)-pile),rate*dt)
    if(n<1e-7)return 0
    deduct(S,f,n)
    f.bay=pile+n
    f.extracted=(f.extracted||0)+n
    f.labor+=hands
    const camp=campAt(sim,f)
    if(camp)camp.output+=n/dt
    if(!remaining(S,f))collect()
    return n
  }
  if(f.automated){
    if(a.pack||!f.bay)return 0
    const size=7.5*hands*loadFactor(S)
    const n=Math.min(size,f.bay,hasRoom(sim,f))
    if(n<1e-7)return 0
    // Wait for a useful load unless the shift or this seam is ending.
    const closing=S.hour>=(S.policy.long?20:17)
    if(!closing&&f.motor==='Running'&&remaining(S,f)>.001&&n<Math.min(size*.7,machineRate(sim,f)/4,hasRoom(sim,f)))return 0
    stow(sim,a,f,op.key,n)
    releaseSpent(sim,f)
    return n
  }
  if(!remaining(S,f))return 0
  const rate=op.rate*hands*faceBonus(sim,f)*(1-.36*S.dust)*efficiency
  const amount=Math.min(remaining(S,f),rate*(hunt?14:dt),hasRoom(sim,f))
  if(amount<1e-7)return 0
  if(f.kind==='herd'&&!campAt(sim,f))return 0
  const pack=a.pack??={site:f.id,key:op.key,n:0}
  if(f.kind==='herd')pack.game=true
  else {pack.raw=f.kind;pack.to??=receiver(sim,f.id,f.kind)?.id}
  deduct(S,f,amount)
  f.extracted=(f.extracted||0)+amount
  pack.n+=amount
  sim.inTransit[slot(pack)]=(sim.inTransit[slot(pack)]||0)+amount
  f.labor+=hands
  const camp=campAt(sim,f)
  if(camp)camp.output+=amount/dt
  if(hunt||pack.n>=hands*op.rate*5.5*loadFactor(S)||!remaining(S,f)){
    pack.ready=true
    sim.dirty=true
  }
  releaseSpent(sim,f)
  return amount
}
export const bayCapacity=b=>b.type==='farm'?52:16
export function stow(sim,a,b,key,amount){
  amount=Math.min(amount,b.bay||0)
  if(!(amount>=1e-7)||a.pack)return
  if(b.kind==='wood'&&a.rig!=='hauling'&&a.rig!=='master')return
  b.bay=Math.max(0,b.bay-amount)
  a.pack={key,site:b.id,n:amount,ready:true}
  if(b.kind||b.type==='farm')a.pack.raw=b.kind||'crops'
  if(a.pack.raw)a.pack.to=receiver(sim,b.id,a.pack.raw)?.id
  if(a.rig)a.maxLoad=40*loadFactor(sim.S)
  if(a.rig)a.bed=b.kind==='wood'?'logs':b.kind==='spring'?'cistern':b.kind?'hopper':'crates'
  const k=slot(a.pack)
  sim.inTransit[k]=(sim.inTransit[k]||0)+amount
  sim.dirty=true
}
// Each producing crew takes its own loads off site, so a long walk or
// a full store really does cost time. Empty the last bins before dusk.
export function pickUp(sim,p,b){
  if(p.pack)return
  const recipe=recipes[b.type]
  if(recipe&&b.id){
    const spare=b.spares>=1&&roomFor(sim,'parts',b.id)>.00001,key=spare?'parts':recipe.key
    const n=Math.min(spare?Math.floor(b.spares):b.outBay||0,12*loadFactor(sim.S),roomFor(sim,key,b.id))
    if(n<.00001||!spare&&n<8&&b.inBay?.[recipe.raw]&&sim.S.hour<17)return
    if(spare)b.spares-=n
    else b.outBay-=n
    p.pack={key,n,site:b.id,ready:true}
    sim.inTransit[key]=(sim.inTransit[key]||0)+n
    sim.dirty=true
    return
  }
  if(!b.bay)return
  const farm=b.type==='farm',key=farm?'food':'parts'
  const full=(farm?12:4)*loadFactor(sim.S)
  const close=sim.S.hour>=(sim.S.policy.long?20:17)
  if(!close&&b.bay<full)return
  stow(sim,p,b,key,Math.min(full,b.bay,farm?hasRoom(sim,{id:b.id,kind:'crops'}):roomFor(sim,key,b.id)))
}
export function deliver(sim,a,target){
  const {key,n,site}=a.pack
  const f=sim.byId(site),drop=sim.byId(target)
  // The hunter takes the cook's shift on return. Keep the batch with
  // its cook until it is ready, then walk the meals to a real bin.
  if(a.pack.game){
    if(drop?.type!=='hunter'||drop.fieldId!==site)return
    if(!a.pack.cooking){
      const S=sim.S
      if(S.people.filter(p=>p.drop===target&&p.pack?.game&&p.pack.cooking).length>=2){
        a.observedNote='Both lodge ovens occupied';return
      }
      const fuel=S.res.wood>=.15?'wood':'coal'
      if(S.res[fuel]<.15||S.res.water<.2){
        a.observedNote=S.res.water<.2?'Lodge needs water':'Lodge needs timber or coal'
        return
      }
      sim.flow(fuel,-.15,null,'Hunting lodge');sim.flow('water',-.2)
    }
    a.pack.cooking=(a.pack.cooking||0)+.25
    a.role='Lodge cook'
    a.note=a.observedNote='Cooking game at the lodge'
    if(a.pack.cooking*(drop.lv>1?9:6)>=n*1.15){
      a.pack.n*=1.15
      delete a.pack.game
      a.pack.lodge=drop.id
      sim.inTransit['raw:game']=Math.max(0,(sim.inTransit['raw:game']||0)-n)
      sim.inTransit.food=(sim.inTransit.food||0)+a.pack.n
      drop.cooked=(drop.cooked||0)+n
      sim.dirty=true
    }
    return
  }
  if(a.pack.raw){
    if(a.legacyDrop!=null){delete a.legacyDrop;sim.dirty=true;return}
    if(!drop||a.pack.raw==='wood'&&!['master','hauling'].includes(a.rig))return
    const amount=receive(drop,a.pack.raw,n)
    if(amount>0){
      const k=slot(a.pack)
      sim.inTransit[k]=Math.max(0,(sim.inTransit[k]||0)-amount)
      a.pack.n-=amount
      if(f)f.delivered=(f.delivered||0)+amount
      if(a.pack.n<1e-7){
        if(a.bed==='hopper')a.unloadUntil=sim.S.time+.5
        a.pack=null
      }
      sim.dirty=true
    }
    return
  }
  const staged=isRelay(drop)
  const amount=staged?Math.min(n,available(sim.S,drop,key)):sim.flow(key,n,target)
  if(staged)drop.bins[key]+=amount
  if(f&&!a.pack.transfer){
    f.delivered=(f.delivered||0)+amount
    if(f.type==='salvage'&&key==='parts')f.partsDelivered=(f.partsDelivered||0)+amount
  }
  sim.inTransit[key]=Math.max(0,(sim.inTransit[key]||0)-amount)
  a.pack.n-=amount
  if(a.pack.n<1e-6)a.pack=null
  else a.pack.ready=true
  sim.dirty=true
}
export {rawNames}
export function manifest(a){
  return (a.pack.n<.005?'Under 0.01':Number(a.pack.n.toFixed(2)))+' '+(a.pack.game?'raw game':a.pack.raw?rawNames[a.pack.raw]:goods[a.pack.key].toLowerCase())
}
export function assignFrame(sim,id,site){
  const r=sim.S.clickers[id],f=sim.byId(site)
  if(!r||r.rig!=='master')return 'Fit the Master rig first'
  if(site!=null){
    if(f?.type!=='field'||!operations[f.kind].tool)return 'Choose a haulable deposit'
    if(spent(sim.S,f))return 'Deposit exhausted'
    if(r.fieldId!=null&&r.fieldId!==site)return 'Recall this Clicker first'
  }
  if(r.pack)r.pack.ready=true
  r.fieldId=site
  sim.S.revision++
  r.task=null;r.path=[];r.acting=false;r.moving=false
  r.note=r.broken?'Out of service':r.parked?'Parked':r.outOfFuel?'Out of fuel':r.pack?'Carrying '+manifest(r):site==null?'Available for construction':'Posted to '+f.name
  sim.dirty=true
  return ''
}

// An assigned Master cannot be borrowed by a building job, including when
// waiting for space, at night or once a seam runs out.
export function workFieldRig(sim,r,dt,drive){
  const S=sim.S,f=rigField(sim,r)
  if(!r.pack&&r.rig==='hauling'&&(!f||r.task==='fillCistern')){
    const well=sim.byId(0)
    const tank=sim.stores.find(b=>b.type==='watertower'&&!towerPiped(S,b)&&!b.draining&&!b.isolated&&
      S.regions[plots[b.id].zone].integrity>0&&b.bins.water<60&&!S.clickers.some(a=>a.pack?.tank===b.id))
    if(tank&&well.bins.water>S.people.length+8){
      r.note='Collecting clean water';r.bed='cistern'
      if(drive(sim,r,'fillCistern',door(0),dt)){
        const n=-sim.flow('water',-Math.min(40*loadFactor(S),well.bins.water-S.people.length),0)
        r.pack={key:'water',site:0,tank:tank.id,n,transfer:true,ready:true}
        sim.inTransit.water=(sim.inTransit.water||0)+n
      }
      return true
    }
  }
  if(!f&&!r.pack){
    if(r.rig!=='hauling')return null
    const pickup=S.buildings.filter(b=>b.outBay>.001&&roomFor(sim,recipes[b.type].key,b.id)>.001&&
      (b.outBay>=6||!b.active||b.outBay>=recipes[b.type].cap-.01))
      .sort((a,b)=>b.outBay-a.outBay)
    const source=pickup.find(b=>r.task==='collect'+b.id)||pickup[0]
    if(source){
      const key=recipes[source.type].key
      r.bed='crates'
      r.note='Loading '+goods[key]+' · '+source.id
      if(drive(sim,r,'collect'+source.id,door(source.id),dt)){
        const n=Math.min(source.outBay,roomFor(sim,key,source.id))
        source.outBay-=n
        r.pack={site:source.id,n,key,ready:true}
        r.note='Loaded '+manifest(r)
        sim.inTransit[key]=(sim.inTransit[key]||0)+n
      }
      return true
    }
    r.acting=r.moving=false
    r.note='Standing by for freight'
    return false
  }
  const op=operations[f?.kind]
  if(haulDue(sim,r,f)){
    const {target,note}=destination(sim,r)
    r.note=note
    if(drive(sim,r,'unload'+target,door(target),dt)){
      const load=manifest(r)
      deliver(sim,r,target)
      if(!r.pack)r.note='Delivered '+load
      else r.acting=false
    }
    return true
  }
  if(r.rig==='hauling'){
    r.note='Collecting '+rawNames[f.kind]+' · '+f.name
    if(!drive(sim,r,'face'+f.id,workSpot(f,-1-r.id%2),dt))return true
    const n=Math.min(f.bay,40*loadFactor(S),hasRoom(sim,f))
    if(n<1e-7){
      r.acting=false;r.note='Waiting for '+rawNames[f.kind]+' · '+f.name
      return false
    }
    stow(sim,r,f,op.key,n)
    releaseSpent(sim,f)
    r.note='Loaded '+manifest(r)+' · '+f.name
    return true
  }
  r.note=f.name
  if(!drive(sim,r,'face'+f.id,workSpot(f,-1-r.id%2),dt))return true
  r.face=plots[f.id].a
  const hands=r.rig==='master'?masterHands:8
  r.acting=harvest(sim,r,f,dt,hands)>0
  r.note=f.name+' · '+(r.pack?'Loaded '+manifest(r):f.automated&&!spent(S,f)?'Waiting for a load':faceActivity(sim,f,r.acting))
  return r.acting
}
export const fieldPosts=(sim,f)=>[f,...sim.S.buildings.filter(b=>b.fieldId===f.id&&b.progress==null)]
export function adjustCrew(sim,id,delta){
  const f=sim.byId(id)
  if(f?.type!=='field')return 'Select a working face'
  const posts=fieldPosts(sim,f)
  const b=posts.find(p=>delta<0?p.slots>0:p.slots<(p===f?12:0))
  if(!b)return delta<0?'No workers on this shift':'All direct posts filled'
  return sim.slots(b.id,b.slots+delta)
}
