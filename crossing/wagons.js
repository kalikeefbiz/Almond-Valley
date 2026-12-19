import * as T from 'three'
import {G,PAL as P,setSeed} from '../src/models.js'

function coach(){
  setSeed(452)
  const g=new G()
  g.box(0,.46,0,1.65,.32,3.62,P.alloy)
  g.box(0,.78,0,1.89,.14,3.65,P.plank)
  g.box(0,.92,1.33,1.7,.61,.82,P.yellow)
  for(let j=0;j<5;j++)g.box(0,.99+j*.098,1.76,.94,.055,.08,P.alloy)
  for(const s of [-1,1]){
    g.box(.897*s,.86,-.43,.094,.6,2.76,P.timber)
    for(const k of [-1.72,-.44,.82])g.box(.922*s,.77,k,.14,.84,.11,P.alloyL)
    g.box(.89*s,1.42,-.47,.134,.096,2.8,P.yellowD)
    g.box(.69*s,1.18,1.785,.22,.15,.084,P.glow,{glow:2.54})
    g.box(0,.91,1.344*s-.427,1.77,.53,.086,P.timberD)
    g.cyl(s*.53,1.46,1.31,.226,.41,P.iron)
    g.cyl(s*.53,1.8,1.31,.173,.13,P.brass)
  }
  g.cyl(0,1.5,1.29,.259,.69,P.alloy)
  g.cyl(0,1.59,1.29,.27,.372,P.cyan,{glow:1.7})
  g.hazard(0,.73,1.86,1.87,.29,.12)
  g.hazard(0,1.13,-1.827,1.53,.274,.098)
  return g.done()
}
function axle(){
  const g=new G()
  g.cyl(0,0,0,.117,2.22,P.alloyL,{rz:Math.PI/2})
  for(const s of [-1,1]){
    const o={rz:Math.PI/2,seg:14}
    g.cyl(s*.95,0,0,.47,.27,P.alloy,o)
    g.cyl(s*1.104,0,0,.356,.062,P.brass,o)
    g.cyl(s*1.14,0,0,.25,.05,P.alloyL,o)
    for(let j=0;j<4;j++)g.box(1.185*s,-.042,0,.042,.084,.55,P.yellowD,{rx:j*Math.PI/4})
    g.cyl(s*1.2,0,0,.138,.065,P.iron,o)
  }
  return g.done()
}
function cargo(k){
  const g=new G()
  for(let j=0;j<3;j++)for(let t=0;t<4;t++){
    const x=(t-1.5)*.397,y=1.09+j*.331
    if(k==='wood')g.cyl(x,y,-.42,.206,2.53,P.timber,{seg:7,rx:Math.PI/2})
    else if(k==='metal'||k==='coal'){
      for(let i=0;i<5;i++)g._push(new T.IcosahedronGeometry(.36),k==='coal'?0x25262f:P.rust,{rx:j+.25*t},x,y+.15*Math.cos(j*t+i),i*.47-1.35)
    }else g.box(x,y-.11,-.4,.38,.329,2.29,k==='food'?P.tan:P.iron)
  }
  for(const z of [-1.25,.28])g.box(0,1.991,z,1.84,.077,.129,P.alloy)
  return g.done()
}
export function wagonFleet(scene,mat){
  let body,gear
  const loads={},models=[],visible=[]
  function spawn(){
    body??=coach();gear??=axle()
    const root=new T.Group()
    const mesh=geo=>{
      const m=new T.Mesh(geo,mat)
      m.castShadow=m.receiveShadow=true;root.add(m)
      return m
    }
    mesh(body)
    const front=mesh(gear),back=mesh(gear),crate=mesh(body)
    front.position.set(0,.47,1.17);back.position.set(0,.47,-1.16)
    scene.add(root);visible.push(root)
    return {root,front,back,crate}
  }
  return {visible,draw(view,S,dt,alpha){
    let number=0
    for(const b of S.buildings)if(b.wagon){
      const w=b.wagon,pose=view.pose(w,dt,alpha,true)
      if(!view.camera.inView(pose,3.1))continue
      const {root,front,back,crate}=models[number]??=spawn()
      number++
      root.visible=true;root.userData.wagon=b.id
      root.position.set(pose.x,0,pose.z);root.rotation.y=pose.face
      front.rotation.x=back.rotation.x=pose.stride??0
      crate.visible=!!w.pack
      if(w.pack)crate.geometry=loads[w.pack.key]??=cargo(w.pack.key)
    }
    for(let i=number;i<visible.length;i++)visible[i].visible=false
  }}
}
