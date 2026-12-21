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
// Low, wind-swept desert junipers. Each bank is a pair of trees,
// so cutting changes the silhouette instead of shrinking a single mesh.
function timber(g,j,rnd){
  for(let k=0;k<2;k++){
    const x=(j-1.5)*2.68+rnd()*1.5-.75,z=(k-.5)*3.7+rnd()*2.2-1.1
    const scale=.65+rnd()*.61,lean=(rnd()-.65)*.96,bark=0x674331
    const elbow=[x+lean,1.24*scale,z+.19]
    for(let i=0;i<4;i++){
      const a=i*1.57+rnd()
      g.pipe(x+Math.sin(a)*.64,.04,z+Math.cos(a)*.65,x,.47,z,.105,bark,{seg:5})
    }
    g.pipe(x,0,z,...elbow,.205*scale,bark,{seg:7})
    for(let b=0;b<5;b++){
      const a=b*2.4+j*1.45+k,dx=Math.sin(a),dz=Math.cos(a)
      const fork=[x+lean+dx*.65,scale*(1.56+b*.18),z+dz*.66]
      g.pipe(...elbow,...fork,.109*scale,bark,{seg:6})
      const tip=[x+lean+dx*1.24-.34,scale*(2.14+b*.28),z+dz*1.07]
      g.pipe(...fork,...tip,.068*scale,0x855637,{seg:5})
      const [tx,ty,tz]=tip
      for(let n=0;n<3;n++){
        const w=(n===0?1.07:.74)*scale
        const geo=new T.IcosahedronGeometry(1,0).scale(w,w*(.39+rnd()*.15),w*.77)
        g._push(geo,[0x43533c,0x687b4d,0x899054][n],{ry:a+.31*n,rz:lean*.12,layer:0},
          tx+n*.24*dz,ty+n*.225*scale,tz-n*.24*dx)
      }
    }
  }
}
function longhorn(g,j,rnd){
  for(let i=0;i<2;i++){
    const x=(j-1.5)*3.82+rnd()*1.4,z=-2.9+i*5.7+(rnd()-.5)*3.12
    const s=rnd()>.5?1:-1,coat=[0x80402a,0xbb7043,0x643b2a,0x8b5b3a][(j+i)%4]
    g._push(new T.IcosahedronGeometry(1,1).scale(.97,.52,.42),coat,{layer:7},x,1.09,z)
    g._push(new T.IcosahedronGeometry(.38).scale(1.1,1.11,1),i?P.tan:coat,{},x-.62*s,1.09,z)
    g.pipe(x-.81*s,1.28,z,x-1.08*s,.53,z+.17,.038,coat)
    const y=i?1.51:1.04
    g.pipe(x+.39*s,1.2,z,x+1.04*s,y,z,.283,coat)
    g.box(x+1.05*s,y-.19,z,.47,.49,.39,i?coat:P.tan,{rz:-.35*s})
    g.box(x+1.33*s,y-.2,z,.21,.21,.32,P.timberD)
    for(const u of [-1,1]){
      g.pipe(x+.96*s,y+.19,z+.12*u,x+1.07*s,y+.28,z+.75*u,.052,P.white)
      g.pipe(x+1.07*s,y+.28,z+.75*u,x+1.17*s,y+.52,z+.95*u,.034,P.tan)
      g.box(x+1.15*s,y+.075,z+.2*u,.05,.04,.04,P.alloy)
      for(const w of [-1,1]){
        const a=x+u*.6,b=z+w*.207,d=a+.094*u*w
        g.pipe(a,1.02,b,d,.39,b,.098,coat)
        g.pipe(d,.39,b,a+.12*w,.035,b,.061,P.timberD)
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
  if(kind==='herd'||kind==='wood'){
    // Clusters along a dry wash. Leave exposed sand between tufts.
    for(let n=0;n<18;n++){
      const x=(rnd()-.5)*(kind==='herd'?15:9),z=(rnd()-.5)*7+.23*x
      const size=.22+rnd()*.54
      for(let j=0;j<5;j++){
        const a=rnd()*TAU
        g.cone(x+.39*Math.cos(a),0,z+.39*Math.sin(a),.09,size*(.47+rnd()*.54),
          [0xaba04f,0x697133,0x967637,0x937a38,0x858443][j],{seg:4,rz:.63*Math.cos(a)})
      }
      if(n%3===0)chunk(g,x,.045,z,size*.59,.14,size*.38,0x916341,rnd)
    }
    return
  }
  const colors=mine?[0x674c40,0x564641,0x352e32]:[0x94643a,0x946242]
  for(let i=0;i<12;i++){
    const r=1.9+1.11*rnd(),a=TAU*i/12
    g.cyl(2.69*Math.sin(a),.018,1.79*Math.cos(a),r,.018+.019*rnd(),colors[i%colors.length],{seg:7,ry:a,layer:5})
  }
  for(let i=0;i<54;i++){
    const a=i*2.42,x=Math.sin(a)*(3.18+rnd()*2.52),z=Math.cos(a)*(2.6+rnd()*1.13)
    const w=.077+rnd()**3*.4
    chunk(g,x,.03,z,w,w*.87,w*.8,i%4===0?P.stoneD:colors[0],rnd)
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
  }
  g.box(-4.31,0,2.1,.17,3.88,.17,P.timberD)
  g.box(-4.03,3.38,2.1,.93,.119,.14,P.plank)
  g.cyl(-3.69,2.93,2.1,.062,.48,P.alloy,{seg:5})
  g.cyl(-3.69,2.61,2.1,.18,.36,P.glow,{glow:2.3,seg:6})
  g.cone(-3.69,2.96,2.1,.265,.16,P.alloy)
  g.banner(-4.29,3.67,2.14,.79,1.48)
  g.barrel(-4.38,0,2.96)
}
const builders={herd:longhorn,wood:timber,scrap:wreck}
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
        if(f.kind==='herd'){
          const phase=S.time*.14+i*1.69
          bank.position.z=Math.sin(phase)*.67
          bank.position.x=Math.cos(phase*.93)*.42
          bank.rotation.y=Math.sin(phase*.69)*.16
        }else bank.position.z=f.automated?-2.55:0
      }
    }
  }}
}
