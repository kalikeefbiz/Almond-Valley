import {springBank,installModel} from './siteMachines.js'
import * as T from 'three'
import {G,PAL as P,setSeed} from '../src/models.js'
import {randomStream} from './heartwell/asset/finishes.js'
import {plots,TAU,clamp} from './land.js'
import {remaining,stockpiled,buffer} from './fields.js'

// Each face is viewed from the road (+z). Four removable banks expose the
// scar, rails, shoring and stumps underneath as the shift empties the site.
const iron=[0x7f372a,0xc46135,0x864328,0xa1452c,0x964428]
const coal=[0x282835,0x474956,0x424451,0x1d2028,0x343642]
function chunk(g,x,y,z,w,h,d,color,rnd,layer=2){
  const geo=new T.DodecahedronGeometry(1).scale(w,h,d)
  g._push(geo,color,{layer,ry:rnd()*.8,rz:(rnd()-.5)*.49},x,y,z)
}
function seam(g,kind,j,rnd){
  const colors=kind==='metal'?iron:coal
  const x=(j-1.5)*2.15,h=1.3+(j===1||j===2?1:.34)*rnd()*2.8
  for(let k=0;k<7;k++){
    const z=-1.15+rnd()*2.91,y=(1-(z+1.15)*.18)*h
    const ox=x+(rnd()-.5)*1.77
    const w=.72+rnd()*.91
    chunk(g,ox,y*.16,z,w,y*.95,w*.99,colors[k%5],rnd,6)
    chunk(g,ox,y*.48,z+.51,.91,.136,1.02,kind==='metal'?0xd68c4d:0x51526b,rnd,4)
  }
  for(let k=0;k<26;k++){
    const w=.11+rnd()**2*.49
    chunk(g,x+(rnd()-.5)*2.74,w*.32,1.27+rnd()*1.96,w,w*.92,w*.77,colors[k%5],rnd,6)
  }
}
function timber(g,j,rnd){
  for(let k=0;k<3;k++){
    const x=(j-1.5)*2.06+(k-1)*.7,z=-2+k*1.54
    const size=.72+rnd()*.62
    g.cyl(x,0,z,.23*size,3.92*size,P.timberD,{seg:7,rt:.092})
    for(let q=0;q<7;q++){
      const a=q*2.15,dx=Math.sin(a),dz=Math.cos(a)
      g.pipe(x,1.57*size+q*.21,z,x+dx*.77,2.79*size+q*.24,z+dz*.83,.07,P.timberD)
      chunk(g,x+dx*.74,2.92*size+q*.28,z+dz*.81,1.17*size,.89*size,1.23*size,[0x30482b,0x4c6031,0x767f3c,0x525e32][q%4],rnd,0)
    }
  }
  for(let i=0;i<5;i++){
    const x=(j-1.5)*2.06+(i%3-1)*.47,y=.24+Math.floor(i/3)*.41
    g.cyl(x,y,2.29,.235,2,P.timberD,{rx:1.57,seg:8})
    g.cyl(x,y,3.3,.197,.027,P.plank,{rx:1.57,seg:8})
    g.cyl(x,y,3.32,.102,.029,P.timber,{rx:1.57,seg:8})
  }
}
function pronghorn(g,j,rnd){
  for(let i=0;i<2;i++){
    const x=(j-1.5)*2.18,z=-1.52+i*2.71+(rnd()-.5)*1.34
    const s=j%2?1:-1
    const coat=i?0xb47847:0xa1643e
    g._push(new T.IcosahedronGeometry(1,1).scale(.66,.31,.23),coat,{layer:7},x,.98,z)
    g._push(new T.IcosahedronGeometry(.24).scale(1,.93,.87),P.tan,{},x-.43*s,.97,z)
    g.pipe(x+.32*s,1,z,x+.64*s,1.52,z,.158,coat)
    g.pipe(x+.51*s,1.17,z,x+.67*s,1.41,z,.075,P.white)
    g.box(x+.71*s,1.46,z,.342,.19,.19,coat,{rz:-.28*s})
    g.box(x+.874*s,1.433,z,.087,.103,.143,P.alloy)
    for(const u of [-1,1]){
      g.box(x+.65*s,1.63,z+.08*u,.06,.196,.08,P.tan,{rx:u*.87})
      g.cyl(x+.57*s,1.79,z+.053*u,.04,.395,P.alloy,{rz:.24*s,rt:.008,seg:4})
      g.box(x+.738*s,1.57,z+.102*u,.046,.039,.039,P.alloy)
      for(const w of [-1,1]){
        const a=x+u*.38,b=z+w*.121,d=a+.094*u*w
        g.pipe(a,.97,b,d,.39,b,.058,coat)
        g.pipe(d,.39,b,a+.12*w,.05,b,.036,P.timberD)
      }
    }
  }
}
function wreck(g,j,rnd){
  const x=(j-1.5)*2.03
  for(let i=0;i<9;i++){
    const z=-1.9+rnd()*3.6
    g.box(x+rnd()*.29,.09+i*.138,z,1.99,.15,.61,i%2?P.rust:P.alloyL,{rz:(rnd()-.5)*.91,ry:rnd()*2})
  }
  for(let i=0;i<5;i++)g.cyl(x+.17*i,.37+.368*rnd(),2,.26,1.85,P.iron,{rx:1.57,rz:i*.11})
  g.cyl(x,1.24,1.36,.74,.19,P.alloy,{rx:1.43,seg:12})
  g.cyl(x,1.26,1.46,.53,.21,P.rust,{rx:1.43,seg:10})
  g.cyl(x,1.29,1.59,.29,.29,P.iron,{rx:1.43,seg:10})
}
function yard(g,kind,rnd){
  const mine=kind==='coal'||kind==='metal'
  const colors=mine?[0x674c40,0x564641,0x352e32]:kind==='herd'?[0x72682e,0x826d35]:[0x94643a,0x946242]
  for(let i=0;i<12;i++){
    const r=1.9+1.11*rnd(),a=TAU*i/12
    g.cyl(2.69*Math.sin(a),.018,1.79*Math.cos(a),r,.018+.019*rnd(),colors[i%colors.length],{seg:7,ry:a,layer:5})
  }
  for(let i=0;i<54;i++){
    const a=i*2.42,x=Math.sin(a)*(3.18+rnd()*2.52),z=Math.cos(a)*(2.6+rnd()*1.13)
    const w=.077+rnd()**3*.4
    if(kind==='herd'||kind==='wood'){
      g.cone(x,0,z,.145,.32+w,P.greenD,{seg:4,rz:.26})
      g.cone(x+.21,0,z+.19,.117,.29+w,P.green,{seg:4,rz:-.57})
    }else chunk(g,x,.03,z,w,w*.87,w*.8,i%4===0?P.stoneD:colors[0],rnd)
  }
  if(mine||kind==='scrap'){
    for(let i=0;i<11;i++)g.box(3.42,.048,3.76-i*.67,1.71,.12,.24,P.timber)
    for(const s of [-1,1]){
      g.box(3.42+s*.54,.15,.59,.078,.075,7.17,P.iron)
      for(const u of [-1,1])g.cyl(3.42+s*.53,.46,2.11+u*.55,.25,.16,P.alloy,{rz:1.57,seg:8})
      g.box(3.42+s*.63,.53,2.11,.088,.83,1.83,P.alloyL,{rz:s*-.18})
    }
    g.box(3.42,.5,2.11,1.34,.2,1.81,P.alloy)
    for(const z of [1.22,3]){
      g.box(3.42,.51,z,1.33,.83,.086,P.timber)
      g.hazard(3.42,1.2,z,1.51,.175,.14)
    }
    for(let j=0;j<4;j++){
      g.box(-4.17+j*2.37,0,-2.49,.36,2.08,.34,P.timberD)
      g.box(-4.17+j*2.37,1.87,-2.49,.38,.16,.38,P.yellow)
    }
    g.box(-.64,1.52,-2.52,7.87,.36,.31,P.timber)
  }else{
    for(let j=0;j<4;j++)for(let k=0;k<3;k++)if(kind==='wood'){
      const x=(j-1.5)*2.06+(k-1)*.7,z=-2+k*1.54
      g.cyl(x,.0,z,.31,.29,P.timberD,{seg:7})
      g.cyl(x,.29,z,.26,.022,P.plank,{seg:7})
    }
    for(let i=0;i<6;i++)g.box(-4.7+i*1.88,0,-3.7,.16,1.33,.17,P.timberD)
    for(const y of [.46,1.01])g.box(0,y,-3.7,9.41,.13,.1,P.plank)
  }
  g.box(-4.31,0,2.1,.17,3.88,.17,P.timberD)
  g.box(-4.03,3.38,2.1,.93,.119,.14,P.plank)
  g.cyl(-3.69,2.93,2.1,.062,.48,P.alloy,{seg:5})
  g.cyl(-3.69,2.61,2.1,.18,.36,P.glow,{glow:2.3,seg:6})
  g.cone(-3.69,2.96,2.1,.265,.16,P.alloy)
  g.banner(-4.29,3.67,2.14,.79,1.48)
  g.barrel(-4.38,0,2.96)
}
const builders={herd:pronghorn,wood:timber,scrap:wreck}
export function fieldModels(scene,mat){
  const logs=new G()
  for(let i=-1;i<=1;i++){
    logs.cyl(-1.4,.19,i*.39,.18,2.8,P.timberD,{rz:-Math.PI/2,seg:8})
    logs.cyl(1.4,.19,i*.39,.15,.025,P.plank,{rz:-Math.PI/2,seg:8})
  }
  const bundle=logs.done()
  // The rail cart and the crib beside it fill from the same saved bay.
  const loads=new Map()
  function loadLayer(kind,i){
    const key=kind+i
    if(!loads.has(key)){
      const g=new G(),rnd=randomStream(747+i)
      const x=i===0?3.42:-1.6,y=i===0?1.14:.23+(i-1)*.38,z=i===0?2.11:3.72
      if(kind==='scrap'){
        for(let j=0;j<6;j++)g.box(x,y+j*.056,z+(j%3-1)*.36,i?2.5:1,.13,.26,j%2?P.alloyL:P.rust,{ry:(rnd()-.5)*.34})
      }else for(let j=0;j<18;j++)chunk(g,x+(rnd()-.5)*(i?2.4:1),y+rnd()*.15,z+(rnd()-.5)*1.08,.34,.27,.36,(kind==='metal'?iron:coal)[j%5],rnd)
      loads.set(key,g.done())
    }
    return new T.Mesh(loads.get(key),mat)
  }
  const models=new Map(),faces=[],roots=new Map()
  function geometry(kind){
    if(kind==='spring'){
      if(!models.has(kind))models.set(kind,[springBank()])
      return models.get(kind)
    }
    if(!models.has(kind)){
      const rnd=randomStream(7341+kind.length)
      setSeed(4149)
      const base=new G()
      yard(base,kind,rnd)
      const banks=Array.from({length:4},(_,i)=>{
        const g=new G()
        if(builders[kind])builders[kind](g,i,rnd)
        else seam(g,kind,i,rnd)
        return g.done()
      })
      models.set(kind,[base.done(),...banks])
    }
    return models.get(kind)
  }
  return {faces,update(S,camera,t){
    for(const root of faces)root.visible=false
    for(const f of S.fields){
      const p=plots[f.id]
      let root=roots.get(f.id)
      if(!root){
        root=new T.Group()
        root.position.set(p.x,0,p.z);root.rotation.y=p.rot
        root.userData.field=f.id
        for(const geo of geometry(f.kind)){
          const m=new T.Mesh(geo,mat)
          m.castShadow=m.receiveShadow=true;root.add(m)
        }
        if(f.kind==='wood')root.userData.logs=Array.from({length:4},(_,i)=>{
          const layer=new T.Mesh(bundle,mat)
          layer.position.set(1.7,i*.36,3.35)
          layer.castShadow=true
          root.add(layer)
          return layer
        })
        if(stockpiled(f)&&f.kind!=='wood')root.userData.pile=Array.from({length:4},(_,i)=>{
          const layer=loadLayer(f.kind,i)
          layer.castShadow=true;root.add(layer)
          return layer
        })
        faces.push(root);roots.set(f.id,root);scene.add(root)
      }
      root.visible=camera.inView(p,9)
      if(!root.visible)continue
      if(f.automated&&!root.userData.machine)root.userData.machine=installModel(root,f.kind,mat)
      root.userData.logs?.forEach((layer,i)=>{layer.visible=!f.automated&&f.bay>i*9})
      root.userData.pile?.forEach((layer,i)=>{layer.visible=!f.automated&&f.bay>buffer(f)*i/4})
      const machine=root.userData.machine
      if(machine){
        machine.rig.visible=!!f.automated
        if(f.automated)machine.update(f,t)
      }
      if(f.kind==='spring')continue
      const level=clamp(remaining(S,f)/p.limit)
      for(let i=1;i<=4;i++){
        const bank=root.children[i]
        bank.visible=level>(i-1)*.25
        bank.position.z=f.automated?-2.55:0
      }
    }
  }}
}
