import * as T from 'three'
import {randomStream} from './heartwell/asset/finishes.js'

// A flotilla of paper lights goes up from the ring road on independence
// night. One light per resident. Each is an actual little paper shade.
export function lanterns(scene){
  const rand=randomStream(9907)
  const geometry=new T.CylinderGeometry(.284,.196,.69,6,4,true)
  const paper=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false})
  const lights=new T.InstancedMesh(geometry,paper,90)
  const lamp=new T.Object3D()
  const color=new T.Color()
  lights.frustumCulled=false
  const winds=Array.from({length:90},(_,i)=>{
    lights.setColorAt(i,color.set(i%5===1?0x76e5ff:i%2?0xffbd44:0xffedaf))
    return {a:i*2.39996,r:14.5+rand()*16,t:rand(),speed:.79+rand()*.54}
  })
  lights.visible=false
  scene.add(lights)
  return (time,S,light)=>{
    lights.visible=!!S.won&&(S.ending||S.retired||S.day<=S.won+1||(S.day-S.won)%48===0&&S.hour>=18)
    if(!lights.visible)return
    lights.count=S.people.length
    for(let i=0;i<lights.count;i++){
      const {a,r,t,speed}=winds[i]
      const age=(t+time*.031*speed)%1
      const x=Math.sin(a)*r+age*9,z=Math.cos(a)*r+Math.sin(a*7+time*.71)*.51
      const y=3.7+age*32,size=Math.min(1,age*14,(1-age)*8)
      lamp.position.set(x,y,z)
      lamp.rotation.set(.06*Math.sin(t*20+time),a,.13*Math.sin(t*29+time*.74))
      lamp.scale.setScalar(size)
      lamp.updateMatrix()
      lights.setMatrixAt(i,lamp.matrix)
      light.put(x,y,z,4.11*size,i%5===1?.31:1,.59,i%5===1?1:.1,.92)
    }
    lights.instanceMatrix.needsUpdate=true
  }
}
