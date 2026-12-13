import {operations} from './fields.js'
import {plots} from './land.js'
import * as T from 'three'
import {G,PAL as P} from '../src/models.js'

// Attachment pivots sit on the actual walking chassis, in pre-scale model space.
export function attachments(){
  const result={}
  let g=new G()
  for(let i=0;i<3;i++){
    g.cyl(.0,1.37+i*.24,-.27,.142,1.76,P.timber,{rx:Math.PI/2})
    for(const x of [-.28,.28])g.cyl(x,1.34+i*.24,-.26,.143,1.71,P.timberD,{rx:Math.PI/2})
  }
  for(const z of [-.77,.24])g.hazard(0,1.4,z,1,.086,.09)
  result.logs=g.done()
  g=new G()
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
    g.tank(s*.38,1.43,-.61,.336,.638,P.brass,true)
    g.pipe(s*.53,.87,1.32,s*.53,.58,1.99,.035,P.iron)
  }
  result.agriculture=g.done()
  g=new G()
  for(let i=-4;i<5;i++){
    g.cyl(i*.27,0,0,.318,.07,P.iron,{rz:Math.PI/2,seg:12})
    g.cyl(i*.27,0,0,.154,.091,P.yellowD,{rz:Math.PI/2,seg:8})
    for(let j=0;j<6;j++){
      let a=1.0472*j
      g.box(i*.27,.319*Math.cos(a)-.046,.319*Math.sin(a),.074,.09,.121,P.timberD,{rx:a})
    }
  }
  result.tines=g.done()
  g=new G()
  for(const s of [-1,1]){
    g.pipe(s*.51,1.38,.09,s*.32,1.13,1.66,.111,P.yellow)
    g.pipe(s*.35,.56,.88,s*.4,1.07,1.33,.091,P.iron)
  }
  g.pipe(0,.96,1.11,0,.76,1.9,.391,P.yellow)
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
  g=new G()
  for(const x of [-.66,.66])for(const z of [-.84,.55]){
    g.box(x,1.31,z,.08,.94,.081,P.yellow)
    g.box(x,2.21,z,.094,.067,.094,P.iron)
  }
  g.box(0,1.32,-.116,1.35,.147,1.71,P.timber)
  result.hauling=g.done()
  return result
}
export function dress(inst,geo,material) {
  const joints={tines:[0,.33,2.11],auger:[0,.76,1.86],left:[-.68,.79,1.91],right:[.68,.79,1.91],spool:[0,1.64,-.99]}
  inst.fittings={}
  for(const [k,v] of Object.entries(geo)){
    const m=new T.Mesh(v,material)
    m.castShadow=true;m.visible=false
    if(joints[k])m.position.set(...joints[k])
    inst.body.add(m)
    inst.fittings[k]=m
  }
}
export function operate(inst,c,t) {
  const load=c.pack?.ready?c.pack:c.load
  const active=load?.ready?'hauling':operations[plots[c.fieldId]?.kind]?.tool||c.rig,working=c.acting&&!c.broken
  const spin=working?t:0
  const parts={auger:'excavation',tines:'agriculture',left:'harvesting',right:'harvesting',spool:'maintenance'}
  for(const [k,m] of Object.entries(inst.fittings)){
    m.visible=(parts[k]||k)===active||(k==='cargo'&&(!!c.cargo||load&&load.key!=='wood'))||(k==='logs'&&(active==='harvesting'&&working||load?.key==='wood'))
    if(!m.visible)continue
    if(k==='auger')m.rotation.set(1.929,spin*6,0,'XYZ')
    if(k==='tines')m.rotation.x=spin*3.21
    if(k==='left'||k==='right')m.rotation.z=(k==='left'?1:-1)*(.073+.25*Math.sin(spin*2.41))
    if(k==='spool')m.rotation.z=spin*1.7
    if(k==='logs')m.position.y=Math.sin(spin*2.41)*.077
  }
}
