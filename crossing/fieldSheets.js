import {horizon} from './founding.js'
import {goods,types,rigs,studies} from './book.js'
import {plots,terrain,roadDistance,regions} from './land.js'
import {capacity,available,loadSize,isRelay,storeName,storesNear} from './stores.js'
import {carrierHold,inboundHold,intakeState,processLabel,receiver} from './facilities.js'
import {freeMaster,activeRig,storageHold,stockpiled,faceActivity,rawNames,operations,machines,pipeFeeds,spent,machineRate,buffer,masterHands,remaining,fieldPosts,campAt,crewAt,framesAt,faceBonus,shiftOpen,haulTo,manifest} from './fields.js'
import {icon,portrait,fmt,pc,btn,tile,row,line,action,actions,option,meter,stats,h,small,cost,toggle} from './widgets.js'

const carriers=c=>[...c.S.people,...c.S.clickers].filter(a=>a.pack)
const identity=p=>p.name||'Clicker '+(p.id+1)
const passenger=p=>row((p.name?'person:':'clicker:')+p.id,'<b>'+identity(p)+'</b><small>'+manifest(p)+'</small>',p.name?portrait(p.modelIndex):icon('fleet'),carrierHold(p)||(p.pack.ready?'Loaded':'Filling'))
const badge=n=>n>0&&n<.005?'&lt;0.01':Number(n.toFixed(2))
function freightStatus(c,f){
  const {type,b,blocked,reserved,label}=intakeState(c,f.id,f.kind)
  const next=receiver(c,f.id,f.kind)
  const action=b?b.id?'building:'+b.id:'well':'plan:'+type+(['mine','lumber'].includes(type)?':'+f.id:'')
  const details=[]
  const hold=reserved&&inboundHold(c,b)
  if(next?.wagon)details.push('Via '+storeName(next))
  if(!b)details.push('Build to process '+rawNames[f.kind]+' into '+goods[operations[f.kind].key].toLowerCase()+'.')
  else if(b.id&&b.progress==null){
    if(reserved)details.push(badge(reserved)+' '+rawNames[f.kind]+' in transit')
    if(b.inBay?.[f.kind]||b.isolated||!b.fit||b.outBay)details.push(processLabel(c,b))
    if(hold&&!details.some(d=>d.includes(hold)))details.push(hold)
    const bins=b.outBay&&storageHold(c,operations[f.kind].key,b.id)
    if(bins)details.push(bins)
  }
  if(plots[f.id].far&&c.S.regions[plots[f.id].zone].integrity<=0&&!plots[b?.id]?.far)details.push('Bridge closed to town')
  if(next&&f.bay&&stockpiled(f)){
    const rigs=c.S.clickers.filter(r=>r.rig==='hauling'||r.fieldId===f.id)
    const workers=f.kind!=='wood'&&crewAt(c,f).some(p=>!p.sick)
    const drivers=rigs.filter(activeRig)
    if(!workers&&!drivers.length){
      const reason=rigs.some(r=>r.outOfFuel)?'Out of fuel':rigs.some(r=>r.parked)?'Carrier parked':rigs.some(r=>r.broken)?'Carrier needs repair':rigs.some(r=>r.stranded)?'Bridge closed':''
      details.push('No transport'+(reason?' · '+reason:'')+(f.kind==='wood'?' · send a Hauler or Master':' · send workers, a Master or a Hauler'))
    }
    else if(!drivers.length&&!shiftOpen(c.S))details.push('Carriers off shift')
    else if(drivers.some(r=>r.task==='face'+f.id&&r.moving))details.push('Clicker en route')
    else if(drivers.length&&drivers.every(r=>r.pack))details.push('Clickers carrying freight')
    else details.push('Waiting for pickup')
  }
  if(!details.length&&b&&b.progress==null)details.push('Receives '+rawNames[f.kind]+' before storage.')
  return option(action,label,details.join(' · '),!b?'build':hold||blocked&&!reserved?'alert':'case')
}

