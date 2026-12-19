import {fieldOf,spent} from './fields.js'
import {types,trades} from './book.js'
import {nameOf,staff} from './people.js'
import {regions,sourceId,springId} from './land.js'

export const offices=[
  {key:'water',title:'Water & repairs',jobs:['heartwell','intake','utility','reclaim'],note:'Shield the pumps, assign tenders and order repairs.'},
  {key:'stores',title:'Stores & rail',jobs:['farm','lumber','workshop','station','mine','hunter','fabrication'],note:'Staff production, close spent sites and choose rail cargo.'},
  {key:'care',title:'Health & arrivals',jobs:['medical','market','office','school'],note:'Set rest hours, water rations and admission at the gate.'}
]
export function charterState(sim){
  const S=sim.S
  S.hall??={powers:Object.fromEntries(offices.map(d=>[d.key,!!S.council])),members:{},minutes:[],actions:0}
  if(S.council&&sim.online('office'))elect(sim)
}

// One vote per resident. Skilled hands qualify for their own trade first.
// Close friends, family and the people on a candidate's shift break ties.
function elect(sim){
  const S=sim.S,h=S.hall
  for(const {key} of offices){
    const p=sim.person(h.members[key]?.id)
    if(!p||p.sick||!h.powers[key])delete h.members[key]
  }
  for(const desk of offices){
    const {key,title}=desk
    if(!h.powers[key]||h.members[key])continue
    const eligible=S.people.filter(p=>!p.sick&&!Object.values(h.members).some(m=>m.id===p.id))
    const score=p=>(desk.jobs.includes(sim.byId(p.post)?.type)?32:0)+Math.min(15,p.practice*.21)+p.trust*.09+p.traits.diligence*5
    const candidates=eligible.map(p=>({p,merit:score(p),votes:0})).sort((a,b)=>b.merit-a.merit).slice(0,4)
    if(!candidates.length)continue
    for(const voter of S.people){
      let best=-Infinity,pick
      for(const a of candidates){
        const p=a.p
        const value=a.merit+(p.post===voter.post?5:0)+(p.id===voter.friend||p.id===voter.kin?11:0)
          +Math.sin((voter.index+28)*(p.index+3)*2.19)*6
        if(value>best){best=value;pick=a}
      }
      pick.votes++
    }
    const {p,votes}=candidates.sort((a,b)=>b.votes-a.votes)[0]
    h.members[key]={id:p.id,name:p.name,day:S.day,votes,total:S.people.length}
    sim.memory(p,'Elected to the council · '+title+'.')
    sim.log('The valley chose '+p.name+' for '+title+'.','good')
  }
}
function record(sim,key,action,site=null){
  const S=sim.S,h=S.hall,m=h.members[key]
  if(!m)return
  const p=sim.person(m.id)
  h.minutes.unshift({day:S.day,name:m.name,id:m.id,action,site})
  if(h.minutes.length>12)h.minutes.pop()
  h.actions++
  if(p&&p.councilDay!==S.day){sim.memory(p,action);p.councilDay=S.day}
}

export function mandate(sim,key){
  const S=sim.S,h=S.hall
  if(!sim.online('office'))return 'Staff a council hall'
  if(key&&!offices.some(d=>d.key===key))return 'Choose a council seat'
  if(key)h.powers[key]=!h.powers[key]
  else for(const d of offices)h.powers[d.key]=!S.council
  S.council=offices.every(d=>h.powers[d.key])
  elect(sim)
  convene(sim)
  sim.dirty=true
  return ''
}

