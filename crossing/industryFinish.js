// One UV atlas and the same chipped paint, oxide, specular response and
// roughness field as the Heartwell. Keep all surface types in the same draw.
import * as T from 'three'
import {G as Shapes,PAL as P} from '../src/models.js'
import {bodyMaterial,finishes,weatherMap} from './heartwell/asset/finishes.js'
import {joinAtmosphere} from '../src/surface.js'

export const tile={boards:0,roof:1,blocks:2,plate:3,paint:4,stripe:5,window:6,vent:7,
  badge:8,crate:9,awning:10,bark:11,end:12,bronze:13,wood:14,brick:15}
const metals=new Map([[P.yellow,'gold'],[P.yellowD,'ochre'],[P.copper,'copper'],[0xa36036,'copper'],
  [P.brass,'brass'],[P.iron,'nickel'],[0xa4a7a1,'nickel'],[P.alloy,'shale'],[P.alloyL,'mill']])
const woods=[P.timber,P.timberD,P.plank]
const swatches=['stone','oxide','stone','mill','gold','ochre','dark','shale','brass','stone','stone','stone','stone','copper','stone','stone']
export class G extends Shapes {
  constructor(){super();this.finish=[];this.skins=[]}
  _push(geometry,color,o,x,y,z){
    const start=this.p.length/3
    const box=geometry.type==='BoxGeometry',round=geometry.type==='CylinderGeometry'
    const size=geometry.parameters
    const wood=woods.includes(color)
    const log=round&&wood&&!!o.rx
    let skin=o.tile??(o.layer===3?tile.roof:color===P.stone?tile.blocks:
      log?tile.bark:round&&wood?tile.boards:wood?tile.wood:box&&color===P.yellow?tile.paint:
      box&&color===P.alloy?tile.plate:-1)
    const metal=metals.get(color)
    const spec=finishes[o.metal||swatches[skin]||metal||(o.layer===7||o.glow?'stone':'mill')]
    super._push(geometry,color,{...o,uv01:true},x,y,z)
    const count=this.p.length/3-start
    for(let i=0;i<count;i++){
      const n=start+i
      const face=box?Math.floor(i/6):0
      const w=box?(face<2?size.depth:size.width):1
      const h=box?(face===2||face===3?size.depth:size.height):1
      let u=this.uv[n*2],v=this.uv[n*2+1],id=skin
      if(log&&i>=size.radialSegments*6)id=tile.end
      if(box&&((skin===tile.wood&&w>h)||(o.turn&&face>=2&&face<4)))[u,v]=[v,1-u]
      if(box&&o.frontOnly&&face!==4)id=tile.plate
      if(box&&o.sideOnly&&face>=2)id=tile.plate
      const sx=o.repeat?.[0]??(skin===tile.blocks?Math.max(1,Math.round(w/3)):1)
      const sy=o.repeat?.[1]??1
      this.uv[n*2]=u*sx;this.uv[n*2+1]=v*sy
      this.finish.push(spec[1],spec[2],spec[3],0)
      this.skins.push(id,box?1:0)
    }
    return this
  }
  done(){
    const geo=super.done()
    geo.setAttribute('finish',new T.Float32BufferAttribute(this.finish,4))
    geo.setAttribute('skinTile',new T.Float32BufferAttribute(this.skins,2))
    return geo
  }
}

export function industrialFinish(){
  const material=bodyMaterial({mapUniform:{value:weatherMap()}},'works')
  const forge=material.onBeforeCompile
  const atmosphere=joinAtmosphere(material,{windows:false}).onBeforeCompile
  const map=new T.TextureLoader().load(new URL('./works.webp',import.meta.url).href)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  material.userData.atlas=map
  material.onBeforeCompile=shader=>{
    atmosphere(shader)
    forge(shader)
    shader.uniforms.worksSheet={value:map}
    shader.vertexShader='attribute vec2 skinTile;attribute float glow;varying vec4 worksUV;varying float worksGlow;\n'+shader.vertexShader
      .replace('alloy=finish;', 'alloy=finish;worksUV=vec4(uv,skinTile);worksGlow=glow;')
    shader.fragmentShader='uniform sampler2D worksSheet;varying vec4 worksUV;varying float worksGlow;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 panelUV=fract(worksUV.xy);
        float cell=floor(worksUV.z+.5);
        vec2 origin=vec2(mod(cell,4.),3.-floor(cell*.25));
        vec2 st=(origin+.034+.932*panelUV)*.25;
        vec2 dx=dFdx(worksUV.xy),dy=dFdy(worksUV.xy);
        vec3 texel=textureGrad(worksSheet,st,dx*.233,dy*.233).rgb;
        vec2 border=min(panelUV,1.-panelUV);
        float width=max(.0001,max(length(dx),length(dy)));
        float bevel=worksUV.w*(1.-smoothstep(.0,clamp(width*1.2,.024,.095),min(border.x,border.y)));
        if(cell>=0.){
          float tint=cell==14.?0.87:cell==3.?0.23:0.;
          diffuseColor.rgb=texel*mix(vec3(1.),clamp(diffuseColor.rgb*2.8,.17,1.26),tint);
        }
        if(cell==0.)diffuseColor.rgb*=vec3(.58,.51,.44);
        if(cell==2.)diffuseColor.rgb*=vec3(.49,.54,.59);
        if(cell==1.)diffuseColor.rgb*=vec3(.43,.53,.65);
        if(cell==8.)diffuseColor.rgb*=1.65;
        diffuseColor.rgb+=bevel*vec3(.038,.032,.028);
        vec3 lightColor=diffuseColor.rgb;
        float relief=dot(diffuseColor.rgb,vec3(.28,.57,.15))+.055*bevel;
      `)
      .replace('float edge=alloy.w','float edge=bevel+alloy.w')
      .replace('#include <emissivemap_fragment>',`
        totalEmissiveRadiance += worksGlow * lightColor * (.48+uGlow*.67);
      `)
      .replace('#include <clearcoat_normal_fragment_begin>',`
        vec2 slope=clamp(vec2(dFdx(relief),dFdy(relief))/max(.008,width),vec2(-6.),vec2(6.));
        normal=normalize(normal-vec3(slope*.042,0.));
        #include <clearcoat_normal_fragment_begin>
      `)
  }
  material.customProgramCacheKey=()=> 'heartwell/weathered-works'
  return material
}
