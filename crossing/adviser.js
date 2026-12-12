import {names,goods} from './book.js'
import {pc,fmt} from './widgets.js'
export function outlook(c) {
  const S=c.S
  const n=S.people.length
  const fixes=S.jobs.find(j=>j.kind==='repair')
  const fail=['turA','turB'].find(k=>S.hw.broken[k])
  const tip=(act,title,note,key='flag',danger=false,face=null)=>({act,title,note,key,danger,face})
  if(fixes&&fail)return tip('jobs',fixes.label,pc(fixes.done/fixes.work)+' complete · '+fixes.crew+' workers'+(fixes.rig?' + Clicker':''),'wrench')
  if(fail)return tip('well',fail==='turA'?'West turbine stalled':'East turbine stalled',fmt(S.res.water)+' water left for '+n+' people.','alert',true,1)
  if(S.despair)return tip('people','Trust is breaking','Restore trust above 18 before the exodus.','heart',true,7)
  if(!S.res.wood)return tip('resources:wood','Boiler out of fuel','Get timber moving or the pumps stop.','wood',true,9)
  if(S.res.water<n*.68)return tip('well','Low water','Use overdrive or cut the daily ration.','water',true,1)
  if(S.res.food<n*1.25)return tip('resources:food','Hunger at the gate','Less than two days of food in storage.','food',true,2)
  if(S.sick&&!c.online('medical'))return tip('plan:medical','Fever in camp',S.sick+' sick. Open a staffed infirmary.','medical',true,3)
  if(S.stocks.wood<64&&!S.tech.forestry)return tip('frontier','The last junipers',fmt(S.stocks.wood)+' timber left to cut. Secure a stand.','wood',true,9)
  if(S.sick>0)return tip('people','Sick leave',S.sick+' recovering · inspect the roster.','medical')
  if(S.unhoused&&S.day<16)return tip('plan:frontier',S.unhoused+' sleeping rough','Build shelter before the heat peaks.','home',false,3)
  if(!c.online('farm'))return tip('plan:farm','Food for the crossing','Hunting is finite. Put a farm to work.','leaf',false,2)
  if(!S.study&&!S.tech.irrigation)return tip('research:Life','Conserve the flow','Research drip lines at the workshop.','research')
  if(S.jobs.length) {
    const j=S.jobs[0]
    return tip('jobs',j.label,pc(j.done/j.work)+' · '+S.jobs.length+' active orders','build')
  }
  if(S.unfilled)return tip('people:Shifts',S.unfilled+' vacant shifts','Move workers or open new beds.','people')
  if(S.unhoused)return tip('plan:frontier',S.unhoused+' need shelter','Build a bunkhouse or retrofit homes.','home')
  if(!S.tech.survey&&!S.study)return tip('research:Water','Beyond the rim','Learn to find new sources before year two.','research')
  if(S.stocks.metal>0&&S.res.metal<32&&!c.online('mine'))return tip('plan:mine','Iron is running low','Work the seam for metal.','metal')
  if(!c.online('utility')&&Math.min(...Object.values(S.hw.cond))<40)return tip('well','Turbines wearing thin','Plan a repair or staff a service yard.','wrench',true)
  if(S.tech.survey&&S.regions.filter(r=>r.stage===3).length<2)return tip('frontier','Trace the springs','The old well holds '+pc(S.hw.aq/S.hw.size)+' of its water.','frontier')
  if(S.study)return tip('research','Research under way','Visit the workshop to review progress.','research')
  if(S.won)return tip('council','A free valley','Independent since day '+S.won+'.','flag')
  return tip('council',S.summers>=2?'A valley of our own':'The valley charter','See the path to self-government.','book')
}
export function net(S,k) {
  if(S.history.length)return S.yesterday[k]||0
  if(S.time>10)return (S.net[k]||0)*24/(S.time-6.25)
  return {water:-21,food:1,wood:18,metal:-6,parts:5}[k]
}
