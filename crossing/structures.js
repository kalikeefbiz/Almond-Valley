// A small kit using the existing valley geometry builder. Coordinates are
// local to one plot. Roof seams, fittings and props share one vertex buffer.
import * as T from 'three'
import {G,PAL as P,setSeed} from '../src/models.js'


const tin=0x85625a,black=0x352728,wood=0x925130,sand=0xb87346,umber=0x583426

function roof(g,y,z,w,d,rise,c) {
  const a=Math.atan2(rise,d/2), span=Math.hypot(d/2,rise)
  g.gable(0,y,z,w,rise,d,P.timberD,{bare:true})
  for(const s of [-1,1]){
    const tilt={rx:a*s,layer:3}
    const mid=y+rise*.5
    g.box(0,mid,z+s*d*.25,w+.49,.12,span+.39,c,tilt)
    for(let i=-4;i<=4;i++){
      g.box(i*w/8,mid+.1,z+s*d*.25,.055,.1,span+.41,P.iron,tilt)
    }
    g.box(0,y-.14,z+s*(d*.5+.14),w+.58,.18,.12,black)
    for(const x of [-1,1]){
      g.box(x*(w*.5+.18),mid-.09,z+s*d*.25,.18,.24,span+.39,P.timberD,tilt)
      g.box(x*(w*.5+.19),y-.17,z+s*(d*.5+.09),.21,.28,.26,P.brass)
    }
  }
  g.cyl(0,y+rise+.15,z,.147,w+.59,P.alloy,{rz:Math.PI/2,seg:8})
}

export function lodge(lv,variant,cloth) {
  setSeed(lv*230+variant)
  const g=new G(),h=lv===1?3.03:lv===2?3.64:5.46
  const planks=[wood,0x85553c,0x74503a][variant]
  const w=5.58,d=4.74
  g.box(0,0,0,5.93,.41,5.16,P.stoneD)
  g.box(0,.4,0,w,h-.4,d,planks,{layer:1})
  for(const z of [-2.414,2.414]){
    const s=Math.sign(z)
    g.box(0,.4,z,w+.22,.18,.17,black)
    for(const x of [-2.76,-.81,.81,2.76]){
      g.box(x,.17,z,.18,h-.05,.22,umber)
      g.box(x,.13,z,.25,.58,.26,P.alloy)
      g.box(x,h-.38,z,.27,.32,.27,P.brass)
    }
    g.door(0,.48,z+s*.04,1.13,1.98,0x452821)
    for(const x of [-1.75,1.75]) {
      g.window(x,1.71,z+s*.09,1.11,1.07,{shutters:P.timberD,ry:s>0?0:Math.PI,glow:1.64})
      if(lv===3)g.window(x,4.25,z+s*.07,1.1,.92,{ry:s>0?0:Math.PI})
    }
    g.box(0,h-.19,z,5.9,.24,.2,umber)
    g.box(0,.16,z+s*.48,5.98,.29,1.27,P.plank)
    g.box(0,0,z+s*1.16,1.75,.2,.38,P.stone)
    for(const x of [-2.62,2.62]){
      g.box(x,.34,z+s*1.06,.13,2.1,.13,P.timberD)
      g.box(x,.06,z+s*1.06,.23,.44,.23,P.stoneD)
      g.box(x,.49,z+s*1.06,.16,.13,.16,P.yellow)
      g.box(x,1.04,z+s*1.06,.83,.094,.08,umber)
    }
    if(cloth){
      const dye=[0x2798a2,0xb44436,0xc78025][cloth.color]
      for(let i=-4;i<=4;i++){
        const c=i%2?0xfac782:dye
        g.box(i*.7,2.47,z+s*1.05,.7,.092,2.35,c,{rx:.24*s,layer:7})
        g.box(i*.7,2.04,z+s*2.17,.7,.22,.068,c,{layer:7})
      }
      for(const x of [-3,3])g.box(x,0,z+s*2.1,.092,2.18,.092,P.brass)
    }else{
      g.box(0,2.41,z+s*.71,5.93,.092,1.6,variant===1?0xa4402c:0xc68a61,{rx:.28*s,layer:7})
      g.box(0,2.16,z+s*1.45,5.93,.26,.052,variant===1?0x9f3024:P.tan,{layer:7})
    }
    g.barrel(-1.99,.43,z+s*.64,.29,.77)
    g.barrel(-1.32,.43,z+s*.66)
    g.lamp(.82,.38,z+s*1.09,1.52)
    g.box(1.69,.45,z+s*.7,.75,.68,.68,P.timber)
    g.box(1.69,.8,z+s*.7,.81,.12,.72,P.alloy)
  }
  for(const s of [-1,1]){
    const x=s*2.83
    for(const z of [-1.25,1.25]){
      g.window(x,1.64,z,1.26,1,{ry:s*Math.PI/2,glow:1.42})
      if(lv===3)g.window(x,4.32,z,1.34,.94,{ry:s*Math.PI/2})
    }
    for(const z of [-2.14,0,2.14])g.box(x,0,z,.12,h,.19,umber)
    g.box(x,h-.18,0,.23,.24,5.03,black)
    g.pipe(x+s*.24,.74,-2,x+s*.24,.74,2,.104,P.alloy)
    g.pipe(x+s*.24,.74,-2,x+s*.24,h+.54,-2,.112,P.alloy)
    if(lv>=2)g.tank(x+s*.32,.01,.03,.46,1.87,P.alloy,true)
  }
  roof(g,h,0,5.93,5.13,1.12,[tin,0x86514a,0x6a5c5d][variant])
  g.stack(2.15,h+.15,-1.16,1.87,.245)
  if(lv>1){
    g.box(.0,h+.74,0,3.4,.93,1.53,P.timberD)
    for(const s of [-1,1])for(const x of [-1,0,1])g.window(x,h+1.39,s*.77,.74,.33,{ry:s>0?0:Math.PI})
    roof(g,h+1.72,0,3.57,1.77,.51,P.roof)
  }
  return g.done()
}

