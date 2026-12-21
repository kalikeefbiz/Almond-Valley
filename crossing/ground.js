import * as T from 'three'
import {junction,plots,basins,radial,TAU} from './land.js'
import {randomStream} from './heartwell/asset/finishes.js'

// The three independent channels of the ground mask store road wear,
// ambient contact shadows and pools of light cast by fixed lanterns.
export function ground(scene, u, lowRes = false) {
  const W = lowRes ? 1024 : 2048, H = lowRes ? 512 : 1024
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const baseCanvas=document.createElement('canvas')
  baseCanvas.width=W;baseCanvas.height=H
  const g=canvas.getContext('2d'), bg=baseCanvas.getContext('2d'), scale=H/160
  const mask=new T.CanvasTexture(canvas)
  mask.anisotropy=lowRes?2:4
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
      vec2 worn=p+(grit.rg-.5)*.29;
      float blend=smoothstep(68.,78.,max(abs(p.x),abs(p.y)));
      vec3 town=texture2D(mask,worn/vec2(320.,160.)+vec2(.25,.5)).rgb;
      vec3 ridge=texture2D(mask,worn/vec2(960.,480.)+vec2(.75,.5)).rgb;
      vec3 ink=mix(town,ridge,blend);
      vec4 cracks=texture2D(stone,p*.094+(grit.ar-.5)*.023);
      vec4 grains=texture2D(stone,p.yx*.319);
      float rough=rock.r*.71+grit.r*.58+sand.a*.55+sand.b*.24;
      float broken=mix(.46,1.,smoothstep(.17,.68,grit.a));
      float dirt=smoothstep(.18,.84,ink.r+.32*(grit.g-.5));
      vec3 tint=mix(vec3(.186,.079,.047),vec3(.359,.157,.089),rock.a);
      vec3 basin=mix(p.x>0.?vec3(1.11,.79,.71):vec3(.82,1.09,.84),p.y>0.?vec3(1.28,1.37,1.23):vec3(.71,.88,1.08),step(abs(p.x),abs(p.y)));
      tint*=mix(vec3(1.),basin,smoothstep(130.,175.,length(p)));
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
  function glow(ctx,x,z,r,col){
    let grad=ctx.createRadialGradient(x,z,0,x,z,r)
    grad.addColorStop(0,col);grad.addColorStop(1,'transparent')
    ctx.fillStyle=grad;ctx.fillRect(x-r,z-r,r*2,r*2)
  }
  const road=(ctx,width,power)=>{
    ctx.strokeStyle='rgba(255,0,0,'+power+')';ctx.lineWidth=width;ctx.stroke()
  }
  let baseReady=false, founding, lastKey=''
  function buildBase(lamps,S){
    founding=S.founding
    const dice=randomStream(247)
    bg.resetTransform()
    bg.globalCompositeOperation='source-over';bg.fillStyle='#000';bg.fillRect(0,0,W,H)
    bg.translate(H/2,H/2);bg.scale(scale,-scale)
    bg.globalCompositeOperation='lighter'
    for(const r of (founding?[15.5]:[15.5,27.5,41])){
      bg.beginPath();bg.arc(0,0,r,0,TAU)
      road(bg,4.7,.16);road(bg,3.8,.24);road(bg,3,.31)
      for(let d of [-.78,.78]){
        bg.beginPath();bg.arc(0,0,r+d,0,TAU);road(bg,.44,.38)
      }
    }
    if(!founding)for(let i=0;i<4;i++){
      bg.rotate(TAU/4);bg.beginPath();bg.moveTo(0,15);bg.lineTo(0,59)
      road(bg,4.6,.18);road(bg,3.8,.26);road(bg,3,.35)
    }
    for(const p of plots)if(!founding&&p.field&&!p.far&&!p.wild){
      const from=radial(p.a,41.1)
      bg.beginPath();bg.moveTo(from.x,from.z);bg.lineTo(p.x,p.z)
      road(bg,3.58,.36);road(bg,2.07,.32)
      glow(bg,p.x,p.z,6.4,'#00e600')
    }
    const speckles=lowRes?2400:4600
    for(let i=0;i<speckles;i++){
      const a=dice()*TAU,r=dice()*64
      const {x,z}=radial(a,r)
      glow(bg,x,z,.25+dice()*1.4,'rgba(0,255,0,.19)')
    }
    for(const l of lamps)glow(bg,l.x,l.z,3,'#0000ba')
    baseReady=true
  }
  return (S,lamps)=>{
    const {buildings}=S
    const key=(S.founding||0)+Object.keys(S.streets||{}).join()+"/"+buildings.map(b=>b.id).join(',')+'|'+S.regions.map(r=>(r.pass||0)+(r.paved?4:0)).join(',')
    if(baseReady&&key===lastKey)return
    lastKey=key
    if(!baseReady||founding!==S.founding)buildBase(lamps,S)
    const dice=randomStream(919)
    g.resetTransform()
    g.globalCompositeOperation='source-over'
    g.drawImage(baseCanvas,0,0)
    g.globalCompositeOperation='lighter'
    // The right half of the mask is a second, larger map. Keep the
    // original texel density in the camp, including the light pools.
    for(const wide of [false,true]){
      g.save();g.resetTransform()
      g.beginPath();g.rect(wide?H:0,0,H,H);g.clip()
      g.translate(wide?H*1.5:H/2,H/2)
      const unit=wide?H/480:scale
      g.scale(unit,-unit)
      for(const segment of Object.keys(S.streets||{})){
        const [a,b]=segment.split('-').map(junction)
        g.lineCap='round';g.beginPath();g.moveTo(a.x,a.z);g.lineTo(b.x,b.z)
        road(g,4.7,.16);road(g,3.8,.24);road(g,3,.31)
      }
      for(const d of basins){
        const r=S.regions[d.zone]
        if(!r.pass)continue
        const path=d.spine.slice(0,r.pass===2?13:9)
        const wheel=(k)=>{
          g.beginPath()
          path.forEach((p,i)=>{
            const x=p.x+Math.cos(d.a)*k,z=p.z-Math.sin(d.a)*k
            if(i===0)g.moveTo(x,z);else g.lineTo(x,z)
          })
        }
        wheel(0);road(g,r.paved?6.2:4.9,.22);road(g,r.paved?4.2:3.1,.42)
        for(const side of [-1,1]){wheel(.91*side);road(g,.52,.53)}
        if(r.pass<2||!wide)continue
        const {x,z}=d.center
        g.beginPath();g.arc(x,z,16.5,0,TAU)
        road(g,5.23,.19);road(g,3.8,.49)
        for(const id of d.fields){
          const p=plots[id],from=radial(p.a,16.5)
          g.beginPath();g.moveTo(x+from.x,z+from.z);g.lineTo(p.x,p.z)
          road(g,4.6,.24);road(g,2.7,.39)
          glow(g,p.x,p.z,6,'#00e600')
        }
        glow(g,x,z,9,'#00b900')
        for(let j=0;j<175;j++){
          const p=radial(dice()*TAU,6+dice()*40)
          glow(g,x+p.x,z+p.z,1.3+dice()*2,'rgba(0,255,0,.21)')
        }
      }
      for(const b of buildings) {
        if(!!plots[b.id].far!==wide&&!plots[b.id].extension)continue
        const p=plots[b.id]
        if (!b.id) {
          g.fillStyle='#00b000'
          g.beginPath();g.arc(0,0,13.3,0,TAU);g.fill()
          glow(g,0,0,16,'#00ff00')
          continue
        }
        g.save();g.translate(p.x,p.z);g.rotate(-p.rot)
        g.fillStyle='#240000';g.fillRect(-4,-4,8,9)
        for(let w=4.4;w>2;w-=.34){
          g.fillStyle='rgba(0,255,0,.177)';g.fillRect(-w,-w,2*w,2*w)
        }
        glow(g,0,3.4,3.46,'#0000ff')
        g.restore()
      }
      g.restore()
    }
    mask.needsUpdate=true
  }
}
