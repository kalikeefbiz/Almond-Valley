import * as T from 'three'
import {G,PAL as P,setSeed} from '../src/models.js'
import {TAU,plots,sourceId,route,door,range,radial} from './land.js'
import {randomStream} from './heartwell/asset/finishes.js'
import {towerPiped} from './supply.js'
import {trunk} from './structures.js'

// Feed the arbor along the curb. This is the same connection selected when
// validating the site. The water map shows the maximum straight-line reach.
export function mistLines(S){
  const g=new G()
  const paths=[]
  for(const b of S.buildings){
    const tower=b.type==='watertower'&&towerPiped(S,b)
    if(b.progress!=null||!tower&&(b.type!=='shade'||b.tower==null))continue
    const end=plots[b.id],src=plots[tower?(end.far?sourceId(end.zone):0):b.tower]
    const from=door(src.id),to=door(end.id)
    const inlet=tower?end:{x:end.x+Math.sin(end.rot)*3.6,z:end.z+Math.cos(end.rot)*3.6}
    const path=[src.id?src:radial(src.a,10),from,...route(from,to,1.03,S),inlet]
    for(let j=1;j<path.length;j++){
      const a=path[j-1],p=path[j]
      if(range(a,p)<.04)continue
      g.pipe(a.x,.09,a.z,p.x,.09,p.z,.108,P.copper,{seg:6,joint:true})
    }
    for(const p of [from,to]){
      g.cyl(p.x,.04,p.z,.118,.71,P.alloy)
      g.cyl(p.x,.68,p.z,.207,.12,P.brass)
      g.cyl(p.x,.81,p.z,.119,.14,P.glow,{glow:1.6})
    }
    paths.push({id:b.id,tower,curve:new T.CurvePath()})
    for(let j=1;j<path.length;j++){
      const a=path[j-1],p=path[j]
      if(range(a,p)>.04)paths.at(-1).curve.add(new T.LineCurve3(new T.Vector3(a.x,.23,a.z),new T.Vector3(p.x,.23,p.z)))
    }
  }
  if(!paths.length)return null
  const geo=g.done()
  geo.userData.paths=paths
  return geo
}

