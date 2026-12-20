import {wet,misting} from './siting.js'
import {lanterns} from "./lanterns.js"
import * as T from 'three'
import {randomStream} from './heartwell/asset/finishes.js'
import {plots} from './land.js'

// Billboards in two draw calls, independent of the number of lit windows.
function sprites(scene,u,additive=false){
  const geo=new T.BufferGeometry()
  const data=(n,name)=>{
    const attr=new T.BufferAttribute(new Float32Array(1024*n),n)
    geo.setAttribute(name,attr)
    return attr
  }
  const positions=data(3,'position'),colors=data(4,'hue'),scales=data(1,'radius')
  const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:additive?T.AdditiveBlending:T.NormalBlending,
    uniforms:{...u,extent:{value:400}},
    vertexShader:`
      uniform float extent;
      attribute vec4 hue;attribute float radius;
      varying vec4 col;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        col=hue;
        gl_Position=projectionMatrix*pos;
        gl_PointSize=clamp(radius*extent*projectionMatrix[1][1]/max(.1,-pos.z),1.,220.);
      }`,
    fragmentShader:`
      varying vec4 col;
      uniform sampler2D field;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float r=length(uv)*2.;
        float falloff;
        ${additive?`
          falloff=pow(max(0.,1.-r),3.)*.72+.28*exp(-r*12.);
        `:`
          vec4 noise=texture2D(field,gl_PointCoord*.28+col.rr);
          falloff=(1.-smoothstep(.02,.95,r+noise.a*.65-.325))*smoothstep(.23,.71,noise.r);
        `}
        gl_FragColor=vec4(col.rgb,col.a*falloff);
      }`
  })
  const points=new T.Points(geo,mat)
  points.frustumCulled=false
  points.renderOrder=additive?22:19
  scene.add(points)
  let i=0
  return {
    put(x,y,z,w,r,g,b,a) {
      if(i>=1024)return
      positions.setXYZ(i,x,y,z)
      colors.setXYZW(i,r,g,b,a)
      scales.setX(i,w);i++
    },
    end(height){
      mat.uniforms.extent.value=height/2
      geo.setDrawRange(0,i)
      positions.needsUpdate=colors.needsUpdate=scales.needsUpdate=true
      i=0
    }
  }
}