export function scaffold(){
  const g=new G()
  for(const s of [-1,1]) {
    for(const x of [-3,0,3]){
      g.box(x,0,s*3,.14,4.62,.14,P.timberD)
      g.box(x,3.7,s*3,.17,.42,.17,P.yellow)
    }
    for (let i=0;i<3;i++){
      g.box(0,1+i*1.5,s*3,6.43,.14,.145,P.timber)
      g.box(3*s,1+i*1.5,0,.15,.14,6.43,P.timber)
    }
    g.box(0,1.93,3*s,7.09,.15,.16,umber,{rz:.51*s})
    g.box(3*s,1.93,0,.16,.15,7.09,umber,{rx:.51*s})
    g.hazard(0,.56,s*3.13,2.88,.45,.085)
    g.lamp(3*s,0,s*3.44,2.88)
  }
  g.crates(2.25,2,6)
  for(let i=0;i<4;i++)g.box(-1,.12+i*.22,1.26,3.86,.208,.37,P.timber)
  return g.done()
}

export function headworks(stage) {
  const g=new G()
  if(stage===0){
    for(let i=0;i<6;i++)g._push(new T.DodecahedronGeometry(1.8-i*.13),i%2?P.stoneD:P.iron,{layer:6},i-2.5,0,Math.sin(i*3)*1.93)
    g.cyl(0,0,0,.083,4.7,P.timber)
    g.banner(.76,2.32,0,1.56,2.29)
  } else {
    g.cyl(0,.0,0,3.62,.58,P.stoneD,{seg:20})
    g.cyl(0,.58,0,3.12,.22,P.alloy,{seg:20})
    g.cyl(0,.8,0,2.84,.02,0x22cadd,{glow:.87,seg:20})
    g.ring(0,.82,0,2.81,18,.96,.16,.21,P.brass)
    for(const s of [-1,1]){
      g.box(s*1.3,.7,0,.31,5.48,.31,P.alloy)
      g.box(s*1.3,1.13,0,.46,.62,.46,P.yellow)
      g.box(0,2,-1.11*s,3.1,.18,.16,P.timberD)
    }
    g.hazard(0,6.08,0,4,.53,.91)
    g.pipe(0,1,0,0,6.23,0,.47,P.iron)
    g.lamp(0,6.52,0,.39)
    if(stage>=2){
      g.tank(-2.36,.48,-.15,.92,3.67,P.alloy,stage===3)
      g.tank(2.26,.48,-.15,.92,3.67,P.alloy,stage===3)
      g.pipe(0,2.4,0,0,2.4,3,.3,P.alloy)
      g.pipe(0,2.4,3,0,.01,3,.3,P.alloy)
      g.pipe(-2.36,3.65,0,2.36,3.65,0,.28,P.alloy)
    }
  }
  return g.done()
}

export function trunk() {
  const g=new G()
  for(let k=0;k<10;k++){
    const z=k*3.78+13.76
    g.box(1.75,0,z,.97,.31,.68,P.stoneD)
    g.pipe(1.75,.42,z,1.75,.42,z+3.8,.265,P.alloy)
    g.box(1.75,.686,z+1.91,.126,.042,3.61,0x4dd9ff,{glow:1.48})
    g.cyl(1.75,.42,z,.313,.12,P.yellow,{rx:Math.PI/2})
  }
  g.pipe(1.75,.42,51.56,0,.42,51.56,.256,P.alloy)
  return g.done()
}

