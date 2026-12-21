import {receiver,recipes} from './facilities.js'
import {supply,cooling,pairing,sourceOptions,linked,served} from './siting.js'
import {reach,haulTo,operations,lineStaffed} from './fields.js'
import {junction,junctions,streetPlan,streetEdges,edgeKey,basins,plots,sourceId,radial,TAU,route,door,dock} from './land.js'
import {btn,icon,fmt,pc} from './widgets.js'
import {shelterBeds} from './people.js'

const brass='#ffc267',aqua='#76f0ff',red='#ff886a',mint='#9beebb',dim='#efcc97'
const layers=[['land','Valley','map'],['sites','Sites','metal'],['trails','Roads','frontier'],['water','Water','water'],['people','People','people'],['works','Work','build']]
export function legend(app) {
  const S=app.S
  const ramp=layers.map(([key,name,i])=>btn('layer:'+key,icon(i)+name,'tab'+(app.layer===key?' active':''))).join('')
  const injured=S.people.filter(p=>!p.sick&&p.fatigue>=50).length
  const busy=S.clickers.filter(c=>c.moving||c.acting&&!c.broken).length
  const lines=S.regions.filter(r=>r.stage===3&&r.integrity>0).length
  const note={
    land:['frontier',S.regions.filter(r=>r.stage>=2).length+' / 4 crossings · Tap a district to explore'],
    trails:['frontier:Trails',S.regions.filter(r=>r.pass>=2).length+' / 4 passes open · Tap a basin'],
    sites:['frontier',S.spare+' builders · Tap a deposit to set shifts'],
    water:['well','Aquifer '+pc(S.hw.aq/S.hw.size)+' · '+lines+' lines · '+fmt(S.hw.edge||0)+' spring water / day'],
    people:['people',S.unhoused+' outside · <b style="color:'+red+'">'+S.sick+' sick</b> · <b style="color:'+brass+'">'+injured+' tired</b> · Mist in blue'],
    works:['people:Shifts',S.unfilled+' vacant · '+S.spare+' builders · '+busy+' / '+S.clickers.length+' Clickers busy']
  }[app.layer]
  return '<div class="tabs">'+ramp+'</div>'+btn(note[0],'<span>'+note[1]+'</span>'+icon('next'),'atlasNote')
}

