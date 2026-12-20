import * as T from 'three'
import {G,PAL as P,setSeed} from '../src/models.js'
import {basins,range,TAU,radial,clamp} from './land.js'
import {randomStream} from './heartwell/asset/finishes.js'

// The trail, the map and each traveller sample the same surveyed centreline.
// Planks and verge posts are merged in construction order for partial builds.
function way(d,start,stop,paved){
  const g=new G()
  for(let k=start;k<stop;k++){
    const a=d.spine[k],b=d.spine[k+1]
    const l=range(a,b),yaw=Math.atan2(b.x-a.x,b.z-a.z)
    const n=Math.ceil(l/.73)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      if(paved||k<3||k===5||k===9)g.box(x,.003,z,paved?4.35:3.35,.052,l/n-.045,j%3?P.timber:P.plank,{ry:yaw})
      for(const s of [-1,1]){
        const dx=Math.cos(yaw)*s,dz=-Math.sin(yaw)*s
        if(paved)g.box(x+.91*dx,.055,z+.91*dz,.115,.072,l/n+.039,P.alloyL,{ry:yaw})
        if(j!==0&&j!==Math.floor(n/2))continue
        const vx=x+(paved?2.29:1.89)*dx,vz=z+(paved?2.29:1.89)*dz
        const height=paved?1.13:.67
        g.box(vx,0,vz,.19,height,.19,P.timberD,{ry:yaw})
        if(paved)g.cyl(vx,height-.31,vz,.153,.16,P.brass,{seg:6})
        g.box(vx,height-.15,vz,.22,.18,.22,P.yellow,{ry:yaw})
        if(s===1&&j===0)g.lamp(vx,0,vz,2.15)
      }
    }
  }
  return g.done()
}
function gate(){
  const g=new G()
  for(const s of [-1,1]){
    g.box(3.26*s,.02,0,1.1,.69,1.1,P.stoneD)
    g.box(3.26*s,.69,0,.43,6.36,.45,P.timber)
    g.box(s*3.26,.69,0,.57,.87,.57,P.alloy)
    g.box(s*3.26,5.82,0,.51,.58,.57,P.yellowD)
    g.box(s*2.75,4.72,0,.24,1.92,.21,P.plank,{rz:.62*s})
    g.lamp(3.26*s,6.84,0,.52)
    g.banner(4.02*s,4.14,-.05,1.43,2.35)
  }
  g.box(0,6.4,0,9.78,.39,.41,P.timberD)
  g.hazard(0,6.06,0,3.45,.6,.55)
  return g.done()
}
function camp(){
  const g=new G()
  for(let i=0;i<15;i++)g.box(0,0,(i-7)*.47,7.43,.18,.45,i%3?P.timber:P.plank)
  for(const x of [-3.22,3.22])for(const z of [-2.78,2.78]){
    g.box(x,.16,z,.24,3.34,.24,P.timberD)
    g.box(x,.16,z,.33,.62,.33,P.alloy)
    g.lamp(x,3.31,z,.45)
  }
  g.gable(0,3.34,0,7.9,1.72,7.34,P.rust)
  g.box(0,3.09,2.82,6.63,.26,.28,P.plank)
  g.hazard(0,3.17,2.99,2.86,.46,.28)
  g.cyl(0,1,0,.13,7.65,P.alloy)
  g.banner(.89,6.31,.04,1.86,2.32)
  g.box(0,.18,1.83,3.5,.85,.82,P.timber)
  g.box(0,.98,1.83,3.68,.12,1,P.plank)
  g.crates(-1.9,-.81,5)
  for(let i=0;i<3;i++)g.barrel(2.52,.16,.37+i*.71,.31,.92)
  return g.done()
}
function verge(d){
  const roll=randomStream(919+d.zone)
  const g=new G()
  // Distinct ecology near the four trailheads. Keep every plot, road
  // spur and bank clear of decoration.
  for(let j=0;j<185;j++){
    const a=roll()*TAU,r=30+roll()*23
    const {x,z}=radial(a,r)
    if(Math.abs(x)<5.6&&z<0||[0,1,-1].some(k=>Math.cos(a-k*TAU/5)>.97))continue
    const size=roll()**2*2.9+.29
    if(d.zone===3||d.zone===0&&j%4===0){
      g.cyl(x,0,z,size*.13,size*1.4,P.timberD,{seg:5})
      for(let i=0;i<3;i++)g.cone(x,(.69+i*.52)*size,z,(1-i*.17)*size,1.48*size,[0x3f5229,0x556b35,0x7e8b49][i],{seg:6})
    }else{
      const c=d.zone===1?(j%3?0x9c4020:0xe99843):d.zone===2?(j%3?0x45434a:0x2a2937):0xc4834d
      g._push(new T.IcosahedronGeometry(size).scale(1,roll()*1.6+.38,1),c,{layer:6,ry:a},x,.04,z)
      if(j%3===0)for(let k=0;k<5;k++)g.cone(x+.57,0,z,.18,.83,0x77692b,{rz:k*.35-.7,seg:4})
    }
  }
  for(let i=0;i<20;i++){
    const a=i*TAU/20,{x,z}=radial(a,14.14)
    if(i%2===0)g.lamp(x,0,z,2.63)
    else{
      g.box(x,0,z,.29,.83,.24,P.timberD)
      g.box(x,.65,z,.31,.23,.26,P.yellow)
    }
    for(let k=0;k<3;k++){
      const t=radial(a+roll()*.2,7.4+roll()*5)
      g.cone(t.x,0,t.z,.12,.36+roll()*.49,0xa49b54,{rz:roll()-.5,seg:4})
    }
  }
  // A flooded channel, derrick, stranded wagon or coppice yard orients
  // a player arriving from the narrow pass for the first time.
  if(d.zone===0){
    for(let k=0;k<12;k++){
      const x=Math.sin(k*.54)*3-26,z=k*1.33-25
      g.cyl(x,.018,z,3.87,.055,k%3?0x2d8c89:0x297f80,{seg:12,glow:.21})
      g.box(x,.079,z,1.85,.032,.076,0x75c8b4,{ry:k*.56})
    }
  }else if(d.zone===1){
    for(const s of [-1,1]){
      g.box(27+s*2,0,-21,.6,12,.72,P.alloy,{rz:.16*s})
      for(let j=0;j<4;j++)g.box(27,1+j*2.3,-21,.21,3.9,.25,P.rust,{rz:s*.9})
    }
    g.box(27,11.51,-21,13,.71,.81,P.yellow)
    g.cyl(21,6.5,-21,.08,5,P.iron)
    g.hazard(21,6.22,-21,1.44,.53,.7)
  }else if(d.zone===2){
    for(const x of [26,28])g.box(x,.15,-19,.174,.153,18,P.alloy)
    for(let j=0;j<19;j++)g.box(27,0,-28+j,3.63,.19,.35,P.timberD)
    g.box(27,.83,-20,3.52,.46,7.38,P.iron)
    for(const side of [-1,1]){
      g.box(27+side*1.61,1.24,-20,.28,1.87,7.38,P.rust)
      for(const end of [-1,1]){
        g.cyl(27+side*1.21,.69,-20+2.69*end,.61,.42,P.iron,{rz:Math.PI/2})
        g.box(27,1.19,-20+end*3.61,3.33,1.95,.12,P.timber)
      }
    }
    g.crates(27,-19.33,7)
  }else{
    for(let i=0;i<23;i++)g.cyl(23+Math.floor(i/5),.41+i%5*.65,-23,.39,6.69,P.timber,{rx:Math.PI/2})
    for(const x of [22,28])for(const z of [-25,-21])g.box(x,0,z,.25,3.82,.31,P.plank)
  }
  return g.done()
}

