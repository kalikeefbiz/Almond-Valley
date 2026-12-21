import {plots,roadDistance} from './land.js'
import {types,goods} from './book.js'
import {stopReason} from './supply.js'

// All rates and utilities are per finished unit. Keep the old field IDs and
// pack.raw names on disk. Only the raw namespace can reserve receiving space.
export const recipes={
  lumber:{raw:'wood',key:'wood',size:24,cap:24,yield:1.2,rate:10,hand:1.5},
  mine:{raw:'coal',key:'coal',size:28,cap:24,yield:1,rate:10,hand:1.5,water:.1},
  foundry:{raw:'metal',key:'metal',size:24,cap:20,yield:.8,rate:6,crew:2,water:.25,coal:.35},
  salvage:{raw:'scrap',key:'metal',size:20,cap:16,yield:.8,rate:5,crew:2,hand:1,fuel:.15},
  kitchen:{raw:'crops',key:'food',size:24,cap:24,yield:1.25,rate:14,hand:6,water:.2,fuel:.1},
  heartwell:{raw:'spring',key:'water',size:80,yield:.95}
}
recipes.market=recipes.kitchen
export const rawNames={wood:'logs',metal:'iron ore',scrap:'scrap',coal:'raw coal',spring:'spring water',crops:'crops'}
export const processorType=kind=>Object.keys(recipes).find(k=>recipes[k].raw===kind)
export const rawSlot=(kind,id)=>'raw:'+kind+':'+id
export const slot=pack=>pack.raw?rawSlot(pack.raw,pack.to):pack.game?'raw:game':pack.key
export function room(b,kind){
  const r=recipes[b.type]
  if(r?.raw===kind)return Math.max(0,r.size-(b.inBay?.[kind]||0))
  if(b.wagon&&!b.draining)return Math.max(0,56-(b.rawDock?.[kind]||0))
  return 0
}
function reachable(c,site,b,kind,excludeRelay){
  const p=plots[site],q=plots[b.id],local=p.far&&q.far&&p.zone===q.zone
  if(q.far&&!local)return false
  if(b.wagon)return local&&!excludeRelay&&!b.draining&&(kind!=='wood'||c.S.regions[q.zone].grid)
  return recipes[b.type]?.raw===kind
}
export function receiver(c,site,kind,excludeRelay=false){
  let best,score=Infinity
  for(const b of c.receivers){
    if(b.progress!=null||!reachable(c,site,b,kind,excludeRelay))continue
    if(room(b,kind)-(c.inTransit?.[rawSlot(kind,b.id)]||0)<.00001)continue
    const d=roadDistance(site,b.id,c.S,true)+(b.wagon?50:0)
    if(d<score){score=d;best=b}
  }
  return best
}
export function receive(b,kind,n){
  const moved=Math.min(room(b,kind),n)
  if(moved>0){
    const bay=b.wagon?(b.rawDock??={}):(b.inBay??={})
    bay[kind]=(bay[kind]||0)+moved
  }
  return moved
}
export function migrate(c){
  const S=c.S
  for(const a of S.clickers)if(a.rig==='hauling')a.bed??=a.pack?.raw==='spring'?'cistern':
    a.pack?.raw&&a.pack.raw!=='wood'?'hopper':a.pack&&!a.pack.raw?'crates':'logs'
  if(S.freightVersion>=2)return
  // Honor the leg already on the road. A former store stop is a waypoint,
  // never a place to convert the load or spend it on a project.
  for(const a of [...S.people,...S.clickers]){
    if(!a.pack?.raw||!a.path?.length||a.pack.to!=null)continue
    const id=a.drop??Number(/^unload(\d+)$/.exec(a.task)?.[1])
    if(c.byId(id))a.legacyDrop=id
  }
  for(const b of S.buildings){
    for(const [kind,n] of Object.entries(b.yard||{})){
      let left=n
      while(left>1e-7){
        const dest=receiver(c,b.id,kind,true)
        if(!dest)break
        left-=receive(dest,kind,left)
      }
      // Overflow keeps its original owner until a matching apron opens.
      if(left>1e-7)(b.legacyRaw??={})[kind]=left
    }
    delete b.yard
  }
  for(const p of S.people)if(p.pack?.raw==='wood'||p.load?.key==='wood'){
    const stock=p.pack?.raw==='wood'?p.pack:p.load
    const f=S.fields.find(f=>f.kind==='wood'&&f.id===stock.site)||S.fields.find(f=>f.kind==='wood')
    const moved=Math.min(stock.n,Math.max(0,36-(f.bay||0)))
    f.bay=(f.bay||0)+moved
    if(moved<stock.n){
      const overflow=c.byId(0).legacyRaw??={}
      overflow.wood=(overflow.wood||0)+stock.n-moved
    }
    delete p.legacyDrop
    if(stock===p.pack)p.pack=null
    else p.load=null
  }
  S.freightVersion=2
}
export function processFacilities(c,dt){
  const S=c.S
  for(const b of S.buildings){
    if(b.legacyRaw)for(const [kind,n] of Object.entries(b.legacyRaw)){
      const target=receiver(c,b.id,kind,true)
      if(target)b.legacyRaw[kind]-=receive(target,kind,n)
      if(b.legacyRaw[kind]<1e-7)delete b.legacyRaw[kind]
    }
    const r=recipes[b.type]
    if(!r||!b.id||b.progress!=null)continue
    const plan=processingPlan(c,b)
    b.active=false;b.manual=false;b.throughput=0
    b.reason=plan.reason
    if(b.reason)continue
    const {input,space,hand,rate,stock,tank,water,fuel,wash,coal,wood}=plan
    const p=plots[b.id]
    let n=Math.min(space,input*r.yield,rate*dt)
    if(wash)n=Math.min(n,water/wash)
    if(r.coal)n=Math.min(n,coal/r.coal)
    if(fuel)n=Math.min(n,(wood+coal)/fuel)
    if(n<=0)continue
    const take=(key,v)=>{
      if(!v)return
      if(p.far)stock[key]=Math.max(0,stock[key]-v)
      else c.flow(key,-v,null,types[b.type].name+' '+b.id)
    }
    const burn=Math.min(wood,n*fuel)
    take('wood',burn)
    take('coal',n*(r.coal||0)+Math.max(0,n*fuel-burn))
    if(wash&&S.waterUse)S.waterUse[b.type]=(S.waterUse[b.type]||0)-n*wash*24/dt
    if(wash)c.flow('water',-n*wash,tank?.id)
    b.inBay[r.raw]=Math.max(0,input-n/r.yield)
    if(b.inBay[r.raw]<1e-8)delete b.inBay[r.raw]
    b.outBay=(b.outBay||0)+n
    b.active=true;b.manual=hand;b.throughput=n/dt
    if(b.type==='salvage')b.spares=(b.spares||0)+n*.05
    if(b.type==='foundry')b.hotUntil=S.time+4
  }
}

