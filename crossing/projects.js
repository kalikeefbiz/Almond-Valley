import {pairing,towerFor} from './siting.js'
import {capacity,loadSize,isRelay} from './stores.js'
import {fieldOf,spent,pipeFeeds} from './fields.js'
import {discovery,openRoad,frontierOffer,roadOrder,roadReady,reinforced} from './frontier.js'
import {clamp,plots,streetPlan,finishStreet,springId,sourceId,regions} from './land.js'
import {trades,types,goods,studies,patchCost,expeditionCost,claimCost,pipeCost,frameCost,jobNames,rigs} from './book.js'
import {nameOf,staff,schedule} from './people.js'

export function structure(type,id,ready=true){
  return {id,type,lv:1,progress:ready?null:0,slots:types[type].crew||0,assigned:0,here:0,fit:0,labor:0}
}
export function clicker(id,x,z){
  return {id,x,z,face:-1.1,stride:0,task:null,path:[],rig:'master',cond:100,broken:false,acting:true,note:'Ready for work',moving:false}
}
export const parts=['turA','turB']
export const partLabel={turA:'West wheel',turB:'East wheel',tur:'Turbines',ext:'Deep drill',pool:'Basin',pur:'Purifier'}
export const extras={
  ext:'Reach deeper seams. Raises aquifer flow by 22% but does not replenish the deposit.',
  tur:'More torque from the same boiler. +18% output from each wheel.',
  pool:'Hold another 160 water in the main basin.',
  pur:'Process 25 more water per day, including new intakes.'
}
export const campaigns={
  costText(cost) {
    return Object.entries(cost).map(([k,v])=>v+' '+goods[k].toLowerCase()).join(' · ')
  },
  shortage(cost) {
    if(!cost)return ''
    const owed={}
    for(const k in cost)if(this.S.res[k]+1e-6<cost[k])owed[k]=Math.ceil(cost[k]-this.S.res[k])
    return Object.keys(owed).length?'Need '+this.costText(owed):''
  },
  pay(cost) {
    for(const k in cost)this.grant(k,-cost[k])
  },
  createJob(kind,id,label,cost,work,details={}) {
    const S=this.S
    if(S.jobs.length>=7)return 'Seven orders waiting. Let the crews catch up.'
    if(this.shortage(cost))return this.shortage(cost)
    this.pay(cost)
    const job={kind,id,uid:++S.order,label,cost,work,done:0,crew:0,rate:0,...details}
    if(kind==='repair')S.jobs.unshift(job)
    else S.jobs.push(job)
    this.dirty=true
    S.revision++
    return ''
  },
  buildCost(type){
    if(this.S.kits?.[type])return {}
    if(this.S.founding&&type==='salvage')return {wood:22}
    if(this.S.founding&&type==='lumber')return {wood:26}
    if(this.S.founding&&type==='mine')return {wood:28}
    return types[type].cost
  },
  street(from,to){
    const plan=streetPlan(this.S,from,to)
    if(!plan)return 'Choose two different junctions'
    if(plan.issue)return plan.issue
    const {way,edges,length,cost,work}=plan
    return this.createJob('street',0,'Grade road · '+length+' m',cost,work,{way,edges})
  },
  canBuild(type,id,chosen){
    const p=plots[id],def=types[type]
    if(!def?.group)return 'Use the water map for sources.'
    if(!p||p.extension&&!this.S.founding||p.field||p.source||p.gate||this.byId(id))return 'Site occupied'
    if(type==='generator'&&!p.far)return 'Choose a satellite basin plot.'
    if(p.far&&!(this.S.regions[p.zone].pass>=2))return 'Build a road through the pass first.'
    if(p.outpost&&this.S.regions[p.zone].stage<2)return 'Secure this district first.'
    if(def.tech&&!this.S.tech[def.tech])return 'Research '+studies[def.tech].name
    if(['station','office','fabrication'].includes(type)&&this.S.buildings.some(b=>b.type===type))return 'Already placed'
    return pairing(this.S,type,id,chosen).issue||this.shortage(this.buildCost(type))
  },
  build(type,id,chosen){
    const reason=this.canBuild(type,id,chosen)
    if(reason)return reason
    const def=types[type]
    const cost=this.buildCost(type),kit=!!this.S.kits?.[type]
    const issue=this.createJob('build',id,'Build '+def.name,cost,def.work,{type,kit})
    if(issue)return issue
    const site=structure(type,id,false)
    if(this.S.founding){
      site.paid=cost
      if(type==='workshop')site.forgePaused=true
      if(kit)this.S.kits[type]--
    }
    const {source}=pairing(this.S,type,id,chosen)
    if(source?.type==='field')site.fieldId=source.id
    this.S.buildings.push(site)
    this.index()
    return ''
  },
  upgradeInfo(id){
    const b=this.byId(id)
    if(!b||b.progress!=null)return null
    const home=b.type==='frontier'
    if(b.type==='warehouse'&&b.lv===1)return {tech:'winch',name:'Freight loft',text:'Double every bin in this storehouse.',cost:{wood:24,metal:9,parts:2},work:28}
    if(home&&b.lv===1)return {tech:'insulation',name:'Cooled home',text:'7 beds. Half the heat stress.',cost:{wood:20,metal:8,parts:2},work:22}
    if(home&&b.lv===2)return {tech:'commons',name:'Valley house',text:'9 beds. Strongest thermal protection.',cost:{wood:34,metal:14,parts:4},work:32}
    if(b.lv===1&&['farm','mine','hunter','workshop','medical','lumber','intake','foundry'].includes(b.type)){
      return {name:b.type==='medical'?'Clinic':'Reinforced works',tech:'service',text:b.type==='medical'?'Doubles available beds.':b.type==='workshop'?'+40% output. At 43°C forging needs a supplied arbor within 17 m.':'+40% capacity with the same crew.',cost:{wood:21,metal:12,parts:3},work:32}
    }
    return null
  },
  upgrade(id){
    const info=this.upgradeInfo(id)
    if(!info)return 'Already at maximum level'
    if(!this.S.tech[info.tech])return 'Research '+studies[info.tech].name
    if(this.S.jobs.some(j=>j.kind==='upgrade'&&j.id===id))return 'Retrofit in progress'
    return this.createJob('upgrade',id,'Retrofit '+nameOf(this.byId(id)),info.cost,info.work)
  },
  wellInfo(part) {
    const lv=this.S.hw.lv[part]
    if(!lv||lv>=3)return null
    return {tech:lv===1?'service':'reclaim',cost:{metal:19*lv,parts:5*lv},work:47*lv}
  },
  wellUpgrade(part){
    const info=this.wellInfo(part)
    if(!info)return 'At maximum level'
    if(!this.S.tech[info.tech])return 'Research '+studies[info.tech].name
    if(this.S.jobs.some(j=>j.part===part))return 'Work in progress'
    return this.createJob('well',0,'Improve '+partLabel[part],info.cost,info.work,{part})
  },
  repair(part){
    const S=this.S
    if(this.S.jobs.some(j=>j.part===part))return 'Repair under way'
    const cond=parts.includes(part)?S.hw.cond[part]:S.clickers[Number(part)]?.cond
    if(!(cond<92))return 'Already in good order'
    return this.createJob('repair',0,'Repair '+(partLabel[part]||'Clicker '+(Number(part)+1)),patchCost,18,{part})
  },
  bypass(){
    const S=this.S
    if(!S.hw.broken.turA||S.hw.cond.turB<=24||S.bypass||S.jobs.some(j=>j.part==='turA'))return 'Bypass unavailable'
    S.bypass=true;S.hw.cond.turA=21;delete S.hw.broken.turA
    S.hw.cond.turB=Math.max(0,S.hw.cond.turB-24)
    if(!S.hw.cond.turB)S.hw.broken.turB=true
    this.log('Bypass holding. Both housings are strained.','warn',0)
    this.dirty=true
    return ''
  },
  road(zone,key){return roadOrder(this,zone,key)},
  mend(zone,raised){return frontierOffer(this,zone,raised)},
  voyage(zone,raised=false){
    const r=this.S.regions[zone],def=regions[zone],id=sourceId(zone)
    if(this.S.jobs.some(j=>j.id===id))return 'Crew dispatched'
    if(!this.S.tech.survey)return 'Research Sounding rod'
    if(r.stage===0)return this.createJob('scout',id,'Survey '+def.name,expeditionCost,34,{zone})
    if(r.stage===1)return this.createJob('claim',id,'Secure '+def.name,raised?reinforced:claimCost,raised?72:57,{zone,raised})
    if(r.stage===2){
      if(!this.S.tech.pipes)return 'Research Pressure mains'
      return this.createJob('connect',id,'Pipe '+def.source,pipeCost,88,{zone})
    }
    return 'Already connected'
  },
  forging(id,on){
    const b=this.byId(id)
    if(b?.type!=='workshop'||b.progress!=null)return 'Choose a completed Workshop'
    b.forgePaused=!on
    return ''
  },
  techBlock(key){
    const S=this.S,tech=studies[key]
    if(S.tech[key])return 'Already researched'
    if(S.study)return 'Another study is running'
    const unmet=[tech.needs,...(tech.also||[])].filter(k=>k&&!S.tech[k])
    if(unmet.length)return 'First research '+unmet.map(k=>studies[k].name).join(' + ')
    if(!S.buildings.some(b=>b.type==='workshop'&&b.progress==null))return 'Build a workshop'
    return this.shortage(tech.cost)
  },
  study(key){
    const issue=this.techBlock(key)
    if(issue)return issue
    this.pay(studies[key].cost)
    this.S.study={key,done:0}
    return ''
  },
  stopStudy(){
    const {study}=this.S
    if(!study)return
    for(const [k,v] of Object.entries(studies[study.key].cost))this.grant(k,Math.floor(.65*v))
    this.S.study=null
  },
  slots(id,count) {
    const b=this.byId(id)
    if(!b||!types[b.type].crew)return 'Choose a workplace'
    if(b.type==='intake'&&count>0&&this.byId(springId(plots[id].zone))?.automated)return 'Automatic pump needs no tenders'
    const field=fieldOf(this,id)
    if(count>0&&field?.automated&&field.kind==='wood')return 'Mill automated. Send a Hauler or Master.'
    if(count>0&&field&&spent(this.S,field)&&!['lumber','mine'].includes(b.type))return 'Deposit exhausted'
    b.slots=clamp(count,0,types[b.type].crew)
    this.dirty=true
    staff(this)
    return ''
  },
  transfer(pid,id){
    const p=this.person(pid), b=this.byId(id)
    if(!p||p.sick)return 'Worker is off sick'
    if(id!==null){
      if(!b||b.progress!=null||!types[b.type].crew||types[b.type].crew<=b.assigned)return 'Post is full'
      if(b.type==='intake'&&this.byId(springId(plots[id].zone))?.automated)return 'Automatic pump needs no tenders'
      const f=fieldOf(this,id)
      if(f?.automated&&f.kind==='wood')return 'Mill automated. Send a Hauler or Master.'
      if(f&&spent(this.S,f)&&!['lumber','mine'].includes(b.type))return 'Deposit exhausted'
      if(b.assigned>=b.slots)b.slots++
    }
    const old=this.byId(p.post)
    if(old)old.slots=Math.max(0,old.slots-1)
    p.post=id
    if(p.lastPost!==b?.type)p.practice*=.42
    p.lastPost=b?.type
    this.memory(p,'Transferred to '+(b?nameOf(b):'the building crew')+'.')
    this.dirty=true;staff(this)
    return ''
  },
  contract(key){
    if(!trades[key]||!this.online('station'))return 'Staff the High Noon depot first'
    this.S.trade=key
    return ''
  },
  queueFrame(){
    const S=this.S
    if(!this.online('fabrication'))return 'Staff a Clicker foundry'
    if(S.clickers.length>=6)return 'All six frames are in service'
    if(S.frame)return 'Foundry already working'
    if(this.shortage(frameCost))return this.shortage(frameCost)
    this.pay(frameCost)
    S.frame={done:0}
    return ''
  },
  fit(id,rig,target){
    const S=this.S,c=S.clickers[id]
    if(!c||!rigs[rig])return 'Frame unavailable'
    if(c.pack?.raw==='wood'&&rig!==c.rig)return 'Unload logs before refitting'
    if(rig==='hauling')c.bed??='logs'
    if(c.fieldId!=null)return 'Recall this Clicker from its deposit first'
    if(rigs[rig].type&&!S.tech.rigs)return 'Research Swappable rigs'
    if(rigs[rig].type&&this.byId(target)?.type!==rigs[rig].type)return 'Choose a workplace'
    if(c.rig!==rig&&rigs[rig].type){
      if(this.shortage({parts:2}))return this.shortage({parts:2})
      this.pay({parts:2})
    }
    Object.assign(c,{task:null,rig,target,path:[],acting:false})
    S.revision++
    return ''
  },
  reorder(uid){
    const i=this.S.jobs.findIndex(j=>j.uid===uid)
    if(i>0)this.S.jobs.unshift(this.S.jobs.splice(i,1)[0])
    this.dirty=true
  },
  cancel(uid){
    const S=this.S,j=S.jobs.find(j=>j.uid===uid)
    if(!j)return
    if(j.kit)S.kits[j.type]++
    if(j.kind==='build')S.buildings=S.buildings.filter(b=>b.id!==j.id)
    if(j.kind==='salvage')delete S.heard.salvage
    for(const [k,v] of Object.entries(j.cost))this.grant(k,Math.floor(v*(1-j.done/j.work)))
    S.jobs=S.jobs.filter(a=>a!==j)
    this.index();this.dirty=true;S.revision++
  },
  remove(id) {
    const b=this.byId(id)
    if(!b||!types[b.type].group)return 'Permanent structure'
    if(this.S.jobs.some(j=>j.id===id))return 'Cancel orders first'
    if(['workshop','lumber'].includes(b.type)&&this.S.buildings.filter(a=>a.type===b.type&&a.progress==null).length===1)return 'Keep one in service'
    if(b.type==='watertower'&&this.S.buildings.some(a=>a.tower===id&&!towerFor(this.S,a.id,id)))return 'An arbor depends on this tower'
    for(const k in b.bins)if(!b.draining&&!isRelay(b)&&this.S.res[k]>this.cap(k)-capacity(this.S,b,k)+1e-6)return 'No room to relocate '+goods[k].toLowerCase()
    if([...this.S.people,...this.S.clickers,...this.relays.map(a=>a.wagon)].some(a=>a.pack?.to===id))return 'Wait for incoming raw freight'
    if(b.wagon?.pack||b.wagon?.returning)return 'Wait for the freight wagon to return'
    if(b.type==='hunter'&&this.S.people.some(p=>p.pack?.game&&p.pack.site===b.fieldId))return 'Finish the game at the lodge first'
    if(Object.values({...b.legacyRaw,...b.inBay}).some(n=>n>0))return 'Finish processing the raw supplies first'
    if(b.outBay>0||b.bay>.001||Object.values(b.rawDock||{}).some(n=>n>0))return 'Empty the loading bay first'
    if(loadSize(b)>.001)return 'Empty this store before dismantling'
    this.S.buildings=this.S.buildings.filter(a=>a!==b)
    for(const [k,v] of Object.entries(b.paid||types[b.type].cost))this.grant(k,Math.floor(v*.45))
    for(const c of this.S.clickers)if(c.target===id)this.fit(c.id,'master')
    this.index();this.dirty=true;this.S.revision++
    schedule(this)
    return ''
  },
  finish(j){
    const S=this.S,b=this.byId(j.id)
    let note=j.label+' complete.'
    if(j.kind==='street'){
      finishStreet(S,j)
      note='Road open. Faster travel starts on the next trip.'
    }else if(j.kind==='build'){
      b.progress=null
      note=nameOf(b)+' ready.'
    }else if(j.kind==='salvage'){
      delete b.breach
      note='The game fence stands again. The crew reused the old rails.'
    }else if(j.kind==='upgrade'){b.lv++;delete b.breach}
    else if(j.kind==='repair'){
      if(parts.includes(j.part)){
        S.hw.cond[j.part]=100;delete S.hw.broken[j.part]
        if(!S.firstRepair){this.trust(5);S.firstRepair=true}
      }else{
        const c=S.clickers[Number(j.part)]
        c.cond=100;c.broken=false
      }
    }else if(j.kind==='machine'){
      Object.assign(b,{automated:true,bay:b.bay||0,paused:false,motor:'Ready'})
      for(const p of S.people)if(p.pack?.site===b.id)p.pack.ready=true
      for(const r of S.clickers)if(r.pack?.site===b.id)r.pack.ready=true
      if(pipeFeeds(S,b))this.byId(sourceId(plots[b.id].zone)).slots=0
      if(b.kind==='wood'){
        b.slots=0
        for(const camp of S.buildings)if(camp.fieldId===b.id)camp.slots=0
      }
      note=b.name+' automated. '+(pipeFeeds(S,b)?'The main is self-fed.':b.kind==='wood'?'Cutters released. Use a Hauler or Master.':'Crews now haul from the loading bay.')
    }else if(j.kind==='clean'){
      S.hw.clog=0;note='The crew cleared the screens.'
    }else if(j.kind==='well')S.hw.lv[j.part]++
    else if(j.kind==='mend'){
      const r=S.regions[j.zone]
      if(j.raised)r.raised=true
      r.integrity=100
    }else if(j.kind==='road')note=roadReady(this,j)
    else if(j.zone!=null) {
      const def=regions[j.zone]
      S.regions[j.zone].stage++
      if(j.kind==='scout')note=discovery(this,j)
      if(j.kind==='claim')note=openRoad(this,j)
      if(j.kind==='connect'){
        const bank=this.byId(springId(j.zone)),intake=structure('intake',j.id)
        if(bank?.automated)intake.slots=0
        S.buildings.push(intake)
        this.trust(6)
        note=def.source+(intake.slots?' connected. Two tenders needed.':' connected. Pump feeding the main.')
      }
    }
    this.log(note,'good',j.id)
    this.index();this.dirty=true;S.revision++
  }
}