export function outerWorld(scene,mat){
  const groups=[],visible=[]
  let arch,hall
  function create(d){
    setSeed(813+d.zone)
    arch??=gate()
    const root=new T.Group()
    root.userData.basin=d.zone
    visible.push(root);scene.add(root)
    function mesh(geo,p,yaw=d.a){
      const m=new T.Mesh(geo,mat)
      if(p)m.position.set(p.x,0,p.z)
      m.rotation.y=yaw;m.castShadow=m.receiveShadow=true;root.add(m)
      return m
    }
    const entrance=mesh(arch,d.spine[4])
    const approach=mesh(way(d,0,8,false),null,0)
    const post=mesh(arch,d.spine[8])
    return {root,mesh,entrance,approach,post}
  }
  function portion(m,fraction){
    m.visible=fraction>0
    m.geometry.setDrawRange(0,Math.floor(m.geometry.attributes.position.count*clamp(fraction)/3)*3)
  }
  return {visible,update(S,cam){
    for(const d of basins){
      const i=d.zone,r=S.regions[i],work=S.jobs.find(j=>j.zone===i&&j.kind==='road')
      const show=!!(r.pass||work||r.stage>=2)&&cam.inView(d.spine[8],124)
      if(!show){if(groups[i])groups[i].root.visible=false;continue}
      const a=groups[i]??=create(d)
      a.root.visible=true
      a.entrance.visible=true
      portion(a.approach,r.pass?1:work?work.done/work.work:0)
      a.post.visible=r.pass>=1
      if(!a.finish&&r.pass>=1){
        a.finish=a.mesh(way(d,8,12,false),null,0)
        a.track=a.mesh(way(d,0,12,true),null,0)
        hall??=camp()
        a.yard=a.mesh(hall,d.center)
        a.scrub=a.mesh(verge(d),d.center)
      }
      if(!a.finish)continue
      a.yard.visible=a.scrub.visible=r.pass===2
      const progress=r.pass<1?0:r.pass===2?1:work?work.done/work.work:0
      portion(a.finish,progress)
      portion(a.track,r.paved?1:work?.road==='widen'?work.done/work.work:0)
      if(a.track.visible&&r.paved)a.approach.visible=a.finish.visible=false
    }
  }}
}
