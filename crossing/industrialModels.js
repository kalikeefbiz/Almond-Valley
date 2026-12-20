// Local metres, +Z faces the street. A fixed shell and a single moving
// vertex buffer share the valley's timber, metal and emissive shader.
import * as T from 'three'
import {setSeed} from '../src/models.js'
import {G,tile} from './industryFinish.js'
import {boilers} from './heartwell/asset/vessels.js'
import {misting} from './siting.js'
import {capacity} from './stores.js'
import {recipes} from './facilities.js'

export const industrial=['warehouse','lumber','hunter','foundry','salvage','kitchen','shade','generator','workshop','fabrication']
const iron=0x2e2e33,brass=0xb58a3e,ochre=0xd69a22,red=0x6b1a12,cream=0xf2d6a0
const timber=0x8f5d38,dark=0x5c3a24,copper=0xa36036,stone=0x9a8f80,hot=0xff6a1a,water=0x62e8ff
const half=Math.PI/2,lit={glow:1.8,flat:true}
export function industrialModel(type,lite=false,lv=1){
  setSeed(612+industrial.indexOf(type))
  const g=new G(),m=new G(),parts=[],stacks=[]
  const saw=type==='lumber',hunt=type==='hunter',store=type==='warehouse',blast=type==='foundry'
  const shop=type==='workshop',factory=type==='fabrication'
  const arbor=type==='shade',kitchen=type==='kitchen',salvage=type==='salvage'
  const base=store?.75:hunt?.55:blast?.35:arbor?.4:.45,seg=lite?6:10
  function pivot(name,x,y,z,build){
    const start=m.p.length/3
    build()
    parts.push({name,x,y,z,start,end:m.p.length/3})
  }
  function chimney(x,z,h){
    g.cyl(x,base,z,.42,h-base-.19,iron,{rt:.28,seg,tile:tile.plate,repeat:[1,3]})
    for(const y of [h-1.25,h-.55,h-.25])g.cyl(x,y,z,.39,.14,copper,{seg})
    g.cyl(x,h-.25,z,.44,.25,iron,{seg,rt:.11})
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
    g.cyl(0,4,0,.95,.47,copper,{seg:8,tile:tile.vent,repeat:[6,1]})
    for(const y of [1,2.31,3.07,4.41])g.cyl(0,y,0,y>4?1.07:.64,.13,brass,{seg:8})
    for(let i=0;i<6;i++)g.box(.545*Math.sin(i*1.0472),.98,.545*Math.cos(i*1.0472),.083,2.21,.083,iron)
    for(let i=0;i<8;i++){
      const x=Math.sin(i*Math.PI/4),z=Math.cos(i*Math.PI/4)
      g.cyl(3*x,.88,3*z,.28,.14,brass,{seg:5})
      if(!lite){
        g.box(3*x,2.62,3*z,.38,.16,.38,iron)
        g.box(2*x,.4,2*z,.22,.4,.26,iron)
      }
    }
    g.cyl(0,4.43,0,1.12,.66,red,{rt:.13,seg:8})
    g.cyl(0,5,0,.12,.4,brass)
    pivot('sight_glass_core',0,1,0,()=>m.cyl(0,0,0,.51,2.31,0x1599bc,{glow:1.06}))
    pivot('atomizer_fan',0,2.58,0,()=>{
      for(let i=0;i<3;i++)m.box(0,0,0,3.35,.14,.29,brass,{ry:i*Math.PI/3})
    })
  }else{
    g.box(0,0,0,7.14,base,6.18,stone,{repeat:[3,1]})
    for(const x of [-2.42,2.42]){
      if(store&&x<0)g.box(x,.29,2.71,2.12,.18,1.96,timber,{rx:.39})
      else for(let i=0;i<3;i++)g.box(x,0,3.49-i*.23,1.78,base*(i+1)/3,.38,stone)
    }
    if(type!=='generator')g.box(0,base,0,7.03,.078,6.08,dark,{tile:tile.boards,repeat:[3,1]})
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
  if(saw||hunt||store||kitchen||salvage||shop||factory){
    const top=store?3.74:shop?3.54:3.19,w=store?6.08:saw||factory?4.06:shop||salvage?4.58:5.15
    const rise=store?1.18:shop?1.3:1.02
    const peak=top+rise,loft=store&&lv>1?.98:.56
    const upperW=w*(store?.58:.52),high=peak+loft
    const pane={tile:tile.window,glow:1.12},planks={tile:tile.boards}
    // Front gable on the workshops, long side-opening freight shed on the dock.
    function roof(y,width,rise,z,d,along=false){
      const span=width*.5+.19,run=Math.hypot(span,rise),angle=Math.atan2(rise,span)
      g.gable(0,y,z,d,rise,width,timber,{bare:true,z:!along,tile:tile.boards})
      for(const s of [-1,1]){
        const x=s*span*.5
        if(along){
          g.box(0,y+rise*.5,z+x,d+.4,.126,run,copper,{rx:s*angle,tile:tile.roof,repeat:[2,1]})
          for(const e of [-1,1])g.box(e*(d*.5+.13),y+rise*.5-.069,z+x,.16,.16,run,dark,{rx:s*angle})
        }else{
          g.box(x,y+rise*.5,z,run,.126,d+.46,copper,{rz:-s*angle,tile:tile.roof,turn:true,repeat:[2,1]})
          for(const e of [-1,1])g.box(x,y+rise*.5-.069,z+e*(d*.5+.13),run,.16,.16,dark,{rz:-s*angle})
        }
      }
      g.box(0,y+rise+.04,z,along?d+.47:.19,.126,along?.19:d+.51,0x63595a)
    }
    g.box(0,base,-2.54,w,top-base,.22,timber,{...planks,repeat:[2,1]})
    g.box(0,base+.75,-2.38,w*.74,1.17,.14,iron,{...pane,repeat:[3,1],glow:.57})
    g.box(0,top-.27,1.39,w+.39,.31,.34,dark)
    g.box(0,base+.12,-2.1,w-.26,.78,.6,timber,{tile:tile.crate,repeat:[5,1]})
    for(const s of [-1,1]){
      const X=s*w/2
      g.box(X,base,-.88,.16,top-base,3.33,timber,{...planks,repeat:[2,1]})
      g.box(X+s*.09,base+.73,-.9,.13,1.14,2.63,iron,{...pane,repeat:[2,1],glow:.68})
      for(const z of [-2.48,1.36]){
        g.box(X,base,z,.3,top-base,.3,dark)
        g.box(X,base,z,.42,.46,.42,iron)
        g.box(X,top-.4,z,.39,.31,.39,iron)
        g.box(X-s*.46,top-1.18,z,.19,1.28,.19,timber,{rz:-s*.81})
      }
      g.box(X,top-.19,-.54,.33,.23,4.36,dark)
      g.box(X,base+.56,-.55,.33,.16,4.11,dark)
      if(!lite){
        g.box(X,base+.67,-.9,.36,top-base-.79,.16,dark)
        g.box(X,base+1.86,-.88,.36,.15,3.38,dark)
        g.box(X-s*.4,top-.66,1.75,.29,.16,.29,iron)
        g.box(X-s*.4,top-.99,1.75,.24,.33,.24,0xffae43,{glow:1.55,tile:tile.window})
        g.box(X-s*.4,top-1.06,1.75,.29,.08,.29,brass)
      }
    }
    if(store){
      roof(top,4.16,rise,-.53,w+.12,true)
      g.box(0,peak-.61,-.53,w*.87,.61+loft,1.91,dark,planks)
      roof(high,1.96,.46,-.53,w*.9,true)
      for(const s of [-1,1]){
        g.box(0,peak-.34,-.53+s*.975,w*.81,loft+.22,.13,iron,{...pane,repeat:[4,1]})
        g.box(s*w*.51,top-.38,-.54,.13,1.24,1.24,iron,{tile:tile.badge,sideOnly:true})
        if(!lite)g.box(s*1.45,top+.48,.88,1.28,.14,.84,iron,{rx:.49,tile:tile.vent})
      }
    }else{
      roof(top,w,rise,-.55,4.23)
      g.box(0,peak-.58,-.72,upperW,.59+loft,3.7,dark,planks)
      roof(high,upperW,.56,-.73,3.92)
      for(const s of [-1,1]){
        g.box(s*upperW*.5,peak-.32,-.72,.13,loft+.21,3.37,iron,{...pane,repeat:[3,1]})
        g.box(s*upperW*.5,peak-.46,-.72,.24,.15,3.81,dark)
        g.box(s*w*.21,top-.02,1.61,.18,.79,.15,timber,{rz:s*.73})
      }
      g.box(0,peak-.19,1.16,upperW-.31,loft+.09,.12,iron,{...pane,repeat:[2,1]})
      g.box(0,top-.14,1.74,.92,.92,.14,iron,{tile:tile.badge,frontOnly:true})
    }
    if(!hunt&&!kitchen){
      g.box(0,top-.39,2.04,w-.26,.11,1.31,copper,{rx:.26,tile:tile.roof,repeat:[2,1]})
      g.box(0,top-.57,2.67,w-.22,.15,.15,dark)
      if(!lite)for(const s of [-1,1])g.box(s*(w*.5-.21),top-1,1.97,.15,.17,1.48,timber,{rx:-.52})
    }
    pivot('lamps',0,top-.96,0,()=>{
      for(const s of [-1,1])m.box(s*(w*.5-.4),0,1.75,.18,.25,.265,0xffbf4d,{glow:1.33})
    })
    if(!store)chimney(saw?-2.66:shop?1.67:-1.58,-1.82,hunt?6.3:saw?6.1:5.96)
    if(hunt||kitchen){
      if(hunt){
        chimney(1.58,-1.82,6.3)
        for(const s of [-1,1])pivot('damper'+s,s*1.58,6.3,-1.82,()=>m.box(0,-.07,0,.82,.12,.81,brass))
      }
      if(!lite){
        for(const x of [1.22,2.16]){
          g.box(x,base+.09,2.6,.87,.65,.71,timber,{tile:tile.crate})
          for(const s of [-1,1])g.box(x+s*.28,base+.08,2.6,.1,.69,.75,iron)
        }
        g.box(-2.86,.53,1.32,.21,2.81,.22,dark)
        g.box(.45,2.05,2.27,3.83,.16,.16,iron)
      }
      for(const x of [-1.26,3.19]){
        g.box(x,base,2.96,.14,2.35,.14,dark)
        g.box(x,base,2.96,.26,.46,.26,iron)
      }
      g.box(.97,2.9,1.78,4.68,.082,1.24,red,{rx:.43,tile:tile.awning,repeat:[2,1]})
      g.box(.97,2.58,2.76,4.68,.081,.99,red,{rx:.152,tile:tile.awning,repeat:[2,1]})
      g.box(.97,2.27,3.23,4.68,.28,.064,red,{tile:tile.awning,repeat:[2,1]})
      g.cyl(-2.54,base,-.32,.56,2.28,iron,{seg,tile:tile.plate,repeat:[3,1]})
      g.cyl(-2.54,base+2.22,-.32,.59,.39,iron,{rt:.23,seg})
      for(const y of [.81,1.24,2.62])g.cyl(-2.54,y,-.32,.61,.128,brass,{seg})
      g.box(-2.54,1.42,.24,.71,.71,.09,iron,{tile:tile.badge,frontOnly:true})
      g.pipe(-2.54,base+2.58,-.32,-2.54,3.63,-.32,.12,iron,{seg:6})
      g.pipe(-2.54,3.63,-.32,-1.58,3.63,-1.82,.12,iron,{seg:6})
      for(const x of [-1.22,3.17]){
        g.box(x,base+.48,2.94,1.08,.127,.16,timber)
        g.box(x,base+1.08,2.94,1.08,.127,.16,timber)
      }
      if(!lite){
        g.barrel(-1.22,base,1.88,.393,.97)
        for(const x of [-.62,.61])g.box(x,high+.23,-.48,.52,.52,.63,iron,{tile:tile.vent})
      }
      g.box(0,base,-.78,3.85,1.89,2.4,0x736a5e,{tile:tile.brick})
      pivot('firebox',0,base+.4,.46,()=>m.box(0,0,0,2.62,.92,.14,hot,{glow:1.21,tile:tile.window,repeat:[2,1]}))
      for(let i=-4;i<=4;i++)g.box(i*.33,base+.36,.59,.12,1.09,.14,iron)
      wheel('spit_wheel',-1.83,1.42,1.18,.6)
      g.box(-2.67,3.31,1.32,1.64,.21,.29,dark)
      pivot('hoist_pulley',-3.19,3.31,1.32,()=>{
        m.box(0,-1.91,0,.13,1.93,.13,iron)
        m.cyl(0,-1.79,0,.34,.95,red,{rt:.15,seg:6})
      })
      for(let j=0;j<4;j++)pivot('meat'+j,j*.51,2.22,2.3,()=>m.cyl(0,-.77,0,.15,.78,red,{rt:.25,seg:6}))
    }
    if(shop||factory||salvage){
      // A line shaft drives the lathe or the breaker. The fabrication shop
      // carries a much taller jacketed water reservoir and assembly gantry.
      const X=factory?2.81:shop?2.89:2.76,R=factory?.7:.51,H=factory?4.51:2.87
      g.cyl(X,base,-1.21,R,H,iron,{seg,tile:tile.plate,repeat:[3,2]})
      g.cyl(X,base+H,-1.21,R,.36,iron,{rt:R*.57,seg})
      for(const y of [base+.25,H*.53,H+.38])g.cyl(X,y,-1.21,R+.047,.14,brass,{seg})
      g.box(X,1,-1.2+R,.67,.68,.09,iron,{tile:tile.badge,frontOnly:true})
      g.pipe(X,H+.72,-1.21,X,H+1.12,-1.21,.16,iron,{seg:6})
      g.pipe(X,H+1.12,-1.21,.49,H+1.12,-1.21,.16,iron,{seg:6})
      if(factory){
        g.cyl(X,1,.47,.63,2.53,0x145a7a,{seg})
        for(const y of [.8,1.29,3.16,3.57])g.cyl(X,y,.47,.71,.16,brass,{seg})
        g.cyl(X,3.67,.47,.65,.54,iron,{rt:.32,seg})
        g.pipe(X,4,.47,X,4,-1.21,.15,iron)
        for(let i=0;i<8;i++)g.box(X+.65*Math.sin(i*Math.PI/4),1.15,.47+.65*Math.cos(i*Math.PI/4),.09,2.2,.11,iron)
        g.box(X,base,.42,1.44,.42,2.35,iron)
        pivot('coolant',X,1.41,.47,()=>m.cyl(0,0,0,.646,1.76,0x18afd3,{seg,glow:1}))
      }
      g.box(0,base,.47,2.74,.78,1.18,iron,{tile:tile.vent})
      g.box(0,base+.78,.47,2.89,.17,1.28,brass)
      g.cyl(0,base+1.32,.58,.262,2.47,0xa4a7a1,{rz:half,seg})
      g.box(-.86,base+.93,.58,.68,.89,.88,iron,{tile:tile.plate})
      g.box(.96,base+.93,.58,.52,.66,.86,ochre)
      wheel('drive_flywheel',-.85,base+1.32,1.13,.42)
      if(!lite){
        g.box(0,2.12,-2.23,3.8,.13,.25,iron)
        for(let i=-4;i<=4;i++)g.box(i*.36,1.51,-2.09,.12,.69,.15,i%2?brass:iron)
        for(const x of [-1.65,1.61]){
          g.box(x,base+.09,1.54,.65,.71,.79,timber,{tile:tile.crate})
          g.box(x,base+.78,1.54,.69,.12,.8,iron)
        }
        if(!factory)g.barrel(2.98,base,.32,.42,1.11)
        for(const x of [-3.41,-2.69])g.box(x,base+.01,-.39,.16,1.92,.17,timber)
        g.box(-2.78,2.52,-.45,1.71,.12,3.96,copper,{tile:tile.roof,turn:true,rz:.21})
      }
    }
    if(saw){
      g.pipe(-2.66,3.71,-1.82,-2.66,3.71,.51,.132,iron,{seg:6})
      g.pipe(-2.66,3.71,.51,-2.66,1.07,.51,.132,iron,{seg:6})
      g.box(-2.66,.48,-.24,.65,1.15,.81,iron,{tile:tile.vent})
      g.box(-2.66,1.63,-.24,.65,.31,.81,ochre,{tile:tile.stripe})
      for(let i=0;i<2;i++)g.cyl(2.72,3.83+i*.28,-1.64,.83,.124,iron,{seg})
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
      g.box(2.87,2.47,1.22,1.54,.16,3.49,copper,{rz:-.24,tile:tile.roof,turn:true})
    }
    if(store){
      chimney(-2.64,-2,6.2)
      if(!lite){
        for(let j=-5;j<=5;j++)g.box(-2.42,.36+j*.065,2.68-j*.16,1.99,.082,.1,brass)
        for(let i=0;i<5;i++)g.box(0,1.06+i*.51,.14,5.46,.09,1.83,iron)
        for(const s of [-1,1]){
          g.box(s*2.81,base,2.66,.14,.87,.14,ochre)
          g.box(s*2.81,base+.87,2.42,.14,.12,1.36,ochre)
          g.box(s*2.81,base,2.04,.14,.87,.14,iron)
        }
        g.box(0,3.57,1.52,6.42,.16,.27,brass)
      }
      g.box(0,3.67,1.83,.92,.92,.13,iron,{tile:tile.badge,frontOnly:true})
      g.cyl(2.68,base,-1.98,.63,4.57,iron,{seg,tile:tile.plate,repeat:[3,2]})
      g.cyl(2.68,5.31,-1.98,.64,.35,iron,{seg,rt:.37})
      for(const y of [4.64,5.18])g.cyl(2.68,y,-1.98,.68,.14,brass,{seg})
      g.pipe(2.68,5.49,-1.98,1.3,5.49,-1.98,.136,iron)
      g.pipe(1.3,5.49,-1.98,1.3,4.52,-1.98,.136,iron)
      if(!lite){
        g.barrel(2.39,base+.08,2.47,.38,.91)
        for(const x of [-3.15,3.15]){
          g.box(x,.21,-1.46,.51,.78,.58,iron,{tile:tile.vent})
          g.pipe(x,1,-1.46,x,4.13,-1.46,.123,iron)
          g.pipe(x,4.13,-1.46,x*.61,4.13,-1.46,.123,iron)
        }
      }
      g.box(0,base+.03,-.11,5.6,.33,2.45,dark)
      for(const s of [-1,1])pivot(s<0?'sliding_door_l':'sliding_door_r',s*1.21,base,1.45,()=>{
        m.box(0,0,0,2.38,2.69,.18,ochre)
        m.box(0,1.25,.11,3.26,.19,.12,iron,{rz:s*.81})
        m.box(0,.07,.22,2.34,.63,.092,iron,{tile:tile.stripe,repeat:[2,1]})
        for(const i of [-1,1])m.box(i*1.12,0,.14,.13,2.68,.13,dark)
      })
      for(const [i,key] of ['wood','metal','food','coal','parts'].entries())for(let j=0;j<4;j++)
        pivot(key+j,(i-2)*1.05,1.14+j*.51,.57,()=>m.box(0,0,0,.99,.47,.95,[timber,0x77777f,cream,iron,brass][i],{tile:[tile.boards,tile.plate,tile.crate,tile.vent,tile.bronze][i]}))
      wheel('steam_flywheel',-2.83,1.45,1.92,.41)
    }
  }
  if(blast){
    g.cyl(-.55,base,-.81,1.79,4.42,0x736a5e,{rt:1.33,seg:lite?8:16,tile:tile.brick,repeat:[3,2]})
    g.cyl(-.55,4.67,-.81,1.35,1.68,iron,{seg,tile:tile.plate,repeat:[5,1]})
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
    g.cyl(2.49,base,-1.88,.85,4.38,iron,{seg,tile:tile.plate,repeat:[3,2]})
    g.cyl(2.49,4.68,-1.88,.87,.39,iron,{seg,rt:.39})
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4
      g.box(2.49+.92*Math.sin(a),1.46,-1.88+.92*Math.cos(a),.095,2.4,.12,brass,{ry:a})
    }
    g.box(-.55,3.14,.71,1.22,1.23,.21,iron,{tile:tile.badge,frontOnly:true})
    g.box(-.55,1.06,.94,2.14,1.47,.24,iron,{tile:tile.vent})
    for(let i=-4;i<=4;i++)g.box(-.55+i*.215,1.18,1.15,.085,1.2,.14,iron)
    for(const x of [-2.35,-.18])g.box(x,.51,2.97,.79,.34,.12,ochre,{tile:tile.stripe})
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
      m.cyl(2.49,1.48,-1.88,.892,2.32,0x149ab9,{glow:1.12,seg})
      m.box(-.55,1.18,1.076,1.92,1.15,.082,hot,{glow:1.64,tile:tile.window})
    })
    stacks.push([-.55,6.4,-.81])
  }
  if(store||blast||shop||salvage){
    const x=blast?2.89:-2.96
    g.cyl(x,base,2.26,.21,4-base,iron,{seg})
    for(const y of [base+.21,3.54])g.cyl(x,y,2.26,.29,.22,brass,{seg})
    g.box(x,base,2.26,.55,.79,.56,iron,{tile:tile.vent})
    pivot('jib_boom',x,4,2.26,()=>{
      const sign=Math.sign(-x)
      m.box(sign*1.21,0,0,3.31,.29,.31,ochre)
      m.box(sign*1.04,-.46,0,2.15,.18,.2,brass,{rz:sign*.51})
      m.box(sign*2.62,-1.44,0,.12,1.45,.13,iron)
      m.box(sign*2.62,-1.68,0,.35,.32,.29,ochre,{tile:tile.stripe})
      m.box(sign*1.21,.29,0,3.38,.088,.33,iron)
      m.box(sign*1.21,-.058,0,3.38,.077,.33,iron)
      for(const dx of [0,2.62])m.box(sign*dx,-.123,0,.31,.51,.36,iron)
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
    const on=type==='workshop'?!!(b.output&&!b.isolated&&b.steam!==false):
      type==='fabrication'?!!(b.here&&S.frame&&!b.isolated&&b.steam!==false&&b.grid!==false&&S.res.coal&&S.res.water):
      type==='shade'?S.heat>.12&&misting(S,b):type==='hunter'?S.people.some(p=>p.drop===b.id&&p.pack?.cooking&&p.pack.game):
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
      else if(name.startsWith('sliding'))pos.x*=on?1.91:1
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
