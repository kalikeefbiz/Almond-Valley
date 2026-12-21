import * as T from 'three'
import {clamp,plots,basins,zoneAt,districtPoint} from './land.js'

const tau=Math.PI*2
const _projVec=new T.Vector3()
const wrap=a=>a-tau*Math.round(a/tau)
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
const middle=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})

export class SurveyCamera {
  constructor(canvas, tap) {
    this.cam=new T.PerspectiveCamera(45,1,.16,720)
    this.clip=new T.Frustum()
    this.matrix=new T.Matrix4()
    this.bounds=new T.Sphere()
    this.canvas=canvas
    this.ray=new T.Raycaster()
    this.dragging=false
    this.moving=false
    this.resize()
    this.home()
    this.now={...this.to}
    this.update(0)
    const pts=new Map()
    let origin=null, drag=false, startTime=0
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId)
      pts.set(e.pointerId,{x:e.clientX,y:e.clientY})
      this.dragging=true
      if(pts.size===1){
        drag=false;origin=pts.get(e.pointerId);startTime=performance.now()
      } else drag=true
    }
    canvas.onpointermove=e=>{
      if(!pts.has(e.pointerId))return
      const p={x:e.clientX,y:e.clientY}
      if(!drag&&distance(p,origin)<6)return
      this.control()
      const prev=drag?pts.get(e.pointerId):origin
      drag=true
      if(pts.size===1){
        if((e.buttons&2)||e.shiftKey)this.orbit((prev.x-p.x)*.005,(prev.y-p.y)*.005)
        else this.pan(prev.x-p.x,prev.y-p.y)
      } else if(pts.size===2){
        const other=Array.from(pts.values()).find(v=>v!==pts.get(e.pointerId))
        const oldD=distance(prev,other),newD=distance(p,other)
        if(Math.min(oldD,newD)>10){
          this.zoom(oldD/newD)
          this.orbit(wrap(angle(prev,other)-angle(p,other)),(prev.y-p.y)*.0016)
          const a=middle(prev,other),b=middle(p,other)
          this.pan(a.x-b.x,0)
        }
      }
      pts.set(e.pointerId,p)
    }
    canvas.onpointerup=e=>{
      if(!pts.has(e.pointerId))return
      pts.delete(e.pointerId)
      this.dragging=pts.size>0
      if(!drag&&!pts.size&&performance.now()-startTime<700)tap(e.clientX,e.clientY)
    }
    canvas.onlostpointercapture=canvas.onpointercancel=e=>{pts.delete(e.pointerId);this.dragging=pts.size>0}
    canvas.onwheel=e=>{
      e.preventDefault();this.control()
      this.zoom(Math.exp(clamp(e.deltaY,-180,180)*.0019))
    }
    canvas.addEventListener('gesturestart',e=>e.preventDefault())
  }
  resize() {
    this.w=this.canvas.clientWidth
    this.h=this.canvas.clientHeight
    this.cam.aspect=this.w/this.h
    this.portrait=clamp((1.24-this.cam.aspect)/.8)
    this.cam.fov=45+20*this.portrait
    this.cam.updateProjectionMatrix()
    if(this.preset==='home')this.home()
    if(this.preset==='map')this.map(this.layer)
  }
  home() {
    this.watching=null
    const m=this.portrait
    this.preset='home'
    this.follow=null
    const built=this.town?.buildings||[]
    const hasFrontRow=built.some(b=>b.id&&(b.id===1||b.id===16||b.id===17||b.id===40))
    // The arrival shot looks under the trestle. A built-up town needs a
    // steeper view over the new southern roofs to keep the pumps readable.
    this.to=hasFrontRow?
      {x:0,z:0,y:2.81,r:52+m*18,yaw:.007,pitch:.49+m*.121}:
      {x:0,z:0,y:4.15+m*1.85,r:46+m*15,yaw:-.145,pitch:.216+m*.11}
  }
  map(layer='land') {
    this.watching=null
    this.preset='map';this.follow=null;this.layer=layer
    const wide=this.w>this.h&&this.h<=610
    if(layer==='trails'){
      const half=Math.min(this.w*.378,Math.max(69,this.h*.5-(wide?75:this.w<=890?169:134)))
      const r=192*this.h/(2*half*Math.tan(this.cam.fov*Math.PI/360))
      this.to={x:0,z:0,y:0,r:Math.min(1290,r),yaw:0,pitch:1.56}
      return
    }
    const far=layer==='water'||layer==='land'||layer==='sites'
    const half=Math.min(this.w*(far?.39:.46),Math.max(61,this.h*.5-(wide?(far?111:76):this.w<=890?179:151)))
    const r=(far?56:32)*this.h/(2*half*Math.tan(this.cam.fov*Math.PI/360))
    this.to={x:0,z:0,y:0,r:Math.min(349,r),yaw:0,pitch:1.493}
  }
  focus(p,range=21,y=1,yaw=null,pitch=.72){
    this.watching=null
    this.preset=null;this.follow=null;this.sight=null
    this.to={x:p.x,z:p.z,y,r:range,yaw:yaw??this.to.yaw,pitch}
  }
  basin(i,overhead=false){
    const d=basins[i]
    const size=overhead?43:37
    const narrow=this.w<=890&&!(this.h<=610&&this.w>this.h)
    const half=Math.max(81,Math.min(this.w*.43,this.h*.5-(narrow?147:100)))
    this.focus(d.center,Math.min(255,size*this.h/(2*half*Math.tan(this.cam.fov*Math.PI/360))),0,d.a+Math.PI,overhead?1.49:.83)
  }
  control(){
    this.watching=null
    this.preset=null;this.follow=null
    this.manual?.()
  }
  pan(dx,dy) {
    const a=this.now.yaw,s=Math.sin(a),c=Math.cos(a)
    const zoom=2*Math.tan(this.cam.fov*Math.PI/360)*this.now.r/this.h
    dy/=Math.max(.49,Math.sin(this.now.pitch))
    const t=this.to
    t.x+=(dx*c+dy*s)*zoom
    t.z+=(-dx*s+dy*c)*zoom
    const d=Math.hypot(t.x,t.z)
    const limit=this.town?.founding?135:58
    if(d>limit){
      const i=zoneAt(t),r=this.town?.regions[i],pass=r?.pass||0
      const road=this.town?.jobs.find(j=>j.kind==='road'&&j.zone===i)
      if(!(r?.stage>=2)){
        t.x*=limit/d;t.z*=limit/d
      }else{
        const reach=pass>=2?231:pass===1?(road?171:137):road?121:75
        const local=districtPoint((4-i)%4,t.x,t.z)
        const width=local.z<=64?50:local.z<142?16:Math.min(47,16+local.z-142)
        const v=districtPoint(i,clamp(local.x,-width,width),Math.min(reach,local.z))
        t.x=v.x;t.z=v.z
      }
    }
  }
  zoom(amount) {
    const t=this.to,r=t.r
    t.r=clamp(t.r*amount,5.2,Math.max(this.town?.founding||this.town?.regions.some(a=>a.pass)?395:182,r))
    t.pitch=clamp(t.pitch+(t.r-r)*.012,.14,1.47)
    t.y=clamp(t.y,0,Math.min(9,t.r*.175))
  }
  orbit(yaw,pitch){
    this.to.yaw+=yaw;this.to.pitch=clamp(this.to.pitch+pitch,.1,1.49)
  }
  // Price a small fan of sight lines against real plots and the plant.
  // Keep the current bearing where possible to avoid sudden camera turns.
  chooseBearing(p) {
    const t=this.to,base=t.yaw
    const radius=t.r*Math.cos(t.pitch)
    const alt=t.r*Math.sin(t.pitch)
    let best=Infinity,yaw=base
    for(let j=0;j<=16;j++){
      const turn=Math.ceil(j/2)*(j%2?1:-1)*Math.PI/8,a=base+turn
      const dx=Math.sin(a),dz=Math.cos(a)
      let cost=Math.abs(turn)*.39
      for(const b of this.town.buildings){
        if(p===plots[b.id])continue
        const q=plots[b.id],x=q.x-p.x,z=q.z-p.z
        const r=b.id?4.23:13.46
        if(Math.abs(x)>radius+r||Math.abs(z)>radius+r)continue
        const d=clamp(x*dx+z*dz,.65,radius)
        if(t.y+alt*d/radius>(b.type==='watertower'||!b.id?14:8.6))continue
        const sep=Math.hypot(x-d*dx,z-d*dz)
        if(sep<r)cost+=1.2+2.5*(r-sep)
      }
      if(cost<best){best=cost;yaw=a}
      if(!cost)break
    }
    t.yaw=yaw
    this.sight={x:p.x,z:p.z}
  }
  inView(p,r=2){
    this.bounds.center.set(p.x,1,p.z);this.bounds.radius=r
    return this.clip.intersectsSphere(this.bounds)
  }
  update(dt) {
    const v=this.now,t=this.to
    if(this.follow){
      const track=this.tracking||this.follow
      t.x=track.x;t.z=track.z
      if(!this.sight||Math.hypot(t.x-this.sight.x,t.z-this.sight.z)>1.62)this.chooseBearing(track)
    }
    const k=1-Math.exp(-dt*(this.preset?5:9))
    let moved=false
    for (const f in t) {
      let delta=t[f]-v[f]
      if(f==='yaw')delta=wrap(delta)
      if(Math.abs(delta)>.0006)moved=true
      v[f]+=Math.abs(delta)>.0001?delta*k:delta
    }
    const narrow=this.w<=890&&!(this.h<=610&&this.w>this.h)
    const targetShift=this.offset?1:0
    if(Math.abs(targetShift-(this.shift||0))>.001)moved=true
    this.shift=(this.shift||0)+(targetShift-(this.shift||0))*k
    this.moving=moved||!!this.dragging
    const high=v.r>345
    if(high!==(this.cam.near>1)){
      this.cam.near=high?5:.16
      this.cam.far=high?1800:720
      this.cam.updateProjectionMatrix()
    }
    if(this.shift>.0001)this.cam.setViewOffset(this.w,this.h,
      narrow?0:-this.shift*Math.min(this.w*.24,214),narrow?this.shift*this.h*.167:0,this.w,this.h)
    else if(this.cam.view?.enabled)this.cam.clearViewOffset()
    const d=v.r*Math.cos(v.pitch)
    this.cam.position.set(v.x+Math.sin(v.yaw)*d,v.y+Math.sin(v.pitch)*v.r,v.z+Math.cos(v.yaw)*d)
    this.cam.lookAt(v.x,v.y,v.z)
    this.cam.updateMatrixWorld()
    this.clip.setFromProjectionMatrix(this.matrix.multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse))
  }
  project(p,y=0){
    const v=_projVec.set(p.x,y,p.z).project(this.cam)
    return {x:(v.x+1)*this.w*.5,y:(1-v.y)*this.h*.5,visible:Math.abs(v.z)<1&&Math.max(Math.abs(v.x),Math.abs(v.y))<1}
  }
  pointer(x,y){
    this.ray.setFromCamera({x:x*2/this.w-1,y:1-y*2/this.h},this.cam)
    return this.ray
  }
}
