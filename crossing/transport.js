import {door,move,plots,route,terrain} from './land.js'
import {available,chooseStore,storeName} from './stores.js'
import {intakeState,rawNames,receiver,receive,rawSlot,room} from './facilities.js'
import {goods,types} from './book.js'

export const wagonLimit=r=>r.grid&&r.integrity>0?56:28
const located=(id,i)=>plots[id]?.far&&plots[id].zone===i
const worksHere=(sim,p,i)=>located(sim.byId(p.post)?.fieldId??p.post,i)
export function census(sim,i){
  const S=sim.S
  const houses=S.buildings.filter(b=>located(b.id,i)&&b.progress==null&&b.type==='frontier')
  const residents=S.people.filter(p=>located(p.homeId,i))
  const workers=S.people.filter(p=>worksHere(sim,p,i))
  const neighbors=workers.filter(p=>located(p.homeId,i))
  const stores=sim.relays.filter(b=>located(b.id,i))
  return {houses,residents,workers,neighbors,stores}
}
// Move people at the next change of activity. A resident keeps the exact
// same world position, shift, pack and relatives. Prefer a slot beside kin.
export function settle(sim,i){
  const {houses,residents,workers}=census(sim,i)
  if(!houses.length)return 'Build a bunkhouse here first'
  if(!workers.length)return 'Assign a shift in the basin first'
  const open=houses.flatMap(b=>Array(Math.max(0,[4,7,9][b.lv-1]-b.occupants)).fill(b.id))
  const incoming=workers.filter(p=>!located(p.homeId,i))
  const visitors=residents.filter(p=>!workers.includes(p))
  let changed=0
  function moveIn(p,room){
    p.homeId=room
    sim.memory(p,'Moved to '+terrain[i].name+' to live near the shift.')
    changed++
  }
  for(const p of incoming){
    const kin=sim.person(p.kin)
    if(open.length){
      moveIn(p,open.splice(Math.max(0,open.indexOf(kin?.homeId)),1)[0])
    }else if(visitors.length){
      const other=visitors.shift(),home=other.homeId
      other.homeId=p.homeId
      sim.memory(other,'Traded beds to shorten the walk to work.')
      moveIn(p,home)
    }
  }
  for(const p of workers){
    const kin=sim.person(p.kin)
    if(open.length&&kin&&kin.post==null&&!located(kin.homeId,i)&&located(p.homeId,i)){
      moveIn(kin,open.splice(Math.max(0,open.indexOf(p.homeId)),1)[0])
    }
  }
  if(!changed)return incoming.length?'Add local beds to move more workers':'Everyone on shift already lives nearby'
  sim.log(changed+' moved to '+terrain[i].name+'.','good',houses[0].id)
  sim.dirty=true
  return ''
}

