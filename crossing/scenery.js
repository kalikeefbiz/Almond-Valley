import * as T from 'three'
import {G, PAL as P, bridgeGeometry, trainGeometry, setSeed} from '../src/models.js'
import {TAU,radial,plots} from './land.js'
import {randomStream} from './heartwell/asset/finishes.js'

function groupOf(scene,geo,mat,entries,cast=false){
  const mesh=new T.InstancedMesh(geo,mat,entries.length)
  const dummy=new T.Object3D(),c=new T.Color()
  entries.forEach(([x,y,z,w,h,d,a,color],i)=>{
    dummy.position.set(x,y,z)
    dummy.rotation.set(0,a,0)
    dummy.scale.set(w,h,d);dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
    mesh.setColorAt(i,c.set(color))
  })
  mesh.castShadow=cast
  mesh.receiveShadow=true
  scene.add(mesh)
  return mesh
}
function grass(rnd) {
  const points=[],colors=[]
  for(let i=0;i<15;i++) {
    const r=rnd()*.47, a=i*2.4,x=r*Math.sin(a),z=r*Math.cos(a)
    const h=(.3+rnd()*.65)*(1.-r)
    const w=.04+rnd()*.075
    points.push(x-w,0,z-w*Math.sin(a),x+w,0,z+w*Math.sin(a),x*2.15,h,z*1.75)
    colors.push(.15,.11,.08,.35,.23,.17,1,.95,.82)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  return g
}
function juniper(rnd) {
  // Twisted forked trunks. Foliage clumps carry a darker underside.
  const g=new G()
  const branch=(x,y,z,a,h,r,n)=>{
    const end=[x+h*Math.sin(a)*.51,y+h,z+h*Math.cos(a)*.51]
    g.pipe(x,y,z,...end,r,0x604024,{bare:true,seg:5})
    if(n>0){
      for(let j=0;j<3;j++)branch(...end,a+j*2.1+rnd(),h*(.42+.56*rnd()),r*.52,n-1)
    }else{
      g._push(new T.IcosahedronGeometry(.68+rnd()*.59,0).scale(1,.71,1),rnd()<.5?0x737339:0x566230,{ry:rnd()*6},...end)
    }
  }
  branch(0,0,0,1.45,2,.18,2)
  return g.done()
}

export function scenery(scene,mat) {
  const rnd=randomStream(392)
  const place=(geo,x=0,y=0,z=0)=>{
    const m=new T.Mesh(geo,mat)
    m.castShadow=m.receiveShadow=true
    m.position.set(x,y,z)
    scene.add(m)
    return m
  }
  setSeed(5)
  const bridge=place(bridgeGeometry(264,12),0,0,-62)
  bridge.castShadow=false
  // Wrought braces under the elevated line, signal wire and yard lights.
  const rail=new G()
  rail.box(0,11.38,2.84,208,.39,.27,P.alloy)
  rail.box(0,11.81,2.87,208,.14,.24,P.brass)
  rail.box(0,13.65,2.62,208,.08,.09,P.iron)
  for(let x=-104;x<=104;x+=8){
    rail.box(x,8.45,3.04,1.86,.39,.32,P.alloy)
    rail.box(x,8.84,3.04,.56,3.65,.27,P.iron)
    rail.box(x,10.96,3.17,.81,.77,.18,P.yellowD)
    rail.box(x,13.12,2.62,.105,.58,.12,P.iron)
    if(x<104)for(const s of [-1,1]){
      rail.box(x+4+s*2,9.83,2.96,5.03,.31,.28,P.iron,{rz:s*-.592})
      rail.box(x+4+s*2,11.03,2.99,4.37,.2,.2,P.timberD,{rz:s*.32})
    }
    if(x%16===0){
      rail.box(x,12.48,2.49,.22,4.03,.21,P.timberD)
      rail.box(x,16.1,2.49,.32,.42,.31,P.glow,{glow:2.2})
      rail.box(x,16.52,2.49,.39,.14,.39,P.alloy)
      rail.box(x,15.21,2.49,.23,.19,1.53,P.alloy)
      if(x<96)for(const s of [-1,1])rail.box(x+8+4*s,15.04,3.13,8.07,.069,.065,P.iron,{rz:s*.085})
    }
    if(x%24===0)rail.banner(x,5.22,3.22,1.81,3.14)
  }
  place(rail.done(),0,0,-62).castShadow=false
  const train=place(trainGeometry(),0,12.7,-62)
  const rock=new T.DodecahedronGeometry(1)
  const pos=rock.attributes.position
  for(let i=0;i<pos.count;i++){
    let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const f=.97+.21*Math.sin(x*8.+y*2.2-z*5.)
    pos.setXYZ(i,x*f,y*(.84+.12*f),z*f)
  }
  rock.computeVertexNormals()
  const chips=[],stones=[],plants=[],woods=[]
  for(let i=0;i<3200;i++){
    const a=rnd()*TAU,r=13.4+rnd()*60
    const {x,z}=radial(a,r)
    const road=Math.min(Math.abs(r-15.5),Math.abs(r-27.5),Math.abs(r-41),Math.abs(x),Math.abs(z))
    if(road<1.65&&rnd()<.86)continue
    const w=(road<1.72?.04:r>60?.23:.09)*(.24+rnd()**3*2.2)
    const isPlant=road>1.73&&i%4===1
    const color=isPlant?[0xc0a355,0xbe8949,0x828341][i%3]:[0x794738,0xa36346,0xdb995e,0xb37850,0xcd8e62][i%5]
    ;(isPlant?plants:chips).push([x,0,z,w*2,w*(isPlant?2.7:1),w*1.6,a,color])
  }
  for(let i=0;i<420;i++) {
    const a=rnd()*TAU,r=63+rnd()*20
    const {x,z}=radial(a,r)
    const w=.41+rnd()**2*4.6
    stones.push([x,0,z,w,w*(.5+rnd()),w*.91,a,[0x833d2a,0x713d2a,0x97543b][i%3]])
    if(z>-58&&i%7===0)woods.push([x,0,z,1.02,w*.13+.68,1,rnd()*6,0xefdbaf])
  }
  const forest=[]
  for(let i=0;i<54;i++){
    const a=TAU*(.708+rnd()*.124),r=43.5+rnd()*16
    const {x,z}=radial(a,r)
    if(Math.abs(z)<3.5||plots.some(p=>p.r>40&&Math.hypot(x-p.x,z-p.z)<4.5))continue
    forest.push([x,0,z,.83+rnd()*.7,1+rnd()*1.59,.94+rnd(),rnd()*6,0xfff2bd])
  }
  const trees=juniper(rnd)
  const grove=groupOf(scene,trees,mat,forest,true)
  groupOf(scene,trees,mat,woods)
  groupOf(scene,new T.OctahedronGeometry(1),new T.MeshLambertMaterial(),chips)
  groupOf(scene,rock,new T.MeshLambertMaterial(),stones)
  groupOf(scene,grass(rnd),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),plants)
  const g=new G()
  const lamps=[]
  for(let i=0;i<16;i++){
    const a=TAU*(i+.5)/16
    const {x,z}=radial(a,17.44)
    g.lamp(x,0,z,2.74)
    g.cyl(x,0,z,.128,.8,P.alloy)
    g.cyl(x,.77,z,.134,.09,P.brass)
    lamps.push({x,y:2.91,z})
    if(i%4===1||i%4===2){
      const p=radial(a,17.74)
      g.cyl(p.x,0,p.z,.078,5,P.alloy)
      g.sphere(p.x,5,p.z,.135,P.yellow)
      g.banner(p.x+.49*Math.cos(a),3.05,p.z-.49*Math.sin(a),1.07,1.68,a)
    }
  }
  place(g.done())
  return {lamps,train,grove}
}
