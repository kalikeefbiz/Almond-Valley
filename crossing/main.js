import {valve} from './supply.js'
import {recipes} from './facilities.js'
import {jobFront} from './frontier.js'
import {pairing} from './siting.js'
import {adjustCrew,operations} from './fields.js'
import {drain,setDestination} from './stores.js'
import {types} from './book.js'
import './style.css'
import './startup.css'
import {StartupFlow,loadPrefs,savePrefs,resolveProfile} from './startup.js'
import {Crossing,DAY_SECONDS,STEP,SAVE} from './game.js'
import {HUD,speeds} from './hud.js'
import {Score} from './sound.js'
import {plots,openPlot,sourceId,radial,basins,outside} from './land.js'

let viewModulePromise=null
const loadViewModule=()=>viewModulePromise||(viewModulePromise=import('./view.js'))

const get=key=>{try{return localStorage.getItem(key)}catch{return null}}
const write=(key,text)=>{try{localStorage.setItem(key,text);return true}catch{return false}}
const found=()=>Crossing.found(Math.floor(Math.random()*1e6))
const resume=()=>{
  try{
    const save=JSON.parse(get(SAVE))
    if(save?.schema===1&&Number.isFinite(save.time)&&save.people.length)return new Crossing(save)
  }catch(e){console.warn('Invalid local crossing',e)}
  return found()
}
const inspect=['basin','field','bins','building','person','well','region','clicker']
const pages=['founding','society','basin','field','bins','freight','build','people','research','frontier','fleet','menu','plan','study','well','trade','ledger','memorial','forecast','person','building','region','clicker','jobs','council','resources']
const tabbed=['build','people','well','research','frontier']
const camLost=(p,S)=>p&&!S.people.includes(p)&&!S.clickers.includes(p)&&!S.buildings.some(b=>b.wagon===p)
const parse=x=>/^-?\d+$/.test(x)?Number(x):x
class Game {
  constructor(){
    this.prefs=loadPrefs(SAVE)
    this.page=null;this.stack=[];this.layer=null
    this.place=null;this.confirm=null
    this.speed=0;this.first=true
    this.clean=false;this.review=false;this.lite=this.prefs.quality==='low'
    this.sound=new Score(this.prefs.audio)
    this.acc=0;this.last=0;this.saved=0
    this.inMenu=true;this.loaded=false;this.loopStarted=false
    this.scene=null;this.camera=null;this.hud=null;this.canvas=null;this.c=null
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){if(this.c)this.save();this.sound.ctx?.suspend().catch(()=>{})}
      else {this.last=performance.now();if(this.sound.enabled)this.sound.ctx?.resume().catch(()=>{})}
    })
    window.addEventListener('pagehide',()=>{if(this.c)this.save()})
    window.addEventListener('keydown',e=>{
      if(this.inMenu||!this.loaded)return
      const key=e.key.toLowerCase()
      if(e.target.matches('button')&&key===' ')return
      const mapping={escape:this.clean?'restore':'close',' ':'speed:'+(this.rate()?0:1),'1':'speed:1','2':'speed:2','3':'speed:3',m:'map',b:'build',r:'research',c:'people',f:'fleet',h:'home','+':'in','-':'out'}
      if(mapping[key]){e.preventDefault();this.command(mapping[key])}
    })
  }
  get S(){return this.c?.S}
  modal(){return this.confirm||this.S.incident||(!this.review&&this.S.lost)||this.S.ending||this.S.retired}
  rate(){return this.inMenu||this.c.stopped()||this.place||this.page&&!this.runningSheet||this.confirm?0:this.speed}
  save(){if(!this.c)return;this.saveError=!write(SAVE,this.c.serialize());this.saved=this.S.time}
  applyPrefs(){
    savePrefs(SAVE,this.prefs)
    this.lite=this.prefs.quality==='low'
    if(this.sound.enabled!==this.prefs.audio){
      this.sound.enabled=this.prefs.audio
      if(this.sound.ctx)this.sound.out.gain.setTargetAtTime(this.sound.enabled?.34:0,this.sound.ctx.currentTime,.04)
    }
    if(this.scene)this.scene.setProfile(resolveProfile(this.prefs))
  }
  focus(name,id){
    const cam=this.camera,S=this.S
    let p
    if(name==='bins')name=id===0?'well':'building'
    if(name==='well'){
      cam.focus({x:0,z:1.8},this.camera.portrait>.5?44:31,4.4,-.33,.39)
      return
    }
    if(name==='basin'){
      const d=basins[id],r=S.regions[id]
      if(r.pass===2)cam.focus(d.center,44,1.85,d.a+Math.PI+.33,.71)
      else cam.focus(d.spine[r.pass?8:4],30,1,d.a+.07,.56)
      return
    }
    if(name==='wagon'){
      p=this.c.byId(id)?.wagon
      if(p){
        cam.focus(p,12,1.18,p.face+2.4,.61);cam.tracking=null;cam.follow=p;this.scene.select(p,'clicker')
      }
      return
    }
    if(name==='region')id=sourceId(id)
    if(name==='person'||name==='clicker'){
      p=name==='person'?this.c.person(id):S.clickers[id]
      if(!p)return
      cam.focus(p,name==='person'?7.8:13,1.15,Math.atan2(p.x,p.z)+1.87,.48)
      cam.tracking=null
      cam.follow=p
    }else{
      p=plots[id]
      if(!p)return
      if(name==='field'){
        const face={x:p.x-2.68*Math.sin(p.a),z:p.z-2.68*Math.cos(p.a)}
        cam.focus(face,25,1.7,p.a+Math.PI+.48,.64)
      }else cam.focus(p,name==='region'?28:17,1.4,p.a+Math.PI+.33,name==='region'?.91:.69)
    }
    if(name==='building'||name==='field')cam.chooseBearing(p)
    this.scene.select(p,name)
  }
  tap(hit,x,y){
    if(this.clean||this.modal())return
    const overlay=!this.page&&this.layer&&this.hud.atlas.hit(x,y)
    if(overlay)return this.command(overlay)
    if(this.place?.type==='street'){
      const action=this.hud.atlas.hit(x,y)
      if(action)this.command(action)
      return
    }
    if(this.place){
      if(hit?.kind==='plot')this.command('site:'+hit.id)
      else if(hit)this.hud.toast('That ground is already in use.')
      return
    }
    if(this.page){this.command('close');return}
    if(!hit){this.scene.select(null);this.camera.follow=null;this.hud.refresh();return}
    if(hit.kind==='plot'){
      const p=plots[hit.id]
      if(p.gate||p.far&&!openPlot(this.S,p)&&!this.c.byId(p.id))return this.command((this.S.regions[p.zone].stage>=2?'basin:':'region:')+p.zone)
      if(p.field)return this.command(this.c.byId(p.id)?'field:'+p.id:'region:'+p.zone)
      if(p.source||p.outpost&&this.S.regions[p.zone].stage<2)return this.command('region:'+p.zone)
      if(this.c.byId(hit.id))return this.command('building:'+hit.id)
      this.command('build')
      this.page.plot=hit.id
      this.hud.refresh()
    }else if(hit.kind==='source')this.command('region:'+plots[hit.id].zone)
    else this.command(hit.kind+':'+hit.id)
  }
  open(name,id){
    if(name==='building'&&plots[id]?.field)name='field'
    if(name==='building'&&id===0)name='well'
    if(this.page&&this.page.name!==name&&!tabbed.includes(name))this.stack.push(this.page)
    else if(tabbed.includes(name))this.stack=[]
    this.place=null
    const p={name,inspect:inspect.includes(name)}
    if(tabbed.includes(name)||name==='society')p.tab=id
    else p.id=id
    const area=outside(this.camera.to)?.zone
    if(name==='build'||name==='plan')p.area=this.page?.area??(this.S.regions[area]?.pass>=2?area:null)
    if(name==='plan')p.plot=this.page?.plot
    this.page=p
    this.runningSheet=false
    this.scene.select(null)
    if(p.inspect)this.focus(name,id)
  }
  clear(keep=false){
    this.page=null;this.stack=[];this.place=null;this.runningSheet=false
    if(!keep){this.scene.select(null);this.camera.follow=null}
    if(this.layer)this.camera.map(this.layer)
  }
  command(code){
    const [k,a,b,d]=code.split(':').map(parse)
    const c=this.c,S=c.S,cam=this.camera,scene=this.scene,hud=this.hud
    this.sound.unlock()
    if(this.modal()&&!['deny','resolve','restart','review','retire','continue','reset','removeNow'].includes(k))return
    let issue='',notice='',changed=false
    const order=(result,msg,close=true)=>{
      if(result){issue=result;return}
      changed=true;notice=msg
      if(close)this.clear()
      if(this.first){this.first=false;this.speed=1}
    }
    if(pages.includes(k)){
      if(this.page?.name===k&&a==null)this.clear()
      else {this.open(k,a);if(k==='plan'){this.page.chosen=b;if(plots[b]?.far)this.page.area=plots[b].zone}}
    }else switch(k){
      case 'speed':
        if(this.place){this.clear()}
        if(this.page&&this.page.name==='menu')this.clear()
        this.first=false
        this.speed=a;this.runningSheet=!!a
        break
      case 'close':
        if(!this.page&&this.layer){this.layer=null;cam.home()}
        this.clear();break
      case 'back':{
        this.page=this.stack.pop()||null
        if(this.page?.inspect)this.focus(this.page.name,this.page.id)
        break
      }
      case 'tab':
        this.page={...this.page,tab:a};break
      case 'home':this.layer=null;this.clear();cam.home();break
      case 'mistMap':this.layer='water';this.clear();break
      case 'country':this.layer='trails';this.clear();break
      case 'siteMap':this.layer='sites';this.clear();break
      case 'map':{
        this.layer=this.layer?null:'land'
        this.clear()
        if(!this.layer)cam.home()
        break
      }
      case 'layer':
        this.layer=a;cam.map(a)
        break
      case 'orbit':cam.control();cam.orbit(Math.PI/4,0);break
      case 'in':case 'out':cam.control();cam.zoom(k==='in'?.78:1.29);break
      case 'save':this.save();notice=this.saveError?'Device storage unavailable':'Crossing saved on this device.';break
      case 'reset':this.confirm={name:'reset'};break
      case 'remove':this.confirm={name:'remove',id:a};break
      case 'removeNow':this.confirm=null;order(c.remove(a),'Plot cleared');break
      case 'deny':this.confirm=null;break
      case 'review':this.review=true;this.layer='land';this.clear();break
      case 'restart':{
        this.layer=null;this.c=found()
        this.save()
        this.confirm=null;this.review=false;this.clear();this.first=true;this.speed=0;this.acc=0
        cam.town=this.S;scene.reset(this.S);cam.home();break
      }
      case 'resolve':{
        const incident=S.incident
        order(c.resolve(a),S.log[0]?.text)
        if(!issue){
          this.speed=1
          if(incident==='slip'){
            const lodge=S.buildings.find(b=>b.type==='hunter'&&b.fit)
            if(lodge){
              const p=plots[lodge.id]
              cam.focus(radial(p.a,p.r-4.75),13.8,1.24,p.a+Math.PI+.9,.53)
            }
          }else if(incident==='caravan'&&a===0)this.focus('person',S.people[S.people.length-1].id)
          else if(incident==='exhausted')this.focus('person',S.decisions.at(-1).witness)
          else if(incident==='crossing')this.focus('region',S.decisions.at(-1).zone)
          else cam.home()
        }
        break
      }
      case 'retire':this.clear();this.layer=null;cam.home();S.retired=true;S.ending=false;this.save();break
      case 'continue':S.ending=false;S.retired=false;this.clear();this.speed=1;this.save();break
      case 'audio':
        this.sound.toggle();this.prefs.audio=this.sound.enabled;savePrefs(SAVE,this.prefs);break
      case 'lite':
        this.lite=!this.lite;this.prefs.quality=this.lite?'low':'auto';this.applyPrefs();break
      case 'cycleQuality':{
        const order=['auto','low','medium','high']
        const next=order[(order.indexOf(this.prefs.quality)+1)%order.length]
        this.prefs.quality=next;this.applyPrefs()
        notice='Graphics: '+{auto:'Auto',low:'Battery saver',medium:'Balanced',high:'High'}[next]
        break
      }
      case 'cycleFps':{
        const order=['auto','60','30']
        const next=order[(order.indexOf(this.prefs.fps)+1)%order.length]
        this.prefs.fps=next;this.applyPrefs()
        notice='Frame pacing: '+{auto:'Smart vsync',60:'Smooth (max)',30:'30 FPS cap'}[next]
        break
      }
      case 'title':
        this.save();this.speed=0;this.clear();this.inMenu=true
        this.startup?.showMenu(true)
        return
      case 'clean':this.layer=null;this.clear();this.clean=true;break
      case 'restore':this.clean=false;break
      case 'street':
        this.layer=null;this.clear()
        this.place={type:'street',from:null,to:null};this.plotMap()
        break
      case 'junction':{
        const p=this.place
        if(p?.type!=='street')break
        if(p.from==null||a===p.from){p.from=a;p.to=null}
        else p.to=a
        break
      }
      case 'resetRoad':this.place.from=this.place.to=null;break
      case 'layStreet':
        order(c.street(this.place.from,this.place.to),'Road added to the work queue')
        break
      case 'rim':{
        const p=this.place
        if(p.sector===7){delete p.sector;this.plotMap();break}
        p.sector=(p.sector??-1)+1
        cam.focus(radial((p.sector+.5)*Math.PI/4,81),105,0,0,1.46)
        break
      }
      case 'place':{
        this.layer=null
        const {plot:id,chosen,area}=this.page
        this.clear();this.place={type:a,id,chosen,area}
        if(id!=null)this.choose(id)
        else this.plotMap()
        break
      }
      case 'plots':this.plotMap();break
      case 'site':this.choose(a);break
      case 'confirmSite':{
        const {type,id,chosen}=this.place
        order(c.build(type,id,chosen),'Construction ordered')
        if(!issue)this.focus('building',id)
        break
      }
      case 'upgrade':order(c.upgrade(a),'Retrofit ordered');break
      case 'wellUpgrade':order(c.wellUpgrade(a),'Heartwell upgrade ordered');break
      case 'bypass':order(c.bypass(),'Bypass engaged');break
      case 'repair':order(c.repair(a),'Repair crew dispatched');break
      case 'ironReserve':{
        const b=c.byId(a)
        b.spendReserve=!b.spendReserve
        order('',b.spendReserve?'Reserve released for parts':'14 iron set aside for construction',false)
        break
      }
      case 'forge':{
        const workshop=c.byId(a)
        const issue=c.forging(a,workshop.forgePaused)
        order(issue,workshop.forgePaused?'Parts forging paused':'Automatic forging enabled',false);break
      }
      case 'park':{
        const r=S.clickers[a]
        r.parked=!r.parked
        r.acting=r.moving=r.outOfFuel=false
        r.note=r.parked?'Parked':'Resuming work'
        order('',r.note,false);break
      }
      case 'valve':order(valve(c,a),'Steam connection updated',false);break
      case 'overdrive':S.hw.overdrive=!S.hw.overdrive;order('',S.hw.overdrive?'Overdrive · heavy wear':'Normal pressure',false);break
      case 'slots':order(c.slots(a,c.byId(a).slots+b),'',false);break
      case 'crew':order(adjustCrew(c,a,b),'',false);break
      case 'install':order(c.automate(a),'Installation ordered');break
      case 'motor':{
        const f=c.byId(a)
        f.paused=!f.paused;order('',f.paused?'Motor stopped':'Motor engaged',false);break
      }
      case 'postFrame':order(c.postFrame(a,b==='free'?null:b),b==='free'?'Returning to construction':'Master assigned to '+c.byId(b).name,false);break
      case 'drain':order(drain(c,a),c.byId(a).draining?'Deliveries closed':'Deliveries open',false);break
      case 'destination':{
        const site=c.byId(a),key=recipes[site.type]?.key||operations[site.kind]?.key||types[site.type].resource
        order(setDestination(c,a,b==='auto'?null:b,key),'Delivery route set',false)
        break
      }
      case 'transfer':order(c.transfer(a,b==='free'?null:b),'Assignment changed');break
      case 'flush':order(c.flush(),'Filter screens flushed');break
      case 'scrub':order(c.clean(),'Screen cleaning ordered');break
      case 'watchStreet':{
        const m=S.society.meeting
        if(!m){notice='The gathering has ended';break}
        this.layer=null;this.clear()
        const radius=Math.max(9.8,8.35/(2*cam.cam.aspect*Math.tan(cam.cam.fov*Math.PI/360)))
        cam.focus(m,radius,1.22,m.angle+(m.place?.14:0),m.place?.49:.43)
        if(m.place)cam.chooseBearing(m)
        cam.watching=m
        this.first=false;this.speed=1
        break
      }
      case 'community':
        order(c.community(a),S.society.history[0]?.text,false)
        if(this.page)this.page.seizing=false
        break
      case 'askSeizure':this.page.seizing=true;break
      case 'cancelSeizure':this.page.seizing=false;break
      case 'supper':order(c.supper(),'Supper arranged for 18:00');break
      case 'star':{
        const citizen=c.person(a)
        if(citizen){citizen.star=!citizen.star;changed=true;notice=citizen.star?'Pinned in People':'Unpinned'}
        break
      }
      case 'rest':c.person(a).restUntil=S.time+24;order('','One day of leave');break
      case 'policy':c.policy(a,!S.policy[a]);if(this.page)delete this.page.projection;changed=true;break
      case 'begin':order(c.study(a),'Research started');break
      case 'endStudy':c.stopStudy();order('','Workshops returned to forging');break
      case 'outpost':this.open('build');this.page.plot=a;this.page.area=plots[a].far?plots[a].zone:null;break
      case 'basinPlan':this.open('plan',b);this.page.area=a;break
      case 'basinBuild':this.open('build');this.page.area=a;break
      case 'visit':
        if(S.regions[a].pass!==2)return this.command('basin:'+a)
        this.layer=null;this.clear();cam.basin(a);break
      case 'settle':order(c.settle(a),'New homes assigned',false);break
      case 'lookPass':{
        this.layer=null;this.clear()
        const d=basins[a]
        cam.focus(d.spine[S.regions[a].pass?8:4],43,0,d.a+.06,.74);break
      }
      case 'road':{
        order(c.road(a,b),'Road crew dispatched')
        if(!issue){
          this.layer=null
          const d=basins[a]
          cam.focus(d.spine[b==='cut'?4:8],59,0,d.a,.98)
        }
        break
      }
      case 'wagon':this.layer=null;this.clear();this.focus('wagon',a);if(!this.speed)this.speed=1;this.first=false;break
      case 'voyage':case 'mend':
        order(k==='mend'?c.mend(a,b==='raised'):c.voyage(a,b==='raised'),'Frontier order placed')
        if(!issue&&!this.layer)this.focus('region',a)
        break
      case 'tradeSet':order(c.contract(a),'Contract updated');break
      case 'priority':c.reorder(a);changed=true;break
      case 'cancel':c.cancel(a);changed=true;break
      case 'fit':order(c.fit(a,b,d),'New rig fitted');break
      case 'frame':order(c.queueFrame(),'Assembly started');break
      case 'delegate':order(c.delegate(a),S.council?'All three stewards are in office':a?'Council seat updated':'Orders returned to you',false);break
      case 'follow':case 'watch':
        this.layer=null;this.clear();this.focus(k==='follow'?'person':'clicker',a)
        if(!this.speed)this.speed=1
        this.first=false;break
      case 'locate':{
        this.layer=null;this.clear()
        if(a==='job'){
          const j=S.jobs.find(j=>j.uid===b)
          if(j){
            if(j.kind==='street')cam.focus(jobFront(j),44,1,0,1.05)
            else if(j.kind==='road')cam.focus(jobFront(j),33,1,basins[j.zone].a,.8)
            else if(j.zone!=null)this.focus('region',j.zone)
            else this.focus(j.id?'building':'well',j.id)
          }
        }else this.focus(a,b)
        break
      }
    }
    if(changed&&k!=='star')c.intervene()
    if(changed){this.save();if(scene.revision!==this.S.revision)scene.sync(this.S)}
    if(notice||issue)hud.toast(issue||notice)
    this.sound.fx(issue?'tap':changed?'order':'tap')
    hud.refresh()
    if(changed&&k==='postFrame'&&this.page?.name==='field')document.querySelector('#panel .scroll')?.scrollTo(0,0)
  }
  plotMap(){
    const cam=this.camera
    this.place.id=null;this.scene.select(null)
    if(this.place.area!=null)return cam.basin(this.place.area,true)
    if(this.S.founding){
      const f=this.c.byId(this.place.chosen)||this.place.type==='hunter'&&this.S.fields.find(f=>f.kind==='herd')
      if(f&&plots[f.id].wild){
        const p=plots[f.id]
        return cam.focus(radial(p.a,Math.min(p.r,105)),102,0,0,1.45)
      }
    }
    const radius=this.S.regions.some(r=>r.stage>=2)?50:37
    const half=Math.max(86,Math.min(cam.w*.427,cam.h*.5-156))
    cam.focus({x:0,z:0},Math.min(298,radius*cam.h/(2*half*Math.tan(cam.cam.fov*Math.PI/360))),0,0,1.45)
  }
  choose(id){
    const {c,scene,place,camera}=this
    if(!place||place.type==='street'||c.byId(id)||!openPlot(c.S,plots[id]))return
    place.area=plots[id].far?plots[id].zone:null
    place.id=id
    const target=plots[id],issue=c.canBuild(place.type,id,place.chosen)
    scene.select(target,'plot',!issue,place.type)
    const pair=pairing(c.S,place.type,id,place.chosen)
    if(pair.source&&pair.meters<48){
      const p=plots[pair.source.id]
      const mid={x:(p.x+target.x)*.5,z:(p.z+target.z)*.5}
      const fit=Math.max(44,(pair.meters+17)*camera.h/(Math.max(184,Math.min(camera.w*.84,camera.h-315))*2*Math.tan(camera.cam.fov*Math.PI/360)))
      camera.focus(mid,fit,0,target.a+Math.PI+.27,1.28)
    }else camera.focus(target,place.type==='watertower'?74:34,1,target.a+Math.PI+.27,1.13)
  }
  async launchGame({fresh=false,resumeLive=false,onProgress=null}={}){
    if(resumeLive&&this.loaded){
      this.inMenu=false
      this.last=performance.now()
      this.scene.resize()
      this.hud.refresh()
      return
    }
    onProgress?.(8,'Preparing valley terrain & horizon…')
    this.c=fresh?found():resume()
    if(fresh)this.save()
    this.page=null;this.stack=[];this.layer=null
    this.place=null;this.confirm=null
    this.speed=0;this.acc=0;this.first=this.c.S.time===6.25
    this.clean=false;this.review=false;this.saved=this.c.S.time
    if(!this.scene){
      onProgress?.(12,'Loading 3D engine & valley terrain…')
      const {View}=await loadViewModule()
      this.scene=new View(document.getElementById('world'),(hit,x,y)=>this.tap(hit,x,y),resolveProfile(this.prefs))
      if(import.meta.env.DEV||location.hostname==='valley.local')window.valley=this
      this.camera=this.scene.camera
      this.canvas=this.scene.canvas
      this.hud=new HUD(this)
      this.camera.town=this.S
      this.camera.home();this.camera.now={...this.camera.to}
      this.camera.manual=()=>{if(!this.page&&!this.place){this.scene.select(null);this.hud.reevaluate=true}}
      this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.save();this.speed=0;this.hud.toast('Graphics interrupted. Restoring the crossing…')})
      this.canvas.addEventListener('webglcontextrestored',()=>location.reload())
      onProgress?.(22,'Firing the Heartwell turbines…')
      await this.scene.load(this.S,onProgress)
    }else{
      onProgress?.(55,'Resetting valley settlement…')
      this.camera.town=this.S
      this.scene.reset(this.S)
      this.camera.home();this.camera.now={...this.camera.to}
      await Promise.all([...this.scene.models.values()])
      onProgress?.(100,'Crossing ready')
    }
    this.loaded=true
    this.inMenu=false
    this.hud.refresh()
    this.last=performance.now()
    this.scene.render(this.S,0,0,true)
    this.hud.project()
    this.startLoop()
  }
  startLoop(){
    if(this.loopStarted)return
    this.loopStarted=true
    const frame=t=>{
      if(document.hidden||this.inMenu){this.last=t;requestAnimationFrame(frame);return}
      const idle=!this.rate()&&!this.camera.moving&&!this.camera.follow&&!this.hud.reevaluate
      const cap30=this.prefs.fps==='30'||(this.prefs.fps==='auto'&&(this.lite||idle))
      if(cap30&&t-this.last<31){requestAnimationFrame(frame);return}
      const dt=Math.max(0,Math.min(.35,(t-(this.last||t))*.001))
      this.last=t
      this.scene.adjustResolution(dt)
      const S=this.S,news=S.news
      this.acc+=dt*speeds[this.rate()]*24/DAY_SECONDS
      let dirty=false
      while(this.acc>=STEP&&!this.c.stopped()){
        this.scene.beforeStep(S)
        this.c.step();this.acc-=STEP;dirty=true
      }
      if(dirty){
        if(camLost(this.camera.follow,S))this.clear()
        if(this.c.stopped()){this.acc=0;this.layer=null;this.clear();this.clean=false;if(S.ending)this.camera.home()}
        if(news!==S.news){
          const item=S.log[0]
          if(!this.modal())this.hud.toast(item.text)
          this.sound.fx(item.tone)
        }
        if(this.c.stopped()||S.time-this.saved>=3||news!==S.news)this.save()
        if(!this.hud.touched||this.modal())this.hud.refresh()
      }
      this.sound.update(S)
      this.camera.offset=this.page?.inspect&&!this.modal()
      this.scene.render(S,dt,this.acc/STEP,!this.rate()&&!this.camera.moving)
      this.hud.project()
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }
}
async function start(){
  const app=new Game()
  const autoEnter=location.hostname==='valley.local'&&!location.search.includes('menu=1')
  const startup=app.startup=new StartupFlow({
    saveKey:SAVE,
    prefs:app.prefs,
    onStart:opts=>app.launchGame(opts),
    onPrefsChange:()=>app.applyPrefs(),
    onSoundFx:k=>app.sound.fx(k),
    onUnlockAudio:()=>app.sound.unlock()
  })
  if(autoEnter){
    await app.launchGame({fresh:false})
    const boot=document.getElementById('boot')
    if(boot){boot.style.opacity='0';boot.remove()}
    return
  }
  await startup.beginBoot()
  // Warm the 3D engine chunk quietly while the player views the Main Menu.
  ;(window.requestIdleCallback||(fn=>setTimeout(fn,450)))(()=>{loadViewModule().catch(()=>{})})
}
start().catch(e=>{
  console.error(e)
  const sub=document.querySelector('#boot .b-sub')||document.querySelector('#boot div')
  if(sub)sub.textContent='Could not load the crossing. Check your connection and WebGL 2, then reload.'
})