export function extras(){
  const g=new G()
  g.lamp(3,0,3,2.65)
  g.tank(-2.69,.1,2.7,.72,2.79,P.alloy,true)
  g.pipe(-2.69,2,2.7,-2.69,2,-2.31,.188,P.alloy)
  g.pipe(-2.69,2,-2.31,-2.69,4.96,-2.31,.17,P.alloy)
  g.hazard(-2.69,2.03,3.46,1.3,.34,.099)
  return g.done()
}

// Two hinged runs frame the porch. After the wash breaks, the missing
// section stays down until the lodge is retrofitted or replaced.
export function gameFence(open){
  const g=new G()
  for(const side of [-1,1]){
    const gap=open&&side===1
    for(const x of [1.02,3.32]){
      const down=gap&&x<2
      g.box(side*x,0,4.15,.19,down?.38:1.52,.21,P.timberD)
      g.box(side*x,down?.36:1.44,4.15,.225,.12,.245,P.yellow)
      g.box(side*x,.06,4.15,.26,.32,.27,P.iron)
    }
    for(const h of [.38,.78,1.18]){
      g.box(side*2.17,gap?h*.49:h,4.21,2.47,.16,.095,P.plank,{rz:gap?h*.408:0})
    }
    g.box(side*2.17,gap?.13:.79,4.29,2.48,.12,.08,P.timberD,{rz:gap?.013:side*.341})
    g.box(3.32*side,.64,2.25,.12,.14,3.7,P.timberD)
    g.box(3.32*side,1.18,2.25,.12,.14,3.7,P.plank)
    for(const z of [.44,2.24])g.box(3.32*side,0,z,.17,1.48,.17,P.timberD)
  }
  g.barrel(-2.85,0,3.53,.35,.82)
  g.barrel(-2.06,0,3.51,.32,.65)
  return g.done()
}

// Four separate construction states. None of the finished architecture needs
// to be flattened while the crew are still laying foundations.
export function worksites(stage){
  const g=new G()
  for(const s of [-1,1]){
    for(const x of [-2.79,0,2.79]){
      g.box(x,0,2.6*s,.77,.38,.8,P.stoneD)
      g.box(x,.37,2.6*s,.68,.11,.71,P.stone)
      g.box(x,.48,2.6*s,.22,stage?2.98:.37,.22,P.timberD)
      g.box(x,.53,2.6*s,.28,.19,.28,P.alloy)
    }
    g.box(0,.28,s*2.6,5.84,.28,.25,P.plank)
    if(stage){
      g.box(0,3.18,2.6*s,6.02,.24,.27,P.timber)
      g.box(s*2.79,3.18,0,.24,.24,5.79,P.timber)
      g.box(1.36*s,1.81,2.61*s,3.54,.18,.14,P.timberD,{rz:.746*s})
      g.box(2.73*s,1.77,.58,.15,.2,4.4,P.timber,{rx:.635})
      for(let i=0;i<5;i++)g.box(2.63*s,.52+.22*i,-.3,.11,.212,4.77,P.plank)
    }
    if(stage===2){
      for(const x of [-2.77,0,2.77])g.box(x,3.87,1.31*s,.18,.18,3.05,P.plank,{rx:.412*s})
      g.box(0,3.93,s*1.38,5.96,.13,2.95,P.tin,{rx:.412*s})
    }
  }
  for(let i=0;i<8;i++)g.box(0,.34,-2.31+i*.63,5.78,.15,.53,P.timber)
  if(stage===2)g.box(0,4.46,0,6.38,.22,.22,P.timberD)
  g.hazard(.1,.4,3.23,1.37,.31,.12)
  g.lamp(-3.04,0,3.32,1.94)
  g.crates(2.07,3.14,3)
  for(let i=0;i<4;i++)g.box(-2,.07+i*.16,3.31,1.94,.136,.51,P.plank)
  return g.done()
}