// A camera-registered ink layer. The simulation owns all routes, occupancy,
// staffing and flows. The atlas only projects that data and resolves touches.
export class Atlas {
  constructor(canvas){
    this.canvas=canvas
    this.g=canvas.getContext('2d')
    this.hits=[]
  }
  hit(x,y){
    let closest=Infinity,action=null
    for(const target of this.hits){
      const d=Math.hypot(target.x-x,target.y-y)
      if(d<target.r&&d<closest){closest=d;action=target.action}
    }
    return action
  }
  draw(app){
    const {camera,S,layer,c,place,page}=app
    const focus=['field','building','bins'].includes(page?.name)?c.byId(page.id):null
    const inspect=focus&&(focus.kind||focus.bins||recipes[focus.type]||['hunter','farm','workshop'].includes(focus.type))
    const mode=app.modal()||app.clean?null:inspect?'inspect':page?null:place?'plan':layer
    const canvas=this.canvas,g=this.g,w=camera.w,h=camera.h
    if(!mode){
      canvas.hidden=true;this.hits=[];this.key=null
      return
    }
    const key=[mode,focus?.id,focus?.store,S.time,S.revision,place?.from,place?.to,place?.id,place?.type,place?.chosen,w,h,...Object.values(camera.now).map(v=>v.toFixed(4)),camera.shift.toFixed(3)].join('/')
    if(this.key===key)return
    this.key=key
    canvas.hidden=false
    const ratio=Math.min(2,devicePixelRatio)
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
      g.setTransform(ratio,0,0,ratio,0,0)
    }
    g.clearRect(0,0,w,h)
    this.hits=[]
    g.lineCap=g.lineJoin='round'
    const xy=(p,y=.25)=>camera.project(p,y)
    const poly=(points,color,size=2,dash=[],fill=null)=>{
      g.beginPath()
      for(let i=0;i<points.length;i++){
        const pt=xy(points[i]);if(!i)g.moveTo(pt.x,pt.y);else g.lineTo(pt.x,pt.y)
      }
      if(fill){g.closePath();g.fillStyle=fill;g.fill()}
      g.lineDashOffset=dash.length?-S.time*8:0;g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=size;g.stroke();g.setLineDash([])
    }
    const zone=(p,r,color,fill)=>{
      const points=[]
      for(let i=0;i<=48;i++){
        const {x,z}=radial(i*TAU/48,r)
        points.push({x:x+p.x,z:z+p.z})
      }
      poly(points,color,1.3,[],fill)
    }
    const disk=(p,r,ink,edge,width=1.4)=>{
      g.beginPath();g.arc(p.x,p.y,r,0,TAU)
      g.fillStyle=ink;g.fill()
      if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke()}
    }
    const dot=Math.min(15,Math.max(10,1.33*h/(Math.tan(camera.cam.fov*Math.PI/360)*camera.now.r)))
    const tag=(p,text,color,action,r=dot)=>{
      const q=xy(p,1.4)
      if(!q.visible)return
      disk(q,r+2,'#130f0dd5','#040508c7',2)
      disk(q,r,'#211919f2',color,1.8)
      g.fillStyle=color
      g.font='600 '+(text.length>3?12:14)+'px "Barlow Condensed",sans-serif'
      g.textBaseline='middle';g.textAlign='center'
      g.fillText(text,q.x,q.y+.3,2*r-3)
      this.hits.push({...q,r:Math.max(18,r+4),action})
    }
    if(mode==='plan'&&place.type==='street'){
      const plan=streetPlan(S,place.from,place.to)
      const pending=new Set(S.jobs.flatMap(j=>j.edges||[]))
      for(const [a,b] of streetEdges){
        const key=edgeKey(a,b),built=S.streets[key]||a<48&&b<48
        const line=[junction(a),junction(b)]
        if(built)poly(line,brass,3)
        else if(pending.has(key))poly(line,aqua,3,[4,3])
        else poly(line,'#fff1c267',1.25,[3,3])
      }
      if(plan){
        const trail=plan.way.map(junction)
        poly(trail,'#130b09aa',7);poly(trail,plan.issue?red:mint,4)
      }
      for(const id of junctions){
        const p=junction(id),q=xy(p)
        if(!q.visible)continue
        const selected=id===place.from||id===place.to
        if(!selected&&id>=48&&id<96&&id%2&&Math.hypot(q.x-xy(junction(id-1)).x,q.y-xy(junction(id-1)).y)<10)continue
        disk(q,selected?10:4.5,selected?mint:'#ffda95','#241911',1.8)
        if(selected){
          g.fillStyle='#171612';g.font='bold 14px sans-serif'
          g.textBaseline='middle';g.textAlign='center'
          g.fillText(id===place.from?'A':'B',q.x,q.y)
        }
        this.hits.push({...q,r:17,action:'junction:'+id})
      }
      return
    }
    if(mode==='plan'){
      const mist=place.type==='shade',tower=place.type==='watertower'
      if(linked(place.type)){
        for(const b of sourceOptions(S,place.type,place.chosen)){
          const center=plots[b.id]
          if(!camera.inView(center,36))continue
          const color=mist?aqua:brass
          zone(center,mist?supply:reach,color,mist?'#4ecce12b':'#e79e2b26')
          tag(center,mist?'T':operations[b.kind].name,color,null,19)
        }
      }else if(!tower)for(const b of c.arbors)if(camera.inView(plots[b.id],cooling))zone(plots[b.id],cooling,aqua,'#4ecce12b')
      if(place.id!=null){
        const p=plots[place.id],pair=pairing(S,place.type,p.id,place.chosen)
        if(tower)zone(p,supply,aqua,'#4ecce12b')
        if(mist){
          zone(p,cooling,pair.issue?red:mint,pair.issue?'#f3644322':'#5cec9c30')
          for(const b of served(S,p.id))disk(xy(plots[b.id],3.6),4,pair.issue?red:mint,'#191213',2)
        }
        if(pair.source&&pair.meters<60){
          const from=plots[pair.source.id]
          poly([p,from],'#281b18c4',6)
          poly([p,from],pair.issue?red:mist?aqua:brass,3,[5,4])
          tag(from,mist?'T':operations[pair.source.kind].name,mist?aqua:brass,null,19)
        }
        const corners=[[-3.9,-4],[3.9,-4],[3.9,4],[-3.9,4]].map(([x,z])=>({
          x:p.x+x*Math.cos(p.a)+z*Math.sin(p.a),z:p.z-x*Math.sin(p.a)+z*Math.cos(p.a)
        }))
        const valid=!c.canBuild(place.type,p.id,place.chosen)
        poly(corners,valid?mint:red,2.2,[],valid?'#3aba7826':'#f6664726')
        const road=door(p.id)
        poly([road,door(p.id,0,2)],brass,3,[3,4])
      }
      return
    }
    if(!inspect){
      g.fillStyle=mode==='land'?'#22141720':'#100d18'+(S.hour<6||S.hour>19?'26':'74')
      g.fillRect(0,0,w,h)
    }
    if(S.founding&&['trails','land','sites','works'].includes(mode)){
      for(const key of Object.keys(S.streets)){
        const pts=key.split('-').map(junction)
        poly(pts,'#1c140de0',4);poly(pts,brass,2)
      }
      for(const j of S.jobs)if(j.kind==='street')poly(j.way.map(junction),aqua,2,[4,4])
    }
    if(mode==='trails'){
      // Nationwide view uses the very same camera and road survey, with
      // a heavy ink outline so traffic remains readable at phone scale.
      zone(plots[0],53,brass,'#ecb55725')
      for(const d of basins){
        const r=S.regions[d.zone],path=[plots[0],...d.spine,d.center]
        const color=r.integrity<=0?red:r.pass===2?mint:r.stage>=2?brass:dim
        poly(path,'#180d0ca4',6)
        poly(path,dim,1.5,[3,5])
        if(r.stage>=2)poly(path.slice(0,r.pass>=2?path.length:r.pass?10:2),color,r.paved?4:2.7)
        zone(d.center,35,color,r.pass>=2?'#66db952e':'#35201b58')
        for(const b of c.relays)if(plots[b.id].zone===d.zone)disk(xy(b.wagon),5,b.wagon.pack?mint:brass,'#241c18',2)
      }
      return
    }
    if(mode==='water'||mode==='land'){
      S.regions.forEach((r,i)=>{
        const id=sourceId(i),p=plots[id],b=c.byId(id)
        const link=mode==='land'?r.stage>=2:r.stage===3
        const color=!link?dim:r.integrity<40?red:mode==='land'?brass:lineStaffed(c,b)?aqua:brass
        const road=[radial(p.a,13.5),radial(p.a,51)]
        poly(road,'#181314b8',link?8:4)
        poly(road,color,link?3.2:1.6,link?[]:[4,6])
        if(mode==='water'&&link&&b?.delivery>.1){
          for(let j=0;j<3;j++)disk(xy(radial(p.a,15+((j+S.time*-.5+3)%3+3)%3*11.4)),3.3,'#fff',aqua)
        }
      })
      if(mode==='water'){
        zone(plots[0],13,aqua,'#49cde12b')
        for(const b of S.buildings)if(b.type==='watertower'&&b.progress==null){
          zone(plots[b.id],supply,aqua,'#4ecce11c')
          tag(plots[b.id],'T',aqua,'building:'+b.id,12)
        }
        for(const b of S.buildings)if(b.type==='shade'){
          const color=c.arbors.includes(b)?mint:red
          if(b.tower!=null)poly([plots[b.id],plots[b.tower]],color,2.5,[4,4])
          zone(plots[b.id],cooling,color,'#5be1be15')
          tag(plots[b.id],'M',color,'building:'+b.id,12)
        }
      }
    }
    if(mode==='sites'||inspect){
      const connected=new Set()
      const freight=(from,to,color)=>{
        if(!to||inspect&&from!==focus&&to!==focus)return
        if(color===brass)connected.add(from.id)
        const start=door(from.id),end=door(to.id)
        const path=[dock(from,true),start,...route(start,end,0,S),dock(to)]
        poly(path,'#110e11a8',5);poly(path,color,2,[5,4])
        if(inspect){
          const a=xy(path.at(-1)),b=xy(path.at(-2))
          disk(a,5,color,'#271812',2)
          const dir=Math.atan2(a.y-b.y,a.x-b.x)
          g.beginPath()
          for(const d of [-.6,.6]){
            g.moveTo(a.x,a.y);g.lineTo(a.x-12*Math.cos(dir+d),a.y-12*Math.sin(dir+d))
          }
          g.strokeStyle=color;g.lineWidth=3;g.stroke()
        }
      }
      for(const f of S.fields)freight(f,f.kind==='herd'?S.buildings.find(b=>b.fieldId===f.id):receiver(c,f.id,f.kind),brass)
      for(const b of S.buildings){
        if(b.type==='farm'&&b.progress==null)freight(b,receiver(c,b.id,'crops'),brass)
        const key=recipes[b.type]?.key||(b.type==='hunter'?'food':b.type==='workshop'?'parts':null)
        if(!key||!b.id||b.progress!=null)continue
        freight(b,c.byId(haulTo(c,b,key)),mint)
      }
      for(const b of c.relays)if(!inspect||b===focus||b.wagon.drop===focus.id){
        const w=b.wagon
        if(w.path.length)poly([w,...w.path],w.pack?.raw?brass:mint,2.5,[4,3])
        tag(w,'W',brass,'wagon:'+b.id,12)
      }
      if(!inspect)for(const store of [...c.stores,...c.relays])tag(plots[store.id],store.id?'S'+store.id:'H',mint,'bins:'+store.id,Math.max(dot,13))
      for(const a of [...S.people,...S.clickers])if(a.pack){
        if(inspect&&![a.pack.site,a.pack.to,a.pack.lodge,a.pack.tank,a.drop].includes(focus.id)&&
           a.task!=='unload'+focus.id&&!connected.has(a.pack.site))continue
        const q=xy(a,1)
        const ink=a.pack.raw||a.pack.game?brass:mint
        if(inspect&&a.path?.length)poly([a,...a.path],ink,2.5,[4,3])
        disk(q,a.rig?6:4,ink,'#271812')
        this.hits.push({...q,r:14,action:(a.rig?'clicker:':'person:')+a.id})
      }
    }
    if(mode==='people'||mode==='works'){
      if(mode==='people')for(const b of c.arbors)zone(plots[b.id],17,aqua,'#4bdbff32')
      for(const a of [...S.people,...S.clickers]){
        if(!a.path?.length)continue
        if(mode==='works'&&!(a.task||a.load||a.pack||a.dig||a.rig))continue
        poly([a,...a.path],a.rig?'#ffc473ed':a.sick?red:a.pack||a.load?'#72efeec9':'#f9e5bc66',a.rig?2.7:1.25,[3,4])
      }
      for(const b of S.buildings){
        const p=plots[b.id]
        if(mode==='people'){
          const beds=shelterBeds(b)
          if(beds)tag(p,b.occupants+'/'+beds,b.occupants>=beds?dim:mint,'building:'+b.id)
          else if(b.type==='medical')tag(p,'+',b.fit?mint:red,'building:'+b.id)
        }else if(b.progress!=null)tag(p,pc(b.progress),brass,'jobs')
        else if(b.slots>0||b.assigned>0)tag(p,b.fit+'/'+b.slots,b.fit<b.slots?red:mint,'building:'+b.id)
      }
      if(mode==='people')for(const p of S.people){
        const q=xy(p,1)
        if(!q.visible)continue
        const color=p.sick?red:p.fatigue>=50?brass:p.homeId==null?dim:mint
        disk(q,p.star?6.8:p.sick?5.6:3.8,color,p.star?'#fff':'#160d0e',1.5)
        this.hits.push({...q,r:17,action:'person:'+p.id})
      }
      if(mode==='works')for(const rig of S.clickers){
        tag(rig,'C'+(rig.id+1),rig.broken?red:brass,'clicker:'+rig.id,Math.min(dot,13))
      }
    }
  }
}
