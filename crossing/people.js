import {citizen,customs} from './society.js'
import {outdoors,shiftCrew,restHour} from './compact.js'
import {collectBin,loadSize,storeName} from './stores.js'
import {recipes} from './facilities.js'
import {spent,operations,fieldOf,workSpot,shiftOpen,haulDue,destination,harvest,deliver,faceActivity,manifest,pickUp} from './fields.js'
import {households} from '../src/bhweCommunity.js'
import {evening,companionship,carried,loss,tablePosition} from './life.js'
import {ValleyWorldEngine} from '../src/bhwe.js'
import {unload,supplyLabel,depot,jobFront,progressPoint} from './frontier.js'
import {sourceId,campSpot,door,radial,move,route,plots,range,clamp} from './land.js'
import {types,firstNames,lastNames} from './book.js'

const origin='heart'
const occupations={generator:'Tender',kitchen:'Cook',foundry:'Smelter',salvage:'Tinker',heartwell:'Well keeper',farm:'Grower',medical:'Medic',hunter:'Hunter',lumber:'Sawyer',mine:'Miner',
  utility:'Fitter',office:'Steward',market:'Cook',school:'Teacher',intake:'Pump tender',station:'Porter',
  workshop:'Engineer',fabrication:'Machinist',reclaim:'Filter worker'}
export const role=p=>p.post==null?'Builder':p.role
export const skills=p=>p.practice>110?'Veteran':p.practice>36?'Skilled':'Apprentice'
export const outdoor=outdoors
export const shelterBeds=b=>b.progress==null&&b.type==='frontier'?[4,7,9][b.lv-1]:0
export const nameOf=b=>b.type==='field'?b.name:b.type==='frontier'?['Bunkhouse','Cooled home','Valley house'][b.lv-1]:types[b.type].name

export function arrive(sim,count,founders=false){
  const S=sim.S
  for(let i=0;i<count&&S.people.length<88;i++){
    const index=S.serial++,m=index%10
    const berth=founders?radial((i+.47)*6.28/count,14.41+(i*7%5)*.49):{x:2.2*(i%2?1:-1),z:-48.4+i*.48}
    const traits=sim.roster[index%sim.roster.length].traits
    const p={index,id:'s'+index,modelIndex:m,name:firstNames[m][Math.floor(index/10)%10]+' '+lastNames[(index*7+Math.floor(index/9))%lastNames.length],
      ...berth,face:i*2.13,active:true,traits,post:null,practice:0,health:94+index%7,trust:61+index*7%11,
      path:[],dest:null,homeId:null,stride:0,history:[],joined:S.day,activity:'arriving',observedNote:founders?'Awaiting the first shift':'Just off the train'}
    if(founders&&index===1){Object.assign(p,{name:'Mina Shen',x:-3.4,z:15.1,face:.2,practice:42})}
    if(i%2===1){
      const partner=S.people[S.people.length-1]
      if(index===1)partner.name='Tomas Shen'
      else p.name=p.name.split(' ')[0]+' '+partner.name.split(' ')[1]
    }
    citizen(p)
    S.people.push(p)
    sim.byPerson.set(p.id,p)
  }
}

export function initPeople(sim) {
  sim.byPerson=new Map()
  sim.engine=new ValleyWorldEngine(100,4207)
  sim.roster=sim.engine.residents
  // BHWE uses truthy building IDs. Keep the Heartwell at plot zero in saved games.
  sim.world={
    S:{},byId:id=>{const b=sim.byId(id===origin?0:id);return b?.type==='field'?{...b,type:operations[b.kind].works||'mine'}:['foundry','salvage','generator','kitchen'].includes(b?.type)?{...b,name:nameOf(b),type:b.type==='kitchen'?'market':'workshop'}:b?.type==='intake'?{...b,type:'reclaim',name:'Intake'}:b},
    bname:b=>b.name||nameOf(b),hour:()=>sim.S.hour,seasonName:()=>sim.S.season,
    sites:[]
  }
}