export function effects(scene,u) {
  const gas=sprites(scene,u),light=sprites(scene,u,true)
  const rnd=randomStream(677)
  const celebrate=lanterns(scene)
  const motes=Array.from({length:320},()=>[rnd()*110-55,rnd()*18,rnd()*110-55,rnd()])
  const trails=Array.from({length:28},()=>[rnd(),rnd()*6.28,rnd()])
  return function animate(time,S,props,body,height,paths=[]){
    const day=u.day.value,noon=u.noon.value
    const lamp=(x,y,z,power=1)=>{
      const f=(1.13-noon*.95)*power
      light.put(x,y,z,2.69,1,.5,.081,.71*f)
      light.put(x,y,z,.782,1,.64,.121,1.5*f)
    }
    const smoke=(x,y,z,sc=1,dark=false,swift=false)=>{
      for(let i=0;i<(swift?26:12);i++){
        const [k,angle,offset]=trails[i]
        let t=(k+time*(swift?.6:.16))%1
        const grey=(dark?.178:.92)*(.38+.62*day)+offset*.095
        const w=sc*((swift?.45:.86)+t*3.88)
        gas.put(x+t*t*sc*(swift?2:5)+Math.sin(angle+t*4)*w*.19,y+t*sc*(swift?6:7),z+Math.cos(angle+t*3)*w*.18,
          w,grey,grey*.92,grey*.86,(.79-t*.79)*(swift?.91:.68))
      }
    }
    for(const {id,tower,curve} of paths){
      const b=S.buildings.find(b=>b.id===id)
      if(!b||!(tower?b.filling:S.heat>.12&&misting(S,b)))continue
      const n=Math.min(12,Math.ceil(curve.getLength()/6))
      for(let i=0;i<n;i++){
        const p=curve.getPoint((i/n+time*2.4/curve.getLength())%1)
        light.put(p.x,p.y,p.z,.82,.16,.86,1,1.65)
      }
    }
    for(const p of props.lamps)lamp(p.x,p.y,p.z)
    for(const [id,b] of body){
      const p=plots[id]
      const x=p.x-Math.sin(p.a)*3.73,z=p.z-Math.cos(p.a)*3.73
      if(b.userData.working!==false)lamp(x,2.33,z,.82)
      if(b.userData.working){
        const foundry=b.userData.type==='foundry'
        for(const stack of b.userData.stacks)smoke(...stack,.64,foundry)
        if(foundry||b.userData.type==='lumber')for(let i=0;i<8;i++){
          const [seed,a]=trails[i],t=(time+seed)%1
          const x=p.x-Math.sin(p.a)*2+t*Math.cos(a),z=p.z-Math.cos(p.a)*2+t*Math.sin(a)
          if(foundry)light.put(x,1.3+t*2,z,.21,1,.31,.05,1-t)
          else gas.put(x,1.55+t-t*t*1.9,z,.35,.94,.67,.24,.75*(1-t))
        }
      }
      if(b.userData.smoke)smoke(...b.userData.smoke,.64)
    }
    if(S.heat>.12&&wet(S))for(const arbor of S.buildings)if(arbor.progress==null&&misting(S,arbor)){
      const p=plots[arbor.id]
      for(let i=0;i<8;i++)for(let j=0;j<3;j++){
        const a=p.rot+i*Math.PI/4,t=(time*.53+j/3+trails[i][0])%1,r=2.96+t*.32
        gas.put(p.x+Math.sin(a)*r+t*.28,2.78-2.35*t,p.z+Math.cos(a)*r,.63+t*1.84,.45,.89,1.,.55*(1.-t))
      }
    }
    for(const r of S.clickers)if(r.rig==='hauling'){
      const x=Math.sin(r.face),z=Math.cos(r.face)
      if(r.broken){
        light.put(r.x+2*x,3,r.z+2*z,1.5,1,.1,.035,.9+.58*Math.sin(6*time))
        continue
      }
      if(r.moving||r.acting)for(const s of [-1,1]){
        smoke(r.x+s*1.12*z-2.44*x,4.14,r.z-s*1.12*x-2.44*z,r.pack?.32:.18)
      }
      if(day<.65)for(const d of [3.5,4.3,5.1])light.put(r.x+d*x,.33,r.z+d*z,d*.58,1,.62,.17,(1-day)*.34)
    }
    smoke(props.train.position.x+1.6,16.8,-62,1.1,true)
    if(S.machine.fuel!==0)smoke(-5.11,11.18,-4,.94)
    for(const [id,plant] of body)if(plant.userData.site){
      const p=plots[id]
      const t=time*2
      for(const [s,a,d] of trails){
        const h=(t+s)%1
        const x=p.x+Math.sin(a)*3.27,z=p.z+Math.cos(a)*3.18
        if(s<.18)gas.put(x+h*1.5,.46+h*2,z,1.+h*1.3,.58,.32,.16,.195*(1.-h))
        if(s>.6&&Math.sin(2*time+d)>.39)light.put(x+d*h,h+2.38-1.57*h*h,z+.37*h,.086,1,.41,.063,1.-h)
      }
    }
    for(const wheel of ['turA','turB'])if(S.machine.broken[wheel]) {
      const side=wheel==='turA'?-1:1
      smoke(side*5.87,4.59,2.2,.79,true,true)
      const power=.67+.32*Math.sin(8*time)
      light.put(side*5.87,4.59,3.1,6.45,1,.19,.034,power)
      for(let i=0;i<20;i++){
        const [f,angle,dist]=trails[i]
        const t=(time*1.24+f)%1
        light.put(side*5.9+t*Math.sin(angle)*2,4.7+t*(3+dist*3)-t*t*6,3+t*dist*2,.2,1,.42,.12,1-t)
      }
    }
    for(const [x,y,z,q] of motes){
      const t=time*(.46+q*.57)
      const px=(x+55+t*(1+S.dust*5))%110-55
      const py=y*.66+Math.sin(q*5+t)*.86
      light.put(px,py,z,.113+q*.12,.95,.65,.34,.22+.37*Math.abs(Math.sin(t)))
      if(q<.12+S.dust*.4)gas.put(px,py*.49,z,12+q*11,.98,.62,.32,(.076+S.dust*.33)*(.32+.68*day))
    }
    celebrate(time,S,light)
    gas.end(height)
    light.end(height)
  }
}
