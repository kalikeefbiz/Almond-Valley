// The valley has a single independent organization, if one ever earns a
// following. Its pantry is separate from the real town bins and wagon loads.
import {clamp} from './land.js'
import {fieldOf} from './fields.js'
import {remember} from './life.js'

export const outdoors=['field','farm','hunter','mine','lumber','intake']
export const shiftCrew=(sim,p)=>p.post==null||outdoors.includes(sim.byId(p.post)?.type)
const covered=(sim,p)=>p.post!=null&&sim.shaded(fieldOf(sim,p.post)||sim.byId(p.post))
export const restHour=S=>S.society.rest&&S.hour>=12&&S.hour<14
export const confidence=(p,points)=>{p.trust=clamp(p.trust+points,0,100)}
export const standing=p=>(p.reputation||0)+p.traits.sociability+Object.keys(p.bonds||{}).length*.25
const foodGoal=S=>S.people.length*2
const waterGoal=S=>Math.ceil(S.people.length*1.4)

export const demands={
  heat:{title:'Unsafe shifts',shift:12,request:()=>'Protect noon, order heat rest or shade exposed posts.',
    met:(sim,S,c)=>c.rest||S.policy.rest||!S.people.some(p=>p.concern==='heat'&&shiftCrew(sim,p)&&!covered(sim,p))},
  hours:{title:'Double shifts',shift:12,request:()=>'End double shifts or protect the noon break.',
    met:(sim,S,c)=>!S.policy.long||c.rest},
  water:{title:'Thin water reserves',request:S=>'Keep '+waterGoal(S)+' water in town tanks.',
    goal:waterGoal,met:(sim,S,c,n)=>S.res.water>=n},
  food:{title:'Empty shelves',request:S=>'Keep '+foodGoal(S)+' public meals in store.',
    goal:foodGoal,met:(sim,S,c,n)=>S.res.food>=n},
  pumps:{title:'The Keepers’ warning',request:()=>'End overdrive or bring both turbines to 65% condition.',
    met:(sim,S)=>!S.hw.overdrive||Math.min(S.hw.cond.turA,S.hw.cond.turB)>=65},
  access:{title:'Closed apron',request:()=>'Reopen the Heartwell apron for public rites.',
    met:(sim,S,c)=>!c.quiet},
  custody:{title:'Seized provisions',request:()=>'Recognize the Table and return eight meals.',
    met:(sim,S,c)=>!c.table?.seized}
}
export function met(sim,issue,goal){
  const S=sim.S,d=demands[issue]
  return !d||d.met(sim,S,S.society,goal??d.goal?.(S))
}

export class Compact {
  constructor(life){
    this.life=life
    this.sim=life.sim
    this.c=life.state
  }

  // Grievances reflect actual exposure on yesterday's shift, not just a
  // weather forecast. A brief dip in stores does not start a walkout.
  trouble(){
    const sim=this.sim,S=sim.S,c=this.c,n=S.people.length
    if(c.table?.seized)return 'custody'
    if(S.res.water<n*.6||c.dry&&S.res.water<n)return 'water'
    if(S.res.food<n*.8||c.hungry&&S.res.food<n*1.5)return 'food'
    if(S.policy.long&&!c.rest)return 'hours'
    if(c.quiet&&S.people.filter(p=>p.belief).length>=4)return 'access'
    if(c.customs.vigil?.count>=2){
      if(!met(sim,'pumps')&&S.people.some(p=>p.belief==='Keepers'))return 'pumps'
    }
    if(!c.rest&&!S.policy.rest&&S.people.filter(p=>p.scorched>=2&&shiftCrew(sim,p)&&!covered(sim,p)&&(p.health<72||p.fatigue>38)).length>=3)return 'heat'
    return null
  }

  active(){
    const c=this.c
    if(!c.issue||met(this.sim,c.issue))return false
    // Once work resumes, ordinary fluctuations below a two-day target
    // matter only to a signed pledge.
    return c.issue==='heat'||this.trouble()===c.issue
  }

  canPromise(){
    const c=this.c
    return !c.promise&&this.active()&&!(c.refused[c.issue]>this.sim.S.time)
  }

