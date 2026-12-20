// Rigid skinning keeps the eight leg links, lights and locking pins in one
// draw. The names and pivots follow poseMasterClicker and its diagonal gait.
import * as T from 'three'
import {PAL as P,setSeed} from '../src/models.js'
import {G,tile} from './industryFinish.js'

const half=Math.PI/2,lit={glow:2,flat:true}
export function freightChassis(){
  setSeed(15231)
  const g=new G(),indices=[],weights=[],bones=[]
  function joint(name,x,y,z,parent=0){
    const id=bones.length
    bones.push({name,x,y,z,parent})
    return id
  }
  function rigid(id){
    while(indices.length/4<g.p.length/3){indices.push(id,0,0,0);weights.push(1,0,0,0)}
  }
  joint('chassis',0,0,0)
  g.box(0,.68,-.08,1.53,.52,3.41,P.alloy)
  g.box(0,1.19,-.28,1.72,.13,2.66,P.iron)
  g.box(0,.87,1.36,1.46,.93,1.12,P.yellow,{rx:-.14})
  g.box(0,1.37,1.53,1.51,.49,.78,P.alloy,{rx:-.18,tile:tile.vent})
  g.box(0,1.89,1.49,1.67,.15,1.09,P.yellow)
  g.box(0,1.99,1.38,.76,.08,.65,P.alloy)
  g.box(0,1.29,1.94,.09,.64,.11,P.brass,{rx:-.18})
  g.box(0,.79,1.96,1.76,.34,.3,P.alloy)
  g.box(0,.84,2.12,1.56,.22,.07,P.yellow,{tile:tile.stripe,repeat:[3,1]})
  g.box(0,1.85,1.99,1.55,.34,.28,P.alloy)
  g.box(0,2.16,1.97,1.61,.062,.35,P.iron)
  for(let j=-3;j<=3;j++)g.box(j*.194,1.32,1.965,.043,.51,.05,P.iron,{rx:-.18})
  for(let j=0;j<3;j++)g.box(0,1.35+j*.16,1.993-j*.028,1.47,.044,.036,P.alloy)
  for(let j=-1;j<=1;j++)g.box(j*.36,2.021,1.33,.076,.079,.71,P.iron)
  g.box(0,.87,2.18,.43,.42,.09,P.alloy,{tile:tile.badge,frontOnly:true})
  for(const side of [-1,1]){
    const x=.75*side
    g.box(x,.83,-.31,.24,.36,2.63,P.yellowD)
    g.box(x,1.27,-.31,.16,.1,2.61,P.brass)
    g.box(x*1.21,.61,-.21,.15,.87,.87,P.alloy,{tile:tile.badge,sideOnly:true})
    g.box(x*1.21,.63,1.47,.15,.81,.79,P.yellow,{tile:tile.paint})
    g.box(x*1.2,1.49,1.5,.12,.24,.43,P.alloy,{tile:tile.vent})
    g.box(x*1.21,.52,-.17,.17,.092,1.31,P.yellow)
    g.box(x*1.21,.74,-.86,.09,.3,.34,P.alloy,{tile:tile.vent})
    g.cyl(x,1.13,-1.64,.145,1.27,P.alloy,{seg:8})
    for(const y of [1.32,2.13,2.41])g.cyl(x,y,-1.64,.18,.12,P.brass,{seg:8})
    g.cyl(x,2.53,-1.64,.136,.26,P.alloy,{seg:8})
    g.box(x,.96,-1.84,.22,.14,.09,P.red,lit)
    g.box(.65*side,1.15,1.96,.28,.21,.14,P.alloy)
    g.pipe(.77*side,1.01,1.98,.77*side,1.91,1.84,.062,P.brass,{seg:6})
    g.box(.78*side,1.24,1.4,.08,.66,.11,P.alloy)
    for(const z of [-.63,.22])g.cyl(.91*side,1.06,z,.094,.11,P.brass,{rz:half,seg:6})
    for(const z of [-1.19,.72]){
      g.box(.91*side,1.03,z,.22,.31,.38,P.yellow)
      g.cyl(.91*side,1.31,z,.09,.13,P.brass,{seg:6})
    }
  }
  for(let j=-4;j<=4;j++)g.box(j*.12,1.09,2.006,.077,.25,.08,P.alloy)
  rigid(0)
  const lamps=joint('cab_lamps',0,1.28,2.06)
  for(let i=0;i<4;i++)g.box((i-1.5)*.358,1.908,2.149,.236,.188,.066,P.glow,lit)
  for(const s of [-1,1]){
    g.box(s*.65,1.177,2.046,.15,.138,.071,P.glow,lit)
    g.box(s*.96,1.545,1.5,.045,.062,.28,P.cyan,{glow:.72})
  }
  rigid(lamps)
  const beacon=joint('fault_beacon',0,2.06,1.39)
  g.cyl(0,2.06,1.39,.15,.21,P.red,{seg:8,...lit})
  rigid(beacon)
  const locks=joint('dorsal_locks',0,1.3,-.25)
  for(const x of [-.91,.91])for(const z of [-1.19,.72])g.box(x,1.39,z,.23,.18,.29,P.yellow)
  rigid(locks)
  for(const end of [1,-1])for(const side of [-1,1]){
    const name=(end>0?'f':'r')+(side>0?1:0)
    const x=side*1.18,z=end*1.44
    const hip=joint('thigh_'+name,side*.78,1.05,end*.94)
    const knee=joint('shin_'+name,x,.62,z,hip)
    const axle={seg:8,rz:half}
    g.cyl(.88*side,1.05,end*.94,.33,.48,P.alloy,axle)
    g.cyl(1.12*side,1.05,end*.94,.226,.1,P.brass,axle)
    g.pipe(.87*side,1.05,end*.94,x,.62,z,.24,P.yellow,{seg:6})
    g.pipe(1.1*side,1.14,end*.91,1.36*side,.69,z,.061,P.iron,{seg:6,bare:true})
    g.pipe(.75*side,1.16,end*1.1,x*.91,.7,z*1.07,.069,P.iron,{seg:6,bare:true})
    g.box(1.17*side,.77,1.19*end,.34,.21,.61,P.yellow,{rx:.65*end,ry:.41*side*end})
    g.cyl(1.19*side,1.05,end*.94,.127,.099,P.alloy,axle)
    rigid(hip)
    g.cyl(x,.62,z,.227,.44,P.alloy,axle)
    g.cyl(x+.22*side,.62,z,.154,.063,P.yellow,axle)
    g.pipe(x,.62,z,x,.16,z*1.18,.128,P.iron,{seg:6})
    g.box(x,.14,z*1.15,.4,.23,.48,P.yellow,{rx:.34*end})
    g.box(x,0,z*1.17,.55,.16,.65,P.alloy)
    for(const dx of [-.14,.14])g.box(x+dx,.025,z*1.36,.17,.12,.18,P.brass)
    g.cyl(x+.275*side,.62,z,.092,.074,P.iron,axle)
    g.box(x,.248,z*1.153,.264,.26,.24,P.yellow,{rx:.58*end})
    g.box(x,.147,z*1.31,.388,.169,.063,P.yellow,{rx:.33*end,tile:tile.stripe})
    g.pipe(x+side*.174,.56,z,x+side*.174,.16,z*1.18,.058,P.iron,{seg:6,bare:true})
    rigid(knee)
  }
  const geo=g.done()
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  return {geo,instantiate(material){
    const root=new T.Group(),mesh=new T.SkinnedMesh(geo,material)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.3,0),3.7)
    const pivots=[],legs=[]
    for(const {x,y,z,name,parent} of bones){
      const joint=new T.Bone()
      joint.name=name
      joint.position.set(x-bones[parent].x,y-bones[parent].y,z-bones[parent].z)
      const base=pivots[parent]||mesh
      base.add(joint)
      if(name.startsWith('shin')){
        const front=name.includes('f')
        legs.push({thigh:pivots[parent],shin:joint,front,phase:front===name.endsWith('1')?0:Math.PI})
      }
      pivots.push(joint)
    }
    root.add(mesh)
    mesh.bind(new T.Skeleton(pivots))
    return {root,body:pivots[0],crane:new T.Group(),legs,hauler:true,
      lights:pivots[lamps],beacon:pivots[beacon],locks:pivots[locks],
      release:()=>mesh.skeleton.dispose()}
  }}
}

