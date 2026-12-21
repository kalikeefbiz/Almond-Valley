import {Society} from './society.js'
import {transport,settle} from './transport.js'
import {connectArbors,misting,cooling} from './siting.js'
import {initFields,remaining,linkCamps,beginHarvest,assignFrame,stepMachines,automate} from './fields.js'
import {indexStores,changeStock,townCapacity} from './stores.js'
import {charterState,mandate,intervene} from './charter.js'
import {nextEvening,initiatives} from './life.js'
import {YEAR} from '../src/data.js'
import {plots,regions,starting,range,clamp} from './land.js'
import {types,names,studies} from './book.js'
import {campaigns,structure,clicker} from './projects.js'
import {arrive,initPeople,schedule,walk,needs,staff} from './people.js'
import {distribute} from './supply.js'
import {processFacilities,migrate,recipes} from './facilities.js'
import {utility,industry,consume,works} from './industry.js'
import {weather} from './weather.js'
import {train,daybreak,checks,verdict} from './seasons.js'

import {seasonalEvents,incident} from './incidents.js'

// The calendar uses integral quarter hours. Frame cadence, pauses and loading
// an autosave never change which shift or weather event comes next.
export const STEP=.25
export const SAVE='almond-valley.crossing.1'
export const DAY_SECONDS=90
export class Crossing {
  // Established games retain their original map and existing economy. The
  // title screen and restart button both use this expedition start.
  static found(seed=4207){return new Crossing(null,seed,true)}
  constructor(saved=null,seed=4207,founding=false) {
    initPeople(this)
    this.S=saved||{
      schema:1,time:6.25,...weather(6.25/24),serial:0,order:0,revision:0,
      people:[],buildings:starting.map(([type,id])=>structure(type,id)),jobs:[],
      clickers:[clicker(0,4,15)],history:[],memorial:[],log:[],
      res:{water:18,food:78,wood:106,metal:40,parts:14},net:{},yesterday:{},
      stocks:{wood:325,metal:386,herd:143},scrap:74,
      hw:{aq:1960,size:2090,steam:1.25,cond:{turA:0,turB:69},broken:{turA:true},
        lv:{pool:1,ext:1,tur:1,pur:1},overdrive:false},
      tech:{},study:null,trade:'scrap',regions:regions.map(()=>({stage:0})),
      policy:{long:false,rest:false,ration:false,gates:false},
      council:false,frame:null,skip:0,despair:0,summers:0,stable:0,
      incident:null,heard:{},lost:null,won:0,retired:false,ending:false,lastShortage:-888,
      machine:{broken:{turA:true},cond:{turA:0,turB:69},turB:.87,ext:.16,reserve:.13}
    }
    if(!saved&&founding){
      const s=this.S
      s.founding=1
      s.streets={}
      s.kits={lumber:1,mine:1}
      s.buildings=s.buildings.filter(b=>['heartwell','frontier','workshop'].includes(b.type))
      s.buildings.find(b=>b.type==='workshop').forgePaused=true
      Object.assign(s.res,{water:36,food:144,wood:148})
    }
    // Before the siting rules, arbors were supplied directly. Preserve
    // that service on an existing save until a nearby tower takes over.
    if(saved&&!saved.fields)for(const b of saved.buildings)if(b.type==='shade')b.legacyFeed=true
    // A dedicated freight frame keeps construction viable during the first
    // harvest. Migrate only once, without changing existing machine IDs.
    if(!this.S.freightVersion){
      const fleet=this.S.clickers
      if(fleet.length<6&&!fleet.some(r=>r.rig==='hauling'))
        fleet.push({...clicker(fleet.length,-5,16),rig:'hauling',note:'Standing by for freight'})
      this.S.freightVersion=1
    }
    for(const p of this.S.people)this.byPerson.set(p.id,p)
    initFields(this.S)
    this.index()
    const S=this.S
    migrate(this)
    if(!saved&&!founding)this.byId(13).inBay={wood:12}
    distribute(this)
    for(const r of S.regions)if(r.stage>=2)r.integrity??=100
    const lines=S.buildings.filter(b=>b.type==='intake')
    const supply=lines.reduce((v,b)=>v+(b.flow||0),0)
    for(const b of lines)b.delivery??=supply?(S.hw.edge||0)*(b.flow||0)/supply:0
    S.policy.storm??=false;S.policy.fuel??=false;S.hw.clog??=0
    if(!saved){
      arrive(this,24,true)
      S.stockReadings=[{...S.res}]
      this.log('A burst bearing stopped the west wheel at dawn.','bad',0)
    }
    this.society=new Society(this,seed)
    // Keep ongoing routes on reload. The BHWE roster shares the save's residents.
    beginHarvest(this)
    schedule(this)
    charterState(this)
    if(S.incident&&!incident(this))S.incident=null
    this.dirty=false
  }
  index(){
    linkCamps(this.S)
    this.posts=[...this.S.buildings,...this.S.fields]
    this.receivers=this.S.buildings.filter(b=>recipes[b.type]||b.type==='warehouse')
    this.byPlot=new Map(this.posts.map(b=>[b.id,b]))
    indexStores(this)
    connectArbors(this.S)
    this.connected=this.S.buildings.filter(b=>b.type==='shade'&&b.progress==null&&b.tower!=null)
  }
  byId(id){return this.byPlot.get(id)}
  person(id){return this.byPerson.get(id)}
  plot(id){return plots[id]}
  doy(){return (this.S.time/24+15)%YEAR}
  count(type){return this.S.buildings.filter(b=>b.type===type&&b.progress==null).length}
  online(type){return this.S.buildings.some(b=>b.type===type&&b.progress==null&&b.fit>0)}
  active(type){return this.S.buildings.some(b=>b.type===type&&b.here>0)}
  onDuty(type){return this.S.buildings.reduce((a,b)=>b.type===type?a+b.labor/(types[type].crew||1):a,0)}
  get arbors(){return this.connected.filter(b=>misting(this.S,b))}
  shaded(b){return this.connected.some(a=>range(plots[a.id],plots[b.id])<=cooling&&misting(this.S,a))}
  cap(k){return townCapacity(this,k)}
  settle(zone){
    const issue=settle(this,zone)
    if(!issue)schedule(this)
    return issue
  }
  automate(id){return automate(this,id)}
  postFrame(id,site){return assignFrame(this,id,site)}
  flow(k,v,destination,consumer){
    const moved=changeStock(this,k,v,destination)
    if(consumer&&moved<0){
      const reading=this.S.stockReadings.at(-1)
      const use=reading.use??={}
      const list=use[k]??={}
      list[consumer]=(list[consumer]||0)-moved
    }
    return moved
  }
  grant(k,v){return changeStock(this,k,v,null,false)}
  log(text,tone='info',focus=null) {
    const S=this.S
    S.log.unshift({day:S.day,hour:S.hour,text,tone,focus,index:S.news=(S.news||0)+1})
    if(S.log.length>60)S.log.pop()
  }
  trust(delta){for(const p of this.S.people)p.trust=clamp(p.trust+delta,0,100)}
  memory(p,text){
    p.history.unshift({day:this.S.day,text})
    if(p.history.length>5)p.history.pop()
  }
  trainHere(){const S=this.S;return S.day%6===4&&S.hour>=8&&S.hour<14&&!S.skip&&S.missedDay!==S.day}
  nextTrain(){const S=this.S;return ((4-S.day%6+6)%6|| (S.hour<8?0:6))+6*S.skip}
  policy(key,value){
    const S=this.S
    if(!(key in S.policy))return
    S.policy[key]=value
    if(key==='long'&&value)S.policy.rest=false
    if(key==='rest'&&value)S.policy.long=false
    this.dirty=true
  }
  flush(){
    const S=this.S
    if(!(S.hw.clog>5))return 'Screens already clear'
    if(S.jobs.some(j=>j.kind==='clean'))return 'Cleaning crew assigned'
    const issue=this.shortage({water:12})
    if(issue)return issue
    this.pay({water:12})
    S.hw.clog=0
    this.log('The backwash cleared the screens.','good',0)
    return ''
  }
  clean(){
    if(!(this.S.hw.clog>5))return 'Screens already clear'
    if(this.S.jobs.some(j=>j.kind==='clean'))return 'Cleaning crew assigned'
    return this.createJob('clean',0,'Clean the screens',{},27)
  }
  community(action){
    const result=this.society.compact.act(action)
    if(!result){
      this.society.checkMeeting()
      schedule(this)
    }
    return result
  }
  supper(){return nextEvening(this)}
  delegate(key){return mandate(this,key)}
  intervene(){intervene(this)}
  resolve(i){
    const S=this.S,event=incident(this),option=event?.choices[i]
    if(!option)return 'No decision pending'
    const issue=option.blocked
    if(issue)return issue
    this.pay(option.cost)
    const outcome=option.apply(),p=event.witness
    S.decisions??=[]
    S.decisions.push({key:S.incident,at:S.time,day:S.day,witness:p?.id,name:p?.name,zone:event.zone,title:event.title,choice:option.label,outcome})
    if(p)this.memory(p,option.label+'. '+outcome)
    this.log(outcome,'info')
    S.incident=null;this.dirty=true
    schedule(this)
    return ''
  }
  stopped(){
    const s=this.S
    return !!(s.lost||s.ending||s.incident||s.retired)
  }
  advance(hours) {
    for(let i=0;i<Math.floor(hours/STEP)&&!this.stopped();i++)this.step()
  }
  step(){
    const S=this.S
    if(this.stopped())return
    // Sample inventory before each quarter-hour. This includes purchases,
    // refunds and railway deliveries in the rolling HUD balance.
    S.stockReadings??=[{...S.res}]
    if(S.time>6.25)S.stockReadings.push({...S.res})
    const read=S.stockReadings.at(-1)
    read.at=S.time
    read.left={}
    for(const f of S.fields)if(f.kind!=='spring')read.left[f.id]=remaining(S,f)
    if(S.stockReadings.length>96)S.stockReadings.shift()
    S.time+=STEP
    Object.assign(S,weather(S.time/24))
    const hour=S.hour
    if(!hour)daybreak(this)
    if(hour===8&&S.day%6===4)train(this)
    this.society.before()
    if(this.dirty||hour%.5===0){schedule(this);this.dirty=false}
    beginHarvest(this)
    walk(this,STEP)
    transport(this,STEP)
    works(this,STEP)
    distribute(this,STEP)
    stepMachines(this,STEP)
    utility(this,STEP)
    processFacilities(this,STEP)
    const {drink,meal}=consume(this,STEP)
    industry(this,STEP)
    if(hour===7||hour===16)initiatives(this)
    needs(this,STEP,drink,meal)
    this.society.after(STEP,drink,meal)
    if(this.dirty)staff(this)
    verdict(this,STEP)
    if(!this.predicting)seasonalEvents(this)
  }
  charter(){return checks(this)}
  serialize(){return JSON.stringify(this.S)}
}
Object.assign(Crossing.prototype,campaigns)
