import {meetingPairs,parting} from '../src/bhweCommunity.js'
import {clamp,door,plots,range} from './land.js'

// Small, persistent records of a life, pinned independently from the rolling diary.
export function remember(sim,p,event,text) {
  p.milestones??={}
  if(p.milestones[event])return
  p.milestones[event]={day:sim.S.day,text}
  sim.memory(p,text)
}

export function loss(sim,p) {
  const S=sim.S
  const mourners=parting(S.people,p,S.time,sim.memory.bind(sim))
  sim.society.loss(p)
  S.memorial.push({id:p.id,name:p.name,day:S.day,modelIndex:p.modelIndex,role:p.role,
    mourners,legacy:Object.values(p.milestones||{}).pop()?.text})
}

export function story(sim,p){
  const s=sim.S
  const friend=sim.person(p.friend),relative=sim.person(p.kin)
  if(p.mourning?.until>s.time)return 'I keep looking for '+p.mourning.name+' in the supper line.'
  if(p.ceremony==='vigil')return p.belief==='Keepers'?'A clean bearing is a kind of prayer.':'We always carry the first cup to someone too ill to walk.'
  if(p.ceremony==='assembly')return p.broken?'We gave them time before. They let it run out.':'If we all put our tools down, they’ll have to listen.'
  if(p.ceremony==='dance')return 'Heel, toe, turn when the second whistle blows.'
  if(p.ceremony==='sewing')return 'Hold that corner. By tomorrow they’ll have shade at noon.'
  if(p.ceremony==='welcome')return 'I could hear those wheels all the way up the cut.'
  if(p.id===s.society.table?.lead)return s.society.table.seized?'They took the jars we put away for the hungry.':'Everyone knows whose door to knock on when the stores are empty.'
  if(p.sick)return p.treatment?'The infirmary saved a bed for me.':'I can’t get through another shift like this.'
  if(p.homeId==null)return 'Another night sleeping in the dust.'
  if(p.fatigue>62)return 'I’m falling asleep on my feet.'
  if(relative?.sick)return 'I’ll bring '+relative.name.split(' ')[0]+' a canteen when the shift ends.'
  if(p.activity==='gathering'&&friend&&friend.targetId===p.targetId)return 'Saved a seat for '+friend.name.split(' ')[0]+'.'
  if(p.ate&&p.ate===s.supper)return 'Haven’t eaten like that in a while.'
  if(p.fatigue>38)return 'Could use a day away from work.'
  if(p.practice>110)return 'I’m teaching the new hands on my shift.'
  if(p.traits.heatCaution>.78&&s.temp>36)return 'The shadow under the viaduct is getting shorter.'
  if(p.traits.diligence>.78)return 'First whistle and I’m up.'
  if(p.traits.sociability>.72)return 'Come sit with us when the lamps come on.'
  return ['I keep an extra canteen for the long walk.','First whistle and I’m up.','I miss the sound of rain on a tin roof.','It’s cooler on the east side of the well.','My first night here, I counted both suns twice.'][p.index%5]
}

export function nextEvening(sim){
  const S=sim.S
  if(S.policy.long)return 'End double shifts to meet for supper'
  if(S.supper>S.time-3.5)return 'Supper is already arranged'
  if(!sim.online('market'))return 'Staff the Commons'
  const cost={food:Math.ceil(S.people.length*.5),water:Math.ceil(S.people.length*.25)}
  const issue=sim.shortage(cost)
  if(issue)return issue
  sim.pay(cost)
  S.chef=null
  S.supper=(S.day-1)*24+18+(S.hour>=18?24:0)
  S.supperAt=S.buildings.find(b=>b.type==='market'&&b.fit).id
  sim.log('Tables set at the Commons for '+(S.hour>=18?'tomorrow':'tonight')+' at 18:00.','good',S.supperAt)
  return ''
}

export function evening(sim,clinics){
  const S=sim.S,plans=new Map()
  if(S.hour<18||S.hour>=21.5||S.policy.long)return plans
  const ready=p=>p&&!p.sick&&!(p.restUntil>S.time)&&!plans.has(p.id)
  const relatives=p=>[sim.person(p.kin),sim.person(p.friend)]
  for(const p of S.people){
    if(!ready(p))continue
    const patient=relatives(p).find(q=>q?.sick)
    if(patient){
      const id=clinics.get(patient.id)?.id??patient.homeId
      if(id!=null)plans.set(p.id,{id,with:patient.id,note:'Visiting '+patient.name,activity:'visiting'})
    }
  }
  const hall=S.buildings.find(b=>b.type==='market'&&b.fit)
  const feast=hall&&S.time>=S.supper&&S.time<S.supper+3.5
  let tables=0
  for(const p of S.people){
    if(!ready(p))continue
    if(feast){
      plans.set(p.id,{id:hall.id,note:'Supper at the Commons',activity:'gathering',feast:true,seat:tables++})
      continue
    }
    const friend=sim.person(p.friend)
    if(!ready(friend)||(p.index+S.day)%3!==0||tables>=8||!hall)continue
    for(const [a,b] of [[p,friend],[friend,p]]){
      plans.set(a.id,{id:hall.id,note:'Catching up with '+b.name,activity:'gathering',with:b.id,seat:tables++})
    }
  }
  return plans
}