// Bed frames are shared. Cargo scales up from the floor of a rigid rack, so
// partial loads never shorten the stakes or collapse the cistern.
export function cargoBeds(){
  setSeed(16087)
  const beds={}
  for(const kind of ['logs','hopper','crates','cistern']){
    const g=new G(),load=new G()
    const y=1.38
    g.box(0,1.32,-.3,1.65,.1,2.51,P.alloy)
    if(kind==='logs'){
      for(const z of [-1.14,.57]){
        g.box(0,y,z,1.91,.14,.19,P.yellow)
        g.box(0,2.867,z,1.81,.093,.186,P.yellow)
        g.box(0,2.94,z,1.24,.073,.194,P.iron)
        for(const x of [-.86,.86]){
          g.box(x,y,z,.12,1.49,.18,P.yellow)
          g.box(x,2.78,z,.15,.12,.21,P.brass)
        }
      }
      for(const x of [-.821,.821]){
        g.box(x,y,-.29,.065,.5,2.61,P.alloy,{tile:tile.plate,repeat:[4,1]})
        g.box(x,1.861,-.29,.081,.064,2.61,P.iron)
      }
      for(let row=0;row<4;row++)for(let j=0;j<4;j++){
        const x=(j-1.5)*.38,l=2.5+((j+row)%3)*.082
        load.cyl(x,.32+row*.37,-.22,.191,l,(row+j)%2?P.timber:P.timberD,{rx:half,seg:7})
      }
    }else if(kind==='hopper'){
      for(const s of [-1,1]){
        g.box(.74*s,y,-.29,.15,1.1,2.54,P.yellow,{rz:-s*.2})
        for(const z of [-1.46,-.86,.31,.86])g.box(.82*s,y,z,.09,1.05,.1,P.iron,{rz:-s*.2})
        g.pipe(.8*s,1.45,.8,.8*s,2.23,.24,.065,P.brass,{seg:6})
        g.box(0,y,-.3+s*1.2,1.55,1.06,.15,P.yellow)
      }
      g.hazard(0,2.14,.98,1.53,.2,.09)
      for(let j=0;j<5;j++)load.box(0,.08,-1.23+j*.47,1.36,1.12+.24*Math.sin(j*.8),.49,P.alloyL)
      for(let i=0;i<6;i++)load._push(new T.IcosahedronGeometry(.29),i%2?P.alloy:P.iron,{},i%2?.26:-.32,1.36,-.89+Math.floor(i/2)*.63)
    }else if(kind==='crates'){
      for(let j=0;j<6;j++)g.box(0,y,-1.34+j*.42,1.62,.13,.35,P.plank)
      for(const x of [-.39,.39])for(const z of [-.89,.29]){
        load.box(x,.17,z,.75,1.16,1.12,P.timber,{tile:tile.crate})
        for(const dy of [.19,.7,1.21])load.box(x,dy,z,.79,.096,1.15,P.plank)
        for(const side of [-1,1])load.box(x+.26*side,.15,z,.077,1.2,1.19,P.alloy)
      }
    }else{
      g.cyl(0,2.15,-.3,.73,2.35,P.iron,{rx:half,seg:12})
      for(const z of [-1.39,-.3,.79])g.cyl(0,2.15,z,.776,.11,P.brass,{rx:half,seg:12})
      g.cyl(0,2.83,-.32,.27,.18,P.alloy,{seg:8})
      g.cyl(0,2.96,-.32,.3,.09,P.brass,{seg:8})
      for(const x of [-.76,.76]){
        g.box(x,1.56,.23,.14,1.23,.29,P.alloy)
        load.box(x*1.09,.24,.23,.07,1.08,.14,P.cyan,lit)
        for(const h of [1.58,2.68])g.box(x,h,.23,.21,.12,.33,P.brass)
      }
    }
    const frame=g.done(),cargo=load.done()
    // Rotate the entire hopper around its rear hinge.
    frame.translate(0,-y,1.52);cargo.translate(0,0,1.52)
    // Each prefix ends on a whole log. Share attributes and never edit a
    // shared draw range when two haulers have different manifests.
    const tiers=kind==='logs'?Array.from({length:16},(_,i)=>{
      const geo=new T.BufferGeometry()
      for(const [name,attr] of Object.entries(cargo.attributes))geo.setAttribute(name,attr)
      geo.setDrawRange(0,(i+1)*cargo.attributes.position.count/16)
      return geo
    }):null
    beds[kind]={frame,cargo,tiers}
  }
  return beds
}
export function attachBed(inst,beds,material){
  const hinge=new T.Group(),frame=new T.Mesh(beds.logs.frame,material),cargo=new T.Mesh(beds.logs.cargo,material)
  hinge.name='bed_slot'
  hinge.position.set(0,1.38,-1.52)
  frame.castShadow=frame.receiveShadow=cargo.receiveShadow=true
  hinge.add(frame,cargo)
  inst.body.add(hinge)
  inst.bed=(c,now)=>{
    const load=c.pack||c.load
    const kind=c.bed||(load?.raw==='wood'?'logs':load?.key==='water'?'cistern':load?.raw?'hopper':'crates')
    const bed=beds[kind]||beds.logs
    hinge.visible=!!(inst.hauler||load&&c.rig==='master')
    if(!hinge.visible)return
    frame.geometry=bed.frame;cargo.geometry=bed.cargo
    const tip=kind==='hopper'&&!c.broken?Math.max(0,(c.unloadUntil||0)-now):0
    hinge.rotation.x=-.663*Math.sin(Math.min(1,tip*2)*Math.PI)
    cargo.visible=!!load
    const fraction=load?Math.min(1,Math.max(0,load.n/(c.maxLoad||40))):0
    if(bed.tiers&&load)cargo.geometry=bed.tiers[Math.max(0,Math.ceil(fraction*16)-1)]
    cargo.scale.y=load&&!bed.tiers?(.24+.76*fraction):1
    if(inst.hauler){
      inst.lights.scale.setScalar(c.broken?0:1)
      inst.beacon.scale.setScalar(c.broken?1:0)
      inst.locks.position.y=load?1.25:1.39
    }
  }
}
