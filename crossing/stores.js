import {pumpOnline} from './supply.js'
import {names,goods} from './book.js'
import {roadDistance,plots,door} from './land.js'

// A bin is dedicated to one material. The HUD reports the sum of the bins,
// never the material in a pack, at a machine or waiting for a freight wagon.
const shed={food:160,wood:180,metal:120,coal:100,parts:45}
const warehouse={food:200,wood:160,metal:120,coal:100,parts:50}
export function capacity(S,b,k){
  if(b.progress!=null)return 0
  if(!b.id)return k==='water'?170+160*(S.hw.lv.pool-1):shed[k]||0
  if(b.type==='watertower'&&k==='water')return 180
  if(b.type==='warehouse')return (warehouse[k]||0)*b.lv
  return 0
}
export const available=(S,b,k)=>Math.max(0,capacity(S,b,k)-(b.bins?.[k]||0))
export const storeName=b=>b.id===0?'Heartwell':(b.type==='watertower'?'Tower ':'Store ')+b.id
export const loadSize=b=>Object.values(b.bins||{}).reduce((a,n)=>a+n,0)
export const isStore=b=>['heartwell','warehouse','watertower'].includes(b.type)&&b.progress==null
export const isRelay=b=>b?.type==='warehouse'&&plots[b.id].far
export const localRelays=(sim,id)=>plots[id]?.far?sim.relays.filter(b=>plots[b.id].zone===plots[id].zone&&!b.draining):[]
export function indexStores(sim){
  const S=sim.S
  sim.stores=S.buildings.filter(b=>isStore(b)&&!isRelay(b))
  sim.relays=S.buildings.filter(b=>isStore(b)&&isRelay(b))
  for(const b of sim.relays){
    b.bins??=Object.fromEntries(Object.keys(warehouse).map(k=>[k,0]))
    b.wagon??={...door(b.id),home:b.id,face:plots[b.id].a,travel:0,shipped:0,returning:false,path:[],note:'Waiting for cargo'}
  }
  sim.capacity={}
  for(const k of names){
    let total=0,inBin=0
    for(const b of sim.stores){
      const max=capacity(S,b,k)
      if(!max)continue
      total+=max
      b.bins??={}
      inBin+=b.bins[k]??=0
    }
    sim.capacity[k]=total
    // Old saves have town totals only. A new starter stock goes to the
    // original supply shed, with drinking water going to the basin.
    const delta=S.res[k]-inBin
    if(Math.abs(delta)>1e-7)adjustBins(sim,k,delta)
  }
}

// This is the single transaction boundary for costs, consumption, trade,
// gravity-fed water and deliveries. A courier can only unload where it stands.
function adjustBins(sim,k,delta,destination){
  const S=sim.S
  let remaining=delta
  const stores=destination!=null?[sim.byId(destination)]:sim.stores
  for(let i=0;i<stores.length;i++){
    const b=stores[delta>0&&k!=='water'?stores.length-1-i:i]
    if(b?.bins?.[k]==null||!capacity(S,b,k)||(delta>0&&b.draining))continue
    if(remaining>0&&b.type==='watertower'&&destination==null&&!pumpOnline(S,b))continue
    const amount=remaining>0?Math.min(remaining,available(S,b,k)):Math.max(remaining,-b.bins[k])
    b.bins[k]+=amount
    remaining-=amount
    if(Math.abs(remaining)<1e-9)break
  }
  return delta-remaining
}
export function changeStock(sim,k,delta,destination,record=true){
  const S=sim.S
  const value=Math.min(sim.cap(k)-S.res[k],Math.max(-S.res[k],delta))
  if(!value)return 0
  const moved=adjustBins(sim,k,value,destination)
  S.res[k]=Math.max(0,S.res[k]+moved)
  if(record)S.net[k]=(S.net[k]||0)+moved
  return moved
}
export function storesNear(sim,post,k){
  const S=sim.S
  return (isRelay(post)?sim.stores:[...sim.stores,...localRelays(sim,post.id)]).filter(b=>!b.draining&&capacity(S,b,k)>0)
    .sort((a,b)=>roadDistance(post.id,a.id,sim.S,true)-roadDistance(post.id,b.id,sim.S,true))
}
export function chooseStore(sim,post,key){
  const all=storesNear(sim,post,key)
  const priority=all.find(b=>b.id===post.store)
  return (priority&&available(sim.S,priority,key)>.0001?priority:
    all.find(b=>available(sim.S,b,key)>.0001)||priority||all[0])?.id??0
}
export function setDestination(sim,site,id,key){
  const post=sim.byId(site)
  if(!post||id!=null&&!storesNear(sim,post,key).some(b=>b.id===id))return 'Choose storage for '+goods[key].toLowerCase()
  post.store=id
  sim.dirty=true
  return ''
}

// Closing a bin takes its unused space off the network. Stock already in
// that bin can still be spent until a porter collects it.
export function townCapacity(sim,k){
  let cap=sim.capacity[k]||0
  for(const b of sim.stores)if(b.draining)cap-=available(sim.S,b,k)
  return Math.max(0,cap)
}
export function drain(sim,id){
  const b=sim.byId(id)
  if(!id||!b||!isStore(b))return 'The main shed stays open'
  if(!b.draining&&Object.values({...b.legacyRaw,...b.rawDock}).some(n=>n>0))return 'Wait for processing to finish'
  if(!b.draining&&!isRelay(b))for(const k in b.bins){
    const cap=townCapacity(sim,k)-capacity(sim.S,b,k)
    if(sim.S.res[k]+(sim.inTransit[k]||0)>cap+1e-6)return 'Need more room elsewhere for '+goods[k].toLowerCase()
  }
  b.draining=!b.draining
  sim.dirty=true
  return ''
}
export function collectBin(sim,p){
  const b=sim.byId(p.restock)
  if(!b?.draining||p.pack)return
  for(const k in b.bins){
    const space=sim.stores.reduce((v,a)=>v+(a.draining?0:available(sim.S,a,k)),0)-(sim.inTransit[k]||0)
    const n=Math.min(b.bins[k],space,12*(sim.S.tech.winch?1.4:1))
    if(n<.00001)continue
    const moved=-sim.flow(k,-n,b.id)
    p.pack={key:k,site:b.id,n:moved,ready:true,transfer:true}
    sim.inTransit[k]=(sim.inTransit[k]||0)+moved
    sim.dirty=true
    return
  }
}
