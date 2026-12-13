import {goods,types,rigs} from './book.js'
import {plots,roadDistance} from './land.js'
import {capacity,available,storeName,storesNear} from './stores.js'
import {operations,masterHands,remaining,fieldPosts,campAt,crewAt,framesAt,faceBonus,shiftOpen,haulTo,manifest,roomFor} from './fields.js'
import {icon,portrait,fmt,pc,btn,tile,row,line,action,actions,option,meter,stats,h,small} from './widgets.js'

const carriers=c=>[...c.S.people,...c.S.clickers].filter(a=>a.pack)
const identity=p=>p.name||'Clicker '+(p.id+1)
const passenger=p=>row((p.name?'person:':'clicker:')+p.id,'<b>'+identity(p)+'</b><small>'+manifest(p)+'</small>',p.name?portrait(p.modelIndex):icon('fleet'),p.pack.ready?'Loaded':'Filling')
const badge=n=>Number(n.toFixed(1))
export function fieldLink(c,f){
  const op=operations[f.kind],workers=crewAt(c,f),rigs=framesAt(c,f)
  const left=remaining(c.S,f)
  const detail=f.automated?'Powered · '+fmt(f.bay)+' waiting':workers.length?workers.length+' on shift':'No crew'
  return row('field:'+f.id,'<b>'+f.name+'</b><small>'+op.name+' · '+detail+(rigs.length?' · '+rigs.length+' Clicker':'')+'</small>',icon(op.key),left?fmt(left):'Spent')
}
export function fieldsList(app){
  const {c,S}=app
  return stats(['Free builders',S.spare],['Free Masters',S.clickers.filter(r=>r.rig==='master'&&!r.broken&&r.fieldId==null).length],['Loads',carriers(c).length])+
    actions(action('siteMap','View deposits',true,'map'),action('tab:Stores','Storage',false,'case'))+
    h('Valley deposits · remaining')+S.fields.map(f=>fieldLink(c,f)).join('')+
    small('Tap a site to set a daily shift. A posted Master stays off construction until recalled.')
}
export function storeBins(c,b){
  const S=c.S
  let str=''
  for(const [k,v] of Object.entries(b.bins||{})){
    const cap=capacity(S,b,k)
    str+=row('resources:'+k,'<b>'+goods[k]+'</b>'+meter(v/cap,v>=cap-.01?'warn':k==='water'?'cool':''),icon(k),fmt(v)+' / '+cap)
  }
  const incoming=carriers(c).filter(a=>a.drop===b.id||a.task==='unload'+b.id)
  if(incoming.length)str+=h('Approaching')+incoming.map(passenger).join('')
  return str
}
export function warehouses(app){
  const {c}=app,loads=carriers(c)
  return small('Goods enter stock on delivery. Each store reserves separate bins for each material.')+c.stores.map(b=>{
    const count=Object.values(b.bins).reduce((a,x)=>a+x,0)
    const total=Object.keys(b.bins).reduce((v,k)=>v+capacity(c.S,b,k),0)
    return row('bins:'+b.id,'<b>'+storeName(b)+'</b>'+meter(count/total),icon(b.id===0?'well':b.type==='watertower'?'water':'case'),fmt(count)+' / '+total)
  }).join('')+actions(action('plan:warehouse','Storehouse'),action('plan:watertower','Water tower'))+
    h('Freight · '+loads.length+' loads')+(loads.map(passenger).join('')||small('No goods in transit.'))
}
export function freightPicker(c,b,k){
  const dest=haulTo(c,b,k),stores=storesNear(c,b,k)
  const auto=b.store==null,at=storeName(c.byId(dest))
  let body=h('Deliver '+goods[k].toLowerCase()+' to')+
    option('destination:'+b.id+':auto','Nearest open store','Now serving '+at,auto?'check':'case',auto)
  for(const depot of stores){
    const id=depot.id,active=b.store===id
    const distance=roadDistance(b.id,id)
    body+=option('destination:'+b.id+':'+id,storeName(depot),Math.round(distance)+' m by road · '+fmt(available(c.S,depot,k))+' free',active?'check':'case',active)
  }
  body+=small('If a bin fills, carriers divert to the nearest open store.')+actions(action('bins:'+dest,'Inspect '+at,false,'focus'))
  const loads=carriers(c).filter(a=>a.pack.site===b.id)
  if(loads.length)body+=h('On the road')+loads.map(passenger).join('')
  return body
}
export function recall(r){
  return option('postFrame:'+r.id+':free','Recall Master '+(r.id+1),'Finish any load and return to construction.','fleet',true)
}
export function deposit(app,f){
  const {c,S,page}=app,op=operations[f.kind],left=remaining(S,f)
  const copies=framesAt(c,f),crew=crewAt(c,f),posts=fieldPosts(c,f),camp=campAt(c,f)
  if(page.tab==='Freight')return freightPicker(c,f,op.key)
  if(page.tab==='Improve'){
    let str=''
    if(camp)str+=option('building:'+camp.id,types[camp.type].name+' · '+camp.id,'All extraction here gains '+pc(faceBonus(c,f)-1)+'.','build')
    else if(op.works)str+=option('plan:'+op.works,'Build a '+types[op.works].name.toLowerCase(),'Equip workers and Clickers here. +25% extraction.','build')
    else str+=small('No further upgrades for this site.')
    return str
  }
  const slots=posts.reduce((n,b)=>n+b.slots,0)
  const carried=carriers(c).reduce((n,a)=>a.pack.site===f.id?n+a.pack.n:n,0)
  const vacant=slots-crew.length,fit=crew.filter(p=>!p.sick).length
  let text=stats(['Remaining',fmt(left)],['In transit',badge(carried)],['Delivered',fmt(f.delivered)])
  if(!left&&!f.bay)text+=small('Exhausted. The shift is released.'+(copies.length?' Recall the Clicker below.':''))
  else{
    text+='<div class="row"><span class="grow"><b>Daily shift · '+fit+' fit</b><small>'+S.spare+' free builders · '+f.here+' here</small></span>'+
      tile('crew:'+f.id+':-1','minus','Remove worker from shift')+'<b>'+slots+'</b>'+tile('crew:'+f.id+':1','plus','Add worker to shift')+'</div>'
    if(vacant)text+=option('people:Shifts',vacant+' open posts','Release workers or reassign a resident.','people')
    else text+=small((S.policy.long?'05–21':'06–18')+' · '+(roomFor(c,op.key)<.001?'Storage full':!shiftOpen(S)?'Off duty':!crew.length&&!copies.length?'Open':op.verb)+' · '+badge(op.rate*faceBonus(c,f))+' per hand / h')
  }
  for(const r of copies)text+=r.fieldId!=null?recall(r):option('clicker:'+r.id,rigs[r.rig].name+' '+(r.id+1),'Change rig in Fleet.','fleet')
  if(op.tool&&(left||f.bay)){
    const free=S.clickers.filter(r=>r.rig==='master'&&r.fieldId==null&&!r.broken)
    const assigned=S.clickers.find(r=>r.rig==='master'&&r.fieldId!=null)
    if(free.length)for(const r of free)text+=option('postFrame:'+r.id+':'+f.id,'Post Master '+(r.id+1),masterHands+' hands. No building until recalled.','fleet',true)
    else if(!copies.length)text+=option(assigned?'clicker:'+assigned.id:'fleet',assigned?'Master posted to '+c.byId(assigned.fieldId).name:'No free Master','Manage Clickers in Fleet.','fleet')
  }
  text+=actions(action('locate:field:'+f.id,'Watch',false,'focus'),action('tab:Freight','To '+storeName(c.byId(haulTo(c,f)))))
  if(crew.length||copies.length)text+=h('Assigned here')+copies.map(r=>row('clicker:'+r.id,'<b>'+identity(r)+'</b><small>'+r.note+'</small>',icon('fleet'))).join('')+crew.map(p=>row('person:'+p.id,'<b>'+p.name+'</b><small>'+p.observedNote+'</small>',portrait(p.modelIndex))).join('')
  return text
}