export function canvasTent(){
  const g=new G()
  for(const s of [-1,1]){
    g.box(s*.42,.62,0,1.62,.054,2.43,s<0?0xac6848:0xbf906a,{rz:-s*.994,layer:7})
    for(const z of [-1.17,1.17]){
      g.box(0,0,z,.061,1.54,.06,P.timber)
      g.pipe(.73*s,.25,z,.98*s,0,z+.14,.019,P.tan)
      g.box(.95*s,0,z,.084,.26,.07,P.plank)
      g.box(.416*s,.62,z,1.59,.038,.089,P.timberD,{rz:-s*.994})
    }
  }
  g.box(0,1.32,0,.12,.11,2.61,P.timberD)
  g.box(0,.04,-.1,1.42,.06,2.02,P.timberD)
  g.cyl(-.25,.21,.43,.15,.83,P.tan,{rz:Math.PI/2,seg:7})
  g.lamp(-.81,0,1.13,.82)
  g.barrel(.85,0,1.08,.222,.57)
  return g.done()
}

export function wheelDesk(){
  const g=new G()
  g.box(0,0,0,1.25,.14,.62,P.stoneD)
  g.box(0,.14,0,.96,.72,.46,P.alloy)
  g.box(0,.86,0,1.22,.13,.65,P.yellowD)
  g.box(0,.94,0,1.15,.089,.6,P.iron,{rx:.33})
  for(let i=0;i<4;i++)g.box(-.33+i*.16,1.03,.05,.103,.036,.33,i===2?P.cyan:P.brass,{rx:.33,glow:1})
  g.pipe(.35,.96,0,.35,1.23,.081,.024,P.alloy)
  g.sphere(.35,1.26,.08,.063,P.red)
  g.hazard(0,.31,.246,.71,.17,.046)
  return g.done()
}

export function yard(type){
  const g=new G()
  if(type==='farm'){
    for(const x of [-3.51,3.51]){
      g.pipe(x,.32,-3.2,x,.32,3.23,.113,P.iron)
      for(let j=0;j<6;j++)g.cyl(x,.29,j*1.13-2.91,.161,.128,P.brass)
    }
    g.tank(-3.11,0,3.07,.54,1.72,P.iron,true)
    g.pipe(-3.16,1.6,3.07,-2.01,1.6,3.07,.087,P.yellow)
    g.pipe(-2.01,1.6,3.07,-2.01,.1,3.07,.094,P.iron)
  }else if(type==='hunter'||type==='lumber'){
    for(const s of [-1,1]){
      const x=s*3.04
      g.box(x,0,3.31,.17,2.43,.182,P.timberD)
      g.box(x,.24,3.31,.212,.231,.221,P.yellow)
      g.box(x,2.21,3.31,.213,.19,.221,P.alloy)
      g.box(x*.907,1.84,3.31,.89,.137,.148,P.plank,{rz:-s*.784})
      g.box(x*.5,2.35,3.17,3.12,.08,1.84,s<0?P.tin:P.rust,{rx:.21})
    }
    g.box(0,2.17,3.31,6.53,.19,.17,P.timberD)
    g.box(0,2.13,4.04,6.32,.093,.15,P.yellowD)
    if(type==='lumber'){
      for(let i=0;i<3;i++)g.cyl(2.19,.25+i*.37,3.67,.187,1.91,P.timber,{rz:1.571})
      g.crates(-2.61,3.59,2)
    }
    for(let i=-4;i<=4;i++)g.box(i*.69,2.39,3.17,.048,.047,1.97,P.iron,{rx:.21})
  }else if(type==='medical'){
    g.box(-2.96,0,3.63,.14,3.5,.14,P.alloy)
    g.box(-2.96,2.43,3.63,1.07,1.07,.095,P.white)
    g.box(-2.96,2.82,3.687,.83,.259,.07,P.red)
    g.box(-2.96,2.55,3.696,.26,.81,.07,P.red)
    g.barrel(2.8,0,3.54,.35,.97)
  }else{
    g.box(-3.42,0,2.73,.18,4.86,.18,P.alloy)
    g.box(-3.42,4.56,2.73,.254,.28,.25,P.brass)
    g.banner(-2.74,3.1,2.8,1.31,1.63)
    g.crates(-2.76,3.22,3)
    g.barrel(2.39,0,3.62,.27,.67)
    g.barrel(1.75,0,3.51,.25,.53)
    if(!['market','warehouse','school','station','office'].includes(type)){
      g.tank(3.1,.02,2.91,.58,2.81,P.iron,true)
      g.pipe(3.1,3.45,2.91,3.1,3.87,2.91,.125,P.yellow)
      g.pipe(3.1,3.87,2.91,3.1,3.87,-.4,.134,P.alloy)
      for(const z of [-.4,.74,2.11])g.cyl(3.1,3.87,z,.171,.119,P.yellow,{rx:Math.PI/2})
      g.pipe(3.1,3.87,-.4,1,3.87,-.4,.132,P.alloy)
    }
  }
  return g.done()
}