export function staff(sim){
  const S=sim.S
  households(S.people)
  let rooms=[], vacant=[]
  for(const b of sim.posts){
    b.assigned=0;b.fit=0;b.occupants=0
    for(let i=0;i<shelterBeds(b);i++)rooms.push(b)
  }
  // Preserve homes and chosen jobs. A family never moves just because a newer
  // building was added, and a bereavement leaves a vacancy on that shift.
  S.beds=rooms.length
  for(const p of S.people){
    const i=rooms.findIndex(b=>b.id===p.homeId)
    if(i>=0) rooms.splice(i,1)[0].occupants++
    else p.homeId=null
    const b=sim.byId(p.post)
    if(!b||b.assigned>=b.slots||b.progress!=null){
      p.post=null
      if(!p.sick)vacant.push(p)
    }else{
      b.assigned++
      if(!p.sick)b.fit++
    }
  }
  for(const p of S.people)if(p.homeId===null&&rooms.length){
    const familyRoom=sim.person(p.kin)?.homeId
    const preferred=rooms.findIndex(b=>b.id===familyRoom)
    const b=rooms.splice(Math.max(0,preferred),1)[0]
    b.occupants++
    p.homeId=b.id
    if(S.day>1)sim.memory(p,'Moved into '+nameOf(b)+' '+b.id+'.')
  }
  const ordered=sim.posts.filter(b=>b.slots&&b.progress==null).sort((a,b)=>(b.priority||0)-(a.priority||0))
  for(const b of ordered){
    while(b.assigned<b.slots&&vacant.length){
      const zone=plots[b.id].zone
      // A vacancy in a basin goes first to a free local worker.
      const index=plots[b.id].far?vacant.findIndex(p=>plots[p.homeId]?.far&&plots[p.homeId].zone===zone):0
      const p=vacant.splice(Math.max(0,index),1)[0]
      if(p.lastPost&&p.lastPost!==b.type)p.practice*=.42
      p.lastPost=b.type
      p.post=b.id;b.assigned++;b.fit++
    }
  }
  S.unfilled=ordered.reduce((sum,b)=>sum+b.slots-b.fit,0)
  S.spare=vacant.length
  S.unhoused=Math.max(0,S.people.length-S.beds)
  S.sick=S.people.filter(p=>p.sick).length
  S.trust=S.people.reduce((a,p)=>a+p.trust,0)/Math.max(1,S.people.length)
}

function changeTarget(p,dest,end,S) {
  if(dest!==p.dest){
    p.path=route(p,end,(p.index*13%9-4)*.183,S)
    p.dest=dest
  }
}

function siteEnd(b,index){
  const p=plots[b]
  const angle=b===0?(index%4-1.5)*.105+(Math.floor(index/4)%5)*.61:p.a
  const lateral=(index*17%11-5)*.417
  const r=b===0?14.15+(index%3)*.5:p.street+1.69-(index%4)*.33
  return b===0?radial(angle,r):door(b,lateral,r-p.street)
}

