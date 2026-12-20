import {plots} from './land.js'

// Allocate whole drives in settlement order, with drinking water first.
// A rail connection carries electricity only. Steam never crosses a pass.
export const loads={
  heartwell:[18,0],lumber:[12,2],mine:[10,2],foundry:[20,4],salvage:[10,4],
  market:[8,2],kitchen:[8,2],warehouse:[0,2],workshop:[10,2],fabrication:[16,6],
  reclaim:[0,4],shade:[0,1],watertower:[4,2],utility:[6,2],generator:[0,0]
}
export const powered=S=>S.machine.fuel!==0&&(!S.hw.broken.turA||!S.hw.broken.turB)
export const steamUser=type=>type!=='heartwell'&&!!loads[type]
export const hotWork=type=>['workshop','fabrication','foundry'].includes(type)
export const mechanical=b=>['lumber','mine','foundry','salvage','market','kitchen'].includes(b.type)||b.type==='field'&&b.kind!=='spring'
export const towerPiped=(S,b)=>!plots[b.id].far||S.regions[plots[b.id].zone].stage===3
export const pumpOnline=(S,b)=>towerPiped(S,b)&&!b.isolated&&powered(S)&&b.grid!==false&&
  (!plots[b.id].far||S.regions[plots[b.id].zone].integrity>0)
export const running=(S,b)=>!b.isolated&&(plots[b.id].far||powered(S))&&b.steam!==false&&(mechanical(b)||b.grid!==false)
export function stopReason(c,b){
  if(b.isolated)return 'Valve closed'
  if(b.type==='generator')return b.active?'':b.reason||'Standby'
  if(b.type==='watertower')return pumpOnline(c.S,b)?'':!towerPiped(c.S,b)?'Cistern supply':'Pump offline'
  if(!plots[b.id].far&&!powered(c.S))return 'No steam'
  if(b.steam===false)return 'No torque'
  if(!mechanical(b)&&b.grid===false)return 'No grid'
  if(hotWork(b.type)&&(b.type!=='workshop'||b.lv>1)&&c.S.temp>=43&&!c.shaded(b))return 'Too hot · needs mist'
  return ''
}
export function distribute(c,dt=0){
  const S=c.S,h=S.hw
  const cap=powered(S)?Math.round(['turA','turB'].reduce((a,k)=>a+(h.broken[k]?0:h.cond[k]),0)*(1+.18*(h.lv.tur-1))*(h.overdrive?1.52:1)):0
  const power=S.power={cap,used:0,demand:0,gridCap:Math.floor(cap/2),gridUsed:0,gridOk:cap>0,ratio:1}
  for(const r of S.regions){
    r.steamCap=r.steamUsed=0
    r.grid=!!(r.paved&&r.integrity>0&&power.gridUsed+6<=power.gridCap)
    if(r.grid)power.gridUsed+=6
  }
  for(const b of S.buildings){
    if(b.type!=='generator'||b.progress!=null)continue
    const z=plots[b.id].zone,r=S.regions[z]
    const store=c.relays.find(a=>plots[a.id].zone===z&&!a.draining&&(a.bins.coal||a.bins.wood))
    const coal=Math.min(store?.bins.coal||0,.25*dt)
    const wood=Math.max(0,(.25*dt-coal)*2.6)
    const water=c.stores.find(a=>a.type==='watertower'&&plots[a.id].far&&plots[a.id].zone===z&&!a.draining&&!a.isolated&&a.bins.water>=.2*dt)
    b.active=!!(!b.isolated&&b.here&&store&&store.bins.wood>=wood&&water&&water.bins.water>0)
    b.reason=b.active?'':b.isolated?'Valve closed':!b.here?'No crew':!water||!water.bins.water?'No local water':'No local fuel'
    if(!b.active)continue
    if(dt){
      store.bins.coal-=coal
      store.bins.wood-=wood
      c.flow('water',-.2*dt,water.id)
    }
    r.steamCap+=50
  }
  for(const b of c.posts){
    const drive=b.type==='field'&&b.automated
    const spec=drive?(b.kind==='spring'?[0,4]:[b.kind==='wood'?6:10,0]):loads[b.type]
    if(!spec||b.progress!=null)continue
    const [steam,grid]=spec,p=plots[b.id],r=p.far&&S.regions[p.zone]
    const idle=b.type!=='heartwell'&&!drive&&!b.slots&&!['warehouse','watertower','shade'].includes(b.type)&&!c.byId(b.fieldId)?.automated
    const open=!idle&&!b.isolated&&!b.paused
    b.grid=!!(open&&(!r||r.grid)&&power.gridUsed+grid<=power.gridCap)
    if(b.grid)power.gridUsed+=grid
    b.steam=!!(open&&(r?r.steamUsed+steam<=r.steamCap:power.used+steam<=cap))
    if(!open)continue
    if(!r)power.demand+=steam
    if(b.steam){
      if(r)r.steamUsed+=steam
      else power.used+=steam
    }
  }
  power.ratio=power.demand?power.used/power.demand:1
}
export function valve(c,id){
  const b=c.byId(id)
  if(!b||!steamUser(b.type)||b.progress!=null)return 'Select a completed steam connection'
  b.isolated=!b.isolated
  distribute(c)
  c.dirty=true
  return ''
}
