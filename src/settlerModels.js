// Settlers: ten Meshy characters with Meshy's walk cycle. A crowd of skinned meshes is too costly on phones,
// so each walk cycle is sampled once at load into a small float texture (one row block per frame) and the
// crowd is drawn as one instanced mesh per character; the vertex shader reads the pose for each settler.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { joinAtmosphere } from './surface.js';

export const SETTLER_COUNT = 10, FRAMES = 16, HEIGHT = 1.3;
const TW = 1024;

const V_DECL = 'uniform sampler2D uVat; uniform float uVatF; uniform float uVatRows; attribute float aVid; attribute float aFrame;\n';
const V_POSE = `
float f0_ = floor(aFrame), f1_ = mod(f0_ + 1.0, uVatF), ft_ = fract(aFrame);
if (aFrame >= uVatF) { f1_ = min(f0_ + 1.0, floor(float(textureSize(uVat, 0).y) / uVatRows) - 1.0); }
int vx_ = int(mod(aVid, ${TW}.0)), vy_ = int(floor(aVid / ${TW}.0));
vec3 transformed = mix(texelFetch(uVat, ivec2(vx_, int(f0_ * uVatRows) + vy_), 0).xyz, texelFetch(uVat, ivec2(vx_, int(f1_ * uVatRows) + vy_), 0).xyz, ft_);
`;
function pose(mat, uni, key) {
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (base) base(sh, r);
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = V_DECL + sh.vertexShader.replace('#include <begin_vertex>', V_POSE);
    // A small, per-instance contribution from street lanterns. No extra
    // scene lights or material variants for the rest of the settlement.
    if (mat.isMeshLambertMaterial) {
      sh.vertexShader = 'attribute float aLamp; varying float vLamp;\n' +
        sh.vertexShader.replace('#include <project_vertex>', 'vLamp = aLamp;\n#include <project_vertex>');
      sh.fragmentShader = 'varying float vLamp;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLamp * diffuseColor.rgb * vec3(1.0, 0.75, 0.53);');
    }
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

