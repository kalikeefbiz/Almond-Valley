// Heartwell built from seven Meshy parts (trimmed and exported with Blender 5.3; see docs/HEARTWELL_MODEL.md).
// Parts stay separate so the turbine wheels and drill crown can move and each simulated component can show wear.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// One entry per placed piece: model file key, position in Heartwell-local game units (x, y up, z),
// turn about the vertical axis, scale, and the simulated component it belongs to.
// Both turbine arches open toward the front (+z) so the wheels show from the default camera.
export const HW_PLACE = [
  { id: 'core',   k: 'core',            pos: [0, 0.25, 0],       comp: 'drill' },
  { id: 'crown',  k: 'crown',           pos: [0, 7.28, 0],       s: 0.88, comp: 'drill' },
  { id: 'turA',   k: 'turbine_housing', pos: [-5.2, 0.25, 0],    ry: Math.PI / 2, s: 0.88, comp: 'turA' },
  { id: 'turB',   k: 'turbine_housing', pos: [5.2, 0.25, 0],     ry: Math.PI / 2, s: 0.88, comp: 'turB' },
  { id: 'wheelA', k: 'turbine_wheel',   pos: [-5.2, 1.62, 0],    s: 0.84, comp: 'turA' },
  { id: 'wheelB', k: 'turbine_wheel',   pos: [5.2, 1.62, 0],     s: 0.84, comp: 'turB' },
  { id: 'silos',  k: 'silos',           pos: [0, 0.25, -5.05],   s: 0.88, comp: 'silo' },
  { id: 'pump',   k: 'pump_house',      pos: [3.65, 0.25, 3.65], ry: -Math.PI / 4, s: 0.84, comp: 'pump' },
];
const KEYS = ['base_ring', 'core', 'crown', 'turbine_housing', 'turbine_wheel', 'silos', 'pump_house'];

let promise = null;
export function loadHeartwellModel() {
  if (promise) return promise;
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const one = key => loader.loadAsync(import.meta.env.BASE_URL + `models/heartwell/hw_${key}.glb`).then(gltf => {
    let src = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh && !src) src = o; });
    // Meshopt stores positions as normalised integers; expand to floats before applying the node transform.
    const geo = new THREE.BufferGeometry(); geo.setIndex(src.geometry.index);
    for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = src.geometry.attributes[name]; if (!a) continue; const out = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a.getComponent(i, k); geo.setAttribute(name, new THREE.BufferAttribute(out, n)); }
    geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const m = src.material;
    if (m.map) m.map.anisotropy = 4;
    if (m.emissiveMap) m.emissiveMap.anisotropy = 4;
    return [key, { geo, map: m.map, normalMap: m.normalMap, emissiveMap: m.emissiveMap || null }];
  });
  promise = Promise.all(KEYS.map(one)).then(list => {
    const parts = Object.fromEntries(list);
    let tris = parts.base_ring.geo.index.count / 3; for (const d of HW_PLACE) tris += parts[d.k].geo.index.count / 3;
    return { parts, geo: parts.base_ring.geo, tris };
  });
  return promise;
}
