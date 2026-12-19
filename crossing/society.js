import {YEAR} from '../src/data.js'
import {door,plots,range,clamp} from './land.js'
import {remember} from './life.js'
import {Compact,confidence,demands,met,shiftCrew} from './compact.js'

export const customs={
  vigil:'The Second Shadow',memorial:'Names in the Mist',dance:'Copper Reel',supper:'Long Supper',
  welcome:'The Returning Bell',assembly:'Tools Down',relief:'Cup Line',sewing:'Raising the Suncloth'
}

export function citizen(p){
  p.reputation??=0;p.gatherings??=0;p.led??=0;p.hardship??=0;p.assemblies??=0
  p.bonds??={};p.rites??=0;p.kept??=0;p.broken??=0;p.scorched??=0;p.dryHours??=0
}
function bond(a,b){
  if(a===b)return
  a.bonds[b.id]=b.bonds[a.id]=Math.min(12,(a.bonds[b.id]||0)+1)
}
const available=(p,S)=>!p.sick&&!p.load&&!p.pack&&!p.stranded&&!p.cup&&!(p.restUntil>S.time)&&!(p.fenceUntil>S.time)
const ailingKin=(sim,p)=>sim.person(p.kin)?.sick||sim.person(p.friend)?.sick
const frontier=p=>plots[p.homeId]?.far||Math.max(Math.abs(p.x),Math.abs(p.z))>67
// Lay out a small gathering in walking space on a ring street. Positive
// depth faces the audience, away from the stage, even at an outside lot.
export function stage(place,x,z){
  return door(place,x,place?-z:z+.88)
}
// Larger Commons meals spill into neighbouring stretches of the same ring.
export const tableOffset=group=>Math.ceil(group/2)*(group%2?1:-1)*6.8
function position(kind,place,i,n){
  if(kind==='dance'){
    const angle=i*Math.PI*2/n
    return stage(place,2.68*Math.sin(angle),1.38*Math.cos(angle))
  }
  if(kind==='supper'||kind==='relief'||kind==='sewing'){
    const group=Math.floor(i/10),offset=tableOffset(group),count=Math.min(n-10*group,10)
    const pos=stage(place,offset+(Math.floor(i%10/2)-(Math.ceil(count/2)-1)/2)*1.18,i%2?.94:-.94)
    return {...pos,facing:stage(place,offset,0)}
  }
  if(!i)return stage(place,0,-1.26)
  const cols=Math.ceil((n-1)/2)
  const line=Math.floor((i-1)/cols)
  return stage(place,((i-1)%cols-(cols-1)/2+line*.33)*1.26,line*1.21+.09)
}

export class Society {
  constructor(sim,seed){
    this.sim=sim
    const S=sim.S
    this.state=S.society??={seed,summers:S.summers,history:[],customs:{},rest:false,quiet:false,
      kept:0,broken:0,refused:{},streak:0,calm:0,table:null,meeting:null,promise:null,
      issue:null,losses:[],arrivals:[],unclaimed:0,returnedWater:0}
    for(const p of S.people)citizen(p)
    this.compact=new Compact(this)
    this.compact.succession()
  }

  record(text,tone='info',focus=null){
    const c=this.state,S=this.sim.S
    c.history.unshift({day:S.day,hour:S.hour,text,tone})
    if(c.history.length>36)c.history.pop()
    this.sim.log(text,tone,focus)
  }

  loss(p){
    const S=this.sim.S,c=this.state
    for(const q of S.people){
      if(q.mourning?.name===p.name)q.recentLoss=p.name
      delete q.bonds[p.id]
    }
    if(p.cup)c.returnedWater++
    c.losses.push(p.name)
  }

  before(){
    const {sim,state:c}=this,S=sim.S
    if(S.hour===6){
      this.compact.dawn()
      c.calm=!c.issue&&!S.policy.long&&!S.policy.ration&&!S.unhoused&&S.trust>=58&&
        S.res.food>S.people.length*2&&S.res.water>S.people.length?c.calm+1:0
    }
    this.checkMeeting()
    if(c.meeting&&S.time>=c.meeting.end)this.finish(c.meeting)
    if(c.meeting||S.dust>.38||S.temp>=43)return
    if(S.hour===7&&c.issue&&c.streak>=2&&c.promise?.issue!==c.issue&&this.compact.active()&&
      (!c.table||c.streak%3===0||c.table.seized)){
      this.begin('assembly',demands[c.issue].title+' · '+demands[c.issue].request(S))
    }
    if(S.hour===18&&S.supper===S.time&&!S.policy.long&&sim.online('market')){
      this.begin('supper',S.chef?'The cooks saved farm trimmings for a free supper.':'The valley paid for a meal at the Commons.',sim.person(S.chef),true)
    }
    if(S.hour===18.5&&!(S.supper>S.time-3.5&&S.supper<=S.time))this.evening()
  }

