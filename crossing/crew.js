import * as T from 'three'
import {G,PAL as P} from '../src/models.js'
import {FRAMES,HEIGHT} from '../src/settlerModels.js'

// Directional constraints in model space. Each character keeps their own
// proportions and joint lengths. The second sample in each pair is the accent.
const stance=(lean,arm,fore,turn=0,lift=0)=>aim=>{
  aim('Spine02','Spine01',0,1,lean)
  aim('Head','headfront',turn,-lean*.64,1)
  for(const [side,sign] of [['Left',1],['Right',-1]]){
    aim(side+'UpLeg',side+'Leg',sign*.115,-1,.108+sign*.065)
    aim(side+'Leg',side+'Foot',sign*.03,-1,-.111)
    aim(side+'Foot',side+'ToeBase',sign*.08,-.37,1)
    const [a,b]=sign>0?[[.135,-1,lift],[.06,-1,.38+lift]]:[arm,fore]
    aim(side+'Arm',side+'ForeArm',...a)
    aim(side+'ForeArm',side+'Hand',...b)
  }
}
export const gestures=[
  stance(.03,[-.18,-1,.04],[.1,-1,.41],-.076),
  stance(.065,[-.2,-1,-.02],[.09,-1,.45],.11),
  stance(.31,[-.44,.13,.96],[.23,-.68,.75],.064,.56),
  stance(.075,[-.67,.58,.94],[.51,.92,.03],-.09,.52),
  stance(.04,[-.24,-.83,.34],[.47,-.28,.84],.23),
  stance(.13,[-.43,-.61,.45],[.24,.91,.63],-.24),
  stance(.61,[-.2,-.9,.34],[.5,-.68,.59],-.1,.28),
  stance(.78,[-.26,-1,.41],[.64,-.83,.47],0,.33),
  // Offering and bow, alternating dance steps, placards and low mourning lamps.
  stance(.08,[-.2,-.84,.34],[.26,.34,.98],.08,.26),
  stance(.68,[-.17,-.7,.58],[.44,-.31,1],-.06,.63),
  stance(.12,[-.61,-.22,.54],[-.2,.78,.74],-.38,.34),
  stance(-.12,[-.97,.55,.39],[.18,1,.38],.41,1.1),
  stance(.13,[-.51,-.76,.18],[.08,.28,.84],.28,.16),
  stance(.02,[-.66,.11,.64],[.17,.88,.44],-.26,.51),
  stance(.13,[-.63,-.95,.1],[.1,-1,.3],0,.1),
  stance(.42,[-.53,-.92,.18],[.18,-.93,.34],-.08,.14)
]
export function laborPose(p,pose,t) {
  if(pose.moving)return pose.stride%FRAMES
  const seed=p.index*1.807
  if(p.ceremony==='vigil'||p.praying)return FRAMES+8.5+.5*Math.sin(t*1.63+p.index*.074)
  if(p.ceremony==='memorial')return FRAMES+14.5+.5*Math.sin(t*1.3+seed)
  if(p.ceremony==='dance'||p.ceremony==='welcome')return FRAMES+10.5+.5*Math.sin(5*t+seed*.27)
  if(p.ceremony==='assembly')return FRAMES+12.5+.5*Math.sin(3.2*t+seed*.09)
  if(p.sick||p.fatigue>68||p.mourning)return FRAMES+6.5+.48*Math.sin(3.2*t+seed)
  if(p.activity==='building'||p.activity==='working')
    return FRAMES+2+(.5+.5*Math.sin(t*(4.17+p.index%3*.51)+seed))**1.61
  if(['visiting','gathering','welcoming_train'].includes(p.activity))
    return FRAMES+4.5+.5*Math.sin(2.83*t+seed)
  return FRAMES+.5+.5*Math.sin(2.2*t+seed)
}

