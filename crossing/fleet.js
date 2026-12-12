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
  for(let i=-4;i<5;i++)
    g.cyl(i*.27,.33,2.11,.319,.07,P.iron,{rz:Math.PI/2,seg:9})
  result.agriculture=g.done()
  g=new G()
  g.pipe(0,.96,1.11,0,.76,1.9,.37,P.yellow)
  for(let i=0;i<6;i++){
    g.cyl(0,.74-i*.077,1.86+i*.199,.516-i*.08,.243,i%2?P.iron:P.alloy,{rx:1.92,rt:.44-i*.078})
  }
  result.excavation=g.done()
  g=new G()
  for(const s of [-1,1]){
    g.pipe(s*.34,1.11,1.14,s*.68,.79,1.91,.13,P.yellow)
    g.pipe(s*.68,.79,1.91,s*.62,.26,2.08,.133,P.yellow)
    g.pipe(s*.62,.26,2.08,s*.31,.11,2.2,.077,P.iron)
  }
  result.harvesting=g.done()
  g=new G()
  g.tank(.38,1.37,-.5,.29,.75,P.iron,true)
  g.tank(-.38,1.37,-.5,.29,.75,P.iron,true)
  g.hazard(0,1.43,-.96,1,.46,.08)
  result.maintenance=g.done()
  return result
}
export function dress(inst,geo,material) {
  inst.fittings={}
  for(const [k,v] of Object.entries(geo)){
    const m=new T.Mesh(v,material)
    m.castShadow=true;m.visible=false
    inst.body.add(m)
    inst.fittings[k]=m
  }
}
export function operate(inst,c,t) {
  const active=c.rig
  for(const [k,m] of Object.entries(inst.fittings)){
    m.visible=k===active||(k==='cargo'&&!!c.cargo)||(k==='logs'&&active==='harvesting'&&c.acting)
    if(m.visible&&c.acting&&['agriculture','excavation','harvesting'].includes(k))m.rotation.x=Math.sin(t*2.94)*.053
  }
}
