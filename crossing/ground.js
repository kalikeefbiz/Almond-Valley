import * as T from 'three'
import {plots,radial,TAU} from './land.js'
import {randomStream} from './heartwell/asset/finishes.js'

// The three independent channels of the ground mask store road wear,
// ambient contact shadows and pools of light cast by fixed lanterns.
export function ground(scene, u) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const g=canvas.getContext('2d'), scale=canvas.width/160
  const mask=new T.CanvasTexture(canvas)
  mask.anisotropy=4
  const mat=new T.MeshLambertMaterial()
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u,{mask:{value:mask}})
    sh.vertexShader='varying vec3 point;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npoint=position;')
    sh.fragmentShader='varying vec3 point; uniform sampler2D field,mask,stone; uniform float day,heat,dust;\n'+sh.fragmentShader
    .replace('#include <color_fragment>',`
      vec2 p=point.xz;
      vec4 rock=texture2D(field,p*.0095);
      vec4 grit=texture2D(field,p*.058);
      vec4 sand=texture2D(field,p*.341);
      vec3 ink=texture2D(mask,(p+(grit.rg-.5)*.29)/160.+.5).rgb;
      vec4 cracks=texture2D(stone,p*.094+(grit.ar-.5)*.023);
      vec4 grains=texture2D(stone,p.yx*.319);
      float rough=rock.r*.71+grit.r*.58+sand.a*.55+sand.b*.24;
      float broken=mix(.46,1.,smoothstep(.17,.68,grit.a));
      float dirt=smoothstep(.18,.84,ink.r+.32*(grit.g-.5));
      vec3 tint=mix(vec3(.186,.079,.047),vec3(.359,.157,.089),rock.a);
      tint=mix(tint,vec3(.409,.234,.139),dirt);
      tint*=.69+cracks.a*.46+grains.a*.17;
      float ripple=sin(grit.a*26.+p.x*.61+p.y*.22);
      diffuseColor.rgb = tint*(.47+.52*rough+.023*ripple)*(.98+.54*(rough-1.));
      diffuseColor.rgb*=max(.18,1.+(cracks.r-.49)*broken*1.44+(grains.r-.485)*1.07);
      diffuseColor.rgb*=.94+.07*clamp(ink.r*4.,0.,1.);
      diffuseColor.rgb*=1.-.79*ink.g;
      diffuseColor.rgb*=mix(.6+.56*smoothstep(.23,.58,grit.a),1.,dirt);
    `)
    .replace('#include <normal_fragment_maps>',`
      vec3 dv=normalize(vec3((sand.rg-.5)*.46+(grains.gb-.5)*.55+(cracks.gb-.5)*.92,1.));
      normal=normalize(normal+vec3(dv.xy,0.));
    `)
    .replace('#include <emissivemap_fragment>',`
      totalEmissiveRadiance+=ink.b*vec3(.91,.29,.044)*rough*(.86-.69*day);
    `)
  }
  const plane=new T.PlaneGeometry(1040,1040)
  plane.rotateX(-Math.PI/2)
  const mesh=new T.Mesh(plane,mat)
  mesh.receiveShadow=true;mesh.position.y=-.019;scene.add(mesh)
  function glow(x,z,r,col){
    let grad=g.createRadialGradient(x,z,0,x,z,r)
    grad.addColorStop(0,col);grad.addColorStop(1,'transparent')
    g.fillStyle=grad;g.fillRect(x-r,z-r,r*2,r*2)
  }
  return (buildings,lamps)=>{
    const dice=randomStream(247)
    g.resetTransform()
    g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,1024,1024)
    g.translate(512,512);g.scale(scale,-scale)
    g.globalCompositeOperation='lighter'
    const road=(width,power)=>{
      g.strokeStyle='rgba(255,0,0,'+power+')';g.lineWidth=width;g.stroke()
    }
    for(const r of [15.5,27.5,41]){
      g.beginPath();g.arc(0,0,r,0,TAU)
      road(4.7,.16);road(3.8,.24);road(3,.31)
      for(let d of [-.78,.78]){
        g.beginPath();g.arc(0,0,r+d,0,TAU);road(.44,.38)
      }
    }
    for(let i=0;i<4;i++){
      g.rotate(TAU/4);g.beginPath();g.moveTo(0,15);g.lineTo(0,59)
      road(4.6,.18);road(3.8,.26);road(3,.35)
    }
    for(const p of plots)if(p.field&&!p.far){
      const from=radial(p.a,41.1)
      g.beginPath();g.moveTo(from.x,from.z);g.lineTo(p.x,p.z)
      road(3.58,.36);road(2.07,.32)
      glow(p.x,p.z,6.4,'#00e600')
    }
    for(let i=0;i<4600;i++){
      const a=dice()*TAU,r=dice()*64
      const {x,z}=radial(a,r)
      glow(x,z,.25+dice()*1.4,'rgba(0,255,0,.19)')
    }
    for(const b of buildings) {
      const p=plots[b.id]
      if (!b.id) {
        g.fillStyle='#00b000'
        g.beginPath();g.arc(0,0,13.3,0,TAU);g.fill()
        glow(0,0,16,'#00ff00')
        continue
      }
      g.save();g.translate(p.x,p.z);g.rotate(-p.rot)
      g.fillStyle='#240000';g.fillRect(-4,-4,8,9)
      for(let w=4.4;w>2;w-=.34){
        g.fillStyle='rgba(0,255,0,.177)';g.fillRect(-w,-w,2*w,2*w)
      }
      glow(0,3.4,3.46,'#0000ff')
      g.restore()
    }
    for(const l of lamps)glow(l.x,l.z,3,'#0000ba')
    mask.needsUpdate=true
  }
}
