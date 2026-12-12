import {effects} from './air.js'
import * as T from 'three'
import {createHeartwell} from './heartwell/machine.js'
import {lighting} from './heartwell/lighting.js'
import {initSurface,makeMaterial,U} from '../src/surface.js'
import {loadBuildingModel} from '../src/buildingModels.js'
import {loadMasterClicker,poseMasterClicker} from '../src/clickerModel.js'
import {loadSettlers,HEIGHT,FRAMES} from '../src/settlerModels.js'
import {SurveyCamera} from './camera.js'
import {horizon} from './horizon.js'
import {ground} from './ground.js'
import {plots,clamp,range} from './land.js'
import {scenery} from './scenery.js'

const vec=new T.Vector3(),obj=new T.Object3D()
const tint=new T.Color()
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)

export class View {
  constructor(canvas,tap) {
    this.canvas=canvas
    const gpu=this.gpu=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
    const scene=this.scene=new T.Scene()
    this.camera=new SurveyCamera(canvas,(x,y)=>tap(this.pick(x,y)))
    this.resize()
    window.addEventListener('resize',()=>this.resize())
    gpu.toneMapping=T.ACESFilmicToneMapping
    gpu.shadowMap.enabled=true
    gpu.shadowMap.type=T.PCFSoftShadowMap
    gpu.shadowMap.autoUpdate=false
    scene.fog=new T.Fog(0xffad75,35,148)
    scene.environment=lighting(gpu).texture
    const hemi=this.hemi=new T.HemisphereLight(0xcaceff,0xd49569,1.3)
    const key=this.key=new T.DirectionalLight(0xffcea5,3.1)
    const rim=this.rim=new T.DirectionalLight(0xffb962,2)
    scene.add(hemi,key,key.target,rim)
    key.castShadow=true
    key.shadow.mapSize.set(1536,1536)
    Object.assign(key.shadow.camera,{top:42,bottom:-42,left:-42,right:42,near:3,far:179})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.bias=-.00021;key.shadow.normalBias=.057
    this.sky=horizon(scene)
    this.effects=effects(scene,this.sky)
    this.ground=ground(scene,this.sky)
    initSurface(gpu)
    this.mat=makeMaterial()
    this.dressing=scenery(scene,this.mat)
    this.well=createHeartwell({quality:0})
    this.well.root.scale.setScalar(.955)
    scene.add(this.well.root)
    this.buildings=new Map()
    this.models=new Map()
    this.fleet=[]
    this.t=0;this.lastShadow=-1
  }
  resize() {
    this.camera.resize()
    const {w,h}=this.camera
    this.gpu.setPixelRatio(Math.min(2,window.devicePixelRatio,Math.sqrt(2170000/(w*h))))
    this.gpu.setSize(w,h,false)
  }
  async load(S) {
    await Promise.all([
      loadSettlers(96).then(h=>{this.humans=h;for(const m of h)this.scene.add(m.mesh)}),
      loadMasterClicker(import.meta.env.BASE_URL+'models/master_clicker.glb','pbr').then(c=>this.clicker=c),
      ...S.buildings.filter(b=>b.id).map(b=>this.asset(b.type))
    ])
    this.sync(S)
  }
  asset(type) {
    if(!this.models.has(type))this.models.set(type,loadBuildingModel(type).then(m=>{
      const bb=m.geo.boundingBox.getSize(new T.Vector3())
      m.scale=7.44/Math.max(bb.x,bb.z)
      return m
    }))
    return this.models.get(type)
  }
  sync(S) {
    this.S=S
    this.ground(S.buildings,this.dressing.lamps)
    for(const b of S.buildings){
      if(b.id===0||this.buildings.has(b.id))continue
      const p=plots[b.id],body=new T.Group()
      this.buildings.set(b.id,body)
      body.position.set(p.x,0,p.z)
      body.rotation.y=p.rot
      this.scene.add(body)
      this.asset(b.type).then(({geo,material,scale})=>{
        const m=new T.Mesh(geo,material)
        m.scale.setScalar(scale)
        m.receiveShadow=m.castShadow=true
        body.add(m)
        if(b.type!=="warehouse")body.userData.smoke=[p.x,geo.boundingBox.max.y*scale*.934,p.z]
        this.lastShadow=-1
      })
    }
    this.lastShadow=-1
  }
  actors(S,dt){
    if(!this.humans)return
    for(const h of this.humans)h.mesh.count=0
    for (const p of S.people) {
      const h=this.humans[p.modelIndex]
      const index=h.mesh.count++
      obj.position.set(p.x,0,p.z)
      obj.rotation.set(0,p.face,0)
      obj.scale.setScalar((1.65+p.modelIndex%3*.047)/HEIGHT)
      obj.updateMatrix()
      h.mesh.setMatrixAt(index,obj.matrix)
      h.frame.setX(index,p.moving?p.stride%FRAMES:FRAMES)
    }
    for(const h of this.humans){
      h.mesh.instanceMatrix.needsUpdate=true
      h.frame.needsUpdate=true
    }
    for (const [i,c] of S.clickers.entries()){
      if(!this.fleet[i]){
        const rig=this.fleet[i]=this.clicker.instantiate()
        rig.root.scale.setScalar(1.49)
        this.scene.add(rig.root)
      }
      const inst=this.fleet[i]
      inst.root.position.set(c.x,0,c.z)
      inst.root.rotation.y=c.face
      poseMasterClicker(inst,{walk:c.stride,moving:c.moving,act:this.t,acting:c.acting,broken:c.broken,carry:false,dt})
    }
  }
  illuminate(hour,heat,dust) {
    const u=this.sky
    let elev=Math.sin((hour-6)*Math.PI/12)
    let day=smooth(elev,-.27,.17),noon=smooth(elev,.14,.9)
    u.day.value=day;u.noon.value=noon;u.dust.value=dust;u.heat.value=heat;u.time.value=this.t
    u.sun.value.set(.322+.52*(1-Math.cos((hour-6)*Math.PI/12)),elev*.89,-1)
    this.key.position.set(-43,31+46*noon,2)
    this.key.target.position.set(0,0,0)
    this.rim.position.set(30,18,-42)
    this.hemi.color.set(0x748dd9).lerp(tint.set(0xb8b0d6),day).lerp(tint.set(0xe2ecff),noon)
    this.hemi.intensity=.53+day*.56+noon*.36
    this.key.color.set(0xb0ceff).lerp(tint.set(0xffc384),day).lerp(tint.set(0xffe6bc),noon)
    this.rim.color.set(0x638dec).lerp(tint.set(0xffad59),day)
    this.rim.intensity=.66+day*1.01-noon*.8
    this.key.intensity=(.45+day*2.57+noon*1.23)*(1.-dust*.78)
    this.scene.fog.color.set(0x39354d).lerp(tint.set(0xe18c68),day).lerp(tint.set(0xf4cea6),noon)
    this.scene.fog.near=Math.max(12,this.camera.now.r*.91)-dust*10
    this.scene.fog.far=this.scene.fog.near+158-110*dust
    this.scene.environmentIntensity=.28+.59*day
    U.uGlow.value=2.56-day*1.02-noon*1.17
    U.uRim.value.set(0xffbd84).multiplyScalar(.1*day+.04)
    U.uTime.value=this.t
  }
  render(S,dt) {
    this.t+=dt
    this.camera.update(dt)
    this.illuminate(S.hour,S.heat,S.dust)
    this.well.update(dt,S.machine)
    this.actors(S,dt)
    this.effects(this.t,S,this.dressing,this.buildings,this.canvas.height)
    if(this.t-this.lastShadow>.24){
      this.gpu.shadowMap.needsUpdate=true
      this.lastShadow=this.t
    }
    this.gpu.render(this.scene,this.camera.cam)
  }
  pick(x,y) {
    const pointer=this.camera.pointer(x,y)
    const targets=[this.well.root,...this.buildings.values(),...this.fleet.map(f=>f.root)]
    const hit=pointer.intersectObjects(targets,true)[0]
    let distance=hit?.distance??1e6,result=null
    if(hit){
      let root=hit.object
      while(root.parent&&root.parent!==this.scene)root=root.parent
      if(root===this.well.root)result={kind:'building',id:0}
      for(const [id,m] of this.buildings)if(m===root)result={kind:'building',id}
      const i=this.fleet.findIndex(f=>f.root===root)
      if(i!==-1)result={kind:'clicker',id:i}
    }
    let score=Infinity
    for(const p of this.S.people){
      const center=this.camera.project(p,1)
      if(!center.visible)continue
      const d=range({x,z:y},{x:center.x,z:center.y})
      const depth=this.camera.cam.position.distanceTo(vec.set(p.x,1,p.z))
      if(d<Math.max(12,350/depth)&&d<score&&depth<distance+1){result={kind:'person',id:p.id};score=d}
    }
    if (result)return result
    const ground=pointer.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0)),vec)
    const plot=ground&&plots.find(p=>range(p,ground)<4.1)
    return plot&&{kind:'plot',id:plot.id}
  }
}
