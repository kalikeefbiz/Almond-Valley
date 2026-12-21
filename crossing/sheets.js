import {partsTarget,partsSupply,forgeHold,rigFuel} from './industry.js'
import {recipes,receiver,rawSlot,inboundHold,processLabel,intakeState} from './facilities.js'
import {loads,steamUser,powered,hotWork,stopReason} from './supply.js'
import {communityLink,communitySheet,residentLife} from './societySheets.js'
import {basinSheet,allTrails,routeName} from './basinSheets.js'
import {advice,pairing,towers,served,servedCount,misting} from './siting.js'
import {tree,unlocks} from './research.js'
import {rawNames,operations,rigField,fieldOf,bayCapacity,storageHold,manifest,shiftOpen,freeMaster,activeRig} from './fields.js'
import {storeName} from './stores.js'
import {deposit,fieldsList,storeBins,warehouses,freightPicker,fieldLink,recall} from './fieldSheets.js'
import {offices} from './charter.js'
import {districts,reinforced,mendCost} from './frontier.js'
import {story} from './life.js'
import {types,goods,names,buildTypes,studies,rigs,trades,patchCost,pipeCost,claimCost,expeditionCost,frameCost} from './book.js'
import {nameOf,role,skills,shelterBeds} from './people.js'
import {parts,partLabel,extras} from './projects.js'
import {streetPlan,plots,terrain,regions,springId,sourceId} from './land.js'
import {outlookSheet} from './forecast.js'
import {incident} from './incidents.js'
import {foundingGuide,horizon,researchHold} from './founding.js'
import {net} from './adviser.js'
import {icon,portrait,symbol,fmt,pc,time,signed,btn,tile,row,line,action,actions,option,toggle,meter,stats,kicker,h,small,cost,tabs,header} from './widgets.js'

const box=body=>'<div class="box">'+body+'</div>'
const para=body=>'<p>'+body+'</p>'
const strong=text=>'<b>'+text+'</b>'
const sub=text=>'<small>'+text+'</small>'
const task=(act,label,items,S,desc='',primary=false)=>btn(act,'<span class="grow"><strong>'+label+'</strong>'+cost(items,S)+(desc?sub(desc):'')+'</span>'+icon('next'),'option '+(primary?'primary':'linebtn'))
const need=txt=>txt?'<p class="small gold">'+txt+'</p>':''
const qty=n=>Math.abs(n)>0&&Math.abs(n)<.005?(n<0?'−':'')+'&lt;0.01':Number(n.toFixed(2))
function buildStatus(S,j){
  if(j.rate>0)return (j.crew?j.crew+(j.crew===1?' builder':' builders')+(j.rig?' + Master':''):'Master')+' · ~'+Math.ceil((j.work-j.done)/j.rate)+' h at this pace'
  if(S.jobs.indexOf(j)>1)return 'Queued behind two active orders'
  const walking=S.people.filter(p=>p.task===j.uid&&p.path.length)
  if(walking.some(p=>p.stranded))return 'Builders stranded · repair the bridge'
  if(walking.length)return walking.length+(walking.length===1?' builder':' builders')+' on the way'
  const master=S.clickers.find(r=>r.task?.split('-')[0]==='job'+j.uid&&r.moving)
  if(master)return 'Master on the way'
  if(!S.spare&&!S.clickers.some(freeMaster)){
    const master=S.clickers.find(r=>r.rig==='master')
    const cause=master?.outOfFuel?'Master out of fuel':master?.parked?'Master parked':master?.broken?'Master needs repair':
      master?.fieldId!=null?'Master posted to '+S.fields.find(f=>f.id===master.fieldId)?.name:master?.pack?'Master delivering freight':S.sick===S.people.length?'All workers sick':'All fit workers assigned'
    return 'No free builders · '+cause
  }
  if(!shiftOpen(S)&&!S.clickers.some(freeMaster))return S.policy.rest&&S.temp>=35?'Heat rest':'Builders off shift'
  return 'Awaiting builders · '+S.spare+' free'
}
const pending=(c,id)=>c.S.jobs.filter(j=>j.id===id&&j.kind!=='street').map(j=>row('jobs',strong(j.label)+meter(j.done/j.work)+sub(buildStatus(c.S,j)),icon('build'),pc(j.done/j.work))).join('')
const face=(p,trace=true)=>row('person:'+p.id,strong((p.star?'★ ':'')+p.name)+sub(trace?p.observedNote:role(p)),portrait(p.modelIndex),p.sick?icon('medical'):'')
const staffer=(b,c)=>{
  const max=types[b.type].crew
  if(b.type==='intake'&&c.byId(springId(plots[b.id].zone))?.automated)return small('Automatic pump · no tenders required.')
  if(!max)return ''
  const S=c.S
  return '<div class="row"><span class="grow">'+strong('Shift · '+b.fit+' / '+max)+sub((recipes[b.type]&&b.id?Math.min(b.fit,b.operators||0)+' at station':b.here+' on site')+' · '+S.spare+' free builders')+'</span>'+
    tile('slots:'+b.id+':-1','minus','Release worker')+strong(b.slots)+tile('slots:'+b.id+':1','plus','Assign worker')+'</div>'+
    (b.fit<b.slots?need(b.assigned<b.slots?'A post is open. Release workers at another site.':'Someone on this shift is sick.'):'')
}
const use=(app,title,detail,buttons)=>header('Confirm order',title,icon('alert'),false,false)+'<div class="scroll">'+para(detail)+buttons+'</div>'

