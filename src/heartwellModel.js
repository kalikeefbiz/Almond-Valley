// Heartwell built from seven Meshy parts (trimmed and exported with Blender 5.3; see docs/HEARTWELL_MODEL.md).
// Parts stay separate so the turbine wheels and drill crown can move and each simulated component can show wear.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// position in Heartwell-local game units (x, y up, z), from the Blender layout
export const HW_PARTS = {
  base_ring:       { pos: [0, 0, 0] },
  core:            { pos: [0, 0.3, 0], comp: 'drill' },
  crown:           { pos: [0, 7.0, 0], comp: 'drill' },
  turbine_housing: { pos: [-5.75, 0.3, 0], comp: 'turA', east: 'turB' },
  turbine_wheel:   { pos: [-5.75, 2.0, 0], comp: 'turA', east: 'turB' },
  silos:           { pos: [0, 0.3, -5.75], comp: 'silo' },
  pump_house:      { pos: [3.96, 0.3, 3.96], comp: 'pump' },
};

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
    const m = src.material; if (m.map) m.map.anisotropy = 4;
    return [key, { geo, map: m.map, normalMap: m.normalMap }];
  });
  promise = Promise.all(Object.keys(HW_PARTS).map(one)).then(list => {
    const parts = Object.fromEntries(list);
    let tris = 0; for (const k in parts) tris += parts[k].geo.index.count / 3 * (HW_PARTS[k].east ? 2 : 1);
    return { parts, geo: parts.base_ring.geo, tris };
  });
  return promise;
}