// This plan drives both the next processing tick and the player-facing
// diagnosis, including while paused immediately after changing a valve.
export function processingPlan(c,b){
  const S=c.S,r=recipes[b.type],p=plots[b.id]
  const input=b.inBay?.[r.raw]||0,space=r.cap-(b.outBay||0)
  const automatic=b.type==='lumber'&&c.byId(b.fieldId)?.automated
  const fault=stopReason(c,b)
  const hand=['No torque','No steam','No grid'].includes(fault)
  const hands=Math.min(b.slots,b.operators??b.here)
  const fraction=automatic&&!fault?1:Math.min(1,hands/(r.crew||1))
  const rate=fraction*(hand?r.hand:r.rate*(b.type==='foundry'&&b.lv>1?1.5:1))
  const store=p.far&&c.relays.find(a=>plots[a.id].zone===p.zone&&!a.draining&&(a.bins.coal||(!r.coal&&a.bins.wood)))
  const tank=p.far&&c.stores.find(a=>a.type==='watertower'&&plots[a.id].zone===p.zone&&plots[a.id].far&&!a.isolated&&a.bins.water>0)
  const stock=p.far?store?.bins||{}:S.res
  const water=p.far?tank?.bins.water||0:S.res.water
  const fuel=hand&&b.type==='salvage'?0:r.fuel||0
  const wash=hand&&b.type==='mine'?0:r.water||0
  const coal=stock.coal||0,wood=stock.wood||0
  const reason=b.isolated?'Valve closed':space<1e-6?'Bay full':!input?'No input':!fraction?'No crew':
    fault&&(!hand||!rate)?fault:wash&&!water?'No water':r.coal&&!coal||fuel&&!(wood+coal)?'No fuel':''
  return {reason,input,space,hand,rate,stock,tank,water,fuel,wash,coal,wood}
}
export function carrierHold(a,c){
  if(a.broken)return 'Needs repair'
  if(a.parked)return 'Parked'
  if(a.outOfFuel)return 'Out of fuel'
  if(a.sick)return 'Sick'
  if(a.stranded)return 'Bridge closed'
  if(c&&a.home!=null){
    const region=c.S.regions[plots[a.home].zone]
    if(!region.integrity)return 'Bridge closed'
    if(a.pack?.raw==='wood'&&!region.grid)return 'Needs Tow Rails'
  }
  return ''
}
export function inboundHold(c,b){
  const raw=recipes[b.type]?.raw
  if(!raw||!c.inTransit?.[rawSlot(raw,b.id)])return ''
  const a=[...c.S.clickers,...c.S.people,...c.relays.map(r=>r.wagon)]
    .find(a=>a.pack?.to===b.id&&a.pack.raw===raw&&carrierHold(a,c))
  if(!a)return ''
  const carrier=a.name||(a.home!=null?'Wagon '+a.home:'Clicker '+(a.id+1))
  return carrier+' · '+carrierHold(a,c)
}
export function processLabel(c,b){
  const r=recipes[b.type],plan=processingPlan(c,b)
  const local=plots[b.id].far?'local ':''
  switch(plan.reason){
    case 'No input':{
      const hold=inboundHold(c,b)
      return 'Waiting for '+rawNames[r.raw]+(hold?' · '+hold:'')+
        (!b.slots&&!(b.type==='lumber'&&c.byId(b.fieldId)?.automated)?' · no shift assigned':'')
    }
    case 'Bay full':return goods[r.key]+' output bay full'
    case 'No crew':{
      const crew=c.S.people.filter(p=>p.post===b.id)
      if(!b.slots)return 'No shift assigned'
      if(!crew.length)return 'No workers assigned'
      if(!b.fit)return 'No fit operators'
      if(crew.some(p=>p.pack))return 'Crew delivering freight'
      if(crew.some(p=>p.targetId===b.id&&p.path.length))return 'Crew en route'
      if(crew.some(p=>p.activity==='sheltering'))return 'Crew sheltering'
      if(crew.some(p=>p.dig!=null))return 'Crew at deposit'
      return crew.every(p=>p.activity!=='working')?'Crew off shift':'No operator on site'
    }
    case 'No water':return 'Needs '+local+'water'
    case 'No fuel':return 'Needs '+local+(r.coal?'coal':'timber or coal')
    case '':return (plan.hand?'Hand processing':'Processing')+' · up to '+Number(plan.rate.toFixed(2))+'/h'
    default:return plan.reason
  }
}
// A relay can stage loads without an open processor. Expose the ultimate
// receiver independently of the next leg so that queueing never hides it.
export function intakeState(c,site,kind){
  const type=processorType(kind)
  const open=receiver(c,site,kind,true)
  const matches=c.receivers.filter(b=>reachable(c,site,b,kind,true))
  const b=open||matches.find(b=>b.progress==null)||matches[0]
  if(!b)return {type,blocked:true,label:'Needs '+types[type].name}
  const name=types[b.type].name+(b.id?' '+b.id:'')
  if(b.progress!=null)return {type,b,blocked:true,label:name+' under construction'}
  const space=room(b,kind)
  const reserved=c.inTransit?.[rawSlot(kind,b.id)]||0
  const label=!open?name+(space<.00001?' · intake full':' · intake reserved'):
    name+(reserved>0?' · freight inbound':'')
  return {type,b,blocked:!open,reserved,label}
}