function load(kind){
  const g=new G()
  if(kind==='water'){
    g.cyl(0,0,0,.145,.415,P.pipe)
    for(const y of [0,.32])g.cyl(0,y,0,.155,.055,P.brass)
    g.cyl(0,.41,0,.073,.06,P.alloy)
    g.box(0,.086,-.149,.068,.175,.02,P.cyan,{glow:.5})
  }else if(kind==='wood'){
    for(let i=0;i<4;i++)g.cyl(i%2*.174-.087,.096+Math.floor(i/2)*.16,0,.09,.83,i%2?P.plank:P.timber,{rz:.25,seg:6})
    g.box(0,.127,0,.421,.075,.209,P.timberD)
  }else if(kind==='hammer'){
    g.cyl(0,-.065,0,.026,.38,P.timber,{seg:6})
    g.box(0,.28,0,.099,.084,.221,P.alloyL)
    g.box(0,.27,0,.109,.112,.085,P.yellow)
  }else{
    g.box(0,0,0,.423,.362,.238,kind==='medical'?P.tan:kind==='parts'?P.yellowD:P.plank)
    for(const x of [-.157,.157])g.box(x,0,0,.042,.377,.255,P.timberD)
    if(kind==='medical'){
      g.box(0,.15,-.131,.216,.066,.023,P.red)
      g.box(0,.075,-.132,.066,.216,.023,P.red)
    }else if(kind==='parts'){
      g.box(0,.28,0,.438,.057,.25,P.alloy)
      g.box(0,.236,-.136,.065,.086,.04,P.brass)
    }else for(const x of [-.13,0,.13])g.sphere(x,.36,-.065,.074,x?P.fire:P.red)
  }
  return g.done()
}

export function equipment(scene,material){
  const objects={},obj=new T.Object3D(),grip=new T.Vector3()
  function add(k,geo,mat=material){
    const m=objects[k]=new T.InstancedMesh(geo,mat,100)
    m.count=0;m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
  }
  for(const key of ['water','parts','wood','medical','food','hammer'])add(key,load(key))
  const shadow=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.064,.023,.012,(1.-smoothstep(.12,1.,length(v)))*.78);}'})
  add('shadow',new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shadow)
  function put(kind,x,y,z,yaw,tilt=0,w=1,d=1) {
    const m=objects[kind]
    obj.position.set(x,y,z);obj.rotation.set(tilt,yaw,0,'YXZ');obj.scale.set(w,1,d)
    obj.updateMatrix();m.setMatrixAt(m.count++,obj.matrix)
  }
  return {
    start(){for(const k in objects)objects[k].count=0},
    actor(p,pose,h,frame,scale,kind,t){
      const {x,z,face:a}=pose
      put('shadow',x,.08,z,a,0,1.06,.85)
      if(p.carry&&(pose.moving||p.activity==='hauling'||p.activity==='visiting')){
        const d=.261
        put(p.carry,x-d*Math.sin(a),scale*HEIGHT*.485+Math.sin(pose.stride*.79)*.025,z-d*Math.cos(a),a,-.084)
      }
      if(frame>=FRAMES+2&&frame<=FRAMES+3&&['heartwell','workshop','utility','fabrication','mine','lumber','builder'].includes(kind)){
        const f=frame-FRAMES-2
        grip.copy(h.grips[2]).lerp(h.grips[3],f).multiplyScalar(scale)
        put('hammer',x+grip.x*Math.cos(a)+grip.z*Math.sin(a),grip.y,z-grip.x*Math.sin(a)+grip.z*Math.cos(a),a,1.46-f*1.85)
      }
    },
    rig(p){put('shadow',p.x,.084,p.z,p.face,0,5.28,6.21)},
    finish(){for(const k in objects){const m=objects[k];if(m.count)m.instanceMatrix.needsUpdate=true}}
  }
}

// The overhead camera sees a person at a few pixels tall. Keep the resident's
// actual position, facing and stride while replacing the skinned costume.
export function distantCrew(scene,material){
  const g=new G()
  g.box(0,0,0,.35,.8,.23,P.timberD)
  g.cyl(0,.69,0,.264,.67,P.tan,{seg:5,rt:.214})
  g.box(0,.94,-.189,.355,.37,.19,P.timber)
  g.cyl(0,1.34,0,.15,.27,P.plank,{seg:5})
  g.cyl(0,1.58,0,.244,.082,P.yellowD,{seg:6})
  const m=new T.InstancedMesh(g.done(),material,92)
  m.frustumCulled=false;m.castShadow=true
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(m)
  return m
}