function gauges(S){
  const p=S.power
  return line('Steam · torque',p.used+' / '+p.cap)+meter(p.used/(p.cap||1),p.demand>p.cap?'warn':'')+
    line('⚡ Grid · electric',p.gridUsed+' / '+p.gridCap)+
    (p.demand>p.cap?need('Close idle valves or repair a wheel.'):'')
}
function supplies(c){
  const S=c.S,active=powered(S),n=S.people.length
  const lines=S.buildings.filter(b=>steamUser(b.type)&&b.progress==null)
  const grove=S.fields.find(f=>f.kind==='wood')
  const lodge=S.buildings.find(b=>b.type==='hunter'&&b.progress==null)
  return h('1 · Restore pressure')+gauges(S)+
    option('well:Plant',active?(S.hw.broken.turA||S.hw.broken.turB?'One turbine running':'Both turbines running'):'No power',
      (S.hw.broken.turA?'Repair the west wheel. ':S.hw.broken.turB?'Repair the east wheel. ':'')+
      'Coal fires the boiler, then timber. Each wheel supplies up to 100 torque. Close branches to shed load.','well')+
    h('2 · Keep water flowing')+
    line('Water above drinking reserve',fmt(Math.max(0,S.res.water-n)))+
    small('Towers hold 180 water. Place a mist arbor within 26 m of a tower. Keep more than '+n+' water and leave both steam valves open. Each hot day costs 3 water per active arbor.')+
    actions(action('plan:watertower','Water tower'),action('plan:shade','Mist arbor'))+
    option('mistMap',c.arbors.length+' arbors supplied · show reach','Put upgraded workshops and Clicker foundries within 17 m of mist. At 43°C exposed forges stop. Homes and farms also benefit.','map')+
    h('3 · Follow a delivery')+
    option('field:'+grove.id,fmt(grove.bay||0)+' logs waiting','Cutters stack logs. A Hauler collects them automatically. A posted Master can also haul. Lumber Camp sawyers cut planks for stores.','wood')+
    option(lodge?'building:'+lodge.id:'plan:hunter','Game to meals','Hunters cook at the lodge before carrying meals to a bin. Farm crops need a Mess kitchen or Commons.','food')+
    option('siteMap','Trace raw and finished freight','Amber leads to processors. Mint leads to finished bins.','case')+
    actions(action('plan:foundry','Iron Foundry'),action('plan:salvage','Reclamation'),action('plan:kitchen','Kitchen'))+
    small('Screen coal at a Pithead. Smelt ore with coal and water. Sort scrap at Reclamation. Only finished goods enter stores.')+
    h('4 · Beyond the ridge')+small('Local generators make 50 steam from basin fuel and water. Tow Rails carry electricity and 56 freight. Washouts cut the grid.')+
    h('Steam connections')+small('New buildings connect automatically. Check individual valves below.')+
    lines.map(b=>row('building:'+b.id,nameOf(b)+' '+b.id,icon(symbol[b.type]),stopReason(c,b)||'On')).join('')
}
function waterworks(app) {
  const {c,page}=app,S=c.S,hw=S.hw
  const part=parts.find(k=>hw.broken[k])
  let body=''
  if(page.tab==='Supply')return supplies(c)
  if(page.tab==='Plant'){
    if(part&&!S.jobs.some(j=>j.part===part)){
      const keeper=S.people.find(p=>p.post===0&&!p.sick)
      body+='<div class="split">'+(keeper?portrait(keeper.modelIndex):icon('alert'))+'<div class="grow">'+kicker(keeper?keeper.name+' · Well crew':'Pump alarm')+
        '<p style="margin:2px 0">'+partLabel[part]+' seized. We’re pumping at a fraction of capacity.</p></div></div>'+
        task('repair:'+part,'Send a repair crew',patchCost,S,'Free builders and available Master Clickers respond.',true)
      if(part==='turA'&&!S.bypass&&hw.cond.turB>24)body+=option('bypass','Force a bypass','Runs now, no parts. West starts at 21% and east loses 24 condition.','wrench')
    }
    body+=option('tab:Supply','Power, water and freight','Tower → arbor within 26 m → forges within 17 m. Check steam and deliveries.','map')
    body+=pending(c,0)+stats(['Water',fmt(S.res.water)+' / '+c.cap('water')],['Groundwater',pc(hw.aq/hw.size)],[S.time<30.25?'Since arrival':'Last 24h',signed(net(S,'water')),net(S,'water')<0?'bad':'good'])
    if(!S.res.wood&&!S.res.coal)body+=need('Boiler cold. Bring coal or timber.')
    body+=gauges(S)+row('resources:coal',strong('Boiler · '+(S.res.coal?'Coal':S.res.wood?'Timber':'Out of fuel'))+sub(fmt(S.res.coal)+' coal left · 2.6 timber per coal on reserve'),icon('coal'))
    if(hw.clog>58)body+=need('Grit cuts filter output by '+pc(.84*(hw.clog/100)**2)+'. Clean the screens below.')
    if(S.policy.fuel&&S.res.wood<=12)body+=need('Timber reserve in use. The forge is idle.')
    body+=toggle('overdrive','Overdrive','+52% torque. Seven times the wear and double the fuel.',hw.overdrive)
    body+=toggle('policy:ration','Ration water','Cut use by 32%. Trust falls. Farms lose water first.',S.policy.ration)
    body+=staffer(c.byId(0),c)
    body+=line('Sand in screens',fmt(hw.clog||0)+'%')+meter((hw.clog||0)/100,hw.clog>58?'warn':'')
    if(hw.clog>5&&!S.jobs.some(j=>j.kind==='clean'))body+=actions(action('flush','Flush · 12 water',hw.clog>=60),action('scrub','Clean · 27 h'))
    body+=toggle('policy:storm','Storm shutters','Keep out sand. Lose 18% torque in dust.',S.policy.storm)
    body+=toggle('policy:fuel','Protect boiler fuel','Stop forging at 12 timber.',S.policy.fuel)
    body+=h('Turbine condition')
    for(const k of parts)body+=line(partLabel[k],hw.broken[k]?'Seized':fmt(hw.cond[k])+'%')+meter(hw.cond[k]/100,hw.cond[k]<35?'warn':'ok')+
      (hw.cond[k]<92&&!hw.broken[k]&&!S.jobs.some(j=>j.part===k)?task('repair:'+k,'Rebuild '+partLabel[k].toLowerCase(),patchCost,S):'')
    body+=small('A staffed service yard cleans filters and repairs worn machinery.')
  }else if(page.tab==='Sources'){
    body+='<h3>The first aquifer</h3>'+meter(hw.aq/hw.size,'cool')+
      para(fmt(hw.aq)+' of '+hw.size+' groundwater left. From year two, fractures will drain it faster every season.')
    body+=line('Natural recharge',fmt(hw.recharge??11)+'/day')+line('Drilling capacity',fmt(hw.capacity??9)+'/day')+
      line('Purifier limit',fmt(hw.filter??50)+'/day')+line('Current ground draw',fmt(hw.drawn??9)+'/day')+line('New lines',fmt(hw.edge||0)+'/day')
    body+=small('Connected sources feed the filters first. When storage fills the drill idles.')
    body+=actions(action('frontier:Water','Water map',true,'frontier'),action('plan:watertower','Add storage'))
  }else for(const k of Object.keys(extras)){
    const info=c.wellInfo(k)
    body+=h(partLabel[k]+' · Level '+hw.lv[k])+para(extras[k])
    if(info)body+=S.tech[info.tech]?task('wellUpgrade:'+k,'Fit level '+(hw.lv[k]+1),info.cost,S):option('study:'+info.tech,'Research '+studies[info.tech].name,'To unlock the next level.','research')
    else body+=small('At maximum level.')
  }
  return body
}
function deed(app) {
  const {c,page}=app,S=c.S,b=c.byId(page.id),def=types[b.type]
  const upgrade=c.upgradeInfo(b.id),job=S.jobs.find(j=>j.id===b.id)
  if(page.tab==='Crew'){
    const residents=S.people.filter(p=>p.post===b.id||p.homeId===b.id||p.targetId===b.id)
    return staffer(b,c)+(residents.map(p=>face(p)).join('')||para('Nobody here this shift.'))+actions(action('people:Shifts','All shifts'))
  }
  if(page.tab==='Improve'){
    let str=pending(c,b.id)
    if(upgrade&&!job){
      str+=h(upgrade.name)+para(upgrade.text)
      str+=S.tech[upgrade.tech]?task('upgrade:'+b.id,'Start retrofit',upgrade.cost,S,'Work continues during construction.',true):option('study:'+upgrade.tech,'Research '+studies[upgrade.tech].name,'Unlock this upgrade.','research')
    }else if(!job)str+=para('This site is fully improved.')
    if(!job&&def.group)str+=h('Reclaim plot')+option('remove:'+b.id,'Dismantle building','Receive 45% of the original materials.','build')
    return str
  }
  let str=pending(c,b.id)
  if(b.progress!=null)return str+actions(action('jobs','Work queue'),action('people:Shifts',S.spare+' free builders'))+para(def.desc)
  if(b.type==='frontier')str+=stats(['Occupied',b.occupants+' / '+shelterBeds(b)],['Heat protection',['Low','Good','High'][b.lv-1]])+actions(action('tab:Improve','Retrofit',true,'home'))
  const recipe=recipes[b.type],local=plots[b.id].far&&S.regions[plots[b.id].zone]
  const idle=def.crew&&!b.slots&&!b.isolated&&!c.byId(b.fieldId)?.automated
  if(steamUser(b.type))str+=toggle('valve:'+b.id,'Branch · '+(idle?'No shift assigned':stopReason(c,b)||'Connected'),
    hotWork(b.type)?'At 43°C upgraded workshops and both foundries need mist within 17 m.':
    b.type==='generator'?'Keep fuel in a local relay and water in a tower.':
    b.type==='watertower'?'Supplies connected arbors. Stored water stays available.':
    local?'Steam from local boilers. Electricity from Tow Rails.':'Uses Heartwell power. Close this branch to free capacity.',!b.isolated)
  if(def.crew)str+=staffer(b,c)
  if(loads[b.type]&&b.id){
    const [steam,grid]=loads[b.type]
    if(steam||grid)str+=line(local?'Basin steam':'Steam load',steam+' · ⚡ '+grid+(b.grid?' online':' offline'))
    if(local)str+=line('Local torque',local.steamUsed+' / '+local.steamCap)
  }
  if(recipe&&b.id){
    const key=recipe.key
    const waiting=b.outBay&&storageHold(c,key,b.id)
    const inbound=c.inTransit?.[rawSlot(recipe.raw,b.id)]||0
    const label=processLabel(c,b),hold=inboundHold(c,b)
    str+=h(label)+
      stats(['IN · '+rawNames[recipe.raw],qty(b.inBay?.[recipe.raw]||0)+' / '+recipe.size],['OUT · '+goods[key],qty(b.outBay||0)+' / '+recipe.cap])+
      small(qty(inbound)+' inbound · '+qty((b.throughput||0)/4)+' made in the last 15 min · '+qty((b.delivered||0)-(b.partsDelivered||0))+' delivered')+
      (hold&&!label.includes(hold)?need(hold):'')+
      (waiting?need(waiting):b.outBay&&!b.fit&&!S.clickers.some(r=>r.rig==='hauling'&&activeRig(r))?need('No carrier · assign a worker or a Hauler.'):'')+
      row('freight:'+b.id,'Delivery route · '+goods[recipe.key],icon('case'))+
      option('siteMap','Trace freight','Amber brings raw loads. Mint takes finished goods.','map')
    if(b.type==='foundry'&&!b.active&&b.hotUntil>S.time)str+=line('Crucible stays hot',fmt(b.hotUntil-S.time)+' h')
    if(b.type==='salvage')str+=line('Parts awaiting pickup',qty(b.spares||0))
  }
  if(b.type==='generator')str+=line('Boiler',b.active?'+50 torque':b.reason||'Standby')
  if(b.fieldId!=null){
    const source=fieldOf(c,b.id)
    str+=fieldLink(c,source)+small((S.founding&&b.type==='hunter'?'30 h on the range plus travel and cooking. ':'Daily shift at '+source.name+'. ')+'Equipment adds '+(b.lv===1?'25':'75')+'% to extraction.')
    if(b.type==='hunter')str+=line('Ovens occupied',S.people.filter(p=>p.drop===b.id&&p.pack?.game&&p.pack.cooking).length+' / 2')+
      row('freight:'+b.id,'Delivery route · Meals',icon('case'))
  }else if(def.resource){
    const stock=def.resource
    str+=stats(['Last 15 min',qty((b.output||0)/4)],['Loading bay',qty(b.bay||0)+' / '+bayCapacity(b)],['Delivered',qty(b.delivered||0)])
    if(b.type==='workshop'){
      const reason=forgeHold(c,b)||(!b.fit?'No fit workers':!b.here?'No worker on site':stopReason(c,b)?'Forging by hand':'Forging parts')
      str+=(S.founding?toggle('ironReserve:'+b.id,'Protect construction iron','Keep 14 iron out of the automatic forge.',!b.spendReserve):'')+toggle('forge:'+b.id,'Auto-forge parts · '+partsTarget,'Uses 1 iron and 0.5 timber per part. Research takes priority.',!b.forgePaused)+
        small(reason+' · '+qty(partsSupply(c))+' parts in bins, on the road and at Workshops.')
    }
    if(b.type==='farm'){
      const to=receiver(c,b.id,'crops')
      str+=to?row('building:'+to.id,'Crops → '+nameOf(to)+' '+to.id,icon('food')):
        row('siteMap',intakeState(c,b.id,'crops').label,icon('food'))
    }else str+=row('freight:'+b.id,'Delivery route · '+goods[stock],icon('case'))
    if(S.study&&b.type==='workshop')str+=need('Forging suspended during research.')
    if(b.type==='farm'){
      if(S.founding)str+=small('Irrigation stops at '+S.people.length+' water for households.')+
        (b.limited?need('Harvest limited by the household water reserve.'):'')+
        (!S.tech.irrigation?option('study:irrigation','Drip lines','Halve water use on all farms.','research'):'')+
        (!c.count('kitchen')&&!c.count('market')&&!S.jobs.some(j=>j.type==='kitchen')?actions(action('plan:kitchen','Build Mess kitchen',true)):'')
      else if(S.res.water<S.people.length*(S.policy.ration?.82:.18))str+=need('Water held for households. Irrigation suspended.')
    }
  }
  if(b.type==='shade'){
    str+=b.tower!=null?option('building:'+b.tower,(b.legacyFeed?'Original Heartwell line':'Tower '+b.tower)+' · '+(misting(S,b)?(S.heat>.12?'Misting':'Standby'):'Check steam or reserve'),(misting(S,b)?'Sites in reach · '+served(S,b.id).length:'Check both valves and keep more water than residents.'),'water'):
      option('plan:watertower','Water supply missing','Build a tower within 26 m to start cooling.','water',true)
  }
  if(b.type==='watertower'){
    const feeds=S.buildings.filter(a=>a.tower===b.id)
    str+=h('Mist network · 26 m')
    str+=feeds.map(a=>row('building:'+a.id,'Mist arbor '+a.id,icon('water'),a.progress!=null?'Building':misting(S,a)?'Linked':'Paused')).join('')||small('Storage is active. Add a mist arbor nearby to cool homes and works.')
    str+=actions(action('plan:shade','Place arbor',false,'build'),action('mistMap','Show reach',false,'map'))
  }
  if(b.bins)str+=storeBins(c,b)
  if(b.breach)str+=need('Broken fence. Leave two free builders and an empty queue at 07:00 to salvage the rails.')
  if(b.type==='market'&&b.fit)str+=line('Trimmings for a free supper',fmt(S.gleanings||0)+' / '+Math.ceil(S.people.length/2))
  if(b.type==='intake')str+=fieldLink(c,c.byId(springId(plots[b.id].zone)))+actions(action('region:'+plots[b.id].zone,'Crossing and outpost',false,'frontier'))+stats(['Buffer',fmt(b.tank||0)],['Available / day',fmt(b.flow||0)],['To plant / day',fmt(b.delivery||0)])
  if(b.type==='station')str+=actions(action('trade','Rail contract',true,'rail'))
  if(b.type==='workshop'||b.type==='school')str+=actions(action('research','Research',true,'research'))
  if(b.type==='market')str+=S.supper>S.time-3.5?need(S.supper>S.time?'Tables reserved for 18:00.':'Supper is being served.'):task('supper','Set a common table',{food:Math.ceil(S.people.length*.5),water:Math.ceil(S.people.length*.25)},S,'18:00 · Guests gain trust and recover from fatigue. Regular shifts only.',true)
  if(b.type==='office')str+=actions(action('council','Town charter',true,'book'))
  if(b.type==='fabrication'||b.type==='utility')str+=actions(action('fleet','Manage Clickers',true,'fleet'))
  str+=para(b.legacyFeed?'This original arbor keeps its existing supply. New arbors need a water tower within 26 m.':b.wagon?'Goods stay here until the freight wagon reaches town. Upgrade for twice the staging space.':b.type==='frontier'&&b.lv>1?'A cooled roof cuts heat exposure at home and protects the daily shift.':def.desc)
  if(!['shade','watertower'].includes(b.type))str+=small(c.shaded(b)?'In reach of a supplied mist arbor.':'Outside active mist coverage.')
  return str
}

