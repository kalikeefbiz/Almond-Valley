// Pooled geometry for the market awning, double-sun standards and hand lamps.
// Each shape costs one draw for the entire crowd. No point lights or shadow maps.
import * as THREE from 'three';
import {FRAMES} from '../src/settlerModels.js';
import {stage,tableOffset} from './society.js';
import {plots} from './land.js';

const brass = 0xe79b43,
  amber = 0xffcc69,
  ink = 0x402236,
  red = 0xdd492b,
  blue = 0x41deeb;
const hand = new THREE.Vector3(),obj = new THREE.Object3D(),
  tint = new THREE.Color();

export class GatheringProps {
  constructor(scene) {
    const make = (geometry, max, material = new THREE.MeshBasicMaterial({ toneMapped: false })) => {
      const mesh = new THREE.InstancedMesh(geometry, material, max);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    };
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d'),
      g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.25, '#ffffff66');
    g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.pool = {
      box: make(new THREE.BoxGeometry(), 160),
      ring: make(new THREE.TorusGeometry(1, 0.11, 5, 24), 32),
      jar: make(new THREE.CylinderGeometry(0.8, 1, 1, 10), 80),
      light: make(
        new THREE.PlaneGeometry(),
        32,
        new THREE.MeshBasicMaterial({
          map: new THREE.CanvasTexture(canvas),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
          side: THREE.DoubleSide,
        }),
      ),
    };
    this.meshes = Object.values(this.pool);
  }

  put(type, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    const mesh = this.pool[type],
      i = mesh.count++;
    obj.position.set(x, y, z);
    obj.rotation.set(rx, ry, rz, 'YXZ');
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    mesh.setMatrixAt(i, obj.matrix);
    mesh.setColorAt(i, tint.set(color));
  }

  // Local coordinates follow the street, with the stage behind the host.
  frame(x,z,yaw){
    this.x=x;this.z=z;this.yaw=yaw
    this.dx=Math.cos(yaw);this.dz=Math.sin(yaw)
  }
  prop(kind,x,y,z,w,h,d,color,rx=0,rz=0){
    this.put(kind,this.x+x*this.dx+z*this.dz,y,this.z+z*this.dx-x*this.dz,w,h,d,color,rx,this.yaw,rz)
  }
  standard(x,z,color){
    this.prop('jar',x,.15,z,.17,.3,.17,ink)
    this.prop('box',x,1.34,z,.064,2.68,.064,brass)
    this.prop('ring',x,2.86,z,.28,.28,.28,color)
    this.prop('ring',x+.24,3.03,z,.16,.16,.16,amber)
    this.prop('box',x,2.11,z,.42,.86,.05,color)
    this.prop('box',x,2.03,z+.035,.22,.22,.03,ink,0,Math.PI/4)
    this.prop('light',x,2.92,z+.08,1.52,1.52,1,color)
  }
  start(S,cam,t){
    for(const mesh of this.meshes)mesh.count=0
    const c=S.society,m=c.meeting,k=m?.kind
    if(c.customs.vigil?.count>=2&&!c.quiet&&cam.inView({x:0,z:14},6)){
      this.frame(0,14,0)
      for(const side of [-1,1])this.standard(side*4.78,-.85,blue)
    }
    if(!m)return
    if(m.paid)for(let i=1;i*10<m.seats.length;i++){
      const offset=tableOffset(i),table=stage(m.place,offset,0)
      if(!cam.inView(table,4))continue
      this.frame(table.x,table.z,m.angle+offset/plots[m.place].street)
      this.prop('box',0,.76,0,6.16,.13,.98,0xac7649)
      for(const x of [-2.36,2.36])this.prop('box',x,.35,0,.23,.71,.8,0x77472f)
      for(let x=-2;x<=2;x++){
        this.prop('box',x*1.18,.832,0,.69,.03,1,0x8d3622)
        this.prop('jar',x*1.18,.91,0,.16,.18,.16,0xffcc8a)
      }
    }
    if(!cam.inView(m,6))return
    this.frame(m.x,m.z,m.angle)
    if(k==='vigil'||k==='memorial'){
      const color=k==='vigil'?blue:amber
      for(const side of [-1,1]){
        this.standard(side*3.36,-1.17,color)
        for(let i=0;i<5;i++){
          const x=side*(1.1+i*.49),z=-1.39+.04*i*i
          this.prop('jar',x,.16,z,.12,.3,.12,ink)
          this.prop('jar',x,.38,z,.09,.13+.04*Math.sin(t*5+i),.09,amber)
          this.prop('light',x,.4,z,1.2,1.2,1,amber)
          this.prop('light',x,.11,z,1.76,1.76,1,color,-Math.PI/2)
        }
      }
      return
    }
    if(k==='assembly')return
    if(k==='sewing'){
      const dye=[blue,red,brass][S.people.find(p=>p.id===m.lead)?.modelIndex%3]||blue
      for(let i=-3;i<=3;i++)this.prop('box',i*.5,.77,0,.5,.07,.79,i%2?amber:dye)
      for(const side of [-1,1])this.prop('box',side*1.46,.36,0,.1,.72,.53,ink)
      return
    }
    const colors=[red,amber,blue,0xffecaf]
    for(const side of [-1,1]){
      this.prop('box',side*3.53,1.84,-1.36,.09,3.68,.09,brass)
      this.prop('jar',side*3.53,3.72,-1.36,.13,.29,.13,amber)
      this.prop('light',side*3.53,3.72,-1.36,1.82,1.82,1,amber)
    }
    for(let i=-8;i<=8;i++){
      const y=2.91+.58*(i/8)**2,z=-1.36+.09*Math.sin(t*1.76+i*.43)
      this.prop('box',i*.42,y,-1.36,.46,.036,.036,amber,0,i*.04)
      this.prop('box',i*.42,y-.23,z,.285,.285,.03,colors[(i+8)%4],Math.sin(i+t*2.8)*.38,.78)
      if(i%2===0)this.prop('light',i*.42,y-.24,z,.89,.89,1,colors[(i+8)%4])
    }
    if(k==='welcome'){
      this.prop('jar',0,2.43,-1.38,.36,.59,.36,brass)
      this.prop('jar',0,2.12,-1.38,.42,.084,.42,amber)
      this.prop('jar',0,2,-1.38,.11,.2,.11,ink)
    }else if(k==='supper'||k==='relief'){
      for(const x of [-2.65,0,2.65])for(const z of [-.38,.38])
        this.prop('box',x,.37,z,.14,.74,.14,0x6d432e)
      this.prop('box',0,.56,0,5.62,.1,.2,0x9d6244)
      for(let i=-2;i<=2;i++){
        this.prop('box',0,.75,i*.2,6.18,.136,.193,i%2?0xb47a4a:0x936341)
        this.prop('box',i*1.18,.831,0,.68,.02,1.02,k==='supper'?0x8d3622:0x1f7981)
        for(const s of [-1,1]){
          this.prop('box',i*1.18,.71,s*.51,.68,.26,.026,k==='supper'?0x7d3521:0x155056)
          this.prop('jar',i*1.18,.91,s*.24,.18,k==='relief'?.44:.13,.18,0xe4ad6a)
          this.prop('jar',i*1.18+.34,.94,s*.27,.083,.2,.083,0x7baea8)
        }
      }
      for(const x of [-1.76,.59,1.77]){
        this.prop('jar',x,1,0,.075,.33,.075,amber)
        this.prop('light',x,1.16,0,1.44,1.44,1,amber)
      }
    }
  }

  person(m,p,pose,h,frame,scale,t){
    const lead=m.lead===p.id
    const kind=m.kind
    if(kind==='dance'||kind==='welcome'){
      this.put('light',pose.x,.13,pose.z,1.44,1.44,1,lead?blue:amber,-Math.PI/2)
      return
    }
    if(!['assembly','vigil','memorial'].includes(kind))return
    // Follow the actual hand in the same pair of baked poses as the body.
    const f=frame-FRAMES,i=Math.floor(f)
    if(i<0)return
    hand.copy(h.grips[i]).lerp(h.grips[i+1]||h.grips[i],f-i).multiplyScalar(scale)
    const a=pose.face,cos=Math.cos(a),sin=Math.sin(a)
    const x=pose.x+hand.x*cos+hand.z*sin,z=pose.z-hand.x*sin+hand.z*cos
    const y=hand.y
    if(kind==='assembly'){
      this.frame(x,z,m.angle+.11*Math.sin(p.index+t*2))
      this.prop('box',0,y+.39,0,.048,1.51,.048,brass)
      this.prop('box',0,y+1.08,0,.81,.56,.063,0x8a562d)
      this.prop('box',0,y+1.08,0,.74,.49,.071,lead?ink:0xaf3f27)
      for(const sign of [-1,1]){
        this.prop('ring',0,y+1.08,sign*.043,.18,.18,.18,amber)
        this.prop('box',0,y+1.08,sign*.063,.56,.045,.025,amber,0,.78)
      }
      return
    }
    const color=kind==='memorial'?amber:p.belief==='Keepers'?blue:0xffe3a6
    this.put('jar',x,y-.08,z,.117,.225,.117,color)
    for(const dy of [.042,-.2])this.put('jar',x,y+dy,z,.128,.035,.128,ink)
    this.put('light',x,y-.072,z,1.12,1.12,1,color,-.54,a)
    this.put('light',x,.105,z,1.56,1.56,1,color,-Math.PI/2)
  }
  end() {
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }
}
