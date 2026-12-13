import {chooseStore,storeName} from './stores.js'
import {plots,localFields,door,radial,range} from './land.js'
import {goods} from './book.js'

// Production per worker-hour at the face. A Master has the same shift and
// carrying schedule as the crew, scaled to the work of six and a half hands.
export const masterHands=6.5
export const reach=34
export const operations={
  coal:{key:'coal',name:'Coal',role:'Collier',verb:'Mining coal',rate:.78,tool:'excavation',works:'mine'},
  metal:{key:'metal',name:'Iron',role:'Miner',verb:'Cutting iron',rate:.655,tool:'excavation',works:'mine'},
  wood:{key:'wood',name:'Timber',role:'Cutter',verb:'Felling junipers',rate:.885,tool:'harvesting',works:'lumber'},
  herd:{key:'food',name:'Game',role:'Hunter',verb:'Gathering game',rate:.80,works:'hunter'},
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
}
export function remaining(S,f){
  if(!f)return 0
  if(f.kind==='scrap')return S.scrap
  return S.stocks[f.kind]
}
function deduct(S,f,amount){
  if(f.kind==='scrap')S.scrap=Math.max(0,S.scrap-amount)
  else S.stocks[f.kind]=Math.max(0,S.stocks[f.kind]-amount)
}
export function nearby(S,type,id,limit=reach){
  return S.fields.filter(f=>operations[f.kind].works===type&&range(plots[f.id],plots[id])<=limit)
    .sort((a,b)=>range(plots[a.id],plots[id])-range(plots[b.id],plots[id]))[0]
}
export function linkCamps(S){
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
  if(r.rig==='hauling')return sim.byId(localId('scrap'))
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
  return radial(p.a+(i<0?(i+1)*3.4:(i%8-3.5)*.95)/r,r)
}
export function shiftOpen(S){
  return S.hour>=(S.policy.long?5:6)&&S.hour<(S.policy.long?21:18)&&!(S.policy.rest&&S.temp>=35)
}
export function haulTo(sim,post,key=operations[post.kind]?.key){
  return chooseStore(sim,post,key)
}
export function destination(sim,actor){
  const pack=actor.pack
  const target=haulTo(sim,sim.byId(pack.site)||sim.byId(0),pack.key)
  return {target,note:'Taking '+manifest(actor)+' to '+storeName(sim.byId(target))}
}
export function roomFor(sim,key){
  return Math.max(0,sim.cap(key)-sim.S.res[key]-(sim.inTransit?.[key]||0))
}
export function hasRoom(sim,f){
  return roomFor(sim,operations[f.kind].key)
}
export function beginHarvest(sim){
  const S=sim.S
  sim.inTransit={}
  for(const list of [S.people,S.clickers])for(const a of list){
    if(a.pack)sim.inTransit[a.pack.key]=(sim.inTransit[a.pack.key]||0)+a.pack.n
  }
  for(const f of S.fields)f.here=f.labor=0
  for(const b of S.buildings)if(b.fieldId!=null)b.output=0
}
export function haulDue(sim,a,f){
  return a.pack&&(a.pack.ready||f?.id!==a.pack.site||!shiftOpen(sim.S)||remaining(sim.S,f)<=0||hasRoom(sim,f)<.001)
}
export function harvest(sim,a,f,dt,hands=1,efficiency=1){
  const S=sim.S,op=operations[f.kind]
  if(!shiftOpen(S)||!remaining(S,f))return 0
  const rate=op.rate*hands*faceBonus(sim,f)*(1-.36*S.dust)*efficiency
  const amount=Math.min(remaining(S,f),rate*dt,hasRoom(sim,f))
  if(amount<1e-7)return 0
  const pack=a.pack??={site:f.id,key:op.key,n:0}
  deduct(S,f,amount)
  pack.n+=amount
  sim.inTransit[op.key]=(sim.inTransit[op.key]||0)+amount
  f.labor+=hands
  const camp=campAt(sim,f)
  if(camp)camp.output+=amount/dt
  if(pack.n>=hands*op.rate*5.5||!remaining(S,f)){
    pack.ready=true
    sim.dirty=true
  }
  if(!remaining(S,f)){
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
  return amount
}
export const bayCapacity=b=>b.type==='farm'?52:16
export function stow(sim,a,b,key,amount){
  if(amount<1e-7||a.pack)return
  b.bay=Math.max(0,b.bay-amount)
  a.pack={key,site:b.id,n:amount,ready:true}
  sim.inTransit[key]=(sim.inTransit[key]||0)+amount
  sim.dirty=true
}
// Each producing crew takes its own loads off site, so a long walk or
// a full store really does cost time. Empty the last bins before dusk.
export function pickUp(sim,p,b){
  if(!b.bay||p.pack)return
  const farm=b.type==='farm',key=farm?'food':'parts'
  const full=farm?12:4
  const close=sim.S.hour>=(sim.S.policy.long?20:17)
  if(!close&&b.bay<full)return
  stow(sim,p,b,key,Math.min(full,b.bay,roomFor(sim,key)))
}
export function deliver(sim,a,target){
  const {key,n,site}=a.pack
  const f=sim.byId(site)
  const amount=sim.flow(key,n,target)
  if(f)f.delivered=(f.delivered||0)+amount
  sim.inTransit[key]-=amount
  a.pack.n-=amount
  if(a.pack.n<1e-6)a.pack=null
  else a.pack.ready=true
  sim.dirty=true
}
export function manifest(a){
  return Number(a.pack.n.toFixed(1))+' '+goods[a.pack.key].toLowerCase()
}
export function assignFrame(sim,id,site){
  const r=sim.S.clickers[id],f=sim.byId(site)
  if(!r||r.rig!=='master')return 'Fit the Master rig first'
  if(site!=null){
    if(f?.type!=='field'||!operations[f.kind].tool)return 'Choose timber, coal, iron or salvage'
    if(!remaining(sim.S,f))return 'Deposit exhausted'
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
  if(!f&&!r.pack)return null
  const source=sim.byId(r.pack?.site)
  const op=operations[(f||source)?.kind]
  if(haulDue(sim,r,f)){
    const {target,note}=destination(sim,r)
    r.note=note
    if(drive(sim,r,'unload'+target,door(target),dt))deliver(sim,r,target)
    return true
  }
  const off=!shiftOpen(S)
  r.note=f.name+' · '+(!remaining(S,f)?'Exhausted · recall needed':off?'Off shift':hasRoom(sim,f)<.001?'Stores full':op.verb)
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