  after(dt,drink,meal){
    const {sim,state:c}=this,S=sim.S,m=c.meeting
    if(drink<.99)c.dry=true
    if(meal<.99)c.hungry=true
    for(const p of S.people){
      if(drink<.99)p.dryHours+=dt
      if(p.cup){
        const q=sim.person(p.cup.patient)
        if(!q?.sick||p.sick||S.time>p.cup.until){
          c.returnedWater++;p.cup=null;sim.dirty=true
        }else if(p.activity==='visiting'&&!p.path.length&&!q.path.length&&range(p,q)<5){
          q.health=Math.min(100,q.health+4)
          bond(p,q)
          sim.memory(q,p.name+' brought a cup from the night watch.')
          p.cup=null;p.reputation++;sim.dirty=true
        }
      }
    }
    if(c.returnedWater>0)c.returnedWater-=sim.flow('water',c.returnedWater)
    if(m)for(const a of m.seats){
      const p=sim.person(a.id)
      if(p?.ceremony===m.kind&&!p.sick&&!p.path.length&&range(p,a)<.3)a.hours+=dt
    }
    if(c.table&&sim.dirty)this.compact.succession()
    this.compact.check(dt)
    if(sim.dirty||m?.kind==='assembly')this.checkMeeting()
  }

  checkMeeting(){
    const {sim,state:c}=this,S=sim.S,m=c.meeting
    if(!m)return
    const place=sim.byId(m.place)
    const valid=a=>{
      const p=sim.person(a.id)
      return p&&available(p,S)&&(m.kind!=='assembly'||p.concern===m.issue&&
        (!['heat','hours'].includes(m.issue)||shiftCrew(sim,p)))
    }
    if(!place||place.progress!=null||m.paid&&!place.fit||S.dust>.48||S.temp>=44||
        !valid(m.seats[0])||m.seats.filter(valid).length<3||
        (m.kind==='vigil'&&c.quiet)||(S.policy.long&&!['assembly','memorial','relief'].includes(m.kind))||
        (m.kind==='relief'&&(!c.table||c.table.seized||c.table.food<=0))||
        (m.kind==='assembly'&&(c.issue!==m.issue||!this.compact.active()||c.promise?.issue===m.issue))){
      c.meeting=null;sim.dirty=true
      this.record(m.name+' dispersed early.')
    }
  }

  evening(){
    const {sim,state:c}=this,S=sim.S,day=S.day,past=c.customs
    if(c.losses.length)return this.begin('memorial','Neighbours carry lamps for '+c.losses.slice(0,3).join(', ')+'.')
    if(c.table?.food>=1&&S.res.food<S.people.length&&!c.table.seized)
      return this.begin('relief','The Common Table is bringing its jars to the apron.')
    if(S.policy.long)return
    if(c.arrivals.length)return this.begin('welcome','The first wagon from '+c.arrivals[0]+' made it through the pass.')
    const believers=S.people.filter(p=>p.belief&&!p.sick)
    const anniversary=past.vigil&&(day-past.vigil.first)%YEAR===0
    if(!c.quiet&&believers.length>=4&&(!past.vigil||anniversary||day-past.vigil.last>=(c.issue?2:5)))
      return this.begin('vigil',anniversary?'A year since the first watch.':'Survivors of heat and thirst return to the wheels.')
    if(S.temp>=40||c.dry||c.hungry||c.issue||S.policy.ration||!c.calm)return
    const guest=c.calm>=3&&S.res.wood>Math.max(154,S.people.length*2)+4&&(!past.sewing||day-past.sewing.last>=6)&&
      S.people.filter(p=>{
        const b=sim.byId(p.homeId)
        return available(p,S)&&!frontier(p)&&p.gatherings>=2&&p.friend&&b&&!b.suncloth&&b.progress==null
      }).sort((a,b)=>sim.byId(a.homeId).lv-sim.byId(b.homeId).lv)[0]
    if(guest)return this.begin('sewing',guest.name+' and friends are stitching a canopy. Four timber will hold it up.',guest)
    if(!past.dance||day-past.dance.last>=4)
      return this.begin('dance','With a roof for everyone and full bowls, neighbours teach the reel.')
    if(S.res.food>S.people.length*3+6&&(!past.supper||day-past.supper.last>=4))
      this.begin('supper','With food to spare, neighbours bring bowls to the street.')
  }

