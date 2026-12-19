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
  if(!S.res.wood&&!S.res.coal)return tip('resources:coal','Boiler out of fuel','Send miners to the seam or bring timber.','coal',true,9)
  const leak=S.regions.findIndex(r=>r.stage>=2&&r.integrity<40)
  if(leak>=0&&!S.jobs.some(j=>j.kind==='mend'&&j.zone===leak))return tip('region:'+leak,'Damaged crossing','Restore the road and pressure main.','wrench',true)
  if(S.hw.clog>60&&!S.jobs.some(j=>j.kind==='clean')&&!c.online('utility'))return tip('well','Clogged screens','Clean the filters to restore water flow.','water',true)
  if(S.res.coal<3&&S.res.wood<12&&net(S,'wood')<0&&!S.policy.fuel)return tip('well','Last fuel for the pump','Reserve timber before the boiler stalls.','wood',true)
  if(S.res.water<n*.68)return tip('well','Low water','Use overdrive or cut the daily ration.','water',true,1)
  const piled=S.fields.find(f=>f.kind==='wood'&&f.bay>=12)
  if(piled&&!S.clickers.some(r=>!r.broken&&(r.rig==='hauling'||r.fieldId===piled.id)))
    return tip('fleet','Logs waiting at '+piled.name,fmt(piled.bay)+' logs. Fit a Hauler or post a Master.','fleet',true)
  if(S.res.food<n*1.25)return tip('resources:food','Hunger at the gate','Less than two days of food in storage.','food',true,2)
  const isolated=S.buildings.find(b=>b.isolated&&(b.type==='warehouse'&&Object.keys(b.yard||{}).length||b.type==='workshop'||b.type==='fabrication'&&S.frame))
  if(isolated)return tip('building:'+isolated.id,'Steam valve closed','Plot '+isolated.id+' · Open the valve to restore production.','wrench')
  const hot=S.temp>=43&&S.buildings.find(b=>b.progress==null&&!c.shaded(b)&&(b.type==='fabrication'&&S.frame||b.type==='workshop'&&b.lv>1&&!S.study))
  if(hot)return tip('well:Supply','Forge too hot · plot '+hot.id,'Supply mist within 17 m or wait for cooler air.','water')
  if(S.res.coal<10&&S.stocks.coal>0&&!S.fields.some(f=>f.kind==='coal'&&f.slots)&&!S.clickers.some(r=>r.fieldId===53))return tip('resources:coal','Low coal','The boiler will switch to timber. Post miners.','coal')
  if(S.stable>0&&!S.won)return tip('council','The council’s watch',(S.stable/24).toFixed(1)+' / 6 days · New orders restart the watch.','flag')
  const waiting=S.jobs.find(j=>j.type==='medical'&&S.sick||j.type==='frontier'&&S.unhoused||j.type==='farm'&&!c.online('farm'))
  if(waiting)return tip('jobs',waiting.label,pc(waiting.done/waiting.work)+' complete · '+waiting.crew+' builders'+(waiting.rig?' + Clicker':''),'build')
  if(S.sick&&c.count('medical')&&!c.online('medical'))return tip('people:Shifts','Infirmary unstaffed','Move a worker onto the clinic shift.','medical',true)
  if(S.sick&&!c.online('medical'))return tip('plan:medical','Fever in camp',S.sick+' sick. Open a staffed infirmary.','medical',true,3)
  if(S.stocks.wood<64&&!S.tech.forestry&&!S.regions.some(r=>r.pass>=2&&r.cache?.wood)&&!S.jobs.some(j=>j.kind==='claim'))return tip('study:forestry','The last junipers',fmt(S.stocks.wood)+' timber left. Learn coppicing.','wood',true,9)
  if(S.sick>0)return tip('people','Sick leave',S.sick+' recovering · inspect the roster.','medical')
  if(S.unhoused&&S.day<16&&!S.jobs.some(j=>j.kind==='upgrade'&&c.byId(j.id)?.type==='frontier'))return tip('plan:frontier',S.unhoused+' sleeping rough','Build shelter before the heat peaks.','home',false,3)
  if(c.count('farm')&&!c.online('farm'))return tip('people:Shifts','Farm unstaffed','Assign growers to bring in food.','leaf')
  if(!c.online('farm'))return tip('plan:farm','Food for the crossing','Hunting is finite. Put a farm to work.','leaf',false,2)
  if(!S.study&&!S.tech.irrigation)return tip('research:Life','Conserve the flow','Research drip lines at the workshop.','research')
  if(S.jobs.length) {
    const j=S.jobs[0]
    return tip('jobs',j.label,pc(j.done/j.work)+' · '+S.jobs.length+' active orders','build')
  }
  if(S.unfilled)return tip('people:Shifts',S.unfilled+' vacant shifts','Move workers or open new beds.','people')
  if(S.unhoused&&!S.jobs.some(j=>j.kind==='upgrade'&&c.byId(j.id)?.type==='frontier'))return tip('plan:frontier',S.unhoused+' need shelter','Build a bunkhouse or retrofit homes.','home')
  if(!S.study&&!S.tech.service)return tip('study:service','Equip local crews','Study reinforced works and repairs.','wrench')
  if(S.stocks.metal>0&&S.res.metal<32&&!c.online('mine'))return tip('resources:metal','Iron is running low','Post workers to a seam or salvage crew.','metal')
  if(!c.online('utility')&&Math.min(...Object.values(S.hw.cond))<40)return tip('well','Turbines wearing thin','Plan a repair or staff a service yard.','wrench',true)
  if((S.day>24||S.hw.aq<900)&&S.regions.filter(r=>r.stage===3).length<2)return tip('frontier:Water','Trace the springs','The old well holds '+pc(S.hw.aq/S.hw.size)+' of its water.','frontier')
  if(S.study)return tip('research','Research under way','Visit the workshop to review progress.','research')
  if(S.won)return tip('council','A free valley','Independent since day '+S.won+'.','flag')
  return tip('council',S.summers>=2?'A valley of our own':'The valley charter','See the path to self-government.','book')
}
export function net(S,k) {
  return S.res[k]-(S.stockReadings?.[0]?.[k]??S.res[k])
}