// Translate the schedules, heat shelters and social sessions of BHWE into
// actual walking destinations. Jobs only count on the far end of the walk.
export function schedule(sim) {
  const S=sim.S,w=sim.world
  staff(sim)
  w.T=S.temp
  w.curfewOn=S.policy.rest&&S.temp>=35
  w.trainHere=sim.trainHere()
  w.S.buildings=S.buildings.filter(b=>b.type!=='shade'||sim.arbors.includes(b)).map(b=>!b.id?{...b,id:origin}:b)
  w.S.hw=S.hw
  for(const p of S.people){
    const field=fieldOf(sim,p.post)
    p.workId=p.post===0?origin:p.post
    p.role=field?(field.automated?'Carrier':operations[field.kind].role):occupations[sim.byId(p.post)?.type]||'Builder'
    p.task=null;p.treatment=false;p.social=null;p.atSupper=false
  }
  sim.engine.residents=S.people
  sim.engine.tick(w)
  const shifts=S.policy.long&&S.hour>=5&&S.hour<21
  let clinics=S.buildings.filter(b=>b.type==='medical'&&b.progress==null&&b.fit)
  let beds=clinics.flatMap(b=>Array(b.fit*(b.lv===1?2:4)).fill(b))
  const care=new Map()
  for(const p of S.people)if(p.sick)care.set(p.id,beds.shift())
  sim.society.checkMeeting()
  const plans=evening(sim,care)
  const c=S.society,m=c.meeting
  const seats=new Map(m?.seats.map(a=>[a.id,a]))
  const guests=[]
  const charter=restHour(S)
  const crewNumber={}
  const work=S.jobs.slice(0,2)
  const closing=sim.stores.find(b=>b.draining&&loadSize(b)>.0001)
  const millHands=new Set()
  for(const b of S.buildings)if(recipes[b.type]&&b.id&&b.fieldId!=null&&(b.inBay?.[recipes[b.type].raw]||b.outBay||spent(S,sim.byId(b.fieldId)))){
    const crew=S.people.find(p=>p.post===b.id&&!p.sick&&!p.pack)
    if(crew)millHands.add(crew.id)
  }
  let porters=0,labor=0,campNumber=0
  for(const p of S.people){
    const bed=p.homeId==null?campNumber++:-1
    let target=p.targetId===origin?0:p.targetId,activity=p.activity,note=p.observedNote
    const field=fieldOf(sim,p.post)
    const drop=haulDue(sim,p,field)
    const plan=!drop&&plans.get(p.id)
    const free=!p.sick&&!p.load&&!p.pack&&!p.stranded&&!(p.fenceUntil>S.time)&&!(p.restUntil>S.time)
    const hunt=S.founding&&field?.kind==='herd'&&free&&p.huntId===field.id
    if(!hunt){delete p.huntId;delete p.track}
    const seat=free&&!hunt&&seats.get(p.id)
    const patient=free&&p.cup&&sim.person(p.cup.patient)
    p.dig=null;p.drop=null;p.restock=null;p.ceremony=null;p.praying=false
    if(hunt){
      p.dig=target=field.id
      activity=shiftOpen(S)?'working':'resting'
      note=shiftOpen(S)?'Tracking longhorns':'Camping on the flats'
    }else if(seat){
      p.ceremony=m.kind;p.sessionId='street-'+m.start
      p.atSupper=m.paid
      target=m.place;activity='gathering';note=(p.id===m.lead?'Leading ':'Joining ')+m.name
      guests.push(p)
    }else if(patient?.sick){
      target=care.get(patient.id)?.id??patient.homeId
      activity='visiting';note='Carrying the Open Cup to '+patient.name;p.social=patient.id
    }else if(plan&&!p.load){
      target=plan.id;activity=plan.activity;note=plan.note;p.social=plan.with||null;p.atSupper=!!plan.feast
    }else if(p.sick){
      let clinic=care.get(p.id)
      target=clinic?.id??p.homeId
      p.treatment=!!clinic
      activity='recovering'
      note=clinic?'Under care at the infirmary':'Sick without a clinic bed'
    }else if(p.fenceUntil>S.time&&sim.byId(p.fence)?.type==='hunter'){
      activity='hauling';target=p.fence;note='Holding the game fence until dusk'
    }else if(p.restUntil>S.time){
      target=p.homeId;activity='resting';note='Resting off shift'
    }else if(p.load){
      activity='hauling';target=depot(sim,p.load.key);note='Bringing '+supplyLabel(p.load)
    }else if(drop){
      const trip=destination(sim,p)
      activity='hauling';target=trip.target;note=trip.note;p.drop=target
    }else if(charter&&shiftCrew(sim,p)){
      const shade=sim.arbors.find(b=>range(plots[b.id],p)<=17)
      target=shade?.id??p.homeId;activity='sheltering'
      note=shade?'Noon Charter · at the mist arbor':'Noon Charter · off shift'
    }else if(free&&p.belief&&(p.rites||c.quiet)&&!S.policy.long&&S.hour>=5&&S.hour<6&&
             (p.index+S.day)%3===0&&!plots[p.homeId]?.far&&S.dust<.2){
      target=c.quiet?p.homeId:0;activity='gathering';p.praying=true
      note=c.quiet?'Keeping the watch at home':'A quiet cup before the first whistle'
    }else if(millHands.has(p.id)&&shiftOpen(S)){
      target=p.post;activity='working';note='Processing at '+nameOf(sim.byId(target))
    }else if(field&&shiftOpen(S)){
      if(S.founding&&field.kind==='herd')p.huntId=field.id
      p.dig=field.id
      target=field.id
      activity='working'
      note='To '+field.name
    }else if(field&&activity==='working'){
      target=p.homeId;activity='resting';note='Off shift'
    }else if(shifts&&p.post!=null&&activity!=='sheltering'){
      activity='working';target=p.post;note='Extended shift at '+nameOf(sim.byId(target))
    }else if(closing&&p.post==null&&porters<3&&shiftOpen(S)){
      porters++
      p.restock=target=closing.id
      activity='hauling';note='Emptying '+storeName(closing)
    }else if(p.post==null&&work.length&&(shifts||(S.hour>=6&&S.hour<18))&&!w.curfewOn){
      const job=work[(labor++%3===2&&work[1])?1:0]
      target=job.id
      p.task=job.uid
      activity='building'
      note=job.label
    }
    const camp=target==null
    if(camp){
      target=p.index%2?16:1
      note=p.sick?'Feverish in the open':'Sleeping rough by the south road'
    }
    let end=seat?{x:seat.x,z:seat.z}:plan?.seat!=null&&p.atSupper?tablePosition(target,plan.seat):siteEnd(target,p.index)
    if(m&&!seat&&target===0&&m.place===0&&activity==='gathering')end=radial(.56+(p.index%19)*.23,15.35+(p.index%3-1)*.74)
    if(p.dig!=null){
      crewNumber[target]??=0
      end=workSpot(field,crewNumber[target]++)
    }
    if(p.drop!=null)end=door(target,(p.index%7-3)*.39)
    if(p.fenceUntil>S.time&&activity==='hauling'){
      const lot=plots[target]
      end=radial(lot.a+(p.fenceOffset||0)/16.7,lot.r-4.82)
    }
    const order=p.task&&work.find(j=>j.uid===p.task)
    const section=order?.kind==='road'||order?.kind==='street'?'-'+progressPoint(order):''
    if(section)end=jobFront(order,(p.index%7-3)*.4)
    if(order?.kind==='mend')end=door(target,0,Math.hypot(p.x,p.z)>45.5?0:-6)
    if(p.task&&target===0&&!section)end=radial(-.65+(p.index%6)*.091,14.2)
    if(camp){
      const spot=campSpot(Math.floor(Math.max(0,bed)/2))
      end={x:spot.x+Math.sin(spot.a)*1.22+(bed%2?.33:-.33),z:spot.z+Math.cos(spot.a)*1.22}
    }
    const session=seat?'street'+m.start:m&&target===0&&activity==='gathering'?'edge':''
    changeTarget(p,(camp?'camp'+bed:target)+':'+session+(p.task?p.task+section:(p.drop!=null?'drop':p.dig!=null?'face':p.fenceUntil>S.time?'fence':'')),end,S)
    p.activity=activity;p.targetId=target
    p.observedNote=p.path.length?'Walking · '+note:note
    p.note=note
    const cargo=p.pack||p.load
    p.carry=cargo?(['food','water','wood'].includes(cargo.key)?cargo.key:'parts'):p.dig!=null?null:carried(sim,p)
  }
  // Replace provisional BHWE memberships with the sessions residents actually
  // joined after clinical, freight and public obligations took precedence.
  for(const session of sim.engine.sessions){
    const members=S.people.filter(p=>p.sessionId===session.id&&['gathering','sheltering','welcoming_train'].includes(p.activity))
    session.count=members.length;session.names=members.slice(0,4).map(p=>p.name)
  }
  sim.engine.sessions=sim.engine.sessions.filter(g=>g.count>=2)
  if(guests.length>=2)sim.engine.sessions.push({id:'street-'+m.start,buildingId:m.place||origin,kind:m.kind,
    label:customs[m.kind],count:guests.length,cap:m.seats.length,names:guests.slice(0,4).map(p=>p.name)})
}