export function tablePosition(b,i){
  const lateral=(i%8-3.5)*.82
  const r=plots[b].street+1.75-Math.floor(i/8)%5*.76
  return door(b,lateral,r-plots[b].street)
}

export function companionship(sim,dt){
  const S=sim.S,recall=sim.memory.bind(sim)
  meetingPairs(S.people,dt,recall)
  for(const p of S.people){
    const doing=p.activity==='working'||p.activity==='building'
    const heavy=doing&&(S.policy.long||S.dust>.4||S.heat>.8)
    p.fatigue=clamp((p.fatigue||0)+dt*(heavy?1.65:doing?.54:p.activity==='resting'?-2.04:-.69),0,100)
    if(p.mourning?.until<=S.time)delete p.mourning
    if(p.path.length)continue
    const q=p.social&&sim.person(p.social)
    if(q&&!q.path.length&&range(p,q)<5){
      p.face=Math.atan2(q.x-p.x,q.z-p.z)
      if(p.activity==='visiting'&&q.sick){
        q.health=Math.min(100,q.health+dt*.97)
        if(q.lastVisit!==S.day){
          sim.memory(q,p.name+' brought me water after work.')
          q.lastVisit=S.day
        }
      }
      p.trust=Math.min(100,p.trust+dt*.28)
    }
    if(p.atSupper&&p.ate!==S.supper){
      p.ate=S.supper
      p.trust=Math.min(100,p.trust+7)
      p.fatigue=Math.max(0,p.fatigue-13)
      sim.memory(p,'Shared a hot supper at the Commons.')
    }
    if(p.practice>=36&&p.post!=null)remember(sim,p,'training','Qualified as a '+p.role.toLowerCase()+'.')
    if(p.practice>=110&&p.post!=null)remember(sim,p,'mentor','Began teaching the new '+p.role.toLowerCase()+'s.')
  }
}

export function carried(sim,p){
  if(p.activity==='visiting')return 'water'
  if(p.activity==='building')return 'parts'
  if(p.activity==='hauling'){
    if(p.fenceUntil>sim.S.time)return 'wood'
    return ({warehouse:'parts',farm:'food',hunter:'food',lumber:'wood',heartwell:'water'})[sim.byId(p.targetId)?.type]
  }
  if(p.activity==='working'&&sim.byId(p.post)?.type==='medical')return 'medical'
}

// A free crew can salvage its own rails, and a staffed kitchen saves farm
// trimmings. Neither initiative spends the player's reserves or pauses play.
export function initiatives(sim){
  const S=sim.S
  if(S.hour===7&&!S.heard.salvage&&!S.jobs.length&&S.spare>=2&&S.dust<.08){
    const lodge=S.buildings.find(b=>b.type==='hunter'&&b.breach)
    const volunteer=S.people.find(p=>p.post==null&&!p.sick&&!p.load&&!(p.restUntil>S.time))
    if(lodge&&volunteer){
      S.heard.salvage=true
      sim.createJob('salvage',lodge.id,'Rebuild game fence',{},18,{volunteer:volunteer.id})
      sim.memory(volunteer,'Gathered the fallen rails to rebuild the game fence.')
      sim.log(volunteer.name+' rallied a crew to mend the fence with salvaged rails.','good',lodge.id)
    }
  }
  if(S.hour!==16||S.policy.long||S.supper>S.time-8*24||S.dust>.1||S.res.food<S.people.length*2)return
  const kitchen=S.buildings.find(b=>b.type==='market'&&b.here)
  const need=Math.ceil(S.people.length*.5)
  if(!kitchen||!(S.gleanings>=need))return
  const chef=S.people.find(p=>p.post===kitchen.id&&!p.path.length&&p.activity==='working')
  if(!chef)return
  S.gleanings-=need
  S.chef=chef.id
  S.supper=S.time+2;S.supperAt=kitchen.id
  sim.memory(chef,'Made the valley a meal from the harvest trimmings.')
  sim.log(chef.name+' saved enough trimmings for a free supper at 18:00.','good',kitchen.id)
}