  begin(kind,reason,host=null,paid=false){
    const {sim,state:c}=this,S=sim.S,march=kind==='assembly'
    const place=kind==='sewing'?host.homeId:paid?S.supperAt:
      kind==='welcome'?S.buildings.find(b=>b.type==='station'&&b.fit)?.id??0:
      ['supper','dance'].includes(kind)?S.buildings.find(b=>b.type==='market'&&b.fit)?.id??0:0
    if(!sim.byId(place))return
    const center=stage(place,0,0)
    let list=S.people.filter(p=>available(p,S)&&!frontier(p)&&range(p,center)<65&&
      (!march||p.concern===c.issue)&&(!['vigil','supper','dance','welcome','sewing'].includes(kind)||!ailingKin(sim,p)))
    if(kind==='vigil')list=list.filter(p=>p.belief)
    if(kind==='relief')list=list.filter(p=>c.table.members.includes(p.id))
    if(list.length<3||kind==='sewing'&&!list.includes(host))return
    const score=p=>{
      const voice=p.traits.sociability
      const chance=Math.sin(p.index*9.7+S.day*1.73+c.seed*.011)
      if(p===host)return 100
      if(march||kind==='relief')return (p.id===c.table?.lead?50:0)+(voice>=.6?10:0)+
        p.assemblies*3+voice*2+Math.min(p.reputation,6)*.4-p.trust*.045+chance*.32
      if(kind==='vigil')return p.hardship+p.rites+voice*2+chance
      return (kind==='memorial'&&p.mourning?8:0)+chance-p.led*.65+voice*2
    }
    list.sort((a,b)=>score(b)-score(a))
    const lead=list.shift()
    const affinity=p=>score(p)+Math.sin(p.index*19+S.day*4+c.seed*.033)+
      (lead.kin===p.id||lead.friend===p.id?4:0)+Math.min(3,p.bonds[lead.id]||0)*(host?3:.38)
    list.sort((a,b)=>affinity(b)-affinity(a))
    list.unshift(lead)
    const max=march?c.table?8:5:kind==='sewing'?6:kind==='vigil'?Math.min(11,5+(c.customs.vigil?.count||0)):10
    // A booked meal is paid for the whole roster. Set places even for
    // carriers, who can join only when their delivery is finished.
    if(paid)for(const p of S.people){
      if(list.includes(p)||p.sick||p.restUntil>S.time||ailingKin(sim,p)||frontier(p))continue
      list.push(p)
    }
    const n=paid?list.length:Math.min(list.length,max)
    const seats=list.slice(0,n).map((p,i)=>({id:p.id,hours:0,...position(kind,place,i,n)}))
    const duration=march?c.table?.broad?5:4:paid?3.5:4
    c.meeting={kind,name:customs[kind],reason,place,seats,paid,lead:lead.id,start:S.time,end:S.time+duration,
      issue:c.issue,...center,angle:plots[place].a+(place?Math.PI:0),losses:c.losses.slice(),arrival:c.arrivals[0]||null}
    sim.log(lead.name+' called '+customs[kind]+'.','info',place)
    sim.dirty=true
  }