// Geometry around each outpost is built in coordinates of its approach road,
// with the Heartwell at the origin and the spring at metre 55.
function basin(i,found){
  const g=new G(),roll=randomStream(383+i)
  setSeed(483+i)
  if(i===0||i===3){
    const ox=i===0?-7.1:6.9
    for(let j=0;j<48;j++){
      const a=TAU*j/48,r=3.75+roll()*.68
      const x=ox+Math.sin(a)*r,z=55+Math.cos(a)*r*1.6
      g._push(new T.IcosahedronGeometry(.19+roll()*.62),j%3?P.stoneD:P.stone,{layer:6},x,.13,z)
      for(let k=0;k<3;k++)g.cone(x+.19*k,0,z-.5*roll(),.094,.51+roll(),j%2?P.greenD:P.green,{rz:.42*roll(),seg:4})
    }
    if(found){
      g._push(new T.CylinderGeometry(3.95,3.95,.048,32).scale(1,1,1.58),0x187777,{glow:.34},ox,.091,55)
      g._push(new T.CylinderGeometry(3.41,3.52,.06,24).scale(1,1,1.54),0x2e9aab,{glow:.46},ox,.133,55)
      for(let j=0;j<25;j++)g.box(ox+(roll()-.5)*4.3,.168,50.9+roll()*7.5,.36+roll()*.73,.009,.031,0x80ced6,{glow:.65})
    }
    if(i===3)for(let j=0;j<16;j++){
      const x=-11-roll()*13,z=50+roll()*13
      g.cyl(x,0,z,.22,2,P.timberD,{seg:6})
      g._push(new T.IcosahedronGeometry(1.37,0).scale(1,.85,1),j%2?P.greenD:0x64763e,{},x,2.32,z)
      g._push(new T.IcosahedronGeometry(.97),0x8b933d,{},x+.6,2.93,z)
    }
    if(found){
      for(let j=0;j<6;j++)g.box(ox-(ox>0?1:-1)*(3+j*.39),.4,55,.35,.17,2.36,P.plank)
      for(const s of [-1,1])g.box(ox,.0,55+s*1.06,.23,1.19,.22,P.timberD)
      g.pipe(ox,.67,55,0,.67,55,.184,P.alloy)
    }
  }else if(i===1){
    for(let j=0;j<34;j++){
      const x=-6.4-roll()*10,z=50.9+roll()*9
      g._push(new T.DodecahedronGeometry(.41+roll()*1.31).scale(1,roll()*3.1+.2,1),j%4?0x864532:P.rust,{layer:6},x,.3,z)
    }
    for(const s of [-1,1]){
      g.box(s*1.7+13,0,54,.43,6.7,.43,P.alloy,{rz:s*.166})
      g.box(s*1.7+13,0,55,.43,6.7,.43,P.alloy,{rz:s*.166})
      for(let j=0;j<3;j++)g.box(13,1.21+j*1.91,54,.25+j*.04,3.68-j*.4,.21,P.rust,{rz:s*.93})
    }
    g.box(12,6.26,54.63,7.4,.48,2.12,P.yellowD,{rz:.09})
    g.cyl(9.01,4.83,54.61,.059,1.44,P.alloy)
    g.hazard(9,4.42,54.61,.76,.57,.39)
    if(found)g.crates(11,52.33,6)
  }else{
    for(const x of [-11.8,7.4]){
      g.box(x,.18,53,3.18,.55,6.72,P.alloy,{ry:x*.043})
      for(const s of [-1,1])g.box(x+s*1.38,.68,53,.26,1.38,5.73,P.timberD)
      g.crates(x,53,5)
    }
    if(found)for(const x of [-10,0,10]){
      for(const s of [-1,1])g.cyl(x+3.72*s,.0,58,.13,7.43,P.iron)
      for(let j=0;j<4;j++)g.box(x,3+j*.87,58,7.42,.83,.044,j%2?P.tan:P.plank,{layer:7,rx:.21})
      g.pipe(x-3.92,2.73,58,x+3.92,2.73,58,.187,P.brass)
    }
  }
  return g.done()
}
function span(raised,broken){
  const g=new G()
  for(let j=0;j<16;j++){
    const z=41.9+j*.55
    const damage=broken&&j>=5&&j<10
    if(!damage){
      g.box(0,.024,z,3.32,.129,.51,raised?P.alloyL:j%3?P.timber:P.plank)
      for(const s of [-1,1]){
        g.box(s*.91,.151,z,.13,.037,.53,raised?P.brass:P.alloy)
        if(j%3===0){
          g.box(s*1.68,0,z,.21,1.03,.194,P.alloy)
          g.box(s*1.68,.93,z,.26,.24,.252,P.yellow)
        }
      }
    }else g.box(.29,.027,z,2.46,.13,.44,P.timberD,{ry:.42,rz:.11})
  }
  for(const s of [-1,1]){
    g.box(s*1.66,.81,46,.113,.13,8.64,P.timberD)
    if(raised){
      g.box(s*1.71,1.49,46,.226,.182,8.68,P.yellow)
      for(let j=0;j<6;j++)g.box(s*1.71,.84,42.43+j*1.42,.16,.176,2.06,P.alloy,{rx:j%2?.78:-.78})
    }
    g.lamp(s*1.88,0,42.31,2.35)
    g.lamp(s*1.88,0,49.94,2.35)
  }
  return g.done()
}
function pulse(){
  const g=new G()
  for(let i=0;i<4;i++)g.box(1.75,.764,i*9.47,.17,.048,1.66,0x6bddff,{glow:2.25})
  return g.done()
}

export function routes(scene,mat){
  const spans=[span(false,false),span(true,false),span(true,true)]
  const runner=pulse()
  const all=[0,1,2,3].map(i=>{
    const group=new T.Group(),p=plots[sourceId(i)]
    const mesh=(geo,cast=true)=>{
      const m=new T.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true
      group.add(m)
      return m
    }
    group.rotation.y=p.a
    group.userData.source=p.id
    scene.add(group)
    const land=[basin(i,false),basin(i,true)]
    const stone=mesh(land[0])
    const bridge=mesh(spans[0])
    const pipe=mesh(trunk(),false)
    const flow=mesh(runner,false)
    return {group,land,stone,bridge,pipe,flow}
  })
  return {
    visible:all.map(a=>a.group),
    update(S,t){
      for(const [i,a] of all.entries()){
        const r=S.regions[i],order=S.jobs.find(j=>j.zone===i)
        const stage=r.stage
        a.stone.geometry=a.land[Number(stage>0)]
        a.bridge.visible=stage>=2||order?.kind==='claim'&&order.done>=order.work*.45
        a.bridge.geometry=spans[r.integrity<=0?2:r.raised||order?.raised?1:0]
        a.pipe.visible=stage===3||order?.kind==='connect'
        if(a.pipe.visible){
          const progress=stage===3?1:order.done/order.work
          const n=a.pipe.geometry.attributes.position.count
          a.pipe.geometry.setDrawRange(0,Math.floor(n*progress/3)*3)
        }
        a.flow.visible=stage===3&&r.integrity>0&&S.buildings.some(b=>b.id===sourceId(i)&&b.delivery>.1)
        a.flow.position.z=21.98-(t*(r.integrity<40?.72:2.3)%8.22)
      }
    }
  }
}