function roster(app) {
  const {c,page}=app,S=c.S
  const tag=page.tab
  let body=stats(['People',S.people.length+' / '+S.beds],['Sick',S.sick,S.sick?'bad':''],['Trust',fmt(S.trust)+'%'])
  if(tag==='Residents'){
    body+=communityLink(S)
    if(S.unhoused)body+=option('plan:frontier',S.unhoused+' sleeping rough','Put a roof over them before Double Noon.','home')
    body+=actions(action('council','Town charter'),action('memorial','Memorial · '+S.memorial.length))
    const active=[...S.people].sort((a,b)=>Number(!!b.star)-Number(!!a.star)||Number(b.sick)-Number(a.sick)||Number(!b.homeId)-Number(!a.homeId))
    body+=active.map(p=>face(p)).join('')
  }else if(tag==='Shifts'){
    body+=actions(action('frontier','Deposit shifts',false,'metal'),action('fleet','Fleet',false,'fleet'))+small(S.spare+' free to build · '+S.unfilled+' vacant or sick. Lower slots to free up workers. Tap a workplace to find it.')
    for(const b of c.posts.filter(b=>types[b.type].crew&&b.progress==null)){
      if(b.type==='intake'&&c.byId(springId(plots[b.id].zone))?.automated)continue
      body+='<div class="row">'+btn(b.id?'building:'+b.id:'well',icon(operations[b.kind]?.key||symbol[b.type])+strong(nameOf(b)),'grow')+
        tile('slots:'+b.id+':-1','minus','Release from '+nameOf(b))+strong(b.fit+'/'+b.slots)+tile('slots:'+b.id+':1','plus','Assign to '+nameOf(b))+'</div>'
    }
  }else{
    const p=S.policy
    body+=option('society:Agreements','Laws and promises','Noon Charter, public rites and negotiations.','book')
    body+=toggle('policy:rest','Noon curfew','Outdoor crews take shelter in peak heat. Shorter shifts.',p.rest)
    body+=toggle('policy:long','Double shifts','Work from 05:00 to 21:00. More hunger, illness and discontent.',p.long)
    body+=toggle('policy:ration','Ration water','Draw 32% less. Reduces trust and cuts irrigation first.',p.ration)
    body+=toggle('policy:gates','Close the gates','Turn new arrivals away. Keep current families together.',p.gates)
    body+=actions(action('trade','Rail schedule',false,'rail'))
  }
  return body
}

