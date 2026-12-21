import {industrialFinish} from './industryFinish.js'
import {industrial,industrialModel,animateIndustry} from './industrialModels.js'
import {GatheringProps} from './gatherings.js'
import {wagonFleet} from './wagons.js'
import {outerWorld} from './outlands.js'
import {fieldModels} from './fieldModels.js'
import {routes,mistLines} from './landmarks.js'
import {gestures,laborPose,equipment,distantCrew} from './crew.js'
import {yard,worksites,canvasTent,wheelDesk,gameFence,scaffold,extras,lodge,headworks} from './structures.js'
import {attachments,dress,operate} from './fleet.js'
import {freightChassis,cargoBeds,attachBed} from './hauler.js'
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
import {plots,clamp,range,campSpot,radial} from './land.js'
import {scenery} from './scenery.js'

const vec=new T.Vector3(),obj=new T.Object3D()
const tint=new T.Color()
const _groundPlane=new T.Plane(new T.Vector3(0,1,0))
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)

export class View {
  constructor(canvas,tap,profile=null) {
    this.canvas=canvas
    this.profile=profile||{tier:'high',lite:false,shadows:true,shadowSize:1536,maxDpr:2,maxPixels:2170000,lowGround:false}
    this.lite=!!this.profile.lite
    this.scale=1;this.slow=0;this.smooth=0
    const gpu=this.gpu=new T.WebGLRenderer({canvas,antialias:!this.profile.lite,powerPreference:'high-performance',alpha:false})
    const scene=this.scene=new T.Scene()
    this.camera=new SurveyCamera(canvas,(x,y)=>tap(this.pick(x,y),x,y))
    this.resize()
    this._onResize=()=>this.resize()
    window.addEventListener('resize',this._onResize)
    gpu.toneMapping=T.ACESFilmicToneMapping
    gpu.shadowMap.enabled=!!this.profile.shadows
    gpu.shadowMap.type=this.profile.shadowSize<=1024?T.PCFShadowMap:T.PCFSoftShadowMap
    gpu.shadowMap.autoUpdate=false
    scene.fog=new T.Fog(0xffad75,35,148)
    scene.environment=lighting(gpu).texture
    const hemi=this.hemi=new T.HemisphereLight(0xcaceff,0xd49569,1.3)
    const key=this.key=new T.DirectionalLight(0xffcea5,3.1)
    const rim=this.rim=new T.DirectionalLight(0xffb962,2)
    scene.add(hemi,key,key.target,rim,rim.target)
    key.castShadow=!!this.profile.shadows
    const sm=this.profile.shadowSize||1536
    key.shadow.mapSize.set(sm,sm)
    Object.assign(key.shadow.camera,{top:42,bottom:-42,left:-42,right:42,near:3,far:179})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.bias=-.00021;key.shadow.normalBias=.057
    this.sky=horizon(scene)
    this.effects=effects(scene,this.sky)
    this.ground=ground(scene,this.sky,!!this.profile.lowGround)
    initSurface(gpu)
    this.mat=makeMaterial()
    this.worksMat=industrialFinish()
    this.dressing=scenery(scene,this.mat,this.sky)
    this.wagons=wagonFleet(scene,this.mat)
    this.gatherings=new GatheringProps(scene)
    this.outer=outerWorld(scene,this.mat)
    this.sources=fieldModels(scene,this.mat)
    this.well=createHeartwell({quality:0})
    this.well.root.scale.setScalar(.955)
    scene.add(this.well.root)
    this.buildings=new Map()
    this.models=new Map();this.yards=new Map()
    this.motion=new WeakMap()
    this.fleet=[]
    this.ring=new T.RingGeometry(.943,1,64).rotateX(-Math.PI/2)
    this.haloMat=new T.MeshBasicMaterial({transparent:true,opacity:.89,depthWrite:false,toneMapped:false})
    this.ghostMat=new T.MeshBasicMaterial({transparent:true,opacity:.34,depthWrite:false,toneMapped:false})
    this.t=0;this.lastShadow=-1
  }
  reset(S){
    for(const obj of this.buildings.values()){obj.userData.release?.();obj.removeFromParent()}
    this.buildings.clear()
    for(const f of this.fleet){f.release?.();f.root.removeFromParent()}
    this.motion=new WeakMap()
    this.fleet=[]
    this.sync(S)
  }
  setProfile(profile){
    this.profile={...this.profile,...profile}
    this.lite=!!this.profile.lite
    this.scale=1;this.slow=0;this.smooth=0
    this.gpu.shadowMap.enabled=!!this.profile.shadows
    this.key.castShadow=!!this.profile.shadows
    const sm=this.profile.shadowSize||1536
    if(this.key.shadow.mapSize.x!==sm){
      this.key.shadow.mapSize.set(sm,sm)
      if(this.key.shadow.map){this.key.shadow.map.dispose();this.key.shadow.map=null}
    }
    this.gpu.shadowMap.type=sm<=1024?T.PCFShadowMap:T.PCFSoftShadowMap
    this.lastShadow=-1
    this.resize()
  }
  setQuality(lite){
    this.setProfile(lite
      ?{tier:'low',lite:true,shadows:false,shadowSize:1024,maxDpr:1.1,maxPixels:840000}
      :{tier:'high',lite:false,shadows:true,shadowSize:this.profile.shadowSize||1536,maxDpr:this.profile.maxDpr||2,maxPixels:this.profile.maxPixels||2170000})
  }
  // Hysteresis avoids repeatedly reallocating the drawing buffer. High DPR
  // phones step down first. No viewport or touch coordinates are rescaled.
  adjustResolution(dt){
    if(this.lite||dt<=0||!this.scale||window.devicePixelRatio<1.25)return
    this.slow=dt>.046?this.slow+1:Math.max(0,this.slow-1)
    this.smooth=dt<.027?this.smooth+1:0
    if(this.slow>40&&this.scale>.65){
      this.scale=Math.max(.64,this.scale-.18);this.slow=0;this.resize(false)
    }else if(this.smooth>340&&this.scale<1){
      this.scale=Math.min(1,this.scale+.09);this.smooth=0;this.resize(false)
    }
  }
  resize(reshape=true) {
    if(reshape)this.camera.resize()
    const {w,h}=this.camera
    if(!w||!h)return
    const maxDpr=this.lite?1.1:(this.profile?.maxDpr||2)
    const maxPixels=this.lite?840000:(this.profile?.maxPixels||2170000)
    this.gpu.setPixelRatio((this.scale||1)*Math.min(maxDpr,window.devicePixelRatio,Math.sqrt(maxPixels/(w*h))))
    this.gpu.setSize(w,h,false)
  }
  async load(S,onProgress=null) {
    const report=(pct,label)=>onProgress?.(pct,label)
    report(26,'Rigging Master Clicker & worksites…')
    const [clicker]=await Promise.all([
      loadMasterClicker(import.meta.env.BASE_URL+'models/master_clicker.glb','pbr'),
      ...S.buildings.filter(b=>b.id).map(b=>this.asset(b.type,b.lv,b.id))
    ])
    this.clicker=clicker
    report(42,'Mustering valley settlers…')
    this.humans=await loadSettlers(90,gestures,onProgress?(done,total)=>report(42+Math.round(done/total*44),`Mustering valley settlers (${done} / ${total})…`):null)
    for(const m of this.humans)this.scene.add(m.mesh)
    report(88,'Charting roads, rigs & supply yards…')
    this.kit=equipment(this.scene,this.mat)
    this.farPeople=distantCrew(this.scene,this.mat)
    this.network=routes(this.scene,this.mat)
    this.gear=attachments()
    this.hauler=freightChassis()
    this.beds=cargoBeds()
    this.tents=new T.InstancedMesh(canvasTent(),this.mat,44)
    this.tents.castShadow=this.tents.receiveShadow=true
    this.tents.frustumCulled=false;this.tents.count=0
    this.scene.add(this.tents)
    const desks=new T.InstancedMesh(wheelDesk(),this.mat,4)
    for(let i=0;i<4;i++){
      const a=(i-1.5)*.105,q=radial(a,13.91+(i%3)*.15)
      obj.position.set(q.x,.022,q.z);obj.rotation.set(0,a,0);obj.scale.setScalar(.84)
      obj.updateMatrix();desks.setMatrixAt(i,obj.matrix)
    }
    desks.receiveShadow=desks.castShadow=true
    this.scene.add(desks)
    this.plans={construction:[0,1,2].map(worksites),fence:[gameFence(false),gameFence(true)],shore:scaffold(),extra:extras(),sources:[0,1,2,3].map(headworks)}
    this.sync(S)
    report(95,'Warming canyon lighting & shaders…')
    await Promise.all([...this.models.values()])
    try{this.gpu.compile(this.scene,this.camera.cam)}catch{}
    report(100,'Crossing ready')
  }
  asset(type,lv=1,id=1,cloth=null) {
    const slug=industrial.includes(type)?type+lv+this.lite:type==='frontier'?type+lv+'-'+id%3+'-'+(cloth?.color??'plain'):type
    if(!this.models.has(slug)){
      let result
      if(industrial.includes(type))result={...industrialModel(type,this.lite,lv),material:this.worksMat,scale:1}
      else if(type==='intake')result={geo:this.plans?.sources[3]||headworks(3),material:this.mat,scale:1}
      else if(type==='frontier')result={geo:lodge(lv,id%3,cloth),material:this.mat,scale:1}
      else result=loadBuildingModel(type).then(m=>{
        const bb=m.geo.boundingBox.getSize(new T.Vector3())
        m.scale=7.44/Math.max(bb.x,bb.z)
        return m
      })
      this.models.set(slug,Promise.resolve(result))
    }
    return this.models.get(slug)
  }
  sync(S) {
    this.S=S
    this.revision=S.revision
    this.ground(S,this.dressing.lamps)
    for(const [id,body] of this.buildings){
      const b=S.buildings.find(b=>b.id===id)
      if(!b||body.userData.key!==this.signature(b,S)){
        body.userData.release?.()
        body.removeFromParent()
        this.buildings.delete(id)
      }
    }
    for(const b of S.buildings){
      if(b.id===0||this.buildings.has(b.id))continue
      const p=plots[b.id],body=new T.Group()
      body.userData.type=b.type
      body.userData.key=this.signature(b,S)
      this.buildings.set(b.id,body)
      body.position.set(p.x,0,p.z)
      body.rotation.y=p.rot
      this.scene.add(body)
      if(b.progress!=null){
        const site=new T.Mesh(this.plans.construction[0],this.mat)
        site.receiveShadow=site.castShadow=true
        body.add(site)
        body.userData.site=site
      }
      if(b.progress!=null||S.jobs.some(j=>j.id===b.id&&j.kind==='upgrade')){
        const shore=body.userData.shore=new T.Mesh(this.plans.shore,this.mat);body.add(shore)
      }
      this.asset(b.type,b.lv,b.id,b.suncloth).then(model=>{
        const {geo,material,scale}=model
        if(!body.parent)return
        const m=new T.Mesh(geo,material)
        m.scale.setScalar(scale)
        m.receiveShadow=m.castShadow=true
        body.add(m)
        if(industrial.includes(b.type)&&b.progress==null){
          body.userData.animate=animateIndustry(body,model,material,b)
          body.userData.stacks=geo.userData.smoke.map(v=>body.localToWorld(new T.Vector3(...v)).toArray())
          if(b.type==='generator')installBoilers(body,b,this.camera.cam)
        }else if(b.progress==null&&!['intake','frontier','shade','watertower'].includes(b.type)){
          if(!this.yards.has(b.type))this.yards.set(b.type,yard(b.type))
          const apron=new T.Mesh(this.yards.get(b.type),this.mat)
          apron.castShadow=apron.receiveShadow=true
          body.add(apron)
        }
        if(b.type==='hunter'&&b.progress==null){
          const fence=new T.Mesh(this.plans.fence[Number(!!b.breach)],this.mat)
          fence.castShadow=fence.receiveShadow=true
          body.add(fence)
        }
        if(b.lv>1&&b.type!=='frontier'&&!industrial.includes(b.type))body.add(new T.Mesh(this.plans.extra,this.mat))
        body.userData.built=m
        body.userData.scale=scale
        if(b.progress!=null)m.visible=b.progress>.86
        else if(!industrial.includes(b.type)&&!['warehouse','farm','shade','intake','watertower'].includes(b.type)){
          const v=geo.userData.smoke?.[0]||[0,geo.boundingBox.max.y*.97,0]
          body.userData.smoke=body.localToWorld(new T.Vector3(...v).multiplyScalar(scale)).toArray()
        }
        this.lastShadow=-1
      })
    }
    if(this.mist){
      this.mist.removeFromParent()
      this.mist.geometry.dispose();this.mist=null
    }
    const lines=mistLines(S)
    if(lines){
      this.mist=new T.Mesh(lines,this.mat)
      this.mist.receiveShadow=true;this.scene.add(this.mist)
    }
    for(const obj of this.pipes||[])obj.removeFromParent()
    this.pipes=[]
    S.regions.forEach((r,i)=>{
      const id=41+i*3,p=plots[id]
      if(r.stage===3)return
      const m=new T.Mesh(this.plans.sources[r.stage],this.mat)
      m.userData.source=id
      m.rotation.y=p.rot;m.position.set(p.x,0,p.z)
      m.receiveShadow=true;m.castShadow=true
      this.scene.add(m)
      this.pipes.push(m)
    })
    this.lastShadow=-1
  }
  signature(b,S){
    return b.type+b.lv+(b.suncloth?.color??'plain')+!!b.breach+':'+(b.progress==null)+':'+S.jobs.some(j=>j.id===b.id&&j.kind==='upgrade')
  }
  select(p,kind,valid=true,type=null){
    if(this.halo)this.halo.removeFromParent()
    if(this.ghost){this.ghost.removeFromParent();this.ghost=null}
    this.selection=p
    if(!p)return
    const radius=kind==='person'?.91:kind==='clicker'?3.21:p.id===0?14:4.73
    this.halo=new T.Mesh(this.ring,this.haloMat)
    this.halo.scale.setScalar(radius)
    this.haloMat.color.set(valid?type?0x85ffc0:0xffca51:0xff542f)
    this.scene.add(this.halo)
    if(type)this.asset(type,1,p.id).then(({geo,scale})=>{
      if(this.selection!==p)return
      this.ghost=new T.Mesh(geo,this.ghostMat)
      this.ghostMat.color.copy(this.haloMat.color)
      this.ghost.scale.setScalar(scale)
      this.ghost.rotation.y=p.rot
      this.ghost.position.set(p.x,.07,p.z)
      this.scene.add(this.ghost)
    })
  }
  beforeStep(S){
    const snap=p=>{
      let state=this.motion.get(p)
      if(!state){state={phase:0,x:p.x,z:p.z,face:p.face};this.motion.set(p,state)}
      state.px=p.x;state.pz=p.z
    }
    for(const p of S.people)snap(p)
    for(const c of S.clickers)snap(c)
    for(const b of S.buildings)if(b.wagon)snap(b.wagon)
  }
  pose(p,dt,alpha,isRig=false){
    const v=this.motion.get(p)
    if(!v)return p
    const x=v.px+(p.x-v.px)*alpha,z=v.pz+(p.z-v.pz)*alpha
    const d=Math.hypot(v.x-x,v.z-z)
    v.moving=d>.0003
    const delta=p.face-v.face
    v.face+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*14))
    // The fast clocks intentionally abbreviate long walks. Cap animation rate
    // at a readable gait rather than sampling many cycles per frame.
    v.phase+=Math.min(isRig?11*dt:dt*31,d*(isRig?2.51:10))
    v.x=x;v.z=z;v.stride=v.phase
    return v
  }
  actors(S,dt,alpha){
    if(!this.humans)return
    this.kit.start()
    this.gatherings.start(S,this.camera,this.t)
    this.farPeople.count=0
    const cam=this.camera
    const far=cam.h/(2*Math.tan(cam.cam.fov*Math.PI/360))*(this.lite?.073:.095)
    for(const h of this.humans)h.mesh.count=0
    for (const p of S.people) {
      const pose=this.pose(p,dt,alpha)
      if(!cam.inView(pose,2.35))continue
      if(cam.cam.position.distanceToSquared(vec.set(pose.x,1,pose.z))>far*far){
        obj.position.set(pose.x,pose.moving?.052*Math.sin(pose.stride):0,pose.z)
        obj.rotation.set(0,pose.face,0);obj.scale.setScalar(1)
        obj.updateMatrix()
        this.farPeople.setMatrixAt(this.farPeople.count++,obj.matrix)
        continue
      }
      const h=this.humans[p.modelIndex]
      const index=h.mesh.count++
      const dancing=p.ceremony==='dance'&&!p.path.length&&!pose.moving
      const beat=dancing?Math.sin(5*this.t+p.index*.49):0
      obj.position.set(pose.x,Math.abs(beat)*.075,pose.z)
      obj.rotation.set(0,pose.face+.54*beat,.101*beat,'YXZ')
      obj.scale.setScalar((1.65+p.modelIndex%3*.047)/HEIGHT)
      obj.updateMatrix()
      h.mesh.setMatrixAt(index,obj.matrix)
      const frame=laborPose(p,pose,this.t)
      h.frame.setX(index,frame)
      h.lamp.setX(index,p.ceremony&&!pose.moving?(p.ceremony==='vigil'?.64:.45)*(1-this.sky.day.value):0)
      const gathering=S.society.meeting
      if(gathering&&p.ceremony===gathering.kind&&!p.path.length&&!pose.moving)
        this.gatherings.person(gathering,p,pose,h,frame,obj.scale.y,this.t)
      this.kit.actor(p,pose,h,frame,obj.scale.y,p.post==null?'builder':this.buildings.get(p.post)?.userData.type||'heartwell',this.t)
    }
    this.gatherings.end()
    this.farPeople.visible=this.farPeople.count>0
    if(this.farPeople.visible)this.farPeople.instanceMatrix.needsUpdate=true
    for(const h of this.humans){
      h.mesh.visible=h.mesh.count>0
      if(!h.mesh.visible)continue
      h.mesh.instanceMatrix.needsUpdate=true
      h.frame.needsUpdate=true;h.lamp.needsUpdate=true
    }
    for (const [i,c] of S.clickers.entries()){
      const hauling=c.rig==='hauling',previous=this.fleet[i]
      if(!previous||!!previous.hauler!==hauling){
        previous?.release?.()
        previous?.root.removeFromParent()
        const rig=this.fleet[i]=hauling?this.hauler.instantiate(this.worksMat):this.clicker.instantiate()
        if(!hauling)dress(rig,this.gear,this.worksMat)
        attachBed(rig,this.beds,this.worksMat)
        rig.root.scale.setScalar(1.49)
        this.scene.add(rig.root)
      }
      const inst=this.fleet[i]
      const pose=this.pose(c,dt,alpha,true)
      inst.root.visible=cam.inView(pose,5.5)
      if(!inst.root.visible)continue
      operate(inst,c,this.t,S.time+alpha*.25)
      this.kit.rig(pose)
      inst.root.position.set(pose.x,0,pose.z)
      inst.root.rotation.y=pose.face
      poseMasterClicker(inst,{walk:pose.stride,moving:pose.moving,act:this.t,acting:c.acting,broken:c.broken,carry:!!c.cargo||!!c.load||!!c.pack,dt})
    }
    this.kit.finish()
  }
  illuminate(hour,heat,dust) {
    const u=this.sky
    let elev=Math.sin((hour-6)*Math.PI/12)
    let day=smooth(elev,-.27,.17),noon=smooth(elev,.14,.9)
    u.day.value=day;u.noon.value=noon;u.dust.value=dust;u.heat.value=heat;u.time.value=this.t
    u.sun.value.set(.322+.52*(1-Math.cos((hour-6)*Math.PI/12)),elev*.89-.014,-1)
    const {x,z}=this.camera.now
    const ox=Math.round(x/12)*12,oz=Math.round(z/12)*12
    if(ox!==this.key.target.position.x||oz!==this.key.target.position.z)this.lastShadow=-1
    this.key.position.set(ox-43,31+46*noon,oz+2)
    this.key.target.position.set(ox,0,oz)
    this.rim.target.position.set(ox,0,oz)
    this.rim.position.set(ox+30,18,oz-42)
    this.hemi.color.set(0x748dd9).lerp(tint.set(0xb8b0d6),day).lerp(tint.set(0xe2ecff),noon)
    this.hemi.intensity=.98+day*.11+noon*.36
    this.key.color.set(0xb0ceff).lerp(tint.set(0xffc384),day).lerp(tint.set(0xffe6bc),noon)
    this.rim.color.set(0x638dec).lerp(tint.set(0xffad59),day)
    this.rim.intensity=1.16+day*.51-noon*.8
    this.key.intensity=(1.08+day*1.94+noon*1.23)*(1.-dust*.78)
    this.scene.fog.color.set(0x39354d).lerp(tint.set(0xe18c68),day).lerp(tint.set(0xf4cea6),noon)
    this.scene.fog.near=Math.max(12,this.camera.now.r*.91)-dust*10
    this.scene.fog.far=this.scene.fog.near+158-110*dust
    this.scene.environmentIntensity=.51+.36*day
    U.uGlow.value=2.56-day*1.02-noon*1.17
    U.uRim.value.set(0xffbd84).multiplyScalar(.1*day+.04)
    U.uTime.value=this.t
  }
  render(S,dt,alpha=1,paused=false) {
    if(this.revision!==S.revision)this.sync(S)
    for(const b of S.buildings)if(b.progress!=null){
      const info=this.buildings.get(b.id)?.userData
      if(!info?.site)continue
      info.site.visible=b.progress<.86
      info.site.geometry=this.plans.construction[b.progress<.25?0:b.progress<.62?1:2]
      info.shore.visible=b.progress>.25
      if(info.built)info.built.visible=b.progress>=.86
    }
    const camps=Math.ceil(S.unhoused/2)
    if(this.tents.count!==camps){
      this.tents.count=camps
      for(let i=0;i<camps;i++){
        const p=campSpot(i)
        obj.position.set(p.x,0,p.z);obj.rotation.set(0,p.a,0);obj.scale.setScalar(.94);obj.updateMatrix()
        this.tents.setMatrixAt(i,obj.matrix)
      }
      this.tents.instanceMatrix.needsUpdate=true
      this.tents.boundingSphere=null
    }
    if(this.selection){const target=this.motion.get(this.selection)||this.selection;this.halo.position.set(target.x,.112,target.z)}
    const train=this.dressing.train
    let crossing=((S.day+2)%6)*24+S.hour
    if(S.day===1)train.position.x=-4+(S.hour-6.25)*17
    else if(S.missedDay===S.day||S.skip)train.position.x=15+22*(crossing-8)
    else train.position.x=crossing<8?15-22*(8-crossing):15+22*Math.max(0,crossing-14)
    train.visible=Math.abs(train.position.x)<148
    this.dressing.grove.count=Math.max(2,Math.floor(this.dressing.grove.instanceMatrix.count*Math.min(1,S.stocks.wood/310)))
    this.t+=dt
    if(this.camera.follow)this.camera.tracking=this.motion.get(this.camera.follow)
    this.camera.update(dt)
    for(const body of this.buildings.values()){
      if(body.userData.animate&&this.camera.inView(body.position,11))body.userData.animate(S,this.t,dt)
    }
    // A front-row roof can obscure most of the south apron. Only the
    // watch camera cuts away these two lots. A pan or orbit restores them.
    if(this.camera.watching!==S.society.meeting)this.camera.watching=null
    const cutaway=this.camera.watching?.place===0
    for(const id of [1,16]){
      const body=this.buildings.get(id)
      if(body)body.visible=!cutaway
    }
    this.dressing.detail(this.camera,this.lite)
    this.illuminate(S.hour,S.heat,S.dust)
    this.outer.update(S,this.camera)
    this.sources.update(S,this.camera,this.t)
    this.network.update(S,this.t)
    this.well.update(dt,S.machine)
    this.actors(S,dt,alpha)
    this.wagons.draw(this,S,dt,alpha)
    this.effects(this.t,S,this.dressing,this.buildings,this.canvas.height,this.mist?.geometry.userData.paths)
    const shadowNeeded=this.lastShadow<0||(!paused&&this.t-this.lastShadow>(this.camera.now.r>95?.98:.32))
    if(!this.lite&&this.gpu.shadowMap.enabled&&shadowNeeded){
      this.gpu.shadowMap.needsUpdate=true
      this.lastShadow=this.t
    }
    this.gpu.render(this.scene,this.camera.cam)
  }
  pick(x,y) {
    const pointer=this.camera.pointer(x,y)
    const targets=[this.tents,...this.sources.faces,this.well.root,...this.buildings.values(),...this.pipes,...this.network.visible,...this.outer.visible,...this.wagons.visible,...this.fleet.map(f=>f.root)]
    const hit=pointer.intersectObjects(targets.filter(t=>t.visible),true).find(a=>{
      for(let o=a.object;o;o=o.parent)if(!o.visible)return false
      return true
    })
    let distance=hit?.distance??1e6,result=null
    if(hit){
      let root=hit.object
      while(root.parent&&root.parent!==this.scene)root=root.parent
      if(root.userData.field)result={kind:'field',id:root.userData.field}
      if(root.userData.source)result={kind:'source',id:root.userData.source}
      if(root.userData.basin!=null)result={kind:'basin',id:root.userData.basin}
      if(root.userData.wagon)result={kind:'bins',id:root.userData.wagon}
      if(root===this.tents)result={kind:'people',id:'Residents'}
      if(root===this.well.root)result={kind:'building',id:0}
      for(const [id,m] of this.buildings)if(m===root)result={kind:'building',id}
      const i=this.fleet.findIndex(f=>f.root===root)
      if(i!==-1)result={kind:'clicker',id:i}
    }
    let score=Infinity
    for(const p of this.S.people){
      const center=this.camera.project(this.motion.get(p)||p,1)
      if(!center.visible)continue
      const d=range({x,z:y},{x:center.x,z:center.y})
      const pose=this.motion.get(p)||p, depth=this.camera.cam.position.distanceTo(vec.set(pose.x,1,pose.z))
      if(d<Math.max(12,350/depth)&&d<score&&depth<distance+1){result={kind:'person',id:p.id};score=d}
    }
    if (result)return result
    const ground=pointer.ray.intersectPlane(_groundPlane,vec)
    const plot=ground&&plots.find(p=>range(p,ground)<4.1&&(!p.extension&&!p.wild||this.S.founding)&&(!p.field||p.kind!=='herd'||this.S.fields.some(f=>f.id===p.id)))
    return plot&&{kind:'plot',id:plot.id}
  }
}

// Keep distant basin silhouettes cheap. Within site range use the actual
// Heartwell steam assembly, including its deck, pipe bends and fire grates.
export function installBoilers(body,b,camera){
  const compact=body.children.slice(),{animate,release,stacks}=body.userData
  let boiler,vents
  body.userData.animate=(S,t,dt)=>{
    const near=camera.position.distanceToSquared(body.position)<85*85
    if(near&&!boiler){
      boiler=createHeartwell({part:'steam',quality:0,bake:true})
      boiler.root.scale.setScalar(.72)
      boiler.root.position.z=-.34
      body.add(boiler.root)
      vents=[-1.475,1.475].map(x=>boiler.root.localToWorld(new T.Vector3(x,7.48,-.162)).toArray())
    }
    for(const mesh of compact)mesh.visible=!near
    if(boiler)boiler.root.visible=near
    body.userData.stacks=near?vents:stacks
    if(!near)return animate(S,t,dt)
    body.userData.working=!!b.active
    boiler.update(dt,{fuel:b.active?1:0})
  }
  body.userData.release=()=>{release();boiler?.dispose()}
}
