// Pooled geometry for the market awning, double-sun standards and hand lamps.
// Each shape costs one draw for the entire crowd. No point lights or shadow maps.
import * as THREE from 'three';
import { CELL, N } from './data.js';

const brass = 0xe79b43,
  amber = 0xffcc69,
  ink = 0x402236,
  red = 0xdd492b,
  blue = 0x41deeb;
const world = (x) => (x - N / 2) * CELL;
const obj = new THREE.Object3D(),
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
      box: make(new THREE.BoxGeometry(), 128),
      ring: make(new THREE.TorusGeometry(1, 0.11, 5, 24), 32),
      jar: make(new THREE.CylinderGeometry(0.8, 1, 1, 10), 48),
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

  start(sim) {
    for (const mesh of this.meshes) mesh.count = 0;
    const c = sim.S.society,
      m = c.meeting;
    const post = (x, z, color) => {
      this.put('box', x, 1.32, z, 0.075, 2.64, 0.075, brass);
      this.put('ring', x, 2.86, z, 0.28, 0.28, 0.28, color);
      this.put('ring', x + 0.24, 3.03, z, 0.16, 0.16, 0.16, amber);
      this.put('box', x, 2.11, z, 0.39, 0.87, 0.055, color);
      this.put('box', x, 2.03, z + 0.035, 0.22, 0.22, 0.03, ink, 0, 0, 0.785);
    };
    const f = sim.C.hwF;
    if (c.customs.vigil?.count >= 2 && !c.quiet) {
      for (const side of [-1, 1]) post(world(f.x + f.w / 2) + side * 4.9, world(f.z + f.d) + 0.18, blue);
    }
    if (!m) return;
    const x = world(m.x),
      z = world(m.z),
      k = m.kind;
    if (k === 'vigil' || k === 'memorial') {
      const color = k === 'vigil' ? blue : amber;
      this.put('ring', x, 0.105, z, 0.82, 0.82, 0.35, color, Math.PI / 2);
      for (const side of [-1, 1]) post(x + side * 1.92, z - 0.64, color);
    }
    if (k === 'sewing') {
      const dye = [blue, red, brass][sim.society.byId.get(m.lead)?.modelIndex % 3] || blue;
      for (let i = -3; i <= 3; i++)
        this.put('box', x + i * 0.48, 0.74, z + 0.68, 0.48, 0.07, 0.52, i % 2 ? amber : dye);
      for (const side of [-1, 1]) this.put('box', x + side * 1.44, 0.36, z + 0.68, 0.1, 0.72, 0.32, ink);
    }
    if (['supper', 'dance', 'welcome', 'relief'].includes(k)) {
      const colors = [red, amber, blue, 0xffecaf];
      const width = 3.4;
      for (const side of [-1, 1]) this.put('box', x + side * width, 1.6, z + 0.54, 0.08, 3.2, 0.08, brass);
      for (let j = -8; j <= 8; j++) {
        const y = 2.61 + 0.52 * (j / 8) ** 2;
        this.put('box', x + j * 0.4, y, z + 0.54, 0.43, 0.038, 0.038, amber, 0, 0, j * 0.023);
        this.put('box', x + j * 0.4, y - 0.22, z + 0.54, 0.25, 0.25, 0.04, colors[(j + 8) % 4], 0, 0, 0.785);
      }
      if (k === 'dance' || k === 'welcome') return;
      for (const a of m.seats) {
        const px = world(a.x + 0.5 + a.offset),
          pz = world(a.z + 0.5) + 0.6;
        this.put('box', px, 0.56, pz, 0.94, 0.11, 0.62, brass);
        this.put('box', px, 0.31, pz, 0.85, 0.55, 0.48, ink);
        this.put('jar', px, 0.72, pz, 0.18, k === 'relief' ? 0.48 : 0.19, 0.18, amber);
        this.put('jar', px + 0.33, 0.7, pz, 0.1, 0.17, 0.1, blue);
      }
    }
  }

  person(m, r, x, z, t) {
    const lead = m.lead === r.id;
    const wave = Math.sin(t * 2.5);
    if (m.kind === 'assembly') {
      const y = (lead ? 2.18 : 1.84) + 0.12 * wave;
      this.put('box', x + 0.34, y - 0.65, z, 0.055, 1.45, 0.055, ink);
      this.put('box', x + 0.34, y, z, 0.78, 0.54, 0.07, lead ? ink : red);
      this.put('ring', x + 0.34, y, z + 0.05, 0.21, 0.21, 0.21, amber);
      this.put('box', x + 0.34, y, z + 0.07, 0.59, 0.055, 0.04, amber, 0, 0, 0.78);
      return;
    }
    if (m.kind === 'dance') {
      this.put('ring', x, 0.115, z, 0.31, 0.31, 0.18, lead ? blue : brass, Math.PI / 2);
      this.put('light', x, 0.13, z, 1.34, 1.34, 1, amber, -Math.PI / 2);
      return;
    }
    const color = m.kind === 'vigil' ? (r.belief === 'Keepers' ? blue : 0xfff5c7) : amber;
    const px = x + Math.sin(r.dir) * 0.18 + Math.cos(r.dir) * 0.24;
    const pz = z + Math.cos(r.dir) * 0.18 - Math.sin(r.dir) * 0.24;
    const y = m.kind === 'memorial' ? 0.42 : 0.75 + 0.05 * wave;
    this.put('jar', px, y, pz, 0.09, 0.19, 0.09, color);
    this.put('jar', px, y + 0.11, pz, 0.1, 0.035, 0.1, ink);
    this.put('light', px, y, pz, 1.15, 1.15, 1, color, -0.85);
    this.put('light', px, 0.12, pz, 1.55, 1.55, 1, color, -Math.PI / 2);
    if (lead) this.put('ring', x, 1.68, z, 0.23, 0.23, 0.23, color);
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