function bake(gltf, max, poses) {
  let sk = null; gltf.scene.traverse(o => { if (o.isSkinnedMesh && !sk) sk = o; });
  const clip = gltf.animations[0], mixer = new THREE.AnimationMixer(gltf.scene); mixer.clipAction(clip).play();
  const src = sk.geometry, n = src.attributes.position.count, rows = Math.ceil(n / TW);
  const data = new Float32Array(TW * rows * (FRAMES + (poses?.length || 1)) * 4), v = new THREE.Vector3();
  const frames = [];
  for (let f = 0; f < FRAMES; f++) {
    mixer.setTime(clip.duration * f / FRAMES); gltf.scene.updateMatrixWorld(true); sk.skeleton.update();
    const P = new Float32Array(n * 3); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position, i); sk.applyBoneTransform(i, v); v.applyMatrix4(sk.matrixWorld);
      P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z);
    }
    frames.push({ P, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, y0, y1 });
  }
  const yMin = Math.min(...frames.map(f => f.y0)), s = HEIGHT / (frames[0].y1 - yMin);
  // idle pose: the frame where the feet are closest together
  let idle = 0, best = 1e9;
  frames.forEach((fr, f) => { let a = 1e9, b = -1e9; for (let i = 0; i < n; i++) if ((fr.P[i * 3 + 1] - yMin) * s < HEIGHT * 0.12) { a = Math.min(a, fr.P[i * 3 + 2]); b = Math.max(b, fr.P[i * 3 + 2]); } if (b - a < best) { best = b - a; idle = f; } });
  const put = (f, row) => { const fr = frames[f]; for (let i = 0; i < n; i++) { const o = (row * rows * TW + i) * 4; data[o] = (fr.P[i * 3] - fr.cx) * s; data[o + 1] = (fr.P[i * 3 + 1] - yMin) * s; data[o + 2] = (fr.P[i * 3 + 2] - fr.cz) * s; data[o + 3] = 1; } };
  for (let f = 0; f < FRAMES; f++) put(f, f);
  put(idle, FRAMES);
  // A game can append named work/idle poses to the instanced walk atlas.
  // Solve them once on the original skeleton, never per actor per frame.
  const grips = [];
  if (poses?.length) {
    const joints = Object.fromEntries(sk.skeleton.bones.map(b => [b.name,b]));
    const _vA = new THREE.Vector3(), _vB = new THREE.Vector3(), _vC = new THREE.Vector3();
    const _qP = new THREE.Quaternion(), _qInv = new THREE.Quaternion(), _qTurn = new THREE.Quaternion();
    const world = (name, out) => joints[name].getWorldPosition(out);
    const aim = (bone, tip, x, y, z) => {
      const b = joints[bone];
      b.parent.getWorldQuaternion(_qP);
      world(tip, _vA).sub(world(bone, _vB)).normalize();
      _vC.set(x, y, z).normalize();
      _qTurn.setFromUnitVectors(_vA, _vC);
      _qInv.copy(_qP).invert().multiply(_qTurn).multiply(_qP);
      b.quaternion.premultiply(_qInv);
      b.updateMatrixWorld(true);
    };
    const center = new THREE.Vector3(), hand = new THREE.Vector3();
    for (const [f, solve] of poses.entries()) {
      mixer.setTime(clip.duration * idle / FRAMES); gltf.scene.updateMatrixWorld(true);
      solve(aim);
      sk.skeleton.update();
      world('Hips', center); world('RightHand', hand);
      const offset = (FRAMES+f)*rows*TW*4;
      let floor = Infinity;
      for (let i=0;i<n;i++) {
        v.fromBufferAttribute(src.attributes.position,i); sk.applyBoneTransform(i,v); v.applyMatrix4(sk.matrixWorld);
        const j=offset+i*4;
        data[j]=(v.x-center.x)*s; data[j+1]=v.y*s; data[j+2]=(v.z-center.z)*s; data[j+3]=1;
        floor=Math.min(floor,v.y*s);
      }
      for (let i=0;i<n;i++) data[offset+i*4+1]-=floor;
      grips.push(new THREE.Vector3((hand.x-center.x)*s, hand.y*s-floor, (hand.z-center.z)*s));
    }
  }
  const tex = new THREE.DataTexture(data, TW, data.length / (4 * TW), THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const geo = new THREE.BufferGeometry(); geo.setIndex(src.index);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), vid = new Float32Array(n);
  const nm = new THREE.Matrix3().getNormalMatrix(sk.matrixWorld);
  for (let i = 0; i < n; i++) {
    pos.set(data.subarray(FRAMES * rows * TW * 4 + i * 4, FRAMES * rows * TW * 4 + i * 4 + 3), i * 3);
    v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize(); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z;
    uv[i * 2] = src.attributes.uv.getX(i); uv[i * 2 + 1] = src.attributes.uv.getY(i); vid[i] = i;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aVid', new THREE.BufferAttribute(vid, 1));
  const frame = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); frame.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFrame', frame);
  const lamp = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  lamp.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aLamp',lamp);
  const uni = { uVat: { value: tex }, uVatF: { value: FRAMES }, uVatRows: { value: rows } };
  const map = sk.material.map; if (map) map.anisotropy = 2;
  const material = pose(joinAtmosphere(new THREE.MeshLambertMaterial({ map, emissive: 0x2a2a2a, emissiveMap: map }), { windows: false }), uni, 'av-settler');
  const depth = pose(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uni, 'av-settler-depth');
  const mesh = new THREE.InstancedMesh(geo, material, max); mesh.customDepthMaterial = depth; mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true;
  mixer.stopAllAction();
  return { mesh, frame, lamp, grips, tris: src.index.count / 3 };
}

const yieldMain = () => new Promise(r => setTimeout(r, 0));

export async function loadSettlers(max, poses, onProgress) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const urls = Array.from({ length: SETTLER_COUNT }, (_, i) => import.meta.env.BASE_URL + `models/settlers/s${String(i + 1).padStart(2, '0')}.glb`);
  // Fetch all settler GLBs in parallel, then bake one per macrotask so mobile UI never freezes.
  const fetched = urls.map(u => loader.loadAsync(u));
  const results = new Array(SETTLER_COUNT);
  let done = 0;
  for (let i = 0; i < SETTLER_COUNT; i++) {
    const gltf = await fetched[i];
    results[i] = bake(gltf, max, poses);
    done++;
    if (onProgress) {
      onProgress(done, SETTLER_COUNT);
      await yieldMain();
    }
  }
  return results;
}