  dawn(){
    const {life,sim,c}=this,S=sim.S,t=c.table,issue=this.trouble()
    c.streak=issue&&issue===c.issue?c.streak+1:issue?1:0
    c.issue=issue
    const survived=S.summers>c.summers
    c.summers=S.summers
    for(const p of S.people){
      const affected=issue&&(!['heat','hours'].includes(issue)||shiftCrew(sim,p))&&
        (issue!=='heat'||p.scorched>=2&&!covered(sim,p))&&(issue!=='access'||p.belief)&&
        (issue!=='pumps'||p.belief==='Keepers')&&(issue!=='custody'||t?.members.includes(p.id))
      const prior=p.concern
      p.concern=affected?issue:null
      if(affected){
        if(prior!==issue)sim.memory(p,demands[issue].title+'. '+demands[issue].request(S))
        if(c.streak>=2&&c.promise?.issue!==issue)confidence(p,-3)
      }
      const summer=survived&&p.joined<S.day
      const drought=p.dryHours>=1||issue==='water'&&p.joined<S.day
      if(summer||drought||p.scorched>=2||p.recentLoss){
        const event=summer?'summer':p.recentLoss?'loss':drought?'drought':'heat'
        p.hardship+=summer||p.recentLoss?2:1
        remember(sim,p,event,summer?'Lived through Double Noon.':p.recentLoss?'Lost '+p.recentLoss+'.':drought?'Waited at the water line.':'Worked in the open under both suns.')
        if(!p.belief&&p.hardship>=2&&(p.traits.heatCaution>.44||p.recentLoss)){
          p.belief=p.recentLoss||p.traits.sociability>p.traits.diligence?'Open Cup':'Keepers'
          remember(sim,p,'vow',p.belief==='Keepers'?'Vowed to tend the wheels.':'Vowed to share the last cup.')
        }
        if(p.recentLoss&&p.belief==='Keepers'){
          p.belief='Open Cup'
          sim.memory(p,'I carry water to sickbeds now, for '+p.recentLoss+'.')
        }
      }
      p.scorched=0;p.dryHours=0;p.recentLoss=null
    }
    c.dry=c.hungry=false
    const voices=S.people.filter(p=>p.concern)
    if(issue&&c.streak===1&&voices.length>=3)
      life.record(demands[issue].title+' · '+(t?'The Common Table asks for action.':'Neighbours are collecting names.'),'warn')
    if(!t)return
    const speaker=sim.person(t.lead)
    t.limit=speaker.belief==='Open Cup'?16:speaker.traits.heatCaution>=.65?32:24
    t.quiet=issue?0:t.quiet+1
    t.issue=issue||'relief'
    if(issue){
      const members=new Set(t.members)
      const recruits=voices.filter(p=>p.trust<58&&!members.has(p.id)&&
        (members.has(p.friend)||members.has(p.kin)||Object.keys(p.bonds).some(id=>members.has(id))))
      t.members.push(...recruits.slice(0,t.served>=8?5:3).map(p=>p.id))
      if(!t.broad&&t.members.length>=Math.max(8,S.people.length*.35)){
        t.broad=true
        life.record(speaker.name+' has the ear of a third of the valley. Longer walkouts are possible.','warn')
      }
    }
    if(!t.seized&&(t.recognized||t.quiet<5)&&S.time>=(t.embargo||0)){
      const n=Math.floor(Math.min(t.limit-t.food,t.members.length/2,S.res.food-foodGoal(S)))
      if(n>0){
        const moved=-sim.flow('food',-n)
        t.food+=moved
        if(!t.collected)life.record('The Common Table sealed its first '+moved+' meals from public surplus.')
        t.collected+=moved
      }
    }
    if(!t.recognized&&t.quiet>=5&&!c.promise)this.disband('Five quiet mornings. The Common Table stood down.')
  }

  succession(){
    const {sim,c,life}=this,t=c.table
    if(!t)return
    t.members=t.members.filter(id=>sim.person(id))
    if(t.members.length<3)return this.disband('Too few hands remain at the Common Table.')
    const lead=sim.person(t.lead)
    if(lead&&!lead.sick)return
    const heir=t.members.map(id=>sim.person(id)).filter(p=>!p.sick).sort((a,b)=>standing(b)-standing(a))[0]
    if(!heir){
      if(!lead)this.disband('The last speaker died with no one well enough to take the seat.')
      return
    }
    t.lead=heir.id
    remember(sim,heir,'speaker','Succeeded the speaker of the Common Table.')
    life.record(heir.name+' now speaks for the Common Table.', 'info',heir.id)
  }

  disband(reason){
    const {sim,c}=this
    this.transfer()
    if(c.table.food>0)c.unclaimed+=c.table.food
    c.table=null
    this.life.record(reason+' Its jars pass to the valley.')
    if(c.issue==='custody')this.clearIssue()
    sim.dirty=true
  }

  assembly(lead,crowd){
    const {sim,c}=this,S=sim.S
    lead.assemblies++
    const voices=S.people.filter(p=>!p.sick&&p.concern===c.issue&&p.trust<60)
    if(c.table||!c.issue||c.streak<3||!this.active()||c.promise?.issue===c.issue||
      lead.assemblies<2||lead.traits.sociability<.6||Object.keys(lead.bonds).length<3||
      voices.length<Math.max(5,S.people.length*.21))return
    c.table={lead:lead.id,founder:lead.name,members:crowd.map(p=>p.id),founded:S.day,
      origin:c.issue,issue:c.issue,food:0,quiet:0,served:0,collected:0,recognized:false}
    remember(sim,lead,'founder','Founded the Common Table over '+demands[c.issue].title.toLowerCase()+'.')
    this.life.record(lead.name+' founded the Common Table over '+demands[c.issue].title.toLowerCase()+'.','warn',lead.id)
  }