export function fieldLink(c,f){
  const op=operations[f.kind]
  const left=remaining(c.S,f)
  const until=horizon(c.S,null,f)
  const detail=faceActivity(c,f)+(until?' · ~'+until+' left':'')+(stockpiled(f)&&f.bay?' · '+badge(f.bay)+' / '+buffer(f):'')
  const intake=stockpiled(f)&&f.bay&&intakeState(c,f.id,f.kind)
  return row('field:'+f.id,'<b>'+f.name+'</b><small>'+(detail.startsWith(op.name)?'':op.name+' · ')+detail+(intake?.blocked?' · '+intake.label:'')+'</small>',icon(op.key),spent(c.S,f)?'Spent':badge(left))
}
export function fieldsList(app){
  const {c,S}=app
  return stats(['Free builders',S.spare],['Free Masters',S.clickers.filter(freeMaster).length],['Loads',carriers(c).length])+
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
  const lots={...b.legacyRaw}
  for(const [kind,n] of Object.entries(b.rawDock||{}))lots[kind]=(lots[kind]||0)+n
  const queue=Object.entries(lots).filter(([,n])=>n>0)
  if(queue.length){
    str+=h('Raw freight waiting')+small('Raw deliveries are separate from finished bins.')
    for(const [kind,n] of queue){
      const status=b.wagon&&!S.regions[plots[b.id].zone].integrity?'Bridge closed':
        kind==='wood'&&b.wagon&&!S.regions[plots[b.id].zone].grid?'Needs Tow Rails':intakeState(c,b.id,kind).label
      str+=line(badge(n)+' '+rawNames[kind],status)
    }
  }
  for(const [k,v] of Object.entries(b.bins||{})){
    const cap=capacity(S,b,k)
    str+=row('resources:'+k,'<b>'+goods[k]+'</b>'+meter(v/cap,v>=cap-.01?'warn':k==='water'?'cool':''),icon(k),badge(v)+' / '+cap)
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
    option('destination:'+b.id+':auto',c.S.founding?'Fastest open store':'Nearest open store',storageHold(c,k,b.id)||'Now serving '+at,auto?'check':'case',auto)
  for(const depot of stores){
    const id=depot.id,active=b.store===id
    const distance=roadDistance(b.id,id,c.S)
    body+=option('destination:'+b.id+':'+id,storeName(depot)+(isRelay(depot)?' · Wagon':' '),Math.round(distance)+' m travel · '+badge(available(c.S,depot,k))+' free',active?'check':'case',active)
  }
  body+=small(c.S.founding?'Crews favor completed roads and divert to another open store if a bin fills.':'If a bin fills, carriers divert to the nearest open store.')+actions(action('bins:'+dest,'Inspect '+at,false,'focus'))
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
  let text=h(name)+(f.automated?stats(['Max / day',amount],['Bay',badge(f.bay)+' / '+buffer(f)],['Drive',f.paused?'Stopped':f.motor])+toggle('motor:'+f.id,'Run automatically','Basin drives need local steam. Pumps use grid power.',!f.paused):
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
    if(f.kind==='herd')return camp?option('building:'+camp.id,'Hunting lodge '+camp.id,'Cook game before delivering meals.','food'):option('plan:hunter:'+f.id,'Build a hunting lodge','Hunters need a lodge to prepare meals.','build')
    const loads=carriers(c).filter(a=>a.pack.site===f.id)
    return freightStatus(c,f)+(loads.length?h('Loads from '+f.name)+loads.map(passenger).join(''):'')+
      small('Raw deliveries count at the receiving bay. Only finished '+goods[op.key].toLowerCase()+' in town bins can be spent.')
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
  let text=stats([f.kind==='spring'?'Spring':'Remaining',badge(left)],['In transit',badge(carried)],[f.kind==='herd'?'Meals stored':'Delivered',badge(f.delivered)])
  const until=horizon(S,null,f)
  if(until)text+=small('About '+until+' left at the recent draw rate.')
  if(f.id===55)text+=S.tech.forestry?
    small(S.res.water<=S.people.length?'Coppicing paused. Keep more than '+S.people.length+' water.':S.stocks.wood>=480?'Grove at capacity.':'Coppicing · up to 18 logs per day.'):
    option('study:forestry','Renew this grove','Research Coppicing after Drip lines.','research')
  if(stockpiled(f)){
    const pile=f.bay||0,cap=buffer(f)
    text+=line('Stockpile · '+rawNames[f.kind],badge(pile)+' / '+cap)+meter(pile/cap,pile>=cap-1e-7?'warn':'')
  }
  text+=small(faceActivity(c,f)+(f.extracted>0?' · '+badge(f.extracted)+' gathered in the last 15 min':''))
  if(f.kind!=='herd'&&(!spent(S,f)||carried))text+=freightStatus(c,f)
  if(S.res.water<S.people.length&&(S.hw.broken.turA||S.hw.broken.turB)){
    const repair=S.jobs.find(j=>j.kind==='repair'&&j.id===0)
    text+=option(repair?'jobs':'well',S.res.water<.01?'Water depleted':'Low water · turbine stalled',
      repair?'Check repair progress and available builders.':'Inspect the Heartwell. A stalled turbine cuts the water supply.','alert')
  }
  if(f.kind==='herd')text+=camp?option('building:'+camp.id,'Hunting lodge '+camp.id+' · '+badge(camp.cooked||0)+' cooked','Hunters return as cooks. Meals count only after delivery to storage.','food'):option('plan:hunter:'+f.id,'Build a hunting lodge','No game can be dressed here yet.','build')
  if(f.automated)text+=row('tab:Improve','<b>'+machines[f.kind].name+' · '+(f.paused?'Stopped':f.motor)+'</b>'+meter(f.bay/buffer(f)),icon('parts'),badge(f.bay)+' / '+buffer(f))
  if(f.automated&&f.kind==='wood')text+=small('The mill cuts without settlers. Only a Hauler or Master can move logs.')
  else if(spent(S,f))text+=small((crew.length?'Extraction finished. Processing crew retained.':'Exhausted. The shift is released.')+(copies.length?' Recall the Clicker below.':''))
  else{
    text+='<div class="row"><span class="grow"><b>'+(f.automated?'Haulers':S.founding&&f.kind==='herd'?'Hunting party':'Daily shift')+' · '+fit+' fit</b><small>'+S.spare+' free builders · '+f.here+' here</small></span>'+
      tile('crew:'+f.id+':-1','minus','Remove worker from shift')+'<b>'+slots+'</b>'+tile('crew:'+f.id+':1','plus','Add worker to shift')+'</div>'
    if(vacant)text+=option('people:Shifts',vacant+' open posts','Release workers or reassign a resident.','people')
    else if(f.automated)text+=small(pipeFeeds(S,f)?'Main connected. Extra haulers are optional.':'Only hauling needs a crew. Choose settlers or a Master.')
    else if(S.founding&&f.kind==='herd')text+=small('30 hours on the range, then a return to the lodge to cook.')
    else text+=small('Settlers '+(S.policy.long?'05–21':'06–18')+(op.tool?' · Clickers day and night':''))
  }
  for(const r of copies)text+=r.fieldId!=null?recall(r):option('clicker:'+r.id,rigs[r.rig].name+' '+(r.id+1),'Change rig in Fleet.','fleet')
  if(op.tool&&!spent(S,f)){
    const free=S.clickers.filter(freeMaster)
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