export function walk(sim,dt){
  const S=sim.S
  for(const b of S.buildings){b.here=0;b.labor=0;b.operators=0}
  for(const j of S.jobs){j.crew=0;j.rate=0}
  for(const p of S.people){
    const pace=(p.sick?11:21)*(1-S.dust*.46)
    const meters=move(p,dt*pace,S)
    p.stride+=meters*10
    p.moving=meters>.02
    p.observedNote=p.stranded?'Waiting for a bridge repair':p.path.length?'Walking · '+p.note:p.note
    if(p.path.length)continue
    if(p.restock!=null)collectBin(sim,p)
    else if(p.drop!=null&&p.pack){
      const load=manifest(p)
      deliver(sim,p,p.drop)
      if(!p.pack)p.note=p.observedNote='Delivered '+load
    }else if(p.dig!=null&&fieldOf(sim,p.post)?.id===p.dig){
      const f=sim.byId(p.dig),camp=sim.byId(p.post)
      p.face=plots[f.id].a
      f.here++
      const productivity=(.94+.12*p.traits.diligence+Math.min(.1,p.practice*.003))*(p.health<65?.78:1)*(1-S.heat*(sim.shaded(f)?.025:.09))
      if(camp!==f){camp.here++;camp.labor+=productivity}
      if(p.huntId===f.id){
        p.track=Math.min(30,(p.track||0)+dt)
        if(p.track<30){
          p.observedNote=(shiftOpen(S)?'Tracking longhorns':'Camping overnight')+' · '+Math.ceil(30-p.track)+' h left'
          continue
        }
      }
      const worked=harvest(sim,p,f,dt,1,productivity)
      if(worked&&p.huntId===f.id){delete p.track;delete p.huntId}
      if(worked)p.practice+=dt/12*(sim.taught?1.8:1)
      p.observedNote=(p.pack?.ready?'Loaded '+manifest(p):f.automated?'Waiting to load '+operations[f.kind].name.toLowerCase():faceActivity(sim,f,!!worked))+' · '+f.name
    }else if(p.activity==='hauling'&&p.load&&p.targetId===depot(sim,p.load.key)){
      unload(sim,p);sim.dirty=true
    }else if(p.activity==='hauling'&&p.fenceUntil>S.time){
      p.face=plots[p.fence].a
    }else if(p.activity==='working'){
      const b=sim.byId(p.post)
      if(!b||p.post!==p.targetId||b.type==='field')continue
      b.operators++
      if(recipes[b.type]&&b.id)pickUp(sim,p,b)
      if(b.type==='farm'||b.type==='workshop')pickUp(sim,p,b)
      if(p.pack)p.observedNote='Loaded '+manifest(p)
      p.face=plots[b.id].a
      if(!b.id)p.face=Math.atan2(-p.x,-p.z)
      p.practice+=dt/12*(sim.taught?1.8:1)
      b.here++
      const heat=outdoor.includes(b.type)?S.heat*(sim.shaded(b)?.06:.19):0
      b.labor+=(1-Math.max(0,(p.fatigue||0)-50)*.005)*(.94+.12*p.traits.diligence+Math.min(.24,p.practice*.004))*(p.health<65?.78:1)*(1-heat)*(1-S.dust*(outdoor.includes(b.type)?.64:.11))
    }else if(p.task){
      const job=S.jobs.find(j=>j.uid===p.task)
      if(job){job.crew++;job.rate+=1-S.dust*.63}
      p.face=plots[p.targetId].a
    }else if(p.ceremony&&S.society.meeting){
      const m=S.society.meeting
      const table=['supper','relief','sewing'].includes(m.kind)&&m.seats.find(a=>a.id===p.id)?.facing
      const anchor=table||(p.id===m.lead||m.kind==='dance'?m:m.seats[0])
      p.face=Math.atan2(anchor.x-p.x,anchor.z-p.z)
    }else if(p.activity==='gathering')p.face=Math.atan2(plots[p.targetId].x-p.x,plots[p.targetId].z-p.z)
  }
}

