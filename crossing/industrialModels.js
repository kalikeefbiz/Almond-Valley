// Local metres, +Z faces the street. A fixed shell and a single moving
// vertex buffer share the valley's timber, metal and emissive shader.
import * as T from 'three'
import {G,setSeed} from '../src/models.js'
import {boilers} from './heartwell/asset/vessels.js'
import {misting} from './siting.js'
import {capacity} from './stores.js'
import {recipes} from './facilities.js'

export const industrial=['warehouse','lumber','hunter','foundry','salvage','kitchen','shade','generator']
const iron=0x2e2e33,brass=0xb58a3e,ochre=0xd69a22,red=0x6b1a12,cream=0xf2d6a0
const timber=0x8f5d38,dark=0x5c3a24,copper=0xa36036,stone=0x9a8f80,hot=0xff6a1a,water=0x62e8ff
const half=Math.PI/2,lit={glow:1.8,flat:true}
export function industrialModel(type,lite=false,lv=1){
  setSeed(612+industrial.indexOf(type))
  const g=new G(),m=new G(),parts=[],stacks=[]
  const saw=type==='lumber',hunt=type==='hunter',store=type==='warehouse',blast=type==='foundry'
  const arbor=type==='shade',kitchen=type==='kitchen',salvage=type==='salvage'
  const base=store?.75:hunt?.55:blast?.35:arbor?.4:.45,seg=lite?6:10
  function pivot(name,x,y,z,build){
    const start=m.p.length/3
    build()
    parts.push({name,x,y,z,start,end:m.p.length/3})
  }
  function chimney(x,z,h){
    g.cyl(x,base,z,.42,h-base-.3,iron,{rt:.28,seg})
    for(const y of [h-1.25,h-.55,h-.25])g.cyl(x,y,z,.39,.14,copper,{seg})
    g.cyl(x,h-.12,z,.47,.12,brass,{seg})
    stacks.push([x,h,z])
  }
  function wheel(name,x,y,z,r,side=false){
    pivot(name,x,y,z,()=>{
      m.cyl(0,0,0,r,.14,side?0xa4a7a1:brass,{[side?'rz':'rx']:half,seg:lite?8:16})
      for(let i=0;i<(lite?2:4);i++)m.box(0,-.065,0,side?.19:r*2.14,.13,side?r*2.14:.2,side?cream:iron,{[side?'rx':'rz']:i*Math.PI/4})
      m.cyl(0,0,0,r*.24,.28,ochre,{[side?'rz':'rx']:half,seg:6})
    })
  }
  if(arbor){
    for(let i=0;i<2;i++)g.cyl(0,i*.2,0,3.67-i*.23,.2,i?0x6b6058:stone,{seg:8})
    for(let i=0;i<8;i++){
      const a=Math.PI*i/4,x=Math.sin(a),z=Math.cos(a)
      g.cyl(3*x,base,3*z,.14,2.8,dark,{seg:lite?4:6})
      g.cyl(3*x,.4,3*z,.28,.53,stone,{seg:lite?4:6})
      g.pipe(0,3.28,0,3*x,2.83,3*z,.11,copper,{seg:lite?4:6})
      g.cyl(0,3.02,0,3.57,1.11,i%2?cream:red,{layer:7,seg:1,rt:.91,a0:a,arc:Math.PI/4})
      if(!lite){
        g.pipe(.84*x,4.15,.84*z,3.57*x,3.04,3.57*z,.072,brass,{seg:5})
        const q=a+Math.PI/8
        g.box(3.26*Math.sin(q),2.75,3.26*Math.cos(q),2.7,.31,.13,i%2?cream:red,{ry:q,layer:7})
        g.cyl(3*x,2.73,3*z,.23,.21,brass,{seg:5})
      }
      if(i%2)g.box(2*x,.8,2*z,1.5,.16,.48,timber,{ry:a})
      if(!lite)g.box(x*2.94,2.26,z*2.94,.23,.4,.23,0xffc266,lit)
    }
    g.cyl(0,.4,0,.72,.66,iron)
    g.cyl(0,1,0,.4,2.51,0x314045,{seg})
    pivot('dry',0,.66,3.36,()=>m.box(0,0,0,.32,.21,.17,0xd15723,lit))
    pivot('wet',0,.406,0,()=>m.cyl(0,0,0,3.3,.016,0x544e49,{seg:8}))
    g.pipe(0,.49,3.58,0,.49,0,.16,brass)
    g.cyl(0,4,0,.95,.47,copper,{seg:8})
    g.cyl(0,4.43,0,1.12,.66,red,{rt:.13,seg:8})
    g.cyl(0,5,0,.12,.4,brass)
    pivot('sight_glass_core',0,1,0,()=>m.cyl(0,0,0,.51,2.31,water,lit))
    pivot('atomizer_fan',0,2.58,0,()=>{
      for(let i=0;i<3;i++)m.box(0,0,0,3.35,.14,.29,brass,{ry:i*Math.PI/3})
    })
  }else{
    g.box(0,0,0,7.14,base,6.18,stone)
    for(const x of [-2.42,2.42]){
      if(store&&x<0)g.box(x,.29,2.71,2.12,.18,1.96,timber,{rx:.39})
      else for(let i=0;i<3;i++)g.box(x,0,3.49-i*.23,1.78,base*(i+1)/3,.38,stone)
    }
    if(!lite&&type!=='generator')for(let i=-8;i<=8;i++)g.box(i*.4,base,0,.38,.07,6.08,i%3?timber:dark)
  }
  if(type==='generator'){
    const k=.65
    boilers({
      compact:true,
      deck(w,d,h){
        g.box(0,base,0,w*k,h*k,d*k,iron)
        g.box(0,base+h*k-.13,0,w*k+.19,.13,d*k+.19,brass)
        for(const x of [-1.84,1.84])for(let i=0;i<5;i++)g.box(x,base,2.78-i*.33,1.18,(i+1)*h*k/5,.34,dark)
      },
      boiler(dx,dy,dz,r,h,cap){
        const x=dx*k,y=base+dy*k,z=dz*k,top=y+h*k
        g.cyl(x,y,z,r*k,h*k,iron,{seg})
        g.cyl(x,top,z,r*k,cap*k,iron,{rt:.28,seg})
        for(const j of lite?[0,1]:[0,.36,.66,1])g.cyl(x,y+h*k*j,z,r*k+.04,.084,brass,{seg})
        g.cyl(x,top+.5,z,.23,1.51,iron,{seg})
        g.cyl(x,top+1.83,z,.29,.13,copper,{seg})
        stacks.push([x,top+2,z])
        g.box(x,y+.17,.62,1.18,.95,.39,dark)
        pivot('boiler'+dx,x,y+.27,1.02,()=>m.box(0,0,0,.96,.68,.07,0xffa23d,lit))
        for(let j=-2;j<=2;j++)g.box(x+j*.18,y+.25,1.09,.07,.75,.08,iron)
        if(!lite){
          const edge=x+Math.sign(x)*.72
          g.pipe(edge,y-.6,.82,edge,top+.39,.82,.09,copper,{seg:6})
          g.pipe(edge,top+.39,.82,x,top+.39,z,.09,copper,{seg:6})
          g.cyl(x,y+1.36,.8,.19,.18,cream,{rx:half,seg:8})
        }
      }
    },true)
  }
  if(saw||hunt||store||kitchen||salvage){
    const top=store?3.8:3.2,w=store?6.2:saw?4.1:5.3
    g.box(0,base,-2.5,w,top-base,.28,dark)
    for(const s of [-1,1]){
      for(const z of [-2.48,1.36]){
        g.box(s*w/2,base,z,.28,top-base,.28,dark)
        g.box(s*w/2,base,z,.42,.46,.42,iron)
        g.box(s*w/2,top-.4,z,.39,.22,.39,brass)
      }
      g.box(0,top,-.54+s*1.19,w+.55,.19,2.68,copper,{rx:s*.34,layer:3})
      if(!lite)for(let j=-4;j<=4;j++)g.box(j*w/8,top+.14,-.54+s*1.19,.12,.12,2.68,iron,{rx:s*.34})
      g.box(0,top-.43,s*1.97-.54,w+.34,.27,.25,dark)
    }
    const crown=store&&lv>1?1.75:1.08
    g.box(0,top+.34,-.56,w*.8,crown,1.34,iron)
    g.box(0,top+.34+crown,-.56,w*.89,.19,1.76,copper)
    pivot('lamps',0,top+.47,0,()=>{
      for(let i=-2;i<=2;i++)m.box(i*w*.153,0,.127,w*.134,crown-.26,.08,0xffc266,lit)
      for(const s of [-1,1])m.box(s*(w*.5-.44),-1.47,1.58,.25,.38,.25,0xffc266,lit)
    })
    if(!lite){
      for(const s of [-1,1]){
        for(const z of [-2.41,1.43])g.box(s*(w/2-.45),top-1.05,z,.18,1.49,.19,timber,{rz:-s*.79})
        g.box(s*w/2,base+.57,-.49,.23,.19,3.69,timber)
        g.box(s*w/2,base+.74,-.4,.18,.93,2.81,copper,{layer:3})
        g.box(s*w/2,top-.61,-.5,.27,.27,4.15,iron)
        for(const z of [-2.6,2.63])g.box(s*3.22,base+.05,z,.29,.13,.29,brass)
        for(const y of [top+.37,top+.28+crown])g.box(0,y,-.56,w*.83,.13,1.54,brass)
      }
      for(let i=-3;i<=3;i++)g.box(i*w*.113,top+.41+crown,-.56,.13,.18,1.8,0x7a4a36)
    }
    if(!store)chimney(saw?-2.66:-1.58,-1.82,hunt?6.3:saw?6.1:5.59)
    if(hunt||kitchen){
      if(hunt){
        chimney(1.58,-1.82,6.3)
        for(const s of [-1,1])pivot('damper'+s,s*1.58,6.3,-1.82,()=>m.box(0,-.07,0,.82,.12,.81,brass))
      }
      if(!lite){
        for(const x of [1.22,2.16]){
          g.box(x,base+.09,2.6,.87,.65,.71,timber)
          for(const s of [-1,1])g.box(x+s*.28,base+.08,2.6,.1,.69,.75,iron)
        }
        g.box(-2.86,.53,1.32,.21,2.81,.22,dark)
        g.box(.45,2.05,2.27,3.83,.16,.16,iron)
      }
      for(let i=-4;i<=4;i++){
        g.box(.44+i*.62,2.88,2.12,.625,.14,1.89,i%2?red:cream,{rx:.27})
        g.box(.44+i*.62,2.46,3.03,.625,.22,.13,i%2?red:cream)
      }
      g.box(0,base,-.78,3.85,1.89,2.4,0x736a5e)
      pivot('firebox',0,base+.4,.46,()=>m.box(0,0,0,2.62,.92,.14,hot,lit))
      for(let i=-4;i<=4;i++)g.box(i*.33,base+.36,.59,.12,1.09,.14,iron)
      wheel('spit_wheel',-1.83,1.42,1.18,.6)
      g.box(-2.67,3.31,1.32,1.64,.21,.29,dark)
      pivot('hoist_pulley',-3.19,3.31,1.32,()=>{
        m.box(0,-1.91,0,.13,1.93,.13,iron)
        m.cyl(0,-1.79,0,.34,.95,red,{rt:.15,seg:6})
      })
      for(let j=0;j<4;j++)pivot('meat'+j,j*.51,2.22,2.3,()=>m.cyl(0,-.77,0,.15,.78,red,{rt:.25,seg:6}))
    }
    if(saw||salvage){
      g.box(-.81,.69,1.04,4.89,.38,1.73,dark)
      for(let j=0;j<5;j++)g.cyl(-2.64,1.18,.45+j*.49,.14,1.63,iron,{rz:half,seg:6})
      wheel('drive_flywheel',1.26,1.57,1.86,.91)
      for(const s of [-1,1])wheel(s<0?'saw_blade_a':'saw_blade_b',-.65+s*.49,1.49,1.16,.76,true)
      pivot('log_carriage',-.67,1.64,1.23,()=>m.cyl(0,0,0,.34,2.74,timber,{rx:half,seg}))
      g.cyl(2.72,.5,-1.64,.19,1.62,iron,{seg})
      if(!lite){
        g.pipe(2.72,4.04,-1.63,1.41,4.04,-1.63,.14,brass)
        g.pipe(2.72,2.3,-1.63,2.72,2.3,.42,.17,copper)
        g.pipe(2.72,2.3,.42,1.25,1.48,1.42,.17,copper)
        for(const z of [.15,2.17])g.box(3.39,.45,z,.19,2.04,.19,dark)
        for(let j=-2;j<=2;j++)g.box(-2.44+j*.31,.58,1.81,.16,.58,2.41,iron)
      }
      g.cyl(2.72,2.12,-1.64,.26,1.89,ochre,{rt:.83,seg})
      g.cyl(2.72,4,-1.64,.84,.43,brass,{rt:.19,seg})
      g.box(2.87,2.47,1.22,1.54,.16,3.49,copper,{rz:-.24})
    }
    if(store){
      chimney(-2.64,-2,6.2)
      if(!lite){
        for(let j=-5;j<=5;j++)g.box(-2.42,.36+j*.065,2.68-j*.16,1.99,.082,.1,brass)
        for(let i=0;i<5;i++)g.box(0,1.06+i*.51,.14,5.46,.09,1.83,iron)
        for(const s of [-1,1]){
          for(const y of [1.11,2.47])g.box(s*3.1,y,-.63,.19,1.23,3.51,timber)
          for(let i=-3;i<=3;i++)g.box(s*3.23,1.06,i*.52-.56,.13,2.25,.13,dark)
          g.box(s*2.52,1.91,3.04,.21,1.37,.25,iron)
        }
        g.box(0,3.57,1.52,6.42,.16,.27,brass)
        g.box(0,3.47,1.77,1.09,1.19,.12,0xffffff,{layer:8,uv01:true})
      }
      g.box(0,base+.03,-.11,5.6,.33,2.45,dark)
      for(const s of [-1,1])pivot(s<0?'sliding_door_l':'sliding_door_r',s*1.21,base,1.45,()=>{
        m.box(0,0,0,2.38,2.69,.18,ochre)
        m.box(0,1.25,.11,3.26,.19,.12,iron,{rz:s*.81})
        m.box(0,.16,.12,2.34,.16,.1,iron)
      })
      for(const [i,key] of ['wood','metal','food','coal','parts'].entries())for(let j=0;j<4;j++)
        pivot(key+j,(i-2)*1.05,1.14+j*.51,.57,()=>m.box(0,0,0,.99,.47,.95,[timber,0x77777f,cream,iron,brass][i]))
      wheel('steam_flywheel',0,3.81,1.95,.51)
    }
  }
  if(blast){
    g.cyl(-.55,base,-.81,1.79,4.42,0x736a5e,{rt:1.33,seg:lite?8:16})
    g.cyl(-.55,4.67,-.81,1.35,1.68,iron,{seg})
    for(const [y,r] of [[.65,1.86],[2.77,1.68],[4.63,1.48],[5.92,1.48],[6.2,1.47]])
      g.cyl(-.55,y,-.81,r,.18,y===2.77?brass:copper,{seg})
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a)
      g.pipe(-.55+x*1.65,2.91,-.81+z*1.65,-.55+x*1.76,1.54,-.81+z*1.76,.15,brass,{seg:6})
    }
    if(!lite){
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6,x=Math.sin(a),z=Math.cos(a)
        g.box(-.55+1.34*x,4.84,-.81+1.34*z,.16,1.05,.15,brass,{ry:a})
        g.cyl(-.55+1.71*x,2.81,-.81+1.71*z,.09,.19,iron,{seg:5})
      }
      for(const y of [.55,1.35,3.8,4.56])g.cyl(2.49,y,-1.88,.94,.16,copper,{seg})
      g.pipe(2.49,.62,-2.77,2.49,3.74,-2.77,.15,brass)
      g.pipe(2.49,3.74,-2.77,.47,3.74,-1.3,.16,copper)
      g.pipe(2.49,1.06,-1.08,1.51,1.06,.23,.17,copper)
      for(let j=0;j<6;j++)g.box(-1.05+j*.42,1,2.46,.11,.12,1.01,iron)
      for(const x of [-3.14,-2.37])g.box(x,.54,.57,.16,2.49,.16,copper)
    }
    g.cyl(2.49,base,-1.88,.89,4.38,iron,{seg})
    g.cyl(-2.76,2.63,.57,.36,1.47,ochre,{rt:.94,seg:6})
    g.box(-2.76,base,.57,.54,2.35,.61,iron)
    g.pipe(-2.76,3.39,.57,-1.55,5.12,-.18,.39,dark,{seg:6})
    g.box(0,.45,2.18,2.51,.49,1.54,iron)
    pivot('crucible_arm',-.44,1.86,1.39,()=>m.cyl(0,-.62,0,.56,.86,copper,{rt:.76,seg}))
    pivot('blower_piston',1.51,1.42,.23,()=>m.cyl(0,0,0,.37,2.26,brass,{seg}))
    pivot('molten_launder',0,0,0,()=>{
      m.box(-.43,.92,1.96,.31,1.02,.31,hot,lit)
      m.box(0,.92,2.18,2.26,.11,1.26,hot,lit)
      m.cyl(-.55,6.34,-.81,1.19,.06,hot,{seg,...lit})
      m.box(2.49,.76,-.97,.37,3.44,.13,water,lit)
    })
    stacks.push([-.55,6.4,-.81])
  }
  if(store||blast){
    const x=blast?2.89:-2.96
    g.cyl(x,base,2.26,.21,3.62,iron,{seg})
    pivot('jib_boom',x,4,2.26,()=>{
      const sign=Math.sign(-x)
      m.box(sign*1.21,0,0,3.31,.29,.31,ochre)
      m.box(sign*1.04,-.46,0,2.15,.18,.2,brass,{rz:sign*.51})
      m.box(sign*2.62,-1.44,0,.12,1.45,.13,iron)
      m.box(sign*2.62,-1.68,0,.35,.32,.29,ochre)
    })
  }
  if(saw||salvage||blast)for(let i=0;i<4;i++){
    pivot('in'+i,-2.59,(saw?1.56:.73)+i*.38,1.92,()=>m.cyl(0,0,0,.22,1.62,saw?timber:iron,{rx:half,seg:6}))
    pivot('out'+i,2.57,.58+i*.35,1.27,()=>m.box(0,0,0,1.29,.29,2.07,saw?timber:0x71717c))
  }
  const geo=g.done()
  geo.userData.smoke=stacks
  return {geo,parts,motion:parts.length?m.done():null}
}

