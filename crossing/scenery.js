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

function saltbrush(){
  // Rosettes with tapered, bent leaves. One inexpensive mesh is shared by
  // hundreds of plants, including the sheltered pockets between houses.
  const points=[],colors=[]
  for(let j=0;j<20;j++){
    const a=j*2.399
    const h=.22+.017*(j%17),r=.52-h*.64
    const x=Math.sin(a),z=Math.cos(a),dx=z*.042,dz=-x*.042
    const leaf=[[-dx,0,-dz],[dx,0,dz],[x*r*.38,h*.57,z*r*.38],[x*r,h,z*r]]
    for(const k of [0,1,2,0,2,3,1,3,2]){
      points.push(...leaf[k])
      const light=[.21,.34,.57,.96][k]
      colors.push(.53*light,.63*light,.38*light)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [key,data] of [['position',points],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
  geo.computeVertexNormals()
  return geo
}

function cactus() {
  const g=new G()
  g.cyl(0,0,0,.2,2.5,0x596c39,{rt:.156,seg:7})
  g.sphere(0,2.5,0,.148,0x83904c,{seg:6,half:true})
  for(const s of [-1,1]){
    const y=s>0?1.42:.83
    g.pipe(0,y,0,s*.47,y+.21,0,.11,0x495e2d,{bare:true,seg:5})
    g.cyl(s*.47,y+.19,0,.12,.7,0x647842,{rt:.088,seg:6})
    g.sphere(s*.47,y+.88,0,.093,0x962b18,{seg:5,half:true})
  }
  return g.done()
}

export function scenery(scene,mat,sky) {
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
    const a=rnd()*TAU,r=120+rnd()*18
    const {x,z}=radial(a,r)
    const w=.41+rnd()**2*4.6
    if(Math.min(Math.abs(x),Math.abs(z))<w+6.4||Math.abs(a/TAU-41.5/48)<.023)continue
    stones.push([x,0,z,w,w*(.5+rnd()),w*.91,a,[0x833d2a,0x713d2a,0x97543b][i%3]])
    if(z>-58&&i%7===0)woods.push([x,0,z,1.02,w*.13+.68,1,rnd()*6,0xefdbaf])
  }
  const forest=[]
  for(let i=0;i<48;i++){
    const a=TAU*(.726+rnd()*.12),r=44.5+rnd()*12
    const {x,z}=radial(a,r)
    if(Math.abs(z)<3.5||x<-49&&Math.abs(z)<10||plots.some(p=>p.r>40&&Math.hypot(x-p.x,z-p.z)<4.5))continue
    forest.push([x,0,z,.73+rnd()*.53,.35+rnd()*.54,.74+rnd()*.54,rnd()*6,0xfff2bd])
  }
  const trees=juniper(rnd)
  const grove=groupOf(scene,trees,mat,forest,true)
  groupOf(scene,trees,mat,woods)
  const grit=groupOf(scene,new T.OctahedronGeometry(1),new T.MeshLambertMaterial(),chips)
  const cliffs=new T.MeshLambertMaterial({flatShading:true})
  cliffs.onBeforeCompile=sh=>{
    sh.uniforms.clay=sky.stone
    sh.vertexShader='varying vec3 gritP;\n'+sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngritP=(instanceMatrix*vec4(position,1.)).xyz;')
    sh.fragmentShader='varying vec3 gritP; uniform sampler2D clay;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec4 seam=texture2D(clay,vec2(gritP.x-gritP.z,.66*gritP.y)*.084);
      diffuseColor.rgb*=(.33+seam.r*.79+seam.a*.44)*(.73+.5*smoothstep(-.76,.36,sin(gritP.y*5.1+gritP.z*.3+seam.b)));
    `)
  }
  groupOf(scene,rock,cliffs,stones)
  const agaves=[],cacti=[]
  for(let i=0;i<710;i++){
    const a=rnd()*TAU,rr=18+rnd()*107
    const {x,z}=radial(a,rr)
    if(Math.min(Math.abs(x),Math.abs(z),Math.abs(rr-27.5),Math.abs(rr-41),Math.abs(rr-60),Math.abs(rr-75),Math.abs(rr-90),Math.abs(rr-105))<2)continue
    if(plots.some(p=>Math.hypot(x-p.x,z-p.z)<3.85))continue
    const h=.4+rnd()*.96
    if(rr>46&&i%4===1)cacti.push([x,0,z,h,h,h,a,0xfff1d3])
    for(let j=0;j<3;j++){
      const w=h*(.43+rnd()*.75)
      agaves.push([x+rnd()-.45,0,z+rnd()-.45,w,w,w,rnd()*6.28,j?0xd9b663:0x9dbc7c])
    }
  }
  const brush=groupOf(scene,saltbrush(),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),agaves)
  groupOf(scene,cactus(),mat,cacti,true)
  const grasses=groupOf(scene,grass(rnd),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),plants)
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
  function detail(cam,lite){
    const distance=cam.now.r
    // At map scale individual pebbles and blades are subpixel.
    grit.visible=distance<(lite?52:110)
    grasses.visible=distance<(lite?60:120)
    brush.visible=distance<(lite?74:138)
  }
  return {lamps,train,grove,detail}
}