  transfer(limit=Infinity){
    const t=this.c.table,moved=this.sim.flow('food',Math.min(t.food,limit))
    t.food-=moved
    return moved
  }

  // Served meals reduce only the part public distribution could not supply.
  feed(shortfall){
    const t=this.c.table
    if(!t||t.seized||!t.food||shortfall<1e-7)return 0
    const n=Math.min(shortfall,t.food)
    if(!t.served)this.life.record('The Common Table opened its jars. Hungry households ate.','good')
    t.food-=n;t.fed=(t.fed||0)+n
    this.served(n)
    return n
  }

  // Only a majority with a track record of feeding people can take
  // responsibility for the crossing in an existing loss-of-trust ending.
  alternative(){
    const t=this.c.table,n=this.sim.S.people.length
    return !!(t&&t.members.length>n/2&&t.fed>=n/4)
  }

  served(n){
    const t=this.c.table,prior=t.served
    t.served+=n
    const p=this.sim.person(t.lead)
    if(p)p.reputation+=Math.floor(t.served/4)-Math.floor(prior/4)
  }

  clearIssue(){
    this.c.issue=null;this.c.streak=0
    for(const p of this.sim.S.people)p.concern=null
  }

  check(dt){
    const {c,sim,life}=this,S=sim.S,p=c.promise
    if(c.unclaimed>0)c.unclaimed-=sim.flow('food',c.unclaimed)
    if(c.issue&&!this.active()&&c.promise?.issue!==c.issue)this.clearIssue()
    if(!p)return
    p.held=met(sim,p.issue,p.goal)?p.held+dt:0
    const start=p.shift==null?Infinity:p.shift+Math.floor((S.time-p.shift-2)/24)*24
    const kept=p.held>=6&&S.time-p.held<=start
    if(!kept&&S.time<p.due)return
    const msg=(kept?'Word kept':'Broken pledge')+' · '+demands[p.issue].title
    for(const id of p.witnesses){
      const r=sim.person(id)
      if(!r)continue
      sim.memory(r,msg)
      confidence(r,kept?9:-13)
      r[kept?'kept':'broken']++
      r.lastPledge={day:S.day,text:msg}
    }
    c[kept?'kept':'broken']++
    if(!kept)c.refused[p.issue]=S.time+72
    if(kept&&p.issue===c.issue)this.clearIssue()
    c.promise=null
    life.record(msg,kept?'good':'bad')
  }

  act(action){
    const {c,sim,life}=this,S=sim.S,t=c.table
    if(action==='rest'){
      c.rest=!c.rest
      life.record(c.rest?'Noon Charter · field crews and builders rest from 12:00 to 14:00.':'The protected noon break was repealed.')
    }else if(action==='rites'){
      c.quiet=!c.quiet
      life.record(c.quiet?'The apron is reserved for work. Worship moves home.':'The Heartwell is open for public rites.')
      for(const p of S.people)if(p.belief&&c.quiet){
        confidence(p,-3)
        sim.memory(p,'Turned away from the Heartwell.')
      }
    }else if(action==='promise'&&this.canPromise()){
      const d=demands[c.issue]
      c.promise={issue:c.issue,terms:d.request(S),due:S.time+48,goal:d.goal?.(S)??null,shift:d.shift??null,held:0,
        witnesses:S.people.filter(p=>p.concern===c.issue).map(p=>p.id)}
      life.record('Promised within two days · '+c.promise.terms)
    }else if(action==='recognize'&&t&&!t.recognized){
      if(t.seized){
        if(S.res.food<8)return 'Need eight public meals for restitution'
        t.food-=sim.flow('food',-8)
        t.seized=false
      }
      t.recognized=true
      life.record('The Common Table has a permanent voice and will share its pantry on request.','good')
    }else if((action==='share'||action==='seize')&&t&&!t.seized&&t.food>0&&(action==='seize'||t.recognized)){
      const moved=this.transfer()
      if(!moved)return 'Public stores are full'
      t.embargo=S.time+48
      if(action==='share')this.served(moved)
      else{
        t.seized=true;t.recognized=false
        for(const id of t.members){
          const r=sim.person(id)
          confidence(r,-18)
          sim.memory(r,'Our pantry was seized.')
        }
      }
      life.record((t.seized?'Pantry seized':'Joint relief')+' · '+moved.toFixed(1)+' meals moved to public stores.',t.seized?'bad':'good')
    }else return 'Conditions have changed'
    if(c.issue&&c.promise?.issue!==c.issue&&!this.active())this.clearIssue()
    sim.dirty=true
    return ''
  }
}
