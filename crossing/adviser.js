import {foundingTasks,supplyWarning} from './founding.js'
import {activeRig} from './fields.js'
import {pc,fmt} from './widgets.js'
export function outlook(c) {
  const S=c.S
  const n=S.people.length
  const fixes=S.jobs.find(j=>j.kind==='repair'&&S.hw.broken[j.part])
  const fail=['turA','turB'].find(k=>S.hw.broken[k])
  const tip=(act,title,note,key='flag',danger=false,face=null)=>({act,title,note,key,danger,face})
  if(fixes&&fail)return tip('jobs',fixes.label,pc(fixes.done/fixes.work)+' complete · '+fixes.crew+' workers'+(fixes.rig?' + Clicker':''),'wrench')
  if(fail)return tip('well',fail==='turA'?'West turbine stalled':'East turbine stalled',fmt(S.res.water)+' water left for '+n+' people.','alert',true,S.people.find(p=>p.post===0&&!p.sick)?.modelIndex)
  if(S.despair)return tip('people','Trust is breaking','Restore trust above 18 before the exodus.','heart',true,7)
  if(S.founding&&!S.res.wood&&!S.res.coal){
    const pit=S.buildings.find(b=>b.type==='mine'&&b.progress==null)
    const f=S.fields.find(f=>f.kind==='coal'&&(f.bay||f.reserve||f.id===53&&S.stocks.coal))
    if(pit&&pit.inBay?.coal)return tip('building:'+pit.id,'Boiler out of fuel','Staff the Pithead to screen coal by hand.','coal',true)
    if(f&&pit)return tip('field:'+f.id,'Boiler out of fuel','Colliers can carry raw coal to Pithead '+pit.id+'.','coal',true)
    if(f&&S.kits.mine)return tip('plan:mine:'+f.id,'Boiler out of fuel','Build a Pithead with the expedition kit.','coal',true)
  }
  if(!S.res.wood&&!S.res.coal)return tip('resources:coal','Boiler out of fuel','Screen coal at a Pithead or saw logs at a Lumber Camp.','coal',true,9)
  const leak=S.regions.findIndex(r=>r.stage>=2&&r.integrity<40)
  if(leak>=0&&!S.jobs.some(j=>j.kind==='mend'&&j.zone===leak))return tip('region:'+leak,'Damaged crossing','Restore the road and pressure main.','wrench',true)
  if(S.hw.clog>60&&!S.jobs.some(j=>j.kind==='clean')&&!c.online('utility'))return tip('well','Clogged screens','Clean the filters to restore water flow.','water',true)
  if(S.res.coal<3&&S.res.wood<12&&net(S,'wood')<0&&!S.policy.fuel)return tip('well','Last fuel for the pump','Reserve timber before the boiler stalls.','wood',true)
  if(S.res.water<n*.68)return tip('well','Low water','Use overdrive or cut the daily ration.','water',true,1)
  const piled=S.fields.find(f=>f.kind==='wood'&&f.bay>=12)
  if(piled&&!S.clickers.some(r=>activeRig(r)&&(r.rig==='hauling'||r.fieldId===piled.id)))
    return tip('fleet','Logs waiting at '+piled.name,fmt(piled.bay)+' logs. Fit a Hauler or post a Master.','fleet',true)
  const first=S.clickers.find(r=>r.pack?.raw==='wood'&&activeRig(r))
  if(first&&S.day<=2)return tip('clicker:'+first.id,'Follow the log run','Grove → Lumber Camp → finished timber.','fleet')
  if(S.founding&&S.day>16&&!S.won&&S.res.food>=n*1.25){
    const warning=supplyWarning(c)
    if(warning)return warning
  }
  if(S.founding&&S.day<=16&&!S.won){
    const next=foundingTasks(c)[0]
    if(next&&(!S.sick||next.danger)&&S.res.food>=n*1.25)return next
  }
  if(S.res.food<n*1.25)return tip('resources:food','Hunger at the gate','Less than two days of food in storage.','food',true,2)
  const isolated=S.buildings.find(b=>b.isolated&&(Object.values(b.inBay||{}).some(Boolean)||b.type==='workshop'||b.type==='fabrication'&&S.frame))
  if(isolated)return tip('building:'+isolated.id,'Steam valve closed','Plot '+isolated.id+' · Open the valve to restore production.','wrench')
  const hot=S.temp>=43&&S.buildings.find(b=>b.progress==null&&!c.shaded(b)&&(b.type==='fabrication'&&S.frame||b.type==='workshop'&&b.lv>1||b.type==='foundry'&&b.inBay?.metal))
  if(hot)return tip('well:Supply','Forge too hot · plot '+hot.id,'Supply mist within 17 m or wait for cooler air.','water')
  if(S.res.coal<10&&S.stocks.coal>0&&!S.fields.some(f=>f.kind==='coal'&&f.slots)&&!S.clickers.some(r=>r.fieldId===53))return tip('resources:coal','Low coal','Screen raw coal at a Pithead. The boiler can also burn timber.','coal')
  if(S.stable>0&&!S.won)return tip('council','The council’s watch',(S.stable/24).toFixed(1)+' / 6 days · New orders restart the watch.','flag')
  const waiting=S.jobs.find(j=>j.type==='medical'&&S.sick||j.type==='frontier'&&S.unhoused||j.type==='farm'&&!c.online('farm'))
  if(waiting)return tip('jobs',waiting.label,pc(waiting.done/waiting.work)+' complete · '+waiting.crew+' builders'+(waiting.rig?' + Clicker':''),'build')
  if(S.sick&&c.count('medical')&&!c.online('medical'))return tip('people:Shifts','Infirmary unstaffed','Move a worker onto the clinic shift.','medical',true)
  if(S.sick&&!c.online('medical'))return tip('plan:medical','Fever in camp',S.sick+' sick. Open a staffed infirmary.','medical',true,3)
  if(S.stocks.wood<64&&!S.tech.forestry&&!S.regions.some(r=>r.pass>=2&&r.cache?.wood)&&!S.jobs.some(j=>j.kind==='claim'))return tip('study:forestry','The last junipers',fmt(S.stocks.wood)+' logs left. Learn coppicing.','wood',true,9)
  if(S.sick>0)return tip('people','Sick leave',S.sick+' recovering · inspect the roster.','medical')
  if(S.unhoused&&S.day<16&&!S.jobs.some(j=>j.kind==='upgrade'&&c.byId(j.id)?.type==='frontier'))return tip('plan:frontier',S.unhoused+' sleeping rough','Build shelter before the heat peaks.','home',false,3)
  if(c.count('farm')&&!c.online('farm'))return tip('people:Shifts','Farm unstaffed','Assign growers to bring in food.','leaf')
  if(!c.online('farm')&&!(S.founding&&c.online('hunter')&&S.res.food>n*3)&&!c.shortage(c.buildCost('farm')))return tip('plan:farm','Food for the crossing','Grow crops to supplement the hunt.','leaf',false,2)
  if(c.count('farm')&&!c.count('kitchen')&&!c.count('market')&&!S.jobs.some(j=>['market','kitchen'].includes(j.type))&&!c.shortage(c.buildCost('kitchen')))return tip('plan:kitchen','Crops need a cook','Build a Mess kitchen near the farm.','food')
  if(S.res.coal<=15&&!c.count('mine'))return tip('plan:mine:53','Screen boiler fuel','Equip Blackstep seam with a Pithead.','coal')
  if(S.res.metal<20&&!c.count('foundry')&&!c.count('salvage')&&!c.shortage(c.buildCost('salvage'))&&!S.jobs.some(j=>j.type==='salvage'))return tip('plan:salvage','Recover iron','Sort Broken Siding scrap with two tinkers.','metal')
  if(S.day>=12&&S.day<=18&&!c.count('watertower'))return tip('plan:watertower','Prepare for Double Noon','Supply mist near homes and hot works.','water')
  if(c.count('watertower')&&!c.count('shade'))return tip('plan:shade','Cool nearby shifts','Connect within 26 m. Cool 17 m.','water')
  if(!S.study&&!S.tech.irrigation)return tip('research:Life','Conserve the flow','Research drip lines at the workshop.','research')
  if(S.jobs.length) {
    const j=S.jobs[0]
    return tip('jobs',j.label,pc(j.done/j.work)+' · '+S.jobs.length+' active orders','build')
  }
  if(S.unfilled)return tip('people:Shifts',S.unfilled+' vacant shifts','Move workers or open new beds.','people')
  if(S.unhoused&&!S.jobs.some(j=>j.kind==='upgrade'&&c.byId(j.id)?.type==='frontier'))return tip('plan:frontier',S.unhoused+' need shelter','Build a bunkhouse or retrofit homes.','home')
  if(!S.study&&!S.tech.service)return tip('study:service','Equip local crews','Study reinforced works and repairs.','wrench')
  if(S.res.metal<32)return tip('resources:metal','Iron is running low','Smelt ore at an Iron Foundry or sort scrap at a Reclamation Workshop.','metal')
  if(!c.online('utility')&&Math.min(...Object.values(S.hw.cond))<40)return tip('well','Turbines wearing thin','Plan a repair or staff a service yard.','wrench',true)
  if((S.day>24||S.hw.aq<900)&&S.regions.filter(r=>r.stage===3).length<2)return tip('frontier:Water','Trace the springs','The old well holds '+pc(S.hw.aq/S.hw.size)+' of its water.','frontier')
  const basin=S.regions.findIndex(r=>r.stage>=2&&!r.paved)
  if(S.day>=36&&basin>=0)return tip('region:'+basin,'Beyond the ridge','Open a pass. Tow Rails carry 56.','rail')
  if(S.study)return tip('research','Research under way','Visit the workshop to review progress.','research')
  if(S.won)return tip('council','A free valley','Independent since day '+S.won+'.','flag')
  return tip('council',S.summers>=2?'A valley of our own':'The valley charter','See the path to self-government.','book')
}
export function net(S,k) {
  return S.res[k]-(S.stockReadings?.[0]?.[k]??S.res[k])
}
