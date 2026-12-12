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

export function lodge(lv,variant) {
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
    g.box(0,2.41,z+s*.71,5.93,.092,1.6,variant===1?0xa4402c:0xc68a61,{rx:.28*s,layer:7})
    g.box(0,2.16,z+s*1.45,5.93,.26,.052,variant===1?0x9f3024:P.tan,{layer:7})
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