export function animateIndustry(body,model,mat,b){
  const geo=model.motion.clone(),mesh=new T.Mesh(geo,mat)
  body.add(mesh)
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,3,0),6)
  const matrix=new T.Matrix4(),q=new T.Quaternion(),angles=new T.Euler(),pos=new T.Vector3(),scale=new T.Vector3(),v=new T.Vector3()
  const {position,normal}=geo.attributes,source=model.motion.attributes
  body.userData.release=()=>geo.dispose()
  let previous=''
  return (S,t)=>{
    const type=b.type,r=recipes[type],stock=b.bins||{}
    const on=type==='shade'?S.heat>.12&&misting(S,b):type==='hunter'?S.people.some(p=>p.drop===b.id&&p.pack?.cooking&&p.pack.game):
      type==='warehouse'?!b.draining&&b.grid!==false&&Object.values(stock).some(n=>n>0):!!b.active
    body.userData.working=on&&!b.manual
    const input=(b.inBay?.[r?.raw]||0)/r?.size,output=(b.outBay||0)/r?.cap
    const signature=on?Math.floor(t*24):'idle'+[input,output,b.cooked,...Object.values(stock)]
    if(signature===previous)return
    previous=signature
    const phase=on?t:0
    for(const {name,x,y,z,start,end} of model.parts){
      pos.set(x,y,z);angles.set(0,0,0);scale.setScalar(1)
      let show=true
      if(name==='dry')show=!on
      else if(name.startsWith('damper'))angles.x=on?.55+.27*Math.sin(phase):0
      else if(name==='molten_launder'){show=on;scale.y=.998+.002*Math.sin(phase*4)}
      else if(name.startsWith('saw'))angles.x=b.manual?0:phase*6
      else if(name==='drive_flywheel'||name==='spit_wheel')angles.z=b.manual?0:phase*3
      else if(name==='atomizer_fan')angles.y=phase*4
      else if(name==='log_carriage'){show=on;pos.z+=.41*Math.sin(phase*2)}
      else if(name==='crucible_arm')angles.x=.47*(1-Math.cos(phase))
      else if(name==='blower_piston')pos.y+=.37*Math.sin(phase*3)
      else if(name==='jib_boom')angles.y=.35*Math.sin(phase)
      else if(name.startsWith('sliding'))pos.x*=on?1.95:1
      else if(name==='hoist_pulley')angles.z=.17*Math.sin(phase*2)
      else if(name==='steam_flywheel')angles.z=0
      else if(name.startsWith('meat'))show=on||b.cooked>0&&Number(name.at(-1))===0
      else if(name.startsWith('in'))show=input*4>Number(name.at(-1))
      else if(name.startsWith('out'))show=output*4>Number(name.at(-1))
      else if(stock[name.slice(0,-1)]!=null){
        const key=name.slice(0,-1)
        show=stock[key]*4>capacity(S,b,key)*Number(name.at(-1))
      }else show=on
      if(!show)scale.setScalar(0)
      matrix.compose(pos,q.setFromEuler(angles),scale)
      for(let i=start;i<end;i++){
        v.fromBufferAttribute(source.position,i).applyMatrix4(matrix)
        position.setXYZ(i,v.x,v.y,v.z)
        v.fromBufferAttribute(source.normal,i).applyQuaternion(q)
        normal.setXYZ(i,v.x,v.y,v.z)
      }
    }
    position.needsUpdate=normal.needsUpdate=true
  }
}
