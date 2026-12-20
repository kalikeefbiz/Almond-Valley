import {goods,types,rigs,studies} from './book.js'
import {plots,terrain,roadDistance,regions} from './land.js'
import {capacity,available,loadSize,isRelay,storeName,storesNear} from './stores.js'
import {recipes,receiver} from './facilities.js'
import {rawNames,operations,machines,pipeFeeds,spent,machineRate,buffer,masterHands,remaining,fieldPosts,campAt,crewAt,framesAt,faceBonus,shiftOpen,haulTo,manifest,roomFor} from './fields.js'
import {icon,portrait,fmt,pc,btn,tile,row,line,action,actions,option,meter,stats,h,small,cost,toggle} from './widgets.js'

const carriers=c=>[...c.S.people,...c.S.clickers].filter(a=>a.pack)
const identity=p=>p.name||'Clicker '+(p.id+1)
const passenger=p=>row((p.name?'person:':'clicker:')+p.id,'<b>'+identity(p)+'</b><small>'+manifest(p)+'</small>',p.name?portrait(p.modelIndex):icon('fleet'),p.pack.ready?'Loaded':'Filling')
const badge=n=>Number(n.toFixed(1))
export function fieldLink(c,f){
  const op=operations[f.kind],workers=crewAt(c,f),rigs=framesAt(c,f)
  const left=remaining(c.S,f)
  const detail=f.automated?f.motor+' · '+fmt(f.bay)+' ready':workers.length?workers.length+' on shift':'No crew'
  return row('field:'+f.id,'<b>'+f.name+'</b><small>'+op.name+' · '+detail+(rigs.length?' · '+rigs.length+' Clicker':'')+'</small>',icon(op.key),spent(c.S,f)?'Spent':fmt(left))
}
export function fieldsList(app){
  const {c,S}=app
  return stats(['Free builders',S.spare],['Free Masters',S.clickers.filter(r=>r.rig==='master'&&!r.broken&&r.fieldId==null).length],['Loads',carriers(c).length])+
    actions(action('siteMap','View deposits',true,'map'),action('tab:Stores','Storage',false,'case'))+
    h('Valley deposits · remaining')+S.fields.filter(f=>!plots[f.id].far).map(f=>fieldLink(c,f)).join('')+
    S.regions.map((r,i)=>r.pass===2?row('basin:'+i,'<b>'+terrain[i].name+'</b><small>Coal · Iron · Timber</small>',icon('frontier')):'').join('')+
    small('Tap a site to set a daily shift. A posted Master stays off construction until recalled.')
}
export function storeBins(c,b){
  const S=c.S
  let str=''
  if(b.wagon){
    const w=b.wagon,i=plots[b.id].zone
    str=option('wagon:'+b.id,'Follow wagon · '+fmt(w.shipped)+' delivered',w.note,'focus',true)+small('Stock is usable once the wagon reaches town.')+
      row('basin:'+i,terrain[i].name,icon('frontier'))
  }
  const queue=Object.entries({...b.legacyRaw,...b.rawDock}).filter(([,n])=>n>0)
  if(queue.length){
    str+=h('Raw freight waiting')+small('Raw deliveries are separate from finished bins.')
    for(const [kind,n] of queue){
      const status=receiver(c,b.id,kind,true)?'Awaiting transfer':'Needs processor'
      str+=line(badge(n)+' '+rawNames[kind],status)
    }
  }
  for(const [k,v] of Object.entries(b.bins||{})){
    const cap=capacity(S,b,k)
    str+=row('resources:'+k,'<b>'+goods[k]+'</b>'+meter(v/cap,v>=cap-.01?'warn':k==='water'?'cool':''),icon(k),fmt(v)+' / '+cap)
  }
  const incoming=carriers(c).filter(a=>a.drop===b.id||a.task==='unload'+b.id)
  if(incoming.length)str+=h('Approaching')+incoming.map(passenger).join('')
  if(b.id)str+=toggle('drain:'+b.id,b.draining?(loadSize(b)>.001?'Emptying this store':'Empty · deliveries closed'):'Empty this store',
    b.draining?'Switch off to accept deliveries again.':b.wagon?'Stop new deliveries and send the last load by wagon.':'Stop deliveries. Up to three free builders will carry stock to other stores.',!!b.draining)
  return str
}
export function warehouses(app){
  const {c}=app,loads=carriers(c),wagons=c.relays.filter(b=>b.wagon.pack||b.wagon.returning)
  return small('Raw loads enter processing first. Powered saws, kitchens, filters and furnaces fill finished bins. Hand tools and cooking fires keep working without steam.')+[...c.stores,...c.relays].map(b=>{
    const count=Object.values(b.bins).reduce((a,x)=>a+x,0)
    const total=Object.keys(b.bins).reduce((v,k)=>v+capacity(c.S,b,k),0)
    return row('bins:'+b.id,'<b>'+storeName(b)+(Object.values(b.rawDock||{}).some(Boolean)?' · Raw freight':'')+(b.draining?' · Closed':isRelay(b)?' · '+terrain[plots[b.id].zone].name:'')+'</b>'+meter(count/total),icon(b.id===0?'well':b.type==='watertower'?'water':'case'),fmt(count)+' / '+total)
  }).join('')+actions(action('plan:warehouse','Storehouse'),action('plan:watertower','Water tower'))+
    (wagons.length?h('Wagons in service')+wagons.map(b=>row('wagon:'+b.id,'<b>'+storeName(b)+'</b><small>'+b.wagon.note+'</small>',icon('case'),'Follow')).join(''):'')+
    h('Carriers · '+loads.length+' loads')+(loads.map(passenger).join('')||small('No goods in transit.'))
}
export function freightPicker(c,b,k){
  const dest=haulTo(c,b,k),stores=storesNear(c,b,k)
  const auto=b.store==null,at=storeName(c.byId(dest))
  let body=h('Deliver '+goods[k].toLowerCase()+' to')+
    option('destination:'+b.id+':auto','Nearest open store','Now serving '+at,auto?'check':'case',auto)
  for(const depot of stores){
    const id=depot.id,active=b.store===id
    const distance=roadDistance(b.id,id)
    body+=option('destination:'+b.id+':'+id,storeName(depot)+(isRelay(depot)?' · Wagon':' '),Math.round(distance)+' m by road · '+fmt(available(c.S,depot,k))+' free',active?'check':'case',active)
  }
  body+=small('If a bin fills, carriers divert to the nearest open store.')+actions(action('bins:'+dest,'Inspect '+at,false,'focus'))
  const loads=carriers(c).filter(a=>(a.pack.lodge??a.pack.site)===b.id)
  if(loads.length)body+=h('On the road')+loads.map(passenger).join('')
  return body
}
export function recall(r){
  return option('postFrame:'+r.id+':free','Recall Master '+(r.id+1),'Finish any load and return to construction.','fleet',true)
}
function install(c,f){
  const spec=machines[f.kind]
  if(!spec)return ''
  const job=c.S.jobs.find(j=>j.kind==='machine'&&j.id===f.id)
  if(job)return row('jobs','<b>Installing '+spec.name.toLowerCase()+'</b>'+meter(job.done/job.work),icon('parts'),pc(job.done/job.work))
  const {name,tech}=spec,ready=c.S.tech[tech]
  const amount=badge(machineRate(c,f)),live=pipeFeeds(c.S,f)
  let text=h(name)+(f.automated?stats(['Output / day',amount],['Bay',badge(f.bay)+' / '+buffer(f)],['Drive',f.motor])+toggle('motor:'+f.id,'Run automatically','Basin drives need local steam. Pumps use grid power.',!f.paused):
    small('Up to '+amount+' '+operations[f.kind].name.toLowerCase()+' per day without a crew. '+buffer(f)+' fit in the loading bay.'))
  if(!f.automated&&spent(c.S,f)&&f.kind!=='wood')return text+small('This site is exhausted.')
  if(!f.automated){
    text+=cost(spec.cost,c.S)
    text+=ready?option('install:'+f.id,'Install here',c.shortage(spec.cost)||spec.work+' hours of construction.','build',true):
      option('study:'+tech,'Study '+studies[tech].name,'Unlock this machine at the workshop.','research',true)
  }
  return text+small(live?'The pressure main feeds the Heartwell. Recall extra haulers when ready.':'The machine stops at a full bay. Logs require a Hauler or Master.')
}
export function deposit(app,f){
  const {c,S,page}=app,op=operations[f.kind],left=remaining(S,f)
  const copies=framesAt(c,f),crew=crewAt(c,f),posts=fieldPosts(c,f),camp=campAt(c,f)
  if(page.tab==='Freight'){
    const dest=f.kind==='herd'?camp:receiver(c,f.id,f.kind)
    const type=f.kind==='herd'?'hunter':Object.keys(recipes).find(k=>recipes[k].raw===f.kind)
    return dest?option(dest.id?'building:'+dest.id:'well','IN · '+types[dest.type].name+' '+dest.id,'Receives '+op.name.toLowerCase()+' before storage.','case'):
      option(type==='heartwell'?'well':'plan:'+type,'No open receiving bay','Check capacity or add '+types[type].name+'.','build')
  }
  if(page.tab==='Improve'){
    let str=install(c,f)
    if(camp)str+=option('building:'+camp.id,types[camp.type].name+' · '+camp.id,'All extraction here gains '+pc(faceBonus(c,f)-1)+'.','build')
    else if(op.works)str+=option('plan:'+op.works+':'+f.id,'Build a '+types[op.works].name.toLowerCase(),'Equip workers and Clickers here. +25% extraction.','build')
    else if(!machines[f.kind])str+=small('No further upgrades for this site.')
    return str
  }
  const slots=posts.reduce((n,b)=>n+b.slots,0)
  const carried=carriers(c).reduce((n,a)=>a.pack.site===f.id?n+a.pack.n:n,0)
  const vacant=slots-crew.length,fit=crew.filter(p=>!p.sick).length
  let text=stats([f.kind==='spring'?'Spring':'Remaining',fmt(left)],['In transit',badge(carried)],['Delivered',fmt(f.delivered)])
  if(f.kind==='wood')text+=option('fleet',badge(f.bay||0)+' / '+buffer(f)+' logs at the grove','Cutters stack logs. A Hauler collects automatically or post a Master. Sawyers at the Lumber Camp make timber.','fleet')
  else if(f.kind!=='herd')text+=small('Haul '+rawNames[f.kind]+' to the receiving bay. Only finished '+goods[op.key].toLowerCase()+' enter storage.')
  if(f.kind==='herd')text+=camp?option('building:'+camp.id,'Hunting lodge '+camp.id+' · '+badge(camp.cooked||0)+' cooked','Hunters return as cooks. Meals count only after delivery to storage.','food'):option('plan:hunter:'+f.id,'Build a hunting lodge','No game can be dressed here yet.','build')
  if(f.automated)text+=row('tab:Improve','<b>'+machines[f.kind].name+' · '+f.motor+'</b>'+meter(f.bay/buffer(f)),icon('parts'),badge(f.bay)+' / '+buffer(f))
  if(f.automated&&f.kind==='wood')text+=small('The mill cuts without settlers. Only a Hauler or Master can move logs.')
  else if(spent(S,f))text+=small('Exhausted. The shift is released.'+(copies.length?' Recall the Clicker below.':''))
  else{
    text+='<div class="row"><span class="grow"><b>'+(f.automated?'Haulers':'Daily shift')+' · '+fit+' fit</b><small>'+S.spare+' free builders · '+f.here+' here</small></span>'+
      tile('crew:'+f.id+':-1','minus','Remove worker from shift')+'<b>'+slots+'</b>'+tile('crew:'+f.id+':1','plus','Add worker to shift')+'</div>'
    if(vacant)text+=option('people:Shifts',vacant+' open posts','Release workers or reassign a resident.','people')
    else if(f.automated)text+=small(pipeFeeds(S,f)?'Main connected. Extra haulers are optional.':'Only hauling needs a crew. Choose settlers or a Master.')
    else text+=small((S.policy.long?'05–21':'06–18')+' · '+(roomFor(c,op.key,f.id)<.001?'Storage full':!shiftOpen(S)?'Off duty':!crew.length&&!copies.length?'Open':op.verb)+' · '+badge(op.rate*faceBonus(c,f))+' per hand / h')
  }
  for(const r of copies)text+=r.fieldId!=null?recall(r):option('clicker:'+r.id,rigs[r.rig].name+' '+(r.id+1),'Change rig in Fleet.','fleet')
  if(op.tool&&!spent(S,f)){
    const free=S.clickers.filter(r=>r.rig==='master'&&r.fieldId==null&&!r.broken)
    const assigned=S.clickers.find(r=>r.rig==='master'&&r.fieldId!=null)
    if(free.length)for(const r of free)text+=option('postFrame:'+r.id+':'+f.id,'Post Master '+(r.id+1),(f.automated?'Hauls freight':masterHands+' hands')+'. No building until recalled.','fleet',true)
    else if(!copies.length)text+=option(assigned?'clicker:'+assigned.id:'fleet',assigned?'Master posted to '+c.byId(assigned.fieldId).name:'No free Master','Manage Clickers in Fleet.','fleet')
  }
  text+=actions(action('locate:field:'+f.id,'Watch',false,'focus'),action('tab:Freight','Receiving bay'))
  if(machines[f.kind]&&!f.automated)text+=row('tab:Improve','<b>'+machines[f.kind].name+'</b><small>Automate this site</small>',icon('parts'))
  if(plots[f.id].far)text+=row('basin:'+plots[f.id].zone,terrain[plots[f.id].zone].name+' · local freight',icon('frontier'))
  if(f.kind==='spring')text+=row('region:'+plots[f.id].zone,'<b>'+regions[plots[f.id].zone].name+'</b><small>Supply and pressure main</small>',icon('water'))
  if(crew.length||copies.length)text+=h('Assigned here')+copies.map(r=>row('clicker:'+r.id,'<b>'+identity(r)+'</b><small>'+r.note+'</small>',icon('fleet'))).join('')+crew.map(p=>row('person:'+p.id,'<b>'+p.name+'</b><small>'+p.observedNote+'</small>',portrait(p.modelIndex))).join('')
  return text
}