// Stewards act through ordinary paid jobs and shift assignments. The council
// cannot create materials, skip travel, add housing or ignore a broken line.
export function convene(sim){
  const S=sim.S,h=S.hall
  if(!Object.values(h.powers).some(Boolean)||!sim.online('office'))return
  elect(sim)
  const n=S.people.length,can=key=>h.powers[key]&&h.members[key]
  const log=(key,text,id)=>record(sim,key,text,id)
  if(can('stores')){
    for(const b of S.buildings){
      if(!b.slots)continue
      if(b.type==='hunter'&&S.stocks.herd<65||b.fieldId!=null&&spent(S,fieldOf(sim,b.id))||b.type==='fabrication'&&!S.frame){
        b.slots=0
        log('stores','Returned the '+nameOf(b).toLowerCase()+' crew to the labor pool.',b.id)
      }
    }
    if(sim.online('station')){
      const trade=S.res.water<n*1.4&&S.res.wood>60?'water':S.res.food<n*2&&S.res.metal>=19?'food':
        S.res.parts<7&&S.res.food>n*3+44?'tools':S.res.metal<22&&S.res.food>n*3+60?'iron':'scrap'
      if(S.trade!==trade){
        S.trade=trade
        log('stores','Ordered '+trades[trade].name.toLowerCase()+' for the next train.')
      }
    }
  }
  if(can('water')){
    if(!S.policy.storm||!S.policy.fuel)log('water','Set storm shutters and a fuel reserve.',0)
    S.policy.storm=S.policy.fuel=true
    S.hw.overdrive=false
    for(const k of ['turA','turB']){
      if(S.hw.cond[k]<28&&!sim.repair(k))log('water','Dispatched a crew to the '+(k==='turA'?'west':'east')+' turbine.',0)
    }
    if(S.hw.clog>55&&!sim.clean())log('water','Sent a crew to clean the filters.',0)
    for(const [i,r] of S.regions.entries()){
      if(r.stage>=2&&r.integrity<40&&!sim.mend(i))log('water','Sent workers to mend the crossing at '+regions[i].name+'.',sourceId(i))
    }
    for(const rig of S.clickers)if(rig.broken&&!sim.repair(rig.id))log('water','Ordered a repair for Clicker '+(rig.id+1)+'.',0)
  }
  if(can('care')){
    const shelter=S.season==='Double Noon'&&S.res.food>n*4
    const closed=n>=44||S.res.food<n*2||S.res.water<n*2
    const ration=S.res.water<n*.68
    if(S.policy.long)log('care','Ended extended shifts.')
    if(S.policy.rest!==shelter)log('care',shelter?'Moved outdoor crews into the shade at noon.':'Restored the full daylight shift.')
    if(S.policy.gates!==closed)log('care',closed?'Closed the gate to new arrivals.':'Opened the gate to new families.')
    if(S.policy.ration!==ration)log('care',ration?'Cut water rations to stretch supplies.':'Restored full water rations.')
    Object.assign(S.policy,{long:false,rest:shelter,gates:closed,ration})
  }
  staff(sim)
  const order=['heartwell','intake','medical','farm','lumber','utility','workshop','station','market','reclaim','mine','fabrication','school']
  for(const type of order){
    const key=offices.find(d=>d.jobs.includes(type)).key
    if(!can(key)||type==='fabrication'&&!S.frame)continue
    for(const b of S.buildings){
      if(b.type!==type||b.progress!=null||!S.spare||b.slots>=types[type].crew)continue
      if(type==='intake'&&sim.byId(springId(sim.plot(b.id).zone))?.automated)continue
      if(b.fieldId!=null&&spent(S,fieldOf(sim,b.id)))continue
      const before=b.slots
      if(sim.slots(b.id,before+S.spare))continue
      log(key,'Sent '+(b.slots-before)+' to the '+nameOf(b).toLowerCase()+' shift.',b.id)
    }
  }
  sim.dirty=true
}

export function intervene(sim){
  const S=sim.S
  if(S.won||S.stable<=0)return
  S.stable=0
  S.pauseReason='You issued a new order.'
  sim.log('A new order restarted the six-day watch.','info')
}
export function foundingRecord(sim){
  const S=sim.S
  const sources=S.regions.flatMap((r,i)=>r.stage===3&&r.integrity>0?[regions[i].source]:[])
  S.legacy={day:S.day,people:S.people.length,founders:S.people.filter(p=>p.index<24).length,losses:S.memorial.length,
    members:Object.values(S.hall.members).map(m=>m.name),sources,actions:S.hall.actions,sites:S.buildings.filter(b=>b.progress==null).length,
    first:S.decisions?.[0]?.name,firstChoice:S.decisions?.[0]?.choice}
}
