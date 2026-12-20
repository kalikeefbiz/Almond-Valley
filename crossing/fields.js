import {receiver,receive,recipes,room,slot,rawSlot} from './facilities.js'
import {running,towerPiped} from './supply.js'
import {chooseStore,storeName,localRelays,available,isRelay} from './stores.js'
import {plots,localFields,basins,springId,sourceId,regions,door,range} from './land.js'
import {goods} from './book.js'

// Production per worker-hour at the face. A Master has the same shift and
// carrying schedule as the crew, scaled to the work of six and a half hands.
export const masterHands=6.5
export const reach=34
export const operations={
  coal:{key:'coal',name:'Coal',role:'Collier',verb:'Mining coal',rate:.78,tool:'excavation',works:'mine'},
  metal:{key:'metal',name:'Iron ore',role:'Miner',verb:'Cutting iron',rate:.655,tool:'excavation',works:'mine'},
  wood:{key:'wood',name:'Logs',role:'Cutter',verb:'Felling junipers',rate:.885,tool:'harvesting',works:'lumber'},
  herd:{key:'food',name:'Game',role:'Hunter',verb:'Gathering game',rate:.80,works:'hunter'},
  spring:{key:'water',name:'Water',role:'Water carrier',verb:'Drawing water',rate:1.39,tool:'hauling'},
  scrap:{key:'metal',name:'Salvage',role:'Salvager',verb:'Recovering scrap',rate:.56,tool:'hauling'}
}
export const worksAt=type=>['mine','hunter','lumber'].includes(type)
export const localId=kind=>localFields.find(id=>plots[id].kind===kind)
export function makeField(id){
  const {name,kind}=plots[id]
  return {type:'field',name,kind,id,lv:1,progress:null,slots:0,assigned:0,fit:0,here:0,labor:0,delivered:0}
}
export function initFields(S){
  S.res.coal??=32
  S.stocks.coal??=plots[localId('coal')].limit
  for(const read of S.stockReadings||[])read.coal??=S.res.coal
  S.fields??=localFields.map(makeField)
  for(const f of S.fields)if(f.automated&&f.kind==='wood'){
    f.slots=0
    for(const b of S.buildings)if(b.fieldId===f.id)b.slots=0
  }
}
export function remaining(S,f){
  if(!f)return 0
  const p=plots[f.id]
  if(p.far)return S.regions[p.zone].cache[f.kind]
  if(f.kind==='spring')return S.regions[plots[f.id].zone].head
  if(f.kind==='scrap')return S.scrap
  return S.stocks[f.kind]
}
function deduct(S,f,amount){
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
export function rigField(sim,r){
  if(r.fieldId!=null)return sim.byId(r.fieldId)
  if(r.rig==='hauling'){
    if(r.pack)return sim.byId(r.pack.site)
    const fields=sim.S.fields.filter(f=>['wood','metal','coal'].includes(f.kind)&&f.bay>0&&hasRoom(sim,f)>.001)
    return fields.find(f=>r.task==='face'+f.id)||fields.sort((a,b)=>b.bay-a.bay)[0]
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
    return {target:b?.id??pack.site,note:b?'Taking '+manifest(actor)+' to plot '+b.id:'Awaiting a processor · '+manifest(actor)}
  }
  const target=haulTo(sim,sim.byId(pack.lodge) || sim.byId(pack.site)||sim.byId(0),pack.key)
  return {target,note:'Taking '+manifest(actor)+' to '+storeName(sim.byId(target))}
}
export function roomFor(sim,key,site){
  const staging=localRelays(sim,site).reduce((n,b)=>n+available(sim.S,b,key),0)
  return Math.max(0,sim.cap(key)-sim.S.res[key]+staging-(sim.inTransit?.[key]||0))
}
export function hasRoom(sim,f){
  if(f.kind==='herd')return Math.min(16-(sim.inTransit?.['raw:game']||0),roomFor(sim,'food',f.id)/1.15)
  const b=receiver(sim,f.id,f.kind)
  return b?room(b,f.kind)-(sim.inTransit?.[rawSlot(f.kind,b.id)]||0):0
}
export function beginHarvest(sim){
  const S=sim.S
  sim.inTransit={}
  for(const list of [S.people,S.clickers,sim.relays.map(b=>b.wagon)])for(const a of list){
    if(!a.pack)continue
    const k=slot(a.pack)
    sim.inTransit[k]=(sim.inTransit[k]||0)+a.pack.n
  }
  for(const f of S.fields)f.here=f.labor=0
  for(const b of S.buildings)if(b.fieldId!=null)b.output=0
}
export function haulDue(sim,a,f){
  return a.pack&&(a.pack.ready||f?.id!==a.pack.site||!shiftOpen(sim.S)||remaining(sim.S,f)<=0||hasRoom(sim,f)<.001)
}
export function spent(S,f){
  if(f.kind==='wood'&&!plots[f.id].far&&S.tech.forestry&&S.res.water>S.people.length)return false
  return f.kind!=='spring'&&remaining(S,f)<1e-7&&!(f.bay>1e-7)
}
export function releaseSpent(sim,f){
  const S=sim.S
  if(!spent(S,f)||f.released)return
  f.released=true
  f.slots=0
  for(const b of S.buildings)if(b.fieldId===f.id)b.slots=0
  for(const p of crewAt(sim,f)){
    p.post=null
    if(p.pack)p.pack.ready=true
    sim.memory(p,'Worked the last shift at '+f.name+'.')
  }
  sim.log(f.name+' depleted. Crew released.'+(framesAt(sim,f).length?' Recall the Clicker.':''),'warn',f.id)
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
export const buffer=f=>f.kind==='spring'?Math.ceil(plots[f.id].limit):machines[f.kind].rate*2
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
    f.motor=f.paused?'Stopped':!power?'No steam':f.bay>=max-.001?'Bay full':n<=0?(f.kind==='spring'?'Recharging':'Exhausted'):'Running'
    if(f.motor!=='Running')continue
    deduct(S,f,n)
    f.bay+=n
  }
}
export function harvest(sim,a,f,dt,hands=1,efficiency=1){
  const S=sim.S,op=operations[f.kind]
  if(!shiftOpen(S))return 0
  const heavy=['metal','coal'].includes(f.kind)&&S.clickers.filter(a=>a.rig==='hauling'&&!a.broken).length>=2
  if(f.kind==='wood'||heavy){
    // Logs never go into a settler pack. A posted Master can both cut
    // and load. An automatic Hauler only lifts what already exists.
    const driver=a.rig==='master'||a.rig==='hauling'
    const pile=f.bay||0
    if(driver&&pile&&(hasRoom(sim,f)<=pile||pile>=16||remaining(S,f)<.001||S.hour>=(S.policy.long?19:16))){
      const n=Math.min(pile,40*loadFactor(S),hasRoom(sim,f))
      if(n>.00001){
        stow(sim,a,f,op.key,n)
        releaseSpent(sim,f)
        return n
      }
    }
    if(f.automated||a.rig==='hauling')return 0
    const n=Math.min(remaining(S,f),Math.max(0,buffer(f)-pile),op.rate*.78*dt*hands*faceBonus(sim,f)*efficiency*(1-.36*S.dust))
    if(n>0){
      deduct(S,f,n)
      f.bay=pile+n
      f.labor+=hands
      const camp=campAt(sim,f)
      if(camp)camp.output+=n/dt
    }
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
  const amount=Math.min(remaining(S,f),rate*dt,hasRoom(sim,f))
  if(amount<1e-7)return 0
  if(f.kind==='herd'&&!campAt(sim,f))return 0
  const pack=a.pack??={site:f.id,key:op.key,n:0}
  if(f.kind==='herd')pack.game=true
  else {pack.raw=f.kind;pack.to??=receiver(sim,f.id,f.kind)?.id}
  deduct(S,f,amount)
  pack.n+=amount
  sim.inTransit[slot(pack)]=(sim.inTransit[slot(pack)]||0)+amount
  f.labor+=hands
  const camp=campAt(sim,f)
  if(camp)camp.output+=amount/dt
  if(pack.n>=hands*op.rate*5.5*loadFactor(S)||!remaining(S,f)){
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
    const spare=b.spares>=1,key=spare?'parts':recipe.key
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
      if(S.people.filter(p=>p.drop===target&&p.pack?.game&&p.pack.cooking).length>=2)return
      const fuel=S.res.wood>=.15?'wood':'coal'
      if(S.res[fuel]<.15||S.res.water<.2)return
      sim.flow(fuel,-.15);sim.flow('water',-.2)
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
  if(f&&!a.pack.transfer)f.delivered=(f.delivered||0)+amount
  sim.inTransit[key]=Math.max(0,(sim.inTransit[key]||0)-amount)
  a.pack.n-=amount
  if(a.pack.n<1e-6)a.pack=null
  else a.pack.ready=true
  sim.dirty=true
}
export const rawNames={wood:'logs',metal:'iron ore',scrap:'scrap',coal:'raw coal',spring:'spring water',crops:'crops'}
export function manifest(a){
  return Number(a.pack.n.toFixed(1))+' '+(a.pack.game?'raw game':a.pack.raw?rawNames[a.pack.raw]:goods[a.pack.key].toLowerCase())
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
  r.note=site==null?'Returning to construction':'Posted to '+f.name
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
        sim.inTransit[key]=(sim.inTransit[key]||0)+n
      }
      return true
    }
    r.acting=r.moving=false
    r.note='Standing by · automatic log freight'
    return false
  }
  const source=sim.byId(r.pack?.site)
  const op=operations[(f||source)?.kind]
  if(haulDue(sim,r,f)){
    const {target,note}=destination(sim,r)
    r.note=note
    if(drive(sim,r,'unload'+target,door(target),dt))deliver(sim,r,target)
    return true
  }
  const off=!shiftOpen(S)
  if(r.rig==='hauling'){
    r.note='Collecting '+rawNames[f.kind]+' · '+f.name
    if(!drive(sim,r,'face'+f.id,workSpot(f,-1-r.id%2),dt))return true
    const n=Math.min(f.bay,40*loadFactor(S),hasRoom(sim,f))
    if(n<.001||n<Math.min(16,buffer(f)/2)&&remaining(S,f)>.001&&S.hour<16&&hasRoom(sim,f)>n){
      r.acting=false;r.note='Waiting for '+rawNames[f.kind]+' · '+f.name
      return false
    }
    stow(sim,r,f,op.key,n)
    releaseSpent(sim,f)
    return true
  }
  r.note=f.name+' · '+(spent(S,f)?'Exhausted · recall needed':off?'Off shift':hasRoom(sim,f)<.001?'Stores full':f.automated?f.bay?'Collecting':'Awaiting a load':op.verb)
  if(!drive(sim,r,'face'+f.id,workSpot(f,-1-r.id%2),dt))return true
  r.face=plots[f.id].a
  const hands=r.rig==='master'?masterHands:8
  r.acting=harvest(sim,r,f,dt,hands)>0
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