export function needs(sim,dt,drink,meal){
  companionship(sim,dt)
  const S=sim.S,h=S.heat,arbors=sim.arbors
  const community=sim.online('market'),hour=S.hour
  const med=sim.active('medical')
  const relief=S.policy.rest&&h>.22
  for(const p of S.people){
    const home=sim.byId(p.homeId)
    const outside=!!p.task||p.activity==='hauling'||(p.activity==='working'&&outdoor.includes(sim.byId(p.post)?.type))
    const shaded=arbors.some(b=>range(plots[b.id],p)<=17)
    const risk=(1.23-.45*p.traits.heatCaution)*(p.index%7===0?1.25:1)
    let heat=h*(outside?20:10)*(shaded?.28:1)*(p.activity==='sheltering'?.22:1)
    heat*=(home?.lv===3?.28:home?.lv===2?.51:home?1:1.55)
    if(home?.suncloth)heat*=.8
    if(outside&&S.temp>=40&&!shaded)p.scorched+=dt
    const sleeping=p.activity==='resting'&&!p.path.length
    const hunger=(1-meal),thirst=(1-drink)
    const overtime=S.policy.long&&p.activity==='working'
    const care=p.treatment&&!p.path.length&&(med||hour<6||hour>=18)
    const recovery=(care?31:p.sick?1.5:sleeping?14:4.1)*(home||care?1:.45)
    const damage=heat*risk+Math.max(0,p.fatigue-54)*.19+(overtime?7:0)+(!home?5:0)+S.dust*(outside?24:6)
                  +(S.policy.ration?2.6:0)+thirst*57+hunger*24
    p.health=clamp(p.health+(recovery*meal*drink-damage)*dt/24,0,100)
    if(p.health<53&&!p.sick) {
      p.sick=true;sim.memory(p,'Fell ill during '+S.season+'.')
      if(!S.sick)sim.log(p.name+' fell ill. A medic can get them back on shift.','bad',p.id)
      sim.dirty=true
    }
    if(p.health>=81&&p.sick) {
      p.sick=false;sim.memory(p,'Back on my feet.');sim.dirty=true
    }
    const wants=clamp(71-(p.mourning?8:0)-Math.max(0,p.fatigue-55)*.31+(home?2*home.lv:-22)+(community?8:0)+(p.activity==='gathering'?11:0)
        + Math.max(-8,Math.min(4,p.kept*2-p.broken*4)) + (relief?4:0) - (S.policy.ration?18:0)-(S.policy.long?14:0)-(p.sick?23:0)
        -thirst*139-hunger*95-(S.hw.broken.turA?7:0)-Math.max(0,80-p.health)*.27,0,100)
    p.trust=clamp(p.trust+(wants-p.trust)*(dt/24)*(thirst||hunger?.59:.21),0,100)
  }
  for(const p of S.people.filter(p=>p.health<=0)) {
    sim.log(p.name+' died. '+(drink<1?'The taps ran dry.':meal<1?'The pantry was empty.':'We couldn’t bring the fever down.'),'bad')
    loss(sim,p)
    S.people.splice(S.people.indexOf(p),1)
    sim.byPerson.delete(p.id)
    sim.trust(-6)
    sim.dirty=true
  }
}
