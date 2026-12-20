import {operations} from './fields.js'
import {plots} from './land.js'
import * as T from 'three'
import {PAL as P} from '../src/models.js'
import {G,tile} from './industryFinish.js'

// Attachment pivots sit on the actual walking chassis, in pre-scale model space.
export function attachments(){
  const result={}
  let g=new G()
  g.box(0,1.43,-.17,1.2,.79,1.57,P.alloy)
  for(const x of [-.61,.61])for(const z of [-.61,.41])g.box(x,1.48,z,.09,.81,.1,P.yellow)
  g.hazard(0,1.73,.68,1.22,.2,.07)
  for(let i=-3;i<4;i++)g.box(i*.14,2.21,0,.122,.18+.05*Math.sin(i),1.21,P.iron)
  result.cargo=g.done()
  g=new G()
  for(const s of [-1,1]){
    g.pipe(s*.78,.92,1,s*.78,.31,2.1,.068,P.yellow)
    g.pipe(s*.53,.94,1.02,s*.53,.35,2,.043,P.iron)
  }
  g.pipe(-1.22,.33,2.1,1.22,.33,2.1,.105,P.alloy)
  for(const s of [-1,1]){
    const x=s*.444
    g.cyl(x,1.57,-.64,.405,.93,P.alloy,{seg:12})
    g.cyl(x,1.86,-.64,.417,.47,0xef821a,{glow:.94,tile:tile.window,repeat:[4,1],seg:12})
    g.cyl(x,2.51,-.64,.44,.17,P.iron,{seg:12,rt:.23})
    for(const y of [1.71,2.31,2.45])g.cyl(x,y,-.64,.449,.078,P.brass,{seg:10})
    for(let j=0;j<4;j++)g.box(x+.416*Math.cos(j*1.571),1.75,-.64+.416*Math.sin(j*1.571),.049,.67,.058,P.alloy)
    g.pipe(s*.53,.87,1.32,s*.53,.58,1.99,.064,P.iron)
    g.box(s*.89,1.4,-.56,.14,.72,1.07,P.alloy,{tile:tile.vent})
    g.box(s*.974,1.41,-.46,.056,.65,.65,P.yellow,{tile:tile.badge,sideOnly:true})
    for(const z of [-1.19,.24])g.box(s*.91,1.46,z,.055,.69,.056,P.yellow)
    g.box(s*.91,2.13,-.46,.06,.059,1.51,P.yellow)
    g.box(s*.483,1.41,.727,.283,.12,1.52,P.yellow,{rx:.32})
    g.box(s*.82,.514,1.69,.246,.15,1.22,P.yellow,{rx:.53})
    g.box(s*.82,.523,1.69,.125,.16,1.04,P.alloy,{rx:.53})
  }
  g.box(0,1.38,.67,.79,.254,1.42,P.alloy,{rx:.32,tile:tile.vent})
  g.box(0,1.19,1.454,1.31,.237,.26,P.alloy)
  for(let j=0;j<4;j++)g.box((j-1.5)*.292,1.231,1.594,.219,.145,.045,P.glow,{glow:1.74})
  result.agriculture=g.done()
  g=new G()
  for(let i=-4;i<5;i++){
    g.cyl(i*.27,0,0,.318,.07,P.iron,{rz:Math.PI/2,seg:12})
    g.cyl(i*.27,0,0,.154,.091,P.yellowD,{rz:Math.PI/2,seg:8})
    for(let j=0;j<6;j++){
      let a=1.0472*j
      g.box(i*.27,.319*Math.cos(a)-.046,.319*Math.sin(a),.074,.09,.121,P.alloy,{rx:a})
    }
  }
  result.tines=g.done()
  g=new G()
  // The auger is bolted to a folded boom and a pair of ram cylinders.
  for(const s of [-1,1]){
    const x=s*.326
    g.box(x,1.64,.092,.215,.411,1.56,P.yellow,{rx:-.88})
    g.box(x,1.685,1.202,.234,.447,1.97,P.yellow,{rx:.632})
    g.box(x*1.39,1.707,1.215,.048,.323,.95,P.alloy,{rx:.632,tile:tile.stripe,sideOnly:true})
    g.pipe(x*1.61,1.23,-.32,x*1.61,2.022,.34,.088,P.iron)
    g.pipe(x*1.61,1.17,-.37,x*1.61,1.79,.15,.133,P.alloy)
    g.pipe(x,2.61,.623,x,1.54,1.92,.081,0xa4a7a1)
    g.pipe(x,2.61,.623,x,2.21,1.11,.132,P.alloy)
    g.cyl(s*.48,2.38,.586,.187,.194,P.iron,{rz:Math.PI*.5})
    g.cyl(s*.584,2.38,.586,.096,.05,P.brass,{rz:Math.PI*.5})
    g.cyl(s*.52,1.47,-.86,.311,.776,P.alloy)
    for(const y of [1.62,2.16])g.cyl(s*.52,y,-.86,.34,.08,P.brass)
    g.box(s*.82,1.71,-.86,.055,.391,.134,P.cyan,{glow:.82})
    g.box(s*.865,1.27,-.175,.177,.675,.73,P.yellow,{tile:tile.badge,sideOnly:true})
    g.box(s*.151,1.867,1.709,.237,.142,.174,P.glow,{glow:1.85})
  }
  g.pipe(0,1.69,1.35,0,1.1,1.965,.395,P.alloy)
  g.pipe(0,1.38,1.8,0,1.125,1.991,.449,P.yellow)
  result.excavation=g.done()
  g=new G()
  for(let i=0;i<6;i++){
    const r=.513-i*.079
    g.cyl(0,i*.203,0,r,.208,P.alloy,{rt:r-.079,seg:12})
    for(let j=0;j<6;j++){
      let a=j*1.0472+i*.58
      g.box(r*Math.sin(a),i*.203,r*Math.cos(a),.125,.094,.071,i%2?P.iron:P.brass,{ry:a,rz:.2})
    }
  }
  result.auger=g.done()
  g=new G()
  for(const s of [-1,1])g.pipe(s*.34,1.11,1.14,s*.68,.79,1.91,.13,P.yellow)
  g.pipe(-.71,.79,1.91,.71,.79,1.91,.137,P.alloy)
  g.hazard(0,.78,2.06,.65,.166,.08)
  result.harvesting=g.done()
  for(const s of [-1,1]){
    g=new G()
    g.pipe(0,0,0,-s*.06,-.53,.17,.133,P.yellow)
    g.pipe(-s*.06,-.53,.17,-s*.37,-.68,.29,.077,P.iron)
    g.cyl(0,0,0,.156,.23,P.alloy,{rx:Math.PI/2})
    result[s<0?'left':'right']=g.done()
  }
  g=new G()
  for(const s of [-1,1]){
    g.tank(s*.38,1.37,-.5,.29,.75,P.iron,true)
    g.pipe(s*.47,1.72,-.41,s*.69,1.14,.72,.055,P.brass)
    g.box(s*.57,1.39,.16,.39,.47,.5,P.red)
  }
  g.hazard(0,1.43,-.96,1,.46,.08)
  result.maintenance=g.done()
  g=new G()
  g.cyl(0,0,0,.18,.062,P.alloy,{rx:Math.PI*.5,seg:14})
  for(let i=0;i<4;i++)g.box(0,-.03,.045,.36,.064,.054,P.yellow,{rz:i*Math.PI/4})
  result.spool=g.done()
  return result
}
export function dress(inst,geo,material) {
  const joints={tines:[0,.33,2.11],auger:[0,1.1,1.96],left:[-.68,.79,1.91],right:[.68,.79,1.91],spool:[0,1.64,-.99]}
  inst.fittings={}
  for(const [k,v] of Object.entries(geo)){
    const m=new T.Mesh(v,material)
    m.castShadow=true;m.visible=false
    if(joints[k])m.position.set(...joints[k])
    inst.body.add(m)
    inst.fittings[k]=m
  }
}
export function operate(inst,c,t,now) {
  inst.bed(c,now)
  if(inst.hauler)return
  const load=c.pack?.ready?c.pack:c.load
  const active=load?.ready?'hauling':operations[plots[c.fieldId]?.kind]?.tool||c.rig,working=c.acting&&!c.broken
  inst.crane.visible=!['hauling','excavation','agriculture'].includes(active)
  const spin=working?t:0
  const parts={auger:'excavation',tines:'agriculture',left:'harvesting',right:'harvesting',spool:'maintenance'}
  for(const [k,m] of Object.entries(inst.fittings)){
    m.visible=(parts[k]||k)===active||(k==='cargo'&&!!c.cargo)
    if(!m.visible)continue
    if(k==='auger')m.rotation.set(2.155,spin*6,0,'XYZ')
    if(k==='tines')m.rotation.x=spin*3.21
    if(k==='left'||k==='right')m.rotation.z=(k==='left'?1:-1)*(.073+.25*Math.sin(spin*2.41))
    if(k==='spool')m.rotation.z=spin*1.7
  }
}
