// The guide is a view of this crossing. Opening it never changes an order,
// unlocks a technology or takes a worker from the player's chosen shift.
import {studies,types} from './book.js'
import {crewAt,framesAt,activeRig,remaining,freeMaster} from './fields.js'
import {action,actions,option,h,small,fmt,pc} from './widgets.js'
import {stopReason} from './supply.js'

export function horizon(S,key,field){
  const sample=S.stockReadings?.[0]
  if(!sample||!(S.time-sample.at>=6))return ''
  const was=field?sample.left?.[field.id]:sample[key]
  const now=field?remaining(S,field):S.res[key]
  if(!(was-now>.1&&now>0))return ''
  const days=now*(S.time-sample.at)/24/(was-now)
  return days>99?'':days<1?Math.max(1,Math.ceil(days*24))+' h':Number(days.toFixed(1))+' d'
}
export function researchHold(c){
  const labs=c.S.buildings.filter(b=>b.type==='workshop'&&b.progress==null)
  if(!labs.length)return 'Build a Workshop'
  if(!labs.some(b=>b.fit))return 'Staff the Workshop'
  if(!labs.some(b=>b.fit&&!stopReason(c,b)))return stopReason(c,labs.find(b=>b.fit))
  return ''
}
// The other face can feed the same Pithead. Only request a new crew
// when neither a worker nor a working machine is already sourcing it.
const staffed=(c,f)=>crewAt(c,f).some(p=>!p.sick)||framesAt(c,f).some(r=>r.rig!=='hauling'&&activeRig(r))||f.automated&&!f.paused
export function supplyWarning(c){
  const S=c.S
  if(!S.founding)return
  const tip=(act,title,note,key,danger=false)=>({act,title,note,key,danger,label:'Supply watch'})
  const pit=S.buildings.find(b=>b.type==='mine'&&b.progress==null)
  const coal=S.fields.filter(f=>f.kind==='coal'&&remaining(S,f)>0)
  const source=coal.find(f=>staffed(c,f))
  const next=coal.find(f=>!staffed(c,f))
  if(pit&&next&&(!source||remaining(S,source)<32)&&S.res.coal<35){
    const other=source?source.name+' running low. ':''
    return tip('field:'+next.id,'Coal at '+next.name,other+'Feed Pithead '+pit.id+' from here.','coal',S.res.coal<6)
  }
  if(pit&&!pit.fit&&!S.buildings.some(b=>b.type==='mine'&&b.fit)&&S.res.coal<16)
    return tip('building:'+pit.id,'Pithead needs an operator','Keep one worker to screen incoming coal.','coal',true)
  const lab=S.buildings.find(b=>b.type==='workshop'&&b.progress==null)
  const issue=researchHold(c)
  if(lab&&issue&&S.study)return tip('building:'+lab.id,'Research interrupted',issue,'research',true)
  if(lab&&S.res.parts<8&&!S.study&&S.res.metal>=1&&S.res.wood>=.5&&!S.buildings.some(b=>b.type==='workshop'&&b.fit&&!b.forgePaused&&!b.isolated&&(b.spendReserve||S.res.metal>14))){
    const reason=!lab.fit?'Assign engineers to the Workshop.':lab.isolated?'Open the Workshop steam valve.':
      lab.forgePaused?'Enable forging at the Workshop.':'Release the iron reserve or make more iron.'
    return tip('building:'+lab.id,fmt(S.res.parts)+' parts in store',reason,'parts',S.res.parts<5)
  }
}
export function foundingTasks(c){
  const S=c.S,rows=[]
  const entry=(act,title,note,key,danger=false)=>rows.push({act,title,note,key,danger,label:'Founding the valley'})
  const site=type=>S.buildings.find(b=>b.type===type&&b.progress==null)
  const queued=type=>S.jobs.some(j=>j.type===type)
  const source=kind=>S.fields.find(f=>f.kind===kind&&f.bay>0)||S.fields.find(f=>f.kind===kind&&remaining(S,f)>0)
  const plan=(type,title,note,key,id)=>{
    if(queued(type))return
    const issue=c.shortage(c.buildCost(type))
    if(!issue)entry('plan:'+type+(id!=null?':'+id:''),title,note,key)
  }
  const study=(key,note)=>{
    if(!S.study&&!c.techBlock(key))entry('study:'+key,studies[key].name,note,'research')
  }
  const farm=site('farm'),kitchen=site('kitchen')||site('market')
  const hunter=site('hunter'),mill=site('lumber'),pit=site('mine')
  const foundry=site('foundry'),recovery=site('salvage')
  const coal=source('coal'),logs=source('wood'),scrap=source('scrap'),ore=source('metal')
  if(S.jobs.length&&!S.spare&&!S.clickers.some(freeMaster))
    entry('people:Shifts','No free builders','Reduce a shift or recall a Master.','people',true)
  const warning=supplyWarning(c)
  if(warning?.danger)rows.push(warning)
  if(farm&&!kitchen&&!queued('market'))plan('kitchen','Cook the first harvest','Crops need a kitchen, fuel and water.','food')
  if(kitchen&&!farm)plan('farm','Grow crops for the kitchen','Farm crews carry their harvest to the cooks.','leaf')
  if(!farm&&!kitchen&&!hunter&&!queued('farm')&&!queued('hunter')&&!queued('kitchen'))
    entry('founding','Choose a food supply','Plant terraces or send hunters to the flats.','food')
  if(farm&&!S.tech.irrigation)study('irrigation','Halve farm water use before Double Noon.')
  if(S.res.metal<14&&!foundry&&!recovery&&scrap)
    plan('salvage','Recover iron without iron','Use timber to build a scrap workshop.','metal')
  if(recovery&&scrap&&!staffed(c,scrap)&&!scrap.bay)
    entry('field:'+scrap.id,'Supply Reclamation','Assign salvagers at '+scrap.name+'.','metal')
  if(warning&&!warning.danger&&!rows.length)rows.push(warning)
  if(!pit&&coal&&S.res.coal<24)plan('mine','Keep the boiler fed','Screen raw coal before the boiler burns timber.','coal',coal.id)
  if(!mill&&logs)plan('lumber','Supply the builders','Cut logs, haul them to camp and saw timber.','wood',logs.id)
  if(pit&&coal&&!staffed(c,coal)&&!coal.bay)entry('field:'+coal.id,'Bring coal to the Pithead','Assign colliers at '+coal.name+'.','coal')
  if(foundry&&ore&&!staffed(c,ore)&&!ore.bay&&!foundry.inBay?.metal)
    entry('field:'+ore.id,'Supply the Iron Foundry','Post miners or a Master at '+ore.name+'.','metal')
  if(ore?.bay&&!foundry)plan('foundry','Turn ore into iron',fmt(ore.bay)+' ore waiting at '+ore.name+'.','metal')
  if(!S.tech.irrigation&&hunter)study('irrigation','Prepare irrigated terraces and coppicing.')
  if(S.unhoused&&!queued('frontier')&&!S.jobs.some(j=>j.kind==='upgrade'&&c.byId(j.id)?.type==='frontier'))
    plan('frontier',S.unhoused+' sleeping outside','Give four residents a roof before the heat.','home')
  if(!pit&&coal)plan('mine','Secure a coal supply','The boiler burns timber when coal runs out.','coal',coal.id)
  if(S.tech.irrigation&&!S.tech.forestry&&mill)study('forestry','Regrow Juniper hollow with spare water.')
  if(!foundry&&!recovery&&S.res.metal<26&&scrap)plan('salvage','Reclaim scrap for iron','Sort scrap while you save for a Foundry.','metal')
  if(mill&&S.tech.winch&&!S.tech.mill&&!c.byId(mill.fieldId)?.automated)study('mill','Automate cutting and free the crew.')
  if(!S.tech.winch&&mill)study('winch','Carry more per trip and unlock Belt saws.')
  return rows
}
export function foundingGuide(c){
  const S=c.S,tasks=foundingTasks(c),bed=S.unhoused
  const building=(type,note,icon,field)=>{
    const b=S.buildings.find(b=>b.type===type)
    const issue=c.shortage(c.buildCost(type))
    const status=b?b.progress!=null?'Building · '+pc(b.progress):'Plot '+b.id+(types[type].crew?' · '+b.fit+' fit':''):
      issue|| (S.kits[type]?'Kit supplied':c.costText(c.buildCost(type)))
    return option(b?'building:'+b.id:'plan:'+type+(field?':'+field:''),types[type].name+' · '+status,note,icon)
  }
  const tech=(id,note)=>option('study:'+id,studies[id].name+(S.tech[id]?' · learned':S.study?.key===id?' · '+pc(S.study.done/studies[id].hours):''),note,'research')
  let text=small(S.people.length+' residents · '+S.spare+' free builders · '+(bed?bed+' sleeping outside':'everyone housed'))
  if(tasks[0]&&tasks[0].act!=='founding'){
    const a=tasks[0]
    text+=option(a.act,a.title,a.note,a.key,true)
  }
  return text+h('Food · '+fmt(S.res.food)+' meals in store')+
    small('Choose either route. Four growers need a cook. Hunters camp out and cook their own catch.')+
    building('farm','Crops travel to a kitchen. Growers leave '+S.people.length+' water for households.','leaf')+
    building('kitchen','Cooks use water and fuel. Meals count when they reach a store.','food')+
    building('hunter','Place near Longhorn flats. Allow 30 hours on the range plus travel and cooking.','frontier')+
    tech('irrigation','Halve irrigation demand. Opens Seed terraces and Coppicing.')+
    h('Shelter and expansion')+
    building('frontier','Four beds per bunkhouse. Add another where you choose.','home')+
    actions(action('plan:frontier','New bunkhouse'),action('street','Build roads',true,'map'))+
    small('Everyone can walk on dirt. Join two junctions to double travel speed along the finished road.')+
    building('lumber','Cutters pile logs. A Hauler or posted Master brings them to the saw bay for timber.','wood',55)+
    tech('forestry','Up to 18 new logs a day at Juniper hollow while water exceeds population.')+
    tech('mill','After Block and tackle, fit a mill at a grove to automate cutting. Keep transport and the camp.')+
    h('Power and iron')+
    building('mine','Refine coal for the boiler and the Iron Foundry.','coal',53)+
    building('salvage','Recover iron and parts without spending iron. Assign hands at the siding.','parts')+
    option('field:57','Broken siding','Send scrap to the Reclamation Workshop.','metal')+
    option('field:54','Cinder lode','Miners can stockpile ore before a Foundry is ready.','metal')+
    building('foundry','Smelt ore with coal, water and steam. Deliver finished iron to a store.','metal')+
    building('workshop','Research takes priority. Switch on forging to turn spare iron and timber into parts.','research')+
    actions(action('research','All research'),action('people:Shifts','Manage shifts'))
}
