import * as T from 'three'
import {G,PAL as P,setSeed} from '../src/models.js'
import {buffer} from './fields.js'

const half=Math.PI/2
function drum(g,x,y,z,r,d,color){
  g.cyl(x,y,z,r,d,color,{rx:half,seg:16})
  for(const sign of [-1,1])g.cyl(x,y,z+sign*d*.45,r+.03,.09,P.brass,{rx:half,seg:16})
}
function drive(mill,pump){
  const g=new G()
  drum(g,0,0,0,.87,.24,P.alloy)
  drum(g,0,0,.14,.69,.09,mill?P.iron:P.rust)
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7,x=Math.sin(a),y=Math.cos(a)
    if(i%2===0)g.box(x*.41,y*.41-.324,.23,.078,.648,.076,mill?P.tin:P.yellow,{rz:-a})
    if(!pump)g.box(x*.88,y*.88-.109,0,.147,.22,.19,mill?P.tin:P.yellowD,{rz:-a+.26})
  }
  drum(g,0,0,.24,.241,.22,P.alloyL)
  g.cyl(0,0,.38,.11,.04,P.cyan,{rx:half,glow:1.2})
  return g.done()
}
function works(mill,pump){
  const g=new G()
  // Riveted skids, timber crib, service deck and a dedicated flywheel.
  for(const x of [-1.32,1.32])g.box(x,.1,0,.314,.22,3.27,P.alloy)
  for(let i=0;i<9;i++)g.box(0,.33,-1.41+i*.353,3.76,.149,.341,P.timber)
  g.box(0,.43,0,3.38,1.01,2.68,P.alloy)
  for(const x of [-1.53,1.53]){
    g.box(x,.42,0,.18,1.19,2.93,P.yellowD)
    g.box(x,.45,1.41,.24,1.16,.13,P.yellow)
    for(const y of [.55,1.43])g.cyl(x,y,1.5,.052,.055,P.alloyL,{rx:half,seg:6})
    g.box(x,1.39,-.04,.178,1.82,.18,P.iron)
    g.cyl(x,3.15,0,.137,.12,P.yellow)
    g.box(x,2.51,.04,.22,.26,.24,P.glow,{glow:1.4})
  }
  g.hazard(0,.48,1.37,2.94,.23,.05)
  for(let k=0;k<6;k++)g.box(-.84,.78+k*.091,1.38,.72,.039,.08,P.iron)
  g.box(0,1.49,0,3.59,.17,2.88,P.iron)
  g.tank(-1,1.59,-.69,.52,1.26,pump?P.pipe:P.copper,true)
  g.pipe(-1,3.29,-.69,-1,3.29,.62,.122,P.brass)
  g.pipe(-1,3.29,.62,-1,1.44,.62,.122,P.iron)
  g.box(-.89,1.47,1.07,.85,.66,.43,P.alloyL)
  g.box(-.9,1.79,1.32,.47,.18,.06,P.glow,{glow:1.6})
  for(const side of [-1,1]){
    for(const y of [1.96,2.52])g.pipe(side*1.79,y,-1.47,side*1.79,y,1.48,.039,P.yellow)
    for(const z of [-1.47,0,1.48])g.pipe(side*1.79,1.57,z,side*1.79,2.52,z,.043,P.yellow)
  }
  const stack=pump?3.84:4.74
  g.cyl(1.27,1.52,-.81,.249,stack-1.57,P.alloy)
  g.cyl(1.27,stack-.5,-.81,.264,.15,P.yellow)
  g.cyl(1.27,stack-.16,-.81,.289,.132,P.iron)
  g.cone(1.27,stack,-.81,.36,.189,P.alloyL)
  if(mill){
    for(let i=0;i<8;i++)g.box(-1.77+i*.51,3.66,0,.496,.13,3.67,i%2?P.rust:P.roof,{rx:-.14})
    g.box(0,3.38,1.72,4.15,.21,.14,P.plank)
    for(const x of [-1.5,1.5])g.box(x,1.67,-1.21,.18,2.22,.184,P.timberD)
    for(const x of [-1.6,1.6])g.box(x,1.67,1.18,.18,1.85,.184,P.timberD)
    g.box(0,1.48,1.6,4.25,.131,.67,P.yellowD)
    g.cyl(.22,1.8,1.73,.178,4.36,P.plank,{rz:half})
    for(let i=0;i<9;i++)g.box(-1.57+i*.38,.89,1.68,.32,.11,.54,P.timber)
  }else if(pump){
    g.tank(.16,1.61,0,.73,1.86,P.iron,true)
    g.pipe(.16,4.1,0,.16,4.1,-2.19,.21,P.copper)
    g.pipe(.16,4.1,-2.19,.16,0,-2.19,.21,P.alloy)
    for(const z of [-.24,-1.89])g.cyl(.16,4.1,z,.25,.21,P.yellowD,{rx:half})
  }else{
    const h=5.62
    for(const z of [-.63,.55]){
      for(const x of [-1.08,1.08])g.box(x*.75,1.49,z,.21,h-1.48,.25,P.yellow,{rz:x*.139})
      for(let i=0;i<4;i++){
        const w=1.98-i*.22
        g.box(0,1.72+i*.918,z,w,.16,.18,P.alloyL)
        g.box(0,1.19+i*.91,z,.14,Math.sqrt(w*w+.8),.12,P.yellowD,{rz:(i%2?1:-1)*Math.atan(w/.91)})
      }
    }
    g.box(0,h-.18,0,1.77,.22,1.98,P.alloy)
    drum(g,.04,h+.41,.05,.539,1.41,P.iron)
    for(const y of [h-.34,h+.01])g.box(0,y,.96,1.79,.091,.096,P.yellow)
    for(const x of [-.8,.8])g.box(x,h-.34,.96,.077,.61,.077,P.yellowD)
    g.pipe(.4,6,0,2.62,.29,-1.34,.049,P.alloy)
    g.box(0,h+.91,0,.19,.34,.21,P.glow,{glow:1.98})
  }
  return g.done()
}
export function springBank(){
  const g=new G()
  for(const x of [-1.51,1.51])for(const z of [-1.47,3.46]){
    g.cyl(x,0,z,.131,1.25,P.timberD)
    g.cyl(x,1.01,z,.145,.12,P.yellowD)
  }
  for(let i=0;i<12;i++)g.box(0,.239,-1.52+.437*i,3.56,.137,.416,P.timber)
  g.tank(.97,.36,1.06,.39,1.09,P.iron,true)
  for(let i=0;i<3;i++)g.barrel(.05+i*.64,.36,2.37,.283,.72)
  g.box(-1.5,.21,3.49,.13,2.68,.13,P.iron)
  g.box(-1.49,2.74,3.5,.41,.24,.41,P.glow,{glow:2})
  g.banner(-1.46,2.62,3.52,.86,1.46)
  g.cyl(-.04,.05,-1,.68,.55,P.alloy,{rt:.72})
  g.cyl(-.04,.58,-1,.61,.044,P.cyan,{glow:.78})
  return g.done()
}
const geometries=new Map()
export function installModel(root,kind,material){
  const mill=kind==='wood',pump=kind==='spring',key=mill?'mill':pump?'pump':'mine'
  if(!geometries.has(key)){
    setSeed(7824)
    const load=new G()
    if(pump)load.cyl(0,0,0,.42,.46,P.cyan,{glow:.88})
    else if(mill)for(let x of [-.24,0,.24])load.box(x,0,0,.226,.18,1.64,P.plank)
    else for(let i=0;i<6;i++)load._push(new T.IcosahedronGeometry(.234),P.iron,{layer:4},i%3*.29-.29,.19,(i%2)*.43-.25)
    geometries.set(key,[works(mill,pump),drive(mill,pump),load.done()])
  }
  const [body,wheel,bale]=geometries.get(key)
  const rig=new T.Group(),spinner=new T.Mesh(wheel,material)
  rig.position.set(pump?-1.5:-1.19,pump?.33:0,pump?.06:1.64)
  spinner.position.set(.43,mill?2.13:1.69,1.5)
  rig.add(new T.Mesh(body,material),spinner)
  const stock=[]
  for(let i=0;i<5;i++){
    const m=new T.Mesh(bale,material)
    m.position.set(2.46,i*(mill?.19:.31)+.11,.87)
    stock.push(m);rig.add(m)
  }
  for(const m of rig.children)m.castShadow=m.receiveShadow=true
  root.add(rig)
  return {rig,update(f,t){
    if(f.motor==='Running')spinner.rotation.z=t*(mill?-4:2.2)
    for(let i=0;i<5;i++)stock[i].visible=f.bay/buffer(f)>i*.2
  }}
}