function region(app){
  const {c,page}=app,S=c.S,i=page.id,r=S.regions[i],def=regions[i],id=sourceId(i)
  const order=S.jobs.find(j=>j.id===id),stage=r.stage
  const district=districts[i]
  let str=para(stage?district.catalogue:def.note)
  const alert=!c.online('farm')?['plan:farm','A farm can replace the dwindling hunt.','food']:
    S.unhoused?['plan:frontier',S.unhoused+' still need shelter.','home']:
    S.hw.broken.turA||S.hw.broken.turB?['well','A turbine still needs repairs.','wrench']:null
  if(stage<2&&alert)str+=option(alert[0],'Before you send a crew',alert[1],alert[2])
  if(stage){
    str+=h(def.source+(r.finder?' · '+r.finder:''))+line('Spring yield',def.water+' / day')
    if(stage>=2)str+=option('basin:'+i,terrain[i].name+' · '+routeName(r),r.pass===2?'Open basin, shifts and freight.':'Beyond '+terrain[i].pass+' · 10 new plots and three deposits.','frontier',r.pass===2)
  }
  const walker=S.people.find(p=>p.load?.zone===i||p.fetch?.zone===i||(order&&p.task===order.uid))
  const rig=S.clickers.find(m=>!m.broken&&(m.load?.zone===i||m.task==='cache'+i||(order&&m.task==='job'+order.uid)))
  if(order)str+=pending(c,id)
  else if(stage===3)str+=option('building:'+id,'Manage intake',c.byId(springId(i))?.automated?'Automatic pump · check pressure.':'Check tending shifts and pressure.','water')
  else {
    const tech=stage===0?'survey':stage===2?'pipes':null
    if(tech&&!S.tech[tech])str+=option('study:'+tech,'Research '+studies[tech].name,'Required to proceed.','research',true)
    else str+=task('voyage:'+i,['Send surveyors','Secure · timber crossing','Run pressure main'][stage],[expeditionCost,claimCost,pipeCost][stage],S,
      ['Send free builders or a Clicker to the rim.','A quick route. Vulnerable to dust.',c.byId(springId(i))?.automated?'Self-fed by your pump.':'Connect to the Heartwell. Needs two tenders.'][stage],true)
    if(stage===1)str+=task('voyage:'+i+':raised','Secure · reinforced crossing',reinforced,S,'Takes longer. Resists 71% of storm damage.')
  }
  if(walker||rig)str+=actions(...[
    walker&&action('follow:'+walker.id,'Follow '+walker.name.split(' ')[0],false,'focus'),
    rig&&action('watch:'+rig.id,'Follow Clicker '+(rig.id+1),false,'focus')
  ].filter(Boolean))
  if(stage>=2){
    str+=fieldLink(c,c.byId(springId(i)))
    str+=h(district.crossing+(r.raised?' · Reinforced':''))+meter(r.integrity/100,r.integrity<40?'warn':'ok')
    str+=line(r.integrity<=0?'Route closed':r.integrity<40?'Low pressure':'Road open',fmt(r.integrity)+'%')
    str+=small('Spring water can travel by carrier or through a pressure main.')
    if(!order&&r.integrity<96)str+=task('mend:'+i,'Repair crossing',mendCost,S)
    if(!order&&!r.raised)str+=task('mend:'+i+':raised','Reinforce crossing',reinforced,S)
    str+=h(r.hamlet?'Crossing village':'Frontier sites')+small(r.hamlet?'Settled · +20% flow. The road wears more slowly.':'Pair a staffed workplace with an occupied home for 20% more flow and a stronger route.')
    for(const k of [id+1,id+2]){
      const b=c.byId(k)
      str+=b?row('building:'+k,nameOf(b),icon(operations[b.kind]?.key||symbol[b.type])):row('outpost:'+k,'Build on plot '+k,icon('plus'))
    }
  }
  str+=actions(action('frontier:Water','All districts'),action('locate:region:'+i,'Watch site',false,'focus'))
  return str
}
function personSheet(app,p){
  const {c,page}=app,S=c.S
  if(!p)return para('This resident is no longer in the valley.')+actions(action('memorial','Memorial'))
  if(page.tab==='Post'){
    let body=para('Choose a new assignment. Changing trades costs some experience.')
    if(p.post!=null)body+=row('transfer:'+p.id+':free','Release to building crew',icon('build'))
    for(const b of c.posts.filter(b=>types[b.type].crew&&b.progress==null&&p.post!==b.id)){
      body+=row('transfer:'+p.id+':'+b.id,strong(nameOf(b))+sub(b.assigned+'/'+types[b.type].crew+' posts filled'),icon(operations[b.kind]?.key||symbol[b.type]))
    }
    return body
  }
  const home=c.byId(p.homeId)
  let body=kicker(role(p)+' · '+skills(p))+para(p.observedNote)+
    stats(['Health',fmt(p.health)+'%',p.health<60?'bad':''],['Trust',fmt(p.trust)+'%'],['Fatigue',fmt(p.fatigue||0)+'%',p.fatigue>=60?'bad':''])+
    actions(action('follow:'+p.id,'Follow',true,'focus'),action('tab:Post','Reassign'),action('star:'+p.id,p.star?'Unpin':'Pin'))+
    '<p class="quote">“'+story(c,p)+'”</p>'+
    (home?row('building:'+home.id,strong(nameOf(home))+sub('Home · Plot '+home.id),icon('home')):option('plan:frontier','Needs a roof','Sleeping outside harms health and trust.','home'))
  const seat=offices.find(d=>S.hall.members[d.key]?.id===p.id)
  if(seat)body+=row('council',strong(seat.title)+sub('Elected steward'),icon('book'))
  if(p.post!=null)body+=row('building:'+p.post,strong(nameOf(c.byId(p.post)))+sub('Workplace'),icon('wrench'))
  for(const [id,kind] of [[p.kin,'Sibling'],[p.friend,'Friend']]){
    const other=c.person(id)
    if(other)body+=row('person:'+id,strong(other.name)+sub(kind+' · '+other.observedNote),portrait(other.modelIndex))
  }
  if((p.health<86||p.fatigue>=35)&&!p.sick&&!(p.restUntil>S.time))body+=option('rest:'+p.id,'Grant a day off','Rest at home to recover.','heart')
  body+=residentLife(c,p)
  if(p.history.length)body+=h('Notebook · arrived day '+p.joined)+p.history.map(a=>small('Day '+a.day+' · '+a.text)).join('')
  if(home)body+=h('At home with')+S.people.filter(a=>a.homeId===p.homeId&&a!==p).map(a=>face(a,false)).join('')
  return body
}
function resources(app){
  const {c,page}=app,S=c.S
  let body=small('In store / capacity · net change '+(S.time<30.25?'since arrival':'over 24 hours')+', including orders.')
  for(const k of [page.id,...names.filter(k=>k!==page.id)].filter(Boolean)){
    const n=net(S,k)
    body+=row('resources:'+k,strong(goods[k])+' '+qty(S.res[k])+' / '+qty(c.cap(k))+meter(S.res[k]/c.cap(k),k==='water'?'cool':''),icon(k),'<b class="'+(n<0?'bad':'good')+'">'+(n>0?'+':'')+qty(n)+'</b>')
    if(k===page.id){
      const text={
        water:'The drill draws from a finite aquifer. Keep the boiler fueled. Connect frontier intakes before year two.',
        food:(S.policy.long?'Extended shifts use 1.12 meals per person daily. ':'One meal per person each day. ')+fmt(S.stocks.herd)+' game left. Lodge cooks prepare game. Mess kitchens and Commons cook crops.',
        wood:'A Hauler or posted Master takes logs to a Lumber Camp for timber. Coppicing restores the grove.',
        coal:'The boiler uses up to 5.6 coal a day at normal pressure. Each missing unit costs 2.6 timber.',
        metal:'Smelt ore at the Iron Foundry. Take scrap to Reclamation. The workshop uses one finished iron per part.',
        parts:'Auto-forging uses timber and finished iron up to the parts target. Save five for a breakdown.'
      }
      const until=horizon(S,k)
      body+=(until?small('About '+until+' left at this net rate, including orders.'):'')+small(text[k])
      const use={}
      for(const reading of S.stockReadings||[])for(const [name,v] of Object.entries(reading.use?.[k]||{}))use[name]=(use[name]||0)+v
      if(Object.keys(use).length){
        body+=h('Production use · '+(S.time<30.25?'since arrival':'last 24 h'))
        for(const [name,v] of Object.entries(use))body+=line(name,'−'+qty(v))
      }
      for(const b of S.buildings){
        if(b.progress!=null)continue
        if(b.type==='workshop'&&['metal','wood','parts'].includes(k))body+=option('building:'+b.id,'Workshop '+b.id+' · '+(b.forgePaused?'Paused':'Auto-forge'),
          forgeHold(c,b)||'Manage parts production','parts')
        const recipe=recipes[b.type]
        if(b.id&&recipe?.key===k)body+=option('building:'+b.id,types[b.type].name+' '+b.id,processLabel(c,b)+' · '+qty(b.outBay||0)+' ready',k)
      }
      if(k==='food')for(const b of S.buildings){
        if(b.progress!=null||b.type!=='farm')continue
        const intake=intakeState(c,b.id,'crops')
        body+=option('building:'+b.id,'Terrace farm '+b.id+' · '+qty(b.bay||0)+' crops',
          (b.limited?'Water reserve · ':'')+intake.label,'leaf')
      }
      if(k==='water'&&S.waterUse){
        body+=h('Water · current rates per day')
        for(const [label,v] of Object.entries(S.waterUse))body+=line(types[label]?.name||label,Number(v.toFixed(1)))
      }
      for(const f of S.fields)if(operations[f.kind].key===k)body+=fieldLink(c,f)
      const farm=S.buildings.find(b=>b.type==='farm'&&b.progress==null)
      const food=farm&&!c.count('kitchen')&&!c.count('market')?['plan:kitchen','Mess kitchen']:S.founding?['founding','Food supply']:['plan:farm','Plant a farm']
      const next={water:['well','Heartwell'],food,parts:['research','Research']}[k]||['siteMap','Deposit map']
      body+=actions(action(...next),action('frontier:Stores','Storage'))
    }
  }
  return body+actions(action('forecast','Forecast',true,'sun'),action('jobs','Work queue'),action('ledger','Journal'))
}
function fleet(app){
  const {c}=app,S=c.S
  let body=small('A free Master builds day and night. Post one to a deposit to replace a crew.')
  for(const f of S.clickers)body+=row('clicker:'+f.id,strong(rigs[f.rig].name+' · '+String(f.id+1).padStart(2,'0'))+sub(f.note)+meter(f.cond/100,f.cond<35?'warn':'ok'),icon('fleet'),fmt(f.cond)+'%')
  body+=actions(action('frontier','Assign to a deposit',true,'metal'))+h('Assembly')
  if(S.frame)body+=para('Building frame '+(S.clickers.length+1))+meter(S.frame.done/89)+small('Staff the foundry to keep assembly moving.')
  else if(!c.count('fabrication'))body+=option('plan:fabrication','Clicker foundry','Assemble up to six machines.','build')
  else body+=task('frame','Assemble a frame',frameCost,S,'89 hours of foundry labor.')
  return body+actions(action('jobs','Work queue'))
}
function machine(app,f) {
  const {c}=app,S=c.S
  const site=rigField(c,f)
  const assigned=site?fieldLink(c,site)+(f.fieldId!=null?recall(f):''):f.rig==='master'?actions(action('frontier','Post at a deposit',false,'metal')):''
  if(app.page.tab==='Rigs'&&f.fieldId!=null)return assigned
  if(app.page.tab==='Rigs'){
    let str=small('Fit a specialist tool for two parts. The Master, Hauler and Fitter rigs are free.')
    for(const [k,r] of Object.entries(rigs)){
      if(r.type&&!S.tech.rigs)continue
      if(r.type){
        const works=S.buildings.filter(b=>b.type===r.type&&b.progress==null)
        for(const b of works)str+=option('fit:'+f.id+':'+k+':'+b.id,r.name+' · '+nameOf(b)+' '+b.id,r.action,symbol[b.type])
      }else str+=option('fit:'+f.id+':'+k,r.name,r.action,'fleet')
    }
    if(!S.tech.rigs)str+=option('study:rigs','Swappable rigs','Unlock harvesting, excavation and agriculture.','research')
    return str
  }
  return kicker(f.note)+(f.pack?line('Cargo',manifest(f)):'')+
    toggle('park:'+f.id,'Park Clicker','Keep its order and cargo without burning fuel or wearing down.',!!f.parked)+
    small('Active for 24 h · '+rigFuel(S)+' coal or '+qty(rigFuel(S)*2.6)+' timber. Coal is used first.')+assigned+(!site?para(rigs[f.rig].action):'')+line('Condition',fmt(f.cond)+'%')+meter(f.cond/100,f.cond<35?'warn':'ok')+
    actions(action('watch:'+f.id,'Follow',true,'focus'),action('tab:Rigs','Fit rig'))+
    (f.cond<92?task('repair:'+f.id,'Overhaul',patchCost,S,'Send builders with the parts.'):'')+actions(action('jobs','Work queue'))
}
function council(app){
  const {c,page}=app,S=c.S,hall=S.hall
  const office=S.buildings.find(b=>b.type==='office')
  const seat=c.online('office')?toggle('delegate','Delegate all three seats','Stewards run their departments and may spend stores on repairs.',S.council):
    office?option('building:'+office.id,'Open the council hall','Finish construction and staff the hall.','people'):
    option(S.tech.charter?'plan:office':'study:charter','Valley charter','Unlock an elected council.','book')
  if(page.tab==='Council'){
    if(!c.online('office'))return seat
    return seat+offices.map(d=>{
      const m=hall.members[d.key],p=m&&c.person(m.id)
      return h(d.title)+toggle('delegate:'+d.key,m?'Delegated':'Direct control',d.note,!!m)+
        (p?row('person:'+p.id,strong(p.name)+sub('Elected day '+m.day+' · '+m.votes+' of '+m.total+' votes'),portrait(p.modelIndex)):'')
    }).join('')
  }
  if(page.tab==='Record'){
    const record=hall.minutes.map(a=>row(c.person(a.id)?'person:'+a.id:'memorial',
      kicker('Day '+a.day+' · '+a.name)+a.action,icon('book'))).join('')
    const founding=S.legacy
    const line=founding?.firstChoice?box(kicker('First petition · '+founding.first)+para(founding.firstChoice)):''
    return line+(record||para('Decisions by elected stewards will appear here.'))+
      actions(action('ledger','Journal'),action('memorial','Memorial'))
  }
  if(S.won)return para('On day '+S.won+' the council took the keys. Your outpost became a free settlement.')+
    stats(['Residents',S.people.length],['Summers',S.summers],['Remembered',S.memorial.length])+
    actions(action('retire','Retire',true),action('close','Keep playing'))
  return para('Survive two Double Noons. Let the elected council hold every condition for six days. Giving a new order restarts the watch.')+
    meter(S.stable/144,'cool')+small('Independent for '+(S.stable/24).toFixed(1)+' of 6 days')+
    seat+h('Conditions')+c.charter().map(([t,n,goal])=>'<div class="row '+(n>=goal?'good':'')+'">'+icon(n>=goal?'check':'flag')+'<span class="grow">'+t+'</span>'+(goal>1?fmt(n)+'/'+goal:'')+'</div>').join('')
}