  finish(m){
    const {sim,state:c}=this,S=sim.S
    c.meeting=null;sim.dirty=true
    const people=m.seats.filter(a=>a.hours>=(m.paid?.25:.5)).map(a=>sim.person(a.id)).filter(p=>p&&!p.sick)
    const lead=sim.person(m.lead),n=people.length
    if(!people.includes(lead)||n<3)return this.record(m.name+' fell short of three witnesses.')
    let result=''
    switch(m.kind){
      case 'sewing':{
        const home=sim.byId(m.place)
        if(home.suncloth||S.res.wood<S.people.length*2+4||!people.some(p=>p.bonds[lead.id]||lead.friend===p.id))
          return this.record('The sewing circle put its plans aside.')
        sim.flow('wood',-4)
        home.suncloth={day:S.day,by:lead.name,color:lead.modelIndex%3}
        S.revision++
        result='Four timber became permanent shade at home '+home.id+'.'
        break
      }
      case 'supper':{
        if(m.paid){result='A hot meal at the Commons.';break}
        const cost=Math.ceil(n/2)
        if(S.res.food<cost+S.people.length*2)return this.record('The supper was called off to protect tomorrow’s meals.')
        sim.flow('food',-cost)
        for(const p of people){confidence(p,4);p.fatigue=Math.max(0,p.fatigue-8)}
        result=cost+' meals shared.'
        break
      }
      case 'dance':
        for(const p of people){confidence(p,5);p.fatigue=Math.max(0,p.fatigue-5)}
        result=people[1].name+' learned the reel.'
        break
      case 'memorial':
        for(const p of people)if(p.mourning&&m.losses.includes(p.mourning.name)){
          p.mourning.until=Math.max(S.time,p.mourning.until-24)
          confidence(p,4)
        }
        c.losses.splice(0,m.losses.length)
        result='Remembered '+m.losses.slice(0,3).join(', ')+'.'
        break
      case 'welcome':
        c.arrivals.shift()
        for(const p of people)confidence(p,5)
        result='The road to '+m.arrival+' has its own bell.'
        break
      case 'relief':{
        const moved=this.compact.transfer(n)
        this.compact.served(moved)
        result=moved.toFixed(1)+' meals returned to public stores.'
        break
      }
      case 'vigil':result=this.vigil(people);break
      case 'assembly':result=demands[m.issue].request(S);break
    }
    lead.led++;lead.reputation+=2
    for(let i=0;i<n;i++){
      const p=people[i]
      // A host meets everyone at their own table. A queue of diners
      // should not give the cook dozens of instant personal connections.
      if(i>1&&i<n-1&&(!m.paid||i<10))bond(lead,p)
      const next=people[(i+1)%n]
      if(!m.paid||range(p,next)<4.8)bond(p,next)
      p.gatherings++
      const memory=(p===lead?'Led ':'Joined ')+m.name+(p===lead?'':' with '+lead.name)+'.'
      sim.memory(p,memory)
      p.lastGathering={day:S.day,text:memory}
    }
    if(m.kind==='assembly')this.compact.assembly(lead,people)
    else{
      const custom=c.customs[m.kind]??={first:S.day,founder:lead.name,count:0}
      custom.count++;custom.last=S.day;custom.guests=n;custom.lead=lead.name
    }
    this.record(m.name+' · '+lead.name+' and '+(n-1)+' neighbours. '+result,'info',m.place)
  }

  vigil(people){
    const {sim,state:c}=this,S=sim.S,hw=S.hw
    const keepers=people.filter(p=>p.belief==='Keepers')
    const cups=people.filter(p=>p.belief==='Open Cup')
    const part=['turA','turB'].filter(k=>!hw.broken[k]&&!S.jobs.some(j=>j.part===k)).sort((a,b)=>hw.cond[a]-hw.cond[b])[0]
    const refusing=c.customs.vigil?.count>=2&&!met(sim,'pumps')
    let result=''
    if(keepers.length&&refusing)result='Keepers refused to service worn wheels in overdrive. '
    else if(keepers.length&&part){
      const points=Math.min(100-hw.cond[part],keepers.length*1.5,Math.max(0,S.res.parts-7)*18)
      if(points>0){
        const spent=-sim.flow('parts',-points/18)
        hw.cond[part]+=spent*18
        result='Keepers spent '+spent.toFixed(2)+' parts on the '+(part==='turA'?'west':'east')+' wheel. '
      }
    }
    const patients=S.people.filter(p=>p.sick&&!frontier(p)&&(p.treatment||p.homeId!=null))
    let visits=0
    for(const p of cups){
      if(S.res.water<S.people.length+1||!patients.length)break
      const q=patients.shift()
      sim.flow('water',-1)
      p.cup={patient:q.id,until:S.time+4}
      visits++
    }
    for(const p of people){p.rites++;confidence(p,3)}
    return result+cups.length+' shared the Cup.'+(visits?' '+visits+' carrying water to sickbeds.':'')
  }
}
