import {recipes,processingPlan,processLabel} from './facilities.js'
import {streetReport} from './societySheets.js'
import {pairing} from './siting.js'
import {operations,remaining,lineStaffed} from './fields.js'
import {Atlas,legend} from './atlas.js'
import {stormIn} from './weather.js'
import {goods,names} from './book.js'
import {basins,terrain,plots,openPlot,sourceId,regions} from './land.js'
import {icon,portrait,time,btn,tile,signed,fmt,kicker,header,stats,action,actions} from './widgets.js'
import {outlook,net} from './adviser.js'
import {sheet,dialog,placement} from './sheets.js'

const el=id=>document.getElementById(id)
const put=(id,html)=>{
  const box=el(id)
  if(box._last!==html){box.innerHTML=html;box._last=html}
}
const modes=[['build','Build'],['people','People'],['well','Heartwell'],['research','Research'],['frontier','Frontier']]
export const speeds=[0,1,3,8]
export class HUD{
  constructor(app){
    this.app=app
    this.root=el('hud')
    this.root.innerHTML=`
      <canvas id="mapInk" hidden></canvas><div id="markers"></div><div id="layers" class="plate" hidden></div>
      <div id="head">
        <button id="brand" class="plate" data-act="council" title="Valley charter"><span class="flag">${icon('banner')}</span>
          <span><b>ALMOND VALLEY</b><small id="calendar"></small></span>
        </button>
        <div id="stocks" class="plate"></div>
        <div id="time" class="plate"><span id="hour"></span>${['pause','play','fast','faster'].map((k,i)=>btn('speed:'+i,icon(k),'',i?'Speed ×'+speeds[i]:'Pause')).join('')}</div>
        ${tile('menu','menu','Menu')}
      </div>
      <button class="plate" id="weather" data-act="forecast"></button>
      <div id="tools">
       <button data-act="fleet" class="tile" aria-label="Clicker fleet">${icon('fleet')}<em id="fleetCount"></em></button>
       ${tile('map','map','Overhead map')}${tile('orbit','spin','Orbit right')}${tile('home','focus','Heartwell view')}
       ${tile('in','plus','Zoom in','zoom')}${tile('out','minus','Zoom out','zoom')}
      </div>
      <div id="dispatch"></div>
      <nav id="controls" class="plate">${modes.map(([key,label])=>btn(key,(key==='well'?'<span class="badge">'+icon(key)+'<small id="torque"></small></span>':icon(key))+'<span>'+label+'</span>','command')).join('')}</nav>
      <aside id="panel" hidden></aside>
      <aside id="placement" hidden></aside>
      <div id="veil" hidden><div id="dialog" role="dialog" aria-modal="true"></div></div>
      <div id="snack" hidden role="status"></div>
      ${tile('restore','hide','Restore controls')}
    `
    this.root.querySelector('[data-act="restore"]').id='restore'
    el('restore').hidden=true
    this.root.addEventListener('click',e=>{
      const btn=e.target.closest('[data-act]')
      if(btn){this.app.command(btn.dataset.act);e.stopPropagation()}
    })
    // Keep a touched control attached until its click arrives, even at 8×.
    this.root.addEventListener('pointerdown',()=>{this.touched=true})
    for(const name of ['pointercancel','pointerup'])window.addEventListener(name,()=>{this.touched=false})
    this.pins=[]
    this.atlas=new Atlas(el('mapInk'))
  }
  toast(text){
    clearTimeout(this.timeout)
    el('snack').textContent=text
    el('snack').hidden=false
    this.timeout=setTimeout(()=>el('snack').hidden=true,3300)
  }
  refresh(){
    const app=this.app,c=app.c,S=c.S,p=app.page
    const index=app.rate()
    const modal=!!app.modal()
    this.root.classList.toggle('clean',app.clean&&!modal)
    this.root.classList.toggle('independent',!!(S.ending||S.retired)&&!app.confirm)
    el('restore').hidden=!app.clean
    put('hour',time(S.hour))
    Array.from(el('time').querySelectorAll('button')).forEach((b,i)=>{
      b.classList.toggle('lit',i===index)
      b.setAttribute('aria-pressed',i===index)
    })
    put('calendar','Day '+S.day+' &nbsp;·&nbsp; '+S.season)
    put('stocks',names.concat('people').map(key=>{
      const pop=key==='people'
      let n=pop?S.people.length:fmt(S.res[key])
      const trend=net(S,key)
      let label=pop?fmt(S.trust)+'%':signed(trend)
      const status=pop?(S.trust<40?'bad':'gold'):trend>0.5?'good':trend<-.5?'bad':''
      return btn(pop?'people':'resources:'+key,icon(key)+'<span><em class="stockName">'+(pop?'People':goods[key])+'</em>'+n+'<small class="'+status+'">'+label+'</small></span>','stock',pop?'People and trust':goods[key]+' and daily change')
    }).join(''))
    const until=Math.ceil((20-c.doy()+48)%48),hot=S.season==='Double Noon',dustIn=stormIn(S)
    put('weather','<span class="narrowClock">'+time(S.hour)+' &nbsp;·</span>'+icon(S.dust>.08||dustIn<=24?'dust':'sun')+'<strong class="'+(S.temp>39?'hot':'')+'">'+Math.round(S.temp)+'°C</strong>'+
      (S.dust>.08?(S.hw.shuttered?'Shutters closed':'Dust storm'):dustIn<=24?'Dust in '+dustIn+'h':hot?'Double Noon · '+Math.ceil(30-c.doy())+'d left':'Double Noon in '+until+'d'))
    put('fleetCount',String(S.clickers.length))
    const power=S.power
    put('torque',power.used+'/'+power.cap+' <b class="'+(power.gridOk?'gold':'bad')+'">⚡</b>')
    el('torque').classList.toggle('bad',power.demand>power.cap)
    el('torque').closest('button').setAttribute('aria-label','Heartwell. Steam '+power.used+' of '+power.cap+'. Grid '+power.gridUsed+' of '+power.gridCap)
    const tracked=!p&&app.camera.follow
    const o=tracked?(tracked.home!=null?
      {act:'bins:'+tracked.home,key:'case',title:'Wagon · Store '+tracked.home,note:tracked.note,label:fmt(tracked.shipped)+' delivered'}:tracked.name?
      {act:'person:'+tracked.id,face:tracked.modelIndex,title:tracked.name,note:tracked.observedNote,
       label:fmt(tracked.health)+'% health · '+fmt(tracked.fatigue||0)+'% fatigue'}:
      {act:'clicker:'+tracked.id,key:'fleet',title:'Clicker '+(tracked.id+1),note:tracked.note,label:fmt(tracked.cond)+'% condition'}):outlook(c)
    const report=!tracked&&!o.danger&&streetReport(c)
    this.dispatch(report||o,S)
    this.panels(p,app,modal)
  }
  dispatch(o,S){
    put('dispatch',btn(o.act,(o.face!=null&&S.people.some(p=>p.modelIndex===o.face)?portrait(o.face):icon(o.key))+
      '<span>'+kicker(o.label||(o.danger?'Urgent · '+(o.act==='well'?'Heartwell':'Outpost'):S.jobs.length?'Work orders':'Valley journal'))+
      '<b>'+o.title+'</b><span class="note">'+o.note+'</span></span>'+icon('next'),'plate '+(o.danger?'urgent':'')))
  }
  panels(p,app,modal){
    el('controls').querySelectorAll('button').forEach(b=>b.classList.toggle('current',p?.name===b.dataset.act))
    el('panel').hidden=!p||modal
    this.root.classList.toggle('reading',!!p)
    this.root.classList.toggle('placing',!!app.place)
    el('placement').hidden=!app.place||modal
    el('veil').hidden=!modal
    if(p&&!modal){
      el('panel').classList.toggle('inspect',!!p.inspect)
      this.writePanel('panel',sheet(app),p)
    }
    if(app.place&&!modal)put('placement',placement(app))
    if(modal)this.writePanel('dialog',dialog(app),app.modal())
    el('layers').hidden=!app.layer||!!p||!!app.place||modal
    if(!el('layers').hidden){
      if(!this.root.classList.contains('surveying'))el('snack').hidden=true
      put('layers',legend(app))
    }
    this.root.classList.toggle('surveying',!el('layers').hidden)
    this.markers()
  }
  writePanel(id,html,key){
    const box=el(id)
    const scroll=box.querySelector('.scroll')
    const top=box._key===key?scroll?.scrollTop||0:0
    box._key=key
    put(id,html)
    const n=box.querySelector('.scroll')
    if(n&&n.scrollTop!==top)n.scrollTop=top
  }
  markers(){
    const {c,place,page}=this.app,S=c.S
    const pins=[]
    const add=(tag,p,y,act,ico,label='',kind='')=>pins.push({tag,p,y,act,ico,label,kind})
    const sites=(labels=true)=>{
      for(const f of S.fields){
        const op=operations[f.kind],left=remaining(S,f)
        add('resource'+f.id,plots[f.id],4.9,'field:'+f.id,op.key,labels?op.name+' · '+fmt(left):'',left?'deposit':'empty')
      }
    }
    if(place){
      if(place.type!=='street')for(const p of plots){
        if(!openPlot(S,p)||c.byId(p.id)||(place.area!=null?(!p.far||p.zone!==place.area):p.far))continue
        const issue=pairing(S,place.type,p.id,place.chosen).issue||place.type==='generator'&&!p.far
        if(place.id!==p.id)add(p.id,p,.68,'site:'+p.id,issue?'close':'plus','',issue?'unsuited':'build')
      }
    }else if(!page&&this.app.layer){
      const water=this.app.layer==='water'
      if(this.app.layer==='trails'){
        add('centre',plots[0],0,'home','well','Heartwell','source')
        for(const d of basins){
          const i=d.zone,r=S.regions[i]
          add('basin'+i,d.center,1,(r.stage>=2?'basin:':'region:')+i,r.pass>=2?'home':'frontier',
            r.stage?terrain[i].name:regions[i].name,r.integrity<=0?'danger':r.pass>=2?'source':'deposit')
        }
      }
      if(this.app.layer==='sites'){
        sites()
        const pinsByReason={'Bay full':'case','No input':'wood','No crew':'people','No torque':'wrench','No grid':'rail','No water':'water','No fuel':'coal'}
        for(const b of S.buildings){
          const p=plots[b.id],r=p.far&&S.regions[p.zone]
          const recipe=b.id&&b.progress==null&&recipes[b.type]
          const reason=recipe?processingPlan(c,b).reason:b.reason
          const ico=reason==='No input'&&recipe?recipe.key:pinsByReason[reason]||(reason?'alert':'')
          if(!ico||b.progress!=null)continue
          let fix='building:'+b.id
          if(reason==='No torque'||reason==='No grid')fix=r?'basin:'+p.zone:'well:Supply'
          if(reason==='No input'){
            const src=S.fields.find(f=>f.kind===recipe?.raw)
            if(src)fix='field:'+src.id
            else if(b.type==='kitchen'||b.type==='market')fix='plan:farm'
          }
          add('fault'+b.id,p,6.4,fix,ico,recipe?processLabel(c,b):reason,'work')
        }
      }
      if(water||this.app.layer==='land'){
        for(const [i,r] of S.regions.entries()){
          const id=sourceId(i),j=S.jobs.find(j=>j.id===id),b=c.byId(id)
          const fault=r.stage>=2&&(r.integrity<40||r.stage===3&&!lineStaffed(c,b))
          const label=j?fmt(100*j.done/j.work)+'%':
            r.stage===3&&water?(r.integrity<=0?'Cut':(b?.delivery||0).toFixed(1)+' / day'):regions[i].name
          add('district'+i,plots[id],2,'region:'+i,j?'build':r.stage?'water':'frontier',label,fault?'danger':'source')
        }
        if(water)add('plant',plots[0],2,'well','water',fmt(S.res.water)+' / '+c.cap('water'),'source')
        else for(const j of S.jobs)if(j.zone==null)add('site'+j.uid,plots[j.id],2,'jobs','build',fmt(j.done/j.work*100)+'%','work')
      }
    }else if(!page&&!(this.app.camera.watching&&this.app.camera.watching===S.society.meeting)){
      const camera=this.app.camera
      if(!camera.preset&&!camera.follow&&camera.now.r>23){
        sites(false)
        for(const d of basins){
          const r=S.regions[d.zone]
          if(r.pass===2)add('basin'+d.zone,d.center,5.4,'basin:'+d.zone,'home',terrain[d.zone].name,'source')
          else if(r.stage>=2&&!S.jobs.some(j=>j.zone===d.zone&&j.kind==='road'))add('pass'+d.zone,d.spine[r.pass?8:4],5.3,'basin:'+d.zone,'frontier',terrain[d.zone].pass,'source')
        }
      }
      const meeting=S.society.meeting
      if(meeting&&!camera.follow&&camera.now.r>21)
        add('meeting'+meeting.start,meeting,3.8,'society','bell',meeting.name,'community')
      const repair=S.jobs.find(j=>j.kind==='repair'&&j.id===0)
      if(S.hw.broken.turA&&!repair)add('west',{x:-5.5,z:2.5},7.6,'well','wrench','','danger')
      if(S.hw.broken.turB&&!repair)add('east',{x:5.5,z:2.5},7.6,'well','wrench','','danger')
      for(const j of S.jobs)add(j.uid,j.id===0?{x:j.part==='turB'?5:-5,z:3}:plots[j.id],j.id===0?7.8:5.9,'jobs','build',Math.floor(j.done/j.work*100)+'%','work')
      if(S.tech.survey&&this.app.camera.preset!=='home'&&!this.app.camera.follow)for(const [i,r] of S.regions.entries()){
        const id=sourceId(i)
        if(!S.jobs.some(j=>j.id===id)&&r.stage<3)add('s'+i,plots[id],5.8,'region:'+i,r.stage?'water':'frontier',regions[i].name,'source')
      }
      for(const b of S.buildings)if(b.progress==null&&b.fit<b.slots&&b.id)add('short'+b.id,plots[b.id],6.2,'building:'+b.id,'people','','work')
    }
    const key=pins.map(p=>p.tag+'/'+p.act+'/'+p.ico+'/'+p.label+'/'+p.kind).join(',')
    if(key===this.pinKey)return
    this.pinKey=key
    this.pins=pins
    put('markers',pins.map(p=>btn(p.act,'<span class="pin">'+icon(p.ico)+'</span>'+(p.label?'<span class="label">'+p.label+'</span>':''),'marker '+p.kind,p.kind==='build'||p.kind==='unsuited'?'Choose plot '+p.tag:p.label||'Inspect '+p.tag)).join(''))
    this.pins.forEach((p,i)=>p.dom=el('markers').children[i])
  }
  project(){
    if(this.reevaluate){this.reevaluate=false;this.refresh()}
    const camera=this.app.scene.camera
    this.atlas.draw(this.app)
    const minY=camera.h<=610&&camera.w>camera.h?55:camera.w<891?106:74
    const maxY=camera.h-(this.app.place?145:camera.h<=610?61:90)
    for(const p of this.pins){
      const pt=camera.project(p.p,p.y)
      const visible=pt.visible&&pt.y>minY&&pt.y<maxY
      const hidden=!visible
      if(p._h!==hidden){p.dom.hidden=hidden;p._h=hidden}
      if(!visible)continue
      const tx=Math.round(pt.x-21),ty=Math.round(pt.y-21)
      if(p._x!==tx||p._y!==ty){
        p._x=tx;p._y=ty
        p.dom.style.transform='translate3d('+tx+'px,'+ty+'px,0)'
      }
      if(p.label){
        const edge=Math.round(Math.max(0,47-pt.x)-Math.max(0,47+pt.x-camera.w))
        if(p._e!==edge){
          p._e=edge
          p.dom.lastElementChild.style.transform='translateX('+edge+'px)'
        }
      }
    }
  }
}