function travel(sim,w,id,dt){
  if(w.drop!==id){
    w.drop=id
    w.path=route(w,door(id),.36,sim.S)
  }
  const d=move(w,dt*22,sim.S)
  w.travel+=d
  if(w.stranded)w.note='Waiting for a bridge repair'
  return !w.path.length
}
function dispatch(sim,b,w,r){
  const S=sim.S,limit=wagonLimit(r)
  let hold=''
  for(const [raw,n] of Object.entries(b.rawDock||{})){
    if(!n)continue
    if(raw==='wood'&&!r.grid){hold='Logs need Tow Rails';continue}
    const to=receiver(sim,b.id,raw,true)
    if(!to){hold=intakeState(sim,b.id,raw).label;continue}
    const k=rawSlot(raw,to.id),size=Math.min(limit,n,room(to,raw)-(sim.inTransit[k]||0))
    if(size<.0001)continue
    w.pack={raw,key:raw==='scrap'?'metal':raw==='crops'?'food':raw,site:b.id,to:to.id,ready:true,n:size}
    b.rawDock[raw]-=size
    sim.inTransit[k]=(sim.inTransit[k]||0)+size
    return
  }
  // Rotate materials so a working mine cannot starve the other suppliers.
  const keys=Object.keys(b.bins)
  const boiler=S.buildings.some(a=>a.type==='generator'&&plots[a.id].zone===plots[b.id].zone)
  for(let j=0;j<keys.length;j++){
    const index=(j+(w.next||0))%keys.length,key=keys[index]
    const reserve=boiler&&(key==='coal'||key==='wood'&&b.bins.coal<1)?24:0
    const size=Math.min(limit,b.bins[key]-(b.draining?0:reserve),sim.cap(key)-S.res[key]-(sim.inTransit[key]||0))
    if(!b.bins[key])continue
    if(size<.0001){
      hold||=reserve&&!b.draining&&b.bins[key]<=reserve?goods[key]+' reserved for local boiler':goods[key]+(sim.cap(key)-S.res[key]<.0001?' bins full in town':' bin space reserved in town')
      continue
    }
    if(size<9&&!b.draining&&S.hour<17&&S.hour>=6&&S.res[key]>12){hold||='Gathering '+goods[key].toLowerCase()+' until 17:00';continue}
    b.bins[key]-=size
    w.pack={key,site:b.id,ready:true,n:size}
    sim.inTransit[key]=(sim.inTransit[key]||0)+size
    w.next=(index+1)%keys.length
    return
  }
  w.note=hold||'Waiting for cargo'
}
// Local bins and wagon loads never count as usable town stock. A wagon
// waits with its cargo if a crossing breaks or a buyer fills the last bin.
export function transport(sim,dt){
  const S=sim.S
  for(const b of sim.relays){
    const i=plots[b.id].zone,r=S.regions[i],w=b.wagon
    if(w.returning){
      w.note='Returning to '+storeName(b)
      if(travel(sim,w,b.id,dt)){w.returning=false;w.note='Waiting for cargo'}
      continue
    }
    if(!w.pack){
      if(!r.integrity){w.note='Bridge closed';continue}
      dispatch(sim,b,w,r)
      if(!w.pack)continue
    }
    const {key,n}=w.pack
    const raw=w.pack.raw
    let dest=raw?w.pack.to:chooseStore(sim,b,key)
    if(raw&&(!sim.byId(dest)||!room(sim.byId(dest),raw)))dest=w.pack.to=receiver(sim,b.id,raw,true)?.id
    if(dest==null){w.note=intakeState(sim,b.id,raw).label;continue}
    const drop=sim.byId(dest)
    if(raw==='wood'&&!r.grid){w.note='Waiting for Tow Rails';continue}
    w.note=Number(n.toFixed(1))+' '+(raw?rawNames[raw]+' to '+types[drop.type].name:goods[key].toLowerCase()+' to '+storeName(drop))
    if(!travel(sim,w,dest,dt))continue
    if(!raw&&available(S,drop,key)<.00001){w.note='Waiting for space at '+storeName(drop);continue}
    const moved=raw?receive(drop,raw,n):sim.flow(key,n,dest)
    w.shipped+=moved
    r.shipped=(r.shipped||0)+moved
    const ledger=raw?rawSlot(raw,dest):key
    sim.inTransit[ledger]=Math.max(0,(sim.inTransit[ledger]||0)-moved)
    w.pack.n-=moved
    if(w.pack.n<.00001){
      if(!r.firstWagon){
        r.firstWagon=true
        S.society.arrivals.push(terrain[i].name)
        sim.log('First wagon in from '+terrain[i].name+'.','good',dest)
      }
      w.pack=null;w.returning=true
      w.note='Returning to '+storeName(b)
    }
  }
}
export function settlement(sim,i){
  const r=sim.S.regions[i]
  if(r.pass!==2)return
  const {neighbors,stores}=census(sim,i)
  r.satellite=!!(neighbors.length&&stores.length)
  if(r.satellite&&!r.founded){
    r.founded=sim.S.day
    sim.trust(3)
    sim.log(terrain[i].name+' founded. Residents run their first satellite.','good',stores[0].id)
    for(const p of neighbors)sim.memory(p,'Helped found the settlement at '+terrain[i].name+'.')
    sim.S.revision++
  }
}
