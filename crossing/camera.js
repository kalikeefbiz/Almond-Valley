import * as T from 'three'
import {clamp} from './land.js'

const tau=Math.PI*2
const wrap=a=>a-tau*Math.round(a/tau)
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
const middle=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})

export class SurveyCamera {
  constructor(canvas, tap) {
    this.cam=new T.PerspectiveCamera(45,1,.16,420)
    this.canvas=canvas
    this.ray=new T.Raycaster()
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
      if(!drag&&!pts.size&&performance.now()-startTime<700)tap(e.clientX,e.clientY)
    }
    canvas.onlostpointercapture=canvas.onpointercancel=e=>pts.delete(e.pointerId)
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
    if(this.preset==='map')this.map()
  }
  home() {
    const m=this.portrait
    this.preset='home'
    this.follow=null
    this.to={x:0,z:0,y:4.15+m*1.85,r:46+m*15,yaw:-.145,pitch:.216+m*.11}
  }
  map() {
    this.preset='map'; this.follow=null
    const half=Math.min(this.w*.411,this.h*.5-Math.min(135,this.h*.22))
    const r=57*this.h/(2*half*Math.tan(this.cam.fov*Math.PI/360))
    this.to={x:0,z:0,y:0,r:Math.min(318,r),yaw:0,pitch:1.47}
  }
  focus(p,range=21,y=1,yaw=null,pitch=.72){
    this.preset=null;this.follow=null
    this.to={x:p.x,z:p.z,y,r:range,yaw:yaw??this.to.yaw,pitch}
  }
  control(){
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
    if (d>58){t.x*=58/d;t.z*=58/d}
  }
  zoom(amount) {
    const t=this.to,r=t.r
    t.r=clamp(t.r*amount,5.2,Math.max(182,r))
    t.pitch=clamp(t.pitch+(t.r-r)*.012,.14,1.47)
    t.y=clamp(t.y,0,Math.min(9,t.r*.175))
  }
  orbit(yaw,pitch){
    this.to.yaw+=yaw;this.to.pitch=clamp(this.to.pitch+pitch,.1,1.49)
  }
  update(dt) {
    const v=this.now,t=this.to
    if(this.follow){const track=this.tracking||this.follow;t.x=track.x;t.z=track.z}
    const k=1-Math.exp(-dt*(this.preset?5:9))
    for (const f in t) {
      let delta=t[f]-v[f]
      if(f==='yaw')delta=wrap(delta)
      v[f]+=Math.abs(delta)>.0001?delta*k:delta
    }
    const narrow=this.w<=890&&!(this.h<=610&&this.w>this.h)
    this.shift=(this.shift||0)+((this.offset?1:0)-(this.shift||0))*k
    if(this.shift>.0001)this.cam.setViewOffset(this.w,this.h,
      narrow?0:-this.shift*Math.min(this.w*.24,214),narrow?this.shift*this.h*.167:0,this.w,this.h)
    else if(this.cam.view?.enabled)this.cam.clearViewOffset()
    const d=v.r*Math.cos(v.pitch)
    this.cam.position.set(v.x+Math.sin(v.yaw)*d,v.y+Math.sin(v.pitch)*v.r,v.z+Math.cos(v.yaw)*d)
    this.cam.lookAt(v.x,v.y,v.z)
    this.cam.updateMatrixWorld()
  }
  project(p,y=0){
    const v=new T.Vector3(p.x,y,p.z).project(this.cam)
    return {x:(v.x+1)*this.w*.5,y:(1-v.y)*this.h*.5,visible:Math.abs(v.z)<1&&Math.max(Math.abs(v.x),Math.abs(v.y))<1}
  }
  pointer(x,y){
    this.ray.setFromCamera({x:x*2/this.w-1,y:1-y*2/this.h},this.cam)
    return this.ray
  }
}