function legacy(S){
  const record=S.legacy,who=record?.members?.[0]||S.hall.members.water?.name
  const lines=record?.sources?.slice(0,2).join(' and ')
  const memory=S.retired?(record?.first?'You still remember the first time '+record.first+' came to you with a decision. ':'')+
    'You leave the seal on the table. The next shift starts without you.':
    (who?who+' takes the keys. ':'The council takes the keys. ')+(lines?'Water from '+lines+' fills the basin. ':'')+
    'Six days have passed without a single order from you.'
  return header('Year '+S.year+' · Day '+S.day,S.retired?'Your watch is over':'A free valley',icon('well'),false,false)+
    '<div class="scroll">'+para(memory)+stats(['Residents',S.people.length],['Double Noons',S.summers],['Lost',S.memorial.length])+
    (S.retired&&record?small(record.founders+' of the first 24 saw independence on day '+record.day+'. The town had grown to '+record.sites+' sites.'):
      small('The lanterns rise for every family that made a home here.'))+
    actions(S.retired?action('reset','New crossing'):action('retire','Retire'),action('continue',S.retired?'Return to town':'Keep playing',true))+'</div>'
}
function journal(app){
  const {c,page}=app,S=c.S
  let body=''
  if(page.name==='memorial'){
    return S.memorial.length?S.memorial.map(p=>'<div class="row">'+portrait(p.modelIndex)+'<span class="grow">'+strong(p.name)+sub(p.role+' · Day '+p.day)+(p.mourners?.length?sub('Remembered by '+p.mourners.join(' and ')):'')+(p.legacy?sub(p.legacy):'')+'</span></div>').join(''):para('No names carved here. Everyone who came to the valley is still with us.')
  }
  if(page.name==='ledger'&&page.tab==='Decisions'){
    return (S.decisions||[]).slice().reverse().map(d=>box(kicker('Day '+d.day+' · '+d.title)+
      '<h3>'+d.choice+'</h3>'+para(d.outcome)+(d.name?row(c.person(d.witness)?'person:'+d.witness:'memorial',d.name,icon('people')):''))).join('')||para('No petitions have reached you yet.')
  }
  if(page.name==='ledger')return option('society:History','Valley life','Traditions, agreements and gatherings','bell')+S.log.map(a=>'<div class="row"><span class="grow">'+kicker('Day '+a.day+' · '+time(a.hour))+'<span class="'+a.tone+'">'+a.text+'</span></span></div>').join('')
  if(page.name==='forecast')return outlookSheet(app)
  if(page.name==='jobs'){
    const builders=S.clickers.filter(freeMaster)
    body+=stats(['Free builders',S.spare],['Free Masters',builders.length])
    if(!builders.length&&!S.spare){
      body+=option('fleet','No construction crew',S.sick+' sick · check the fleet or release workers in Shifts.','alert')
      for(const r of S.clickers)if(r.fieldId!=null&&activeRig(r))body+=recall(r)
    }
    else body+=small('Builders share the first two orders. Free Masters take the first, even at night.')
    for(const [i,j] of S.jobs.entries()){
      body+=box('<h3>'+j.label+'</h3>'+meter(j.done/j.work)+small(pc(j.done/j.work)+' · '+buildStatus(S,j)+' · '+Math.ceil(j.work-j.done)+' hours of labor left')+
      actions(action('locate:job:'+j.uid,'Watch'),i?action('priority:'+j.uid,'First'):'',action('cancel:'+j.uid,'Cancel')))
    }
    return body+(!S.jobs.length?para('The crew has no pending orders.'):'')+actions(action('build','Start building'),action('people:Shifts','Assign shifts'))
  }
  if(page.name==='trade'){
    body+=para('The High Noon line stops every six days at 08:00. Free beds and trust bring new workers.')+line('Next stop',c.trainHere()?'At platform':'Day '+(S.day+c.nextTrain()))+
      toggle('policy:gates','Close the gates','No new arrivals.',S.policy.gates)
    if(S.skip)body+=need('Skipping '+S.skip+' trains for repairs.')
    if(!c.online('station'))return body+option('plan:station','High Noon depot','Staff one to start trading.','rail')
    for(const [key,t] of Object.entries(trades))body+=option('tradeSet:'+key,t.name,(c.costText(t.give)||'Free')+' for '+c.costText(t.take),S.trade===key?'check':'case',S.trade===key)
    return body
  }
}
const pages={
  founding:['Founding the valley','book'],
  society:['Valley life','bell',['Gatherings','Agreements','History']],
  build:['Construction','build',['Shelter','Supply','Works']],people:['Our people','people',['Residents','Shifts','Orders']],
  well:['Heartwell','well',['Plant','Supply','Sources','Upgrades']],research:['Research','research',['Life','Industry','Water','Council']],
  field:['','metal',['Shift','Freight','Improve']],bins:['','case'],freight:['Delivery route','case'],
  fleet:['Clicker fleet','fleet'],frontier:['Valley frontier','frontier',['Deposits','Stores','Water','Trails']],basin:['','frontier',['Sites','Residents','Route']],region:['','frontier'],
  council:['Independence','book',['Charter','Council','Record']],menu:['Almond Valley','well'],forecast:['Seven-day forecast','sun'],
  jobs:['Work queue','build'],ledger:['Valley journal','book',['Journal','Decisions']],trade:['High Noon line','rail'],
  memorial:['In memory','heart'],resources:['Stock ledger','case'],person:['','people',['Life','Post']],
  building:['','home',['Site','Crew','Improve']],clicker:['','fleet',['Frame','Rigs']],
  plan:['','build'],study:['','research']
}
export function sheet(app) {
  const {page:p,c}=app,S=c.S
  let [title,key,options]=pages[p.name],pic=icon(key),text='',strap='Year '+S.year+' · Day '+S.day
  if(p.name==='basin'&&S.regions[p.id].pass!==2)options=null
  if(options&&!p.tab)p.tab=options[0]
  switch(p.name) {
    case 'founding':text=foundingGuide(c);break
    case 'society':text=communitySheet(app);break
    case 'well':text=waterworks(app)+(S.society.meeting?.place===0||S.society.customs.vigil?communityLink(S):'');strap='Groundwater · '+pc(S.hw.aq/S.hw.size);break
    case 'people':text=roster(app);strap='Outpost · '+S.people.length+' residents';break
    case 'building':{
      const b=c.byId(p.id)
      if(!b)return header('Reclaimed','Empty site',icon('build'))
      title=nameOf(b);strap='Plot '+b.id+' · Level '+b.lv;pic=icon(operations[b.kind]?.key||symbol[b.type])
      text=(S.society.meeting?.place===b.id?communityLink(S):'')+deed(app)
      if(b.suncloth)text+=h('Raising the Suncloth')+small(b.suncloth.by+' and neighbours raised the canopy on day '+b.suncloth.day+'. This household takes 20% less heat stress.')
      break
    }
    case 'person':{
      const person=c.person(p.id)
      if(person){title=person.name;pic=portrait(person.modelIndex);strap=role(person)}
      text=personSheet(app,person);break
    }
    case 'field':{
      const b=c.byId(p.id),op=operations[b.kind]
      title=b.name;strap=op.name+' · '+fmt(Math.hypot(plots[b.id].x,plots[b.id].z))+' m from well';pic=icon(op.key)
      text=deposit(app,b);break
    }
    case 'bins':{
      const b=c.byId(p.id)
      title=storeName(b);strap='Stored here · capacity';text=storeBins(c,b)+actions(action('building:'+b.id,'Inspect site',false,'focus'));break
    }
    case 'freight':{
      const b=c.byId(p.id)
      text=freightPicker(c,b,recipes[b.type]?.key||types[b.type].resource);break
    }
    case 'resources':text=resources(app);break
    case 'fleet':text=fleet(app);break
    case 'clicker':{
      const f=S.clickers[p.id];title=rigs[f.rig].name+' Clicker'
      strap='Frame '+String(f.id+1).padStart(2,'0');text=machine(app,f);break
    }
    case 'basin':title=terrain[p.id].name;strap='Beyond the ridge · '+routeName(S.regions[p.id]);text=basinSheet(app);break
    case 'region':title=regions[p.id].name;text=region(app);strap='Frontier · '+['Unknown','Surveyed','Secured','Connected'][S.regions[p.id].stage];break
    case 'frontier':
      text=p.tab==='Deposits'?fieldsList(app):p.tab==='Stores'?warehouses(app):p.tab==='Trails'?(S.founding?option('street','Build settlement roads','Join junctions between homes, works and deposits. Finished roads double travel speed.','map'):'')+allTrails(app):para('Find water before the old vein runs dry. Survey a district, secure it, then run a pressure main.')+
        S.regions.map((r,i)=>row('region:'+i,strong(regions[i].name)+sub(r.stage?regions[i].source+' · '+regions[i].water+' water / shift':'Unsurveyed'),icon(r.stage?'water':'frontier'),['Survey','Secure','Pipe','Online'][r.stage])).join('')+
        actions(action('trade','Railway',false,'rail'),action('map','View map',true,'map'))
      break
    case 'build':
      strap=p.area!=null?terrain[p.area].name+' · build':p.plot!=null?'Plot '+p.plot+' · choose a plan':S.spare+' available builders'
      text=(S.founding?actions(action('street','Build roads',true,'map'),action('founding','Founding guide',false,'book')):'')+option('well:Supply','Power and mist coverage','Steam feeds industry. Keep forges within 17 m of a supplied arbor.','map')+(p.plot!=null?small('Construction at this site takes workers away from other orders.'):'')+
        buildTypes.filter(k=>types[k].group===p.tab&&(k!=='generator'||p.area!=null)).map(k=>{
          const d=types[k],locked=d.tech&&!S.tech[d.tech]
          return row('plan:'+k,strong(d.name)+sub(locked?'Requires '+studies[d.tech].name:d.desc.split('. ')[0])+(!locked?materials(c,k):''),icon(symbol[k]))
        }).join('')+actions(action('jobs','Work queue · '+S.jobs.length))
      break
    case 'plan':{
      const def=types[p.id],locked=def.tech&&!S.tech[def.tech]
      title=def.name;pic=icon(symbol[p.id]);strap=def.group+' · '+(p.plot?'Plot '+p.plot:p.area!=null?terrain[p.area].name:'Building plan')
      const unavailable=p.id==='shade'&&!towers(S).length
      const hint=p.plot?pairing(S,p.id,p.plot,p.chosen).issue:p.chosen?advice(S,p.id,p.chosen):null
      const region=p.area!=null&&S.regions[p.area]
      const source=region?'Local steam '+region.steamCap+' · Grid '+(region.grid?'on':'off'):
        'Steam '+S.power.used+' / '+S.power.cap+' · Grid '+S.power.gridUsed+' / '+S.power.gridCap
      text=(steamUser(p.id)?small(source+(hotWork(p.id)?' · Plan mist within 17 m.':'')):'')+para(p.area!=null&&p.id==='warehouse'?'Stages local goods. Its wagon carries loads into town before you can spend them.':def.desc)+need(hint)+stats(['Labor',def.work+' h'],['Crew',def.crew||'None'],['Free builders',S.spare])+
        h('Materials')+materials(c,p.id)+need(c.shortage(c.buildCost(p.id)))+
        (S.founding&&def.crew&&S.spare<=def.crew?small('This site requests '+def.crew+' workers. Leave builders free or keep a Master available.'):'')+
        (S.founding&&p.id==='hunter'?small('Allow 30 hours on the range plus travel and cooking.'):'')+
        (unavailable?option('plan:watertower','Plan a water tower','Finish the tower to supply your first arbor.','water',true):
        locked?option('study:'+def.tech,'Research '+studies[def.tech].name,'Needed to build this structure.','research',true):actions(action('place:'+p.id,'Choose site',true,'focus')))
      break
    }
    case 'research':{
      strap='Workshop · '+Object.keys(S.tech).length+' / '+Object.keys(studies).length
      text=(researchHold(c)?option('people:Shifts',researchHold(c),'Check Workshop staffing and the steam valve.','wrench'):'')+tree(c,p.tab)
      break
    }
    case 'study':{
      const t=studies[p.id],active=S.study?.key===p.id
      title=t.name;strap=t.branch+' · '+t.hours+' hours of study'
      text=para(t.text)
      if(S.tech[p.id])text+=kicker('Researched')
      else if(active)text+=meter(S.study.done/t.hours)+small(pc(S.study.done/t.hours)+' complete. Forging waits until study ends.')+need(researchHold(c))+
        actions(action('endStudy','Abandon · 65% refund'))
      else{
        let issue=c.techBlock(p.id)
        text+=h('Research cost')+cost(t.cost,S)+need(issue)
        for(const key of [t.needs,...(t.also||[])].filter(k=>k&&!S.tech[k]))text+=row('study:'+key,studies[key].name,icon('research'))
        if(!issue)text+=actions(action('begin:'+p.id,'Begin research',true,'research'))
        if(S.study)text+=actions(action('study:'+S.study.key,'Current research'))
      }
      text+=unlocks(c,p.id)
      break
    }
    case 'council':text=council(app);break
    case 'menu':{
      strap='Almond Valley · v5'
      const qLabel={auto:'Auto',low:'Battery saver',medium:'Balanced',high:'High'}[app.prefs?.quality||'auto']
      const fLabel={auto:'Smart vsync',60:'Smooth (max)',30:'30 FPS cap'}[app.prefs?.fps||'auto']
      text=option('council','The charter','Earn independence and retire.','book')+
        row('well:Supply','Supply guide',icon('map'))+row('society','Valley life',icon('bell'))+row('jobs','Work queue · '+S.jobs.length,icon('build'))+row('ledger','Journal',icon('book'))+
        row('forecast','Forecast',icon('sun'))+row('trade','Rail schedule',icon('rail'))+
        toggle('audio','Sound','Wind, steel and strings',app.sound.enabled)+
        row('cycleQuality',strong('Graphics · '+qLabel)+sub('Tap to cycle Auto · Battery · Balanced · High'),icon('wrench'))+
        row('cycleFps',strong('Frame pacing · '+fLabel)+sub('Smart runs full refresh while active and saves battery when paused'),icon('sun'))+
        toggle('lite','Battery saver','Lower resolution and disable shadows.',app.lite)+
        actions(action('save','Save now'),action('clean','Hide controls'))+
        small(app.saveError?'Storage unavailable. Keep this tab open.':'Autosaved on this device. Time stops when you leave.')+
        h('Field controls')+small('Drag to pan. Pinch to zoom and twist to orbit. On desktop, scroll to zoom and right-drag to orbit. Tap people, machinery, buildings or open ground. Use the map to reach the rim.')+
        actions(action('title','Title screen'),action('reset','New crossing'),action('close','Return',true))
      break
    }
    default:text=journal(app)
  }
  return header(strap,title,pic,app.stack.length>0)+(options?tabs(options,p.tab):'')+'<div class="scroll">'+text+'</div>'
}
const materials=(c,type)=>c.S.kits?.[type]?small('First site supplied · expedition kit'):cost(c.buildCost(type),c.S)
export function placement(app) {
  const {place:p,c}=app,d=types[p.type],pt=plots[p.id]
  const rim=c.S.founding&&p.area==null?action('rim',p.sector===7?'Town':p.sector==null?'Outskirts':'Next area'):''
  if(p.type==='street'){
    const plan=streetPlan(c.S,p.from,p.to)
    const issue=plan&&(plan.issue||c.shortage(plan.cost))
    const label=plan?plan.length+' m · '+plan.work+' h of labor':'Choose '+(p.from==null?'a starting point':'an endpoint')
    const hint=issue||(plan?'Twice as fast on finished roads.':'Tap a gold dot. Drag or pinch to explore.')
    return '<div class="strip">'+icon('map')+'<div class="grow"><h3>'+label+'</h3>'+(plan?cost(plan.cost,c.S):'')+'</div>'+
      (p.from!=null?action('resetRoad','Reset'):'')+tile('close','close','Cancel road')+'</div><div class="split"><span class="small grow">'+hint+'</span>'+
      (plan&&!issue?action('layStreet','Build road',true,'check'):rim)+'</div>'
  }
  const issue=pt?c.canBuild(p.type,p.id,p.chosen):c.shortage(c.buildCost(p.type))
  const pair=pt?pairing(c.S,p.type,p.id,p.chosen):{}
  let hint=advice(c.S,p.type,p.chosen)||'Tap a green plot. Drag to move.'
  if(pt){
    const {homes,work}=p.type==='shade'?servedCount(c.S,p.id):{homes:0,work:0},n=homes+work
    const suffix=p.type==='shade'?(n?'Cools '+homes+' homes · '+(n-homes)+' sites':'No homes or work in reach'):'+25% extraction'
    if(pair.source)hint=pair.label+' · '+Math.round(pair.meters)+' m<br>'+suffix
    else if(p.type==='watertower')hint='+180 storage · 26 m supply<br>'+c.S.buildings.filter(b=>b.type==='shade'&&Math.hypot(plots[b.id].x-pt.x,plots[b.id].z-pt.z)<=26).length+' arbors within reach'
    else if(pt.far&&steamUser(p.type))hint=p.type==='generator'?'+50 local steam · fuel and water':('Basin steam '+c.S.regions[pt.zone].steamCap+' · '+(c.S.regions[pt.zone].grid?'Grid live':'No grid'))
    else if(steamUser(p.type))hint=(powered(c.S)?'Steam available':'No steam')+' · '+(c.shaded({id:p.id})?'Mist covered':hotWork(p.type)?'Exposed · hot work at risk':'Outside mist')
    else hint='Plot '+p.id+' · '+(c.shaded({id:p.id})?'Mist coverage':'Exposed')+(d.crew?' · '+d.crew+' posts':'')
  }
  const status=issue?'<span class="bad">'+issue+'</span>':hint
  return '<div class="strip">'+icon(symbol[p.type])+'<div class="grow"><h3>'+d.name+'</h3>'+materials(c,p.type)+'</div>'+
    tile('close','close','Cancel placement')+'</div><div class="split"><span class="small grow">'+status+'</span>'+
    (pt?tile('plots','map','Choose another plot'):rim)+(pt&&!issue?action('confirmSite','Build here',true,'check'):'')+'</div>'
}
export function dialog(app) {
  const {c}=app,S=c.S
  if(app.confirm?.name==='reset')return use(app,'Start again?','Replace the local save with a new crossing?',actions(action('deny','Go back'),action('restart','New crossing',true)))
  if(S.lost)return use(app,S.removed?'A new keeper':'The crossing fell',S.lost+' You held on for '+S.day+' days.',actions(action('review','See the valley'),action('restart','Try again',true)))
  if(S.ending||S.retired)return legacy(S)
  if(S.incident){
    const d=incident(c),p=d.witness
    return header('Day '+S.day+' · '+(p?p.name:'Field report'),d.title,p?portrait(p.modelIndex):icon('alert'),false,false)+'<div class="scroll">'+para(d.text)+
      d.choices.map((o,i)=>'<button class="option linebtn" '+(o.blocked?'disabled':'data-act="resolve:'+i+'"')+'><span class="grow">'+strong(o.label)+sub(o.detail)+(o.blocked?'<small class="bad">'+o.blocked+'</small>':'')+'</span>'+icon(o.blocked?'lock':'next')+'</button>').join('')+'</div>'
  }
  if(app.confirm?.name==='remove')return use(app,'Dismantle site?','Workers and residents will leave the site. You can rebuild on this plot.',actions(action('deny','Keep'),action('removeNow:'+app.confirm.id,'Dismantle',true)))
  return ''
}
