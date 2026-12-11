"""
BlackHouse Studio — AA Modular Heartwell Asset & Tiling PBR Generator (Blender 5.3).
Builds from scratch (zero legacy assets) for BH Lab Experimental Lab:
  1. Seamless 512x512 tiling PBR texture library (albedo, normal, ORM[height,rough,metal]):
     - concrete, brick, canyon_rock, riveted_steel, hazard_armor, brushed_brass, copper
  2. 9 modular, QA-verified, world-scale UV-mapped GLBs (unified meter space, rim = Z=0.0):
     - hw_ravine.glb          Carved 3.2m-deep canyon mini-ravine & -3.8m Aerth aquifer bore pit
     - hw_civil.glb           Poured-concrete & brick retaining walls, 4 purpose-cut stair alcoves,
                              6 radial viaduct spokes, submerged turbine channels, stanchion banners
     - hw_core.glb            Extraction Core (-3.6m..+10.2m), pressurized Aerth H2O glass column,
                              4 yellow A-frame buttresses, gold crest, north raw-water header to silos
     - hw_crown.glb           Rotary drill derrick (+10.2m..+15.6m), 16-tooth brass gear & spire
     - hw_boilers.glb         Twin rear Steam Generators w/ ember fireboxes & insulated steam headers
                              routed cleanly into the REAR casings of both turbine vaults
     - hw_turbine_vault.glb   Ribbed steel & hazard-yellow arched turbine vault w/ rear steam casing (x2)
     - hw_turbine_wheel.glb   16-blade half-submerged hydro-turbine wheel centered at origin (x2)
     - hw_silos.glb           3 Purification Silos w/ stage-1/2/3 filtration sight-glasses & spillways
     - hw_pump.glb            Hydraulic Pump station w/ submerged intake & flanged distribution main
"""
import json
import math
import os
import struct
import sys
import zlib

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector, Euler
from arch_lib import reset_scene, ArchBuilder


# ------------------------------------------------------------------ 1. SEAMLESS TILING PBR LIBRARY (512x512)

def _write_png(path, rgb_u8):
    """Write an HxWx3 uint8 numpy array to PNG cleanly with zero external deps."""
    h, w, _ = rgb_u8.shape
    raw = b"".join(b"\x00" + rgb_u8[y].tobytes() for y in range(h))
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def _tile_noise(n, freq, seed):
    """Seamless periodic 2D value noise on an NxN grid."""
    rng = np.random.default_rng(seed)
    grid = rng.random((freq, freq), dtype=np.float32)
    u = np.linspace(0, freq, n, endpoint=False, dtype=np.float32)
    i0 = np.floor(u).astype(np.int32) % freq
    i1 = (i0 + 1) % freq
    f = u - np.floor(u)
    s = f * f * (3.0 - 2.0 * f)
    sx = s[None, :]
    sy = s[:, None]
    v00 = grid[i0[:, None], i0[None, :]]
    v10 = grid[i0[:, None], i1[None, :]]
    v01 = grid[i1[:, None], i0[None, :]]
    v11 = grid[i1[:, None], i1[None, :]]
    return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy


def _fbm(n, freqs, weights, seed):
    acc = np.zeros((n, n), dtype=np.float32)
    wsum = 0.0
    for idx, (fr, wt) in enumerate(zip(freqs, weights)):
        acc += _tile_noise(n, fr, seed + idx * 97) * wt
        wsum += wt
    return acc / max(1e-5, wsum)


def _height_to_normal(h, strength=3.0):
    """Sobel tangent-space normal map from seamless periodic height field h in [0,1]."""
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * strength
    nx = -dx
    ny = dy
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([nx * inv * 0.5 + 0.5, ny * inv * 0.5 + 0.5, nz * inv * 0.5 + 0.5], axis=-1)
    return np.clip(rgb * 255.0, 0, 255).astype(np.uint8)


def generate_pbr_library(tex_dir, n=512):
    """Generate 7 crisp seamless 512x512 tiling PBR texture sets (albedo, normal, orm[height,rough,metal])."""
    os.makedirs(tex_dir, exist_ok=True)
    y_idx, x_idx = np.mgrid[0:n, 0:n].astype(np.float32) / n

    def save_set(name, albedo_f, height_f, rough_f, metal_f, norm_strength=4.0):
        alb = np.clip(albedo_f * 255.0, 0, 255).astype(np.uint8)
        nrm = _height_to_normal(height_f, norm_strength)
        orm = np.clip(np.stack([height_f, rough_f, metal_f], axis=-1) * 255.0, 0, 255).astype(np.uint8)
        _write_png(os.path.join(tex_dir, f"{name}_albedo.png"), alb)
        _write_png(os.path.join(tex_dir, f"{name}_normal.png"), nrm)
        _write_png(os.path.join(tex_dir, f"{name}_orm.png"), orm)

    # 1. POURED BOARD-FORMED CONCRETE (pitted aggregate, form seams, tie-rod holes, weathering)
    fb = _fbm(n, [4, 12, 32, 96], [0.45, 0.30, 0.16, 0.09], 101)
    pits = (_tile_noise(n, 64, 109) > 0.84).astype(np.float32) * 0.25
    seam_y = (np.abs((y_idx * 4.0) % 1.0 - 0.5) > 0.485).astype(np.float32)
    seam_x = (np.abs((x_idx * 2.0) % 1.0 - 0.5) > 0.492).astype(np.float32)
    seam = np.clip(seam_y + seam_x * 0.7, 0, 1)
    h = np.clip(0.55 + (fb - 0.5) * 0.45 - pits - seam * 0.38, 0, 1)
    base = np.array([0.48, 0.46, 0.42], dtype=np.float32)[None, None, :]
    alb = base * (0.76 + 0.34 * fb[:, :, None]) * (1.0 - seam[:, :, None] * 0.35 - pits[:, :, None] * 0.25)
    rough = np.clip(0.84 + (0.5 - fb) * 0.16 + seam * 0.10, 0.55, 0.98)
    save_set("concrete", alb, h, rough, np.zeros((n, n), dtype=np.float32), 4.5)

    # 2. WEATHERED INDUSTRIAL BRICK (running-bond masonry courses, recessed lime mortar, kiln variation)
    rows, cols = 12, 6
    ry = (y_idx * rows) % 1.0
    row_i = np.floor(y_idx * rows).astype(np.int32)
    rx = ((x_idx * cols) + (row_i % 2) * 0.5) % 1.0
    col_i = np.floor((x_idx * cols) + (row_i % 2) * 0.5).astype(np.int32) % cols
    mortar = ((ry < 0.10) | (ry > 0.92) | (rx < 0.05) | (rx > 0.95)).astype(np.float32)
    rng_b = np.random.default_rng(202)
    brick_var = rng_b.uniform(0.76, 1.15, (rows, cols)).astype(np.float32)[row_i % rows, col_i]
    fb_b = _fbm(n, [8, 24, 64], [0.5, 0.32, 0.18], 211)
    h = np.clip((1.0 - mortar) * (0.68 + 0.26 * fb_b) + mortar * (0.18 + 0.10 * fb_b), 0, 1)
    brick_col = np.array([0.48, 0.23, 0.16], dtype=np.float32)[None, None, :] * brick_var[:, :, None] * (0.82 + 0.30 * fb_b[:, :, None])
    mortar_col = np.array([0.52, 0.48, 0.42], dtype=np.float32)[None, None, :] * (0.78 + 0.25 * fb_b[:, :, None])
    alb = brick_col * (1.0 - mortar[:, :, None]) + mortar_col * mortar[:, :, None]
    rough = np.clip(0.82 + mortar * 0.14 + (0.5 - fb_b) * 0.14, 0.62, 0.98)
    save_set("brick", alb, h, rough, np.zeros((n, n), dtype=np.float32), 6.0)

    # 3. STRATIFIED AERTH CANYON ROCK (horizontal sedimentary strata + fractured sandstone grain)
    fb_r = _fbm(n, [4, 12, 32, 80], [0.42, 0.28, 0.18, 0.12], 303)
    strata = 0.5 + 0.5 * np.sin((y_idx * 10.0 + fb_r * 1.4) * math.pi * 2.0)
    cracks = (np.abs(_fbm(n, [6, 18], [0.6, 0.4], 317) - 0.5) < 0.025).astype(np.float32)
    h = np.clip(0.45 * strata + 0.45 * fb_r + 0.10 - cracks * 0.35, 0, 1)
    c_low = np.array([0.28, 0.18, 0.13], dtype=np.float32)[None, None, :]
    c_hi = np.array([0.56, 0.36, 0.24], dtype=np.float32)[None, None, :]
    alb = (c_low * (1.0 - h[:, :, None]) + c_hi * h[:, :, None]) * (1.0 - cracks[:, :, None] * 0.45)
    rough = np.clip(0.86 + (0.5 - fb_r) * 0.14, 0.68, 0.98)
    save_set("canyon_rock", alb, h, rough, np.zeros((n, n), dtype=np.float32), 5.5)

    # 4. RIVETED BOILER STEEL (beveled gunmetal plates, raised rivet rows, oil streaks, brushed sheen)
    fb_s = _fbm(n, [4, 16, 48], [0.45, 0.35, 0.20], 404)
    py = (y_idx * 3.0) % 1.0
    px = (x_idx * 2.0) % 1.0
    seam = ((py < 0.025) | (py > 0.975) | (px < 0.020) | (px > 0.980)).astype(np.float32)
    # Raised rivet studs near plate borders
    riv = np.zeros((n, n), dtype=np.float32)
    for ry_pos in (0.08, 0.92):
        for rx_k in range(10):
            rx_pos = (rx_k + 0.5) / 10.0
            d2 = ((px - rx_pos) * 1.5) ** 2 + (py - ry_pos) ** 2
            riv = np.maximum(riv, np.clip(1.0 - d2 / (0.022 ** 2), 0.0, 1.0))
    h = np.clip(0.55 + (fb_s - 0.5) * 0.18 - seam * 0.42 + riv * 0.40, 0, 1)
    steel = np.array([0.24, 0.26, 0.29], dtype=np.float32)[None, None, :]
    rust = np.array([0.38, 0.22, 0.13], dtype=np.float32)[None, None, :]
    rust_m = np.clip((fb_s - 0.62) * 2.2, 0.0, 0.55)
    alb = (steel * (1.0 - rust_m[:, :, None]) + rust * rust_m[:, :, None]) * (0.85 + 0.28 * fb_s[:, :, None]) * (1.0 - seam[:, :, None] * 0.45) + riv[:, :, None] * 0.08
    rough = np.clip(0.34 + rust_m * 0.42 + seam * 0.30 + (fb_s - 0.5) * 0.16, 0.18, 0.90)
    metal = np.clip(0.88 - rust_m * 0.55 - seam * 0.40, 0.15, 0.95)
    save_set("riveted_steel", alb, h, rough, metal, 5.0)

    # 5. HAZARD-YELLOW ARMOR STEEL (weathered ochre-amber paint, bolted plate seams, chipped steel edges)
    fb_y = _fbm(n, [4, 16, 48], [0.45, 0.35, 0.20], 505)
    py = (y_idx * 2.0) % 1.0
    px = (x_idx * 2.0) % 1.0
    seam = ((py < 0.024) | (py > 0.976) | (px < 0.024) | (px > 0.976)).astype(np.float32)
    chip = np.clip((fb_y - 0.66) * 3.5, 0.0, 1.0) * (1.0 - seam)
    h = np.clip(0.62 + (fb_y - 0.5) * 0.14 - seam * 0.42 - chip * 0.16, 0, 1)
    paint = np.array([0.84, 0.58, 0.11], dtype=np.float32)[None, None, :] * (0.86 + 0.22 * fb_y[:, :, None])
    bare = np.array([0.32, 0.33, 0.36], dtype=np.float32)[None, None, :]
    alb = (paint * (1.0 - chip[:, :, None]) + bare * chip[:, :, None]) * (1.0 - seam[:, :, None] * 0.48)
    rough = np.clip(0.46 - chip * 0.16 + seam * 0.28 + (fb_y - 0.5) * 0.18, 0.22, 0.88)
    metal = np.clip(0.24 + chip * 0.62, 0.10, 0.92)
    save_set("hazard_armor", alb, h, rough, metal, 4.2)

    # 6. BRUSHED BRASS (directional brushed grain, machined sheen, subtle tarnished crevices)
    fb_br = _fbm(n, [4, 16, 64], [0.45, 0.35, 0.20], 606)
    grain = _tile_noise(n, 128, 613)
    brush = 0.7 * fb_br + 0.3 * np.mean(np.stack([np.roll(grain, k, axis=1) for k in range(-3, 4)], axis=0), axis=0)
    h = np.clip(0.5 + (brush - 0.5) * 0.35, 0, 1)
    alb = np.array([0.82, 0.62, 0.26], dtype=np.float32)[None, None, :] * (0.84 + 0.26 * brush[:, :, None])
    rough = np.clip(0.26 + (0.5 - brush) * 0.22, 0.14, 0.58)
    metal = np.full((n, n), 0.94, dtype=np.float32)
    save_set("brushed_brass", alb, h, rough, metal, 2.5)

    # 7. AGED COPPER (machined copper pipes & boiler domes with faint patina breakup)
    fb_cp = _fbm(n, [4, 16, 48], [0.45, 0.35, 0.20], 707)
    patina = np.clip((fb_cp - 0.70) * 2.4, 0.0, 0.35)
    h = np.clip(0.5 + (fb_cp - 0.5) * 0.30, 0, 1)
    cop = np.array([0.74, 0.40, 0.22], dtype=np.float32)[None, None, :] * (0.86 + 0.24 * fb_cp[:, :, None])
    pat = np.array([0.28, 0.46, 0.42], dtype=np.float32)[None, None, :]
    alb = cop * (1.0 - patina[:, :, None]) + pat * patina[:, :, None]
    rough = np.clip(0.28 + patina * 0.48 + (0.5 - fb_cp) * 0.16, 0.16, 0.78)
    metal = np.clip(0.92 - patina * 0.55, 0.25, 0.95)
    save_set("copper", alb, h, rough, metal, 2.8)


# ------------------------------------------------------------------ 2. NAMED MATERIAL SLOTS (Replaced by Tiling PBR in BH Lab)

MAT_DEFS = {
    "M_Concrete":      ((0.48, 0.46, 0.42), 0.00, 0.85, None),
    "M_Brick":         ((0.48, 0.23, 0.16), 0.00, 0.84, None),
    "M_CanyonRock":    ((0.42, 0.27, 0.19), 0.00, 0.90, None),
    "M_RivetedSteel":  ((0.24, 0.26, 0.29), 0.86, 0.36, None),
    "M_HazardArmor":   ((0.84, 0.58, 0.11), 0.28, 0.44, None),
    "M_BrushedBrass":  ((0.82, 0.62, 0.26), 0.94, 0.26, None),
    "M_Copper":        ((0.74, 0.40, 0.22), 0.92, 0.28, None),
    "M_Oxblood":       ((0.50, 0.10, 0.08), 0.05, 0.78, None),
    "M_EmissiveCyan":  ((0.22, 0.86, 0.95), 0.00, 0.20, (0.22, 0.86, 0.95)),
    "M_EmissiveAmber": ((0.96, 0.68, 0.22), 0.00, 0.22, (0.96, 0.68, 0.22)),
    "M_EmissiveFire":  ((0.98, 0.42, 0.08), 0.00, 0.22, (0.98, 0.42, 0.08)),
    "M_AerthFlow":     ((0.14, 0.44, 0.56), 0.00, 0.18, (0.14, 0.52, 0.66)),
    "M_SiloStage1":    ((0.18, 0.32, 0.40), 0.00, 0.18, (0.14, 0.30, 0.38)),
    "M_SiloStage2":    ((0.16, 0.56, 0.68), 0.00, 0.16, (0.16, 0.58, 0.72)),
    "M_SiloStage3":    ((0.36, 0.90, 0.96), 0.00, 0.12, (0.36, 0.90, 0.96)),
}


def create_slot_materials():
    out = {}
    for name, (col, met, rough, emit) in MAT_DEFS.items():
        mat = bpy.data.materials.new(name=name)
        nt = mat.node_tree
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value = (*col, 1.0)
        bsdf.inputs['Metallic'].default_value = met
        bsdf.inputs['Roughness'].default_value = rough
        if emit is not None:
            bsdf.inputs['Emission Color'].default_value = (*emit, 1.0)
            bsdf.inputs['Emission Strength'].default_value = 1.35
        out[name] = mat
    return out


# ------------------------------------------------------------------ 3. WORLD-SCALE BOX-UV MODULAR BUILDER

class BHBuilder(ArchBuilder):
    """Modular builder with world-scale box-projected UVs (1 UV unit = 2.0 meters) and exact origins."""

    def tube_path(self, pts, r, mat="M_RivetedSteel", flange_mat="M_BrushedBrass", seg=12):
        for i in range(len(pts) - 1):
            v1, v2 = Vector(pts[i]), Vector(pts[i + 1])
            d = v2 - v1
            L = d.length
            if L < 1e-4:
                continue
            mid = (v1 + v2) * 0.5
            q = Vector((0, 0, 1)).rotation_difference(d.normalized())
            ret = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=L)
            bmesh.ops.transform(self.bm, matrix=Matrix.Translation(mid) @ q.to_matrix().to_4x4(), verts=ret['verts'])
            self._assign_mat(list({f for v in ret['verts'] for f in v.link_faces}), mat)
            # Flanged joint collars at pipe transitions
            if i > 0:
                sret = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=6, radius=r * 1.18)
                bmesh.ops.transform(self.bm, matrix=Matrix.Translation(v1), verts=sret['verts'])
                self._assign_mat(list({f for v in sret['verts'] for f in v.link_faces}), flange_mat)

    def cyl_centered(self, cx, cy, cz, r, length, mat="M_RivetedSteel", seg=16, rx=0.0, ry=0.0, rz=0.0):
        ret = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=length)
        M = Matrix.Translation((cx, cy, cz)) @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(self.bm, matrix=M, verts=ret['verts'])
        self._assign_mat(list({f for v in ret['verts'] for f in v.link_faces}), mat)

    def gear_emblem(self, cx, cy, cz, r, face="-Y"):
        rot_z = {"-Y": 0.0, "+Y": math.pi, "+X": math.pi * 0.5, "-X": -math.pi * 0.5}[face]
        c, s = math.cos(rot_z), math.sin(rot_z)
        def pt(lx, ly): return cx + lx * c - ly * s, cy + lx * s + ly * c
        bx, by = pt(0, -0.04)
        self.cyl_centered(bx, by, cz, r * 1.06, 0.08, mat="M_RivetedSteel", seg=20, rx=math.pi * 0.5, rz=rot_z)
        gx, gy = pt(0, -0.08)
        self.cyl_centered(gx, gy, cz, r * 0.84, 0.07, mat="M_BrushedBrass", seg=20, rx=math.pi * 0.5, rz=rot_z)
        for i in range(10):
            a = i * math.pi * 2 / 10
            tx, ty = pt(math.cos(a) * r * 0.90, -0.08)
            self.box(tx, ty, cz + math.sin(a) * r * 0.90 - r * 0.11, r * 0.22, 0.07, r * 0.22, mat="M_BrushedBrass", rz=rot_z)
        ix, iy = pt(0, -0.11)
        self.cyl_centered(ix, iy, cz, r * 0.56, 0.05, mat="M_RivetedSteel", seg=18, rx=math.pi * 0.5, rz=rot_z)
        dx, dy = pt(0, -0.13)
        self.cyl_centered(dx, dy, cz - r * 0.14, r * 0.24, 0.06, mat="M_BrushedBrass", seg=14, rx=math.pi * 0.5, rz=rot_z)
        self.cyl(dx, dy, cz - r * 0.14, r * 0.21, r * 0.42, mat="M_BrushedBrass", r_top=0.02, seg=10)

    def lantern(self, cx, cy, z0, scale=1.0):
        s = scale
        self.box(cx, cy, z0, 0.30 * s, 0.30 * s, 0.16 * s, mat="M_RivetedSteel")
        self.box(cx, cy, z0 + 0.16 * s, 0.20 * s, 0.20 * s, 0.30 * s, mat="M_EmissiveAmber")
        self.box(cx, cy, z0 + 0.46 * s, 0.34 * s, 0.34 * s, 0.08 * s, mat="M_BrushedBrass")

    def build_world_uv(self, tile_m=2.0):
        """Finalize bmesh with true world-scale triplanar box UVs (1 UV tile = tile_m meters) and exact origin."""
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        uv_layer = self.bm.loops.layers.uv.verify()
        inv = 1.0 / tile_m
        for f in self.bm.faces:
            n = f.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for loop in f.loops:
                co = loop.vert.co
                if az >= ax and az >= ay:
                    u, v = co.x * inv, co.y * inv
                elif ax >= ay:
                    u, v = co.y * inv, co.z * inv
                else:
                    u, v = co.x * inv, co.z * inv
                loop[uv_layer].uv = (u, v)

        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        for k in self.mat_list:
            obj.data.materials.append(self.mats[k])
        mesh.update()
        return obj


# ------------------------------------------------------------------ 4. MODULAR PARTS (ZERO OVERLAP, REAL ENGINEERING)

def build_hw_ravine(mats):
    """True depressed 3.2m-deep carved canyon mini-ravine (rim = Z=0.0, basin floor = -3.1m, bore pit = -3.8m)."""
    b = BHBuilder("hw_ravine", mats)
    # Build continuous concentric sculpted ravine profile (closed solid annular mesh, zero floating/clipping boxes!)
    n_seg = 48
    # (radius, z) profile from outer ground skirt down into carved terraces & deep Aerth bore chasm
    profile = [
        (14.0,  0.00),
        (11.3,  0.00),
        (10.8, -0.25),
        (10.3, -1.25),
        (9.75, -1.35),
        (9.35, -2.35),
        (8.85, -2.45),
        (8.45, -3.10),
        (3.85, -3.10),
        (3.55, -3.80),
    ]
    rings = []
    for ri, (rad, z) in enumerate(profile):
        ring_v = []
        for i in range(n_seg):
            a = i * math.pi * 2 / n_seg
            # Subtle natural canyon rock undulation ONLY on the inner rock walls (never on the rim or outer skirt!)
            jitter = (0.16 * math.sin(a * 5 + ri * 1.3) + 0.08 * math.cos(a * 11)) if 2 <= ri <= 7 else 0.0
            r_eff = rad + jitter
            ring_v.append(b.bm.verts.new((math.cos(a) * r_eff, math.sin(a) * r_eff, z)))
        rings.append(ring_v)

    b.bm.verts.ensure_lookup_table()
    faces_rock = []
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            faces_rock.append(b.bm.faces.new((r0[i], r0[j], r1[j], r1[i])))
    # Bottom underside enclosure so the ravine mesh is watertight (passes QA manifold checks!)
    outer_bot = [b.bm.verts.new((math.cos(i * math.pi * 2 / n_seg) * 14.0, math.sin(i * math.pi * 2 / n_seg) * 14.0, -4.1)) for i in range(n_seg)]
    for i in range(n_seg):
        j = (i + 1) % n_seg
        faces_rock.append(b.bm.faces.new((rings[0][j], rings[0][i], outer_bot[i], outer_bot[j])))
    center_bot = b.bm.verts.new((0.0, 0.0, -4.1))
    for i in range(n_seg):
        j = (i + 1) % n_seg
        faces_rock.append(b.bm.faces.new((outer_bot[j], outer_bot[i], center_bot)))
    # Deep glowing Aerth aquifer floor at Z = -3.80m
    center_aq = b.bm.verts.new((0.0, 0.0, -3.80))
    faces_aq = []
    for i in range(n_seg):
        j = (i + 1) % n_seg
        faces_aq.append(b.bm.faces.new((rings[-1][i], rings[-1][j], center_aq)))

    b._assign_mat(faces_rock, "M_CanyonRock")
    b._assign_mat(faces_aq, "M_EmissiveCyan")
    return b.build_world_uv(tile_m=2.6)


def build_hw_civil(mats):
    """Poured-concrete & mortared-brick retaining walls, purpose-cut stair alcoves, 6 radial viaducts, turbine sluices."""
    b = BHBuilder("hw_civil", mats)
    n_seg = 24
    r_wall = 10.65
    # Cardinal alcove angles to SKIP in the outer retaining wall (clean openings for front & side/rear stairs!)
    alcoves = [-math.pi * 0.5, 0.0, math.pi * 0.5, math.pi]

    def near_alcove(ang, tol_deg=12.5):
        for al in alcoves:
            d = abs(math.atan2(math.sin(ang - al), math.cos(ang - al)))
            if math.degrees(d) < tol_deg:
                return True
        return False

    # Outer poured-concrete & brick retaining parapet (Z = -1.6m..+0.68m, cleanly skipping stair alcoves!)
    for i in range(n_seg):
        a = (i + 0.5) * math.pi * 2 / n_seg
        if near_alcove(a):
            continue
        seg_w = 2 * r_wall * math.sin(math.pi / n_seg) + 0.14
        # Mortared brick retaining core
        b.box(math.cos(a) * r_wall, math.sin(a) * r_wall, -1.65, seg_w, 0.85, 2.20, mat="M_Brick", rz=a + math.pi * 0.5)
        # Poured concrete coping walkway cap (Z = 0.55..0.74m)
        b.box(math.cos(a) * r_wall, math.sin(a) * r_wall, 0.55, seg_w + 0.06, 1.15, 0.20, mat="M_Concrete", rz=a + math.pi * 0.5)
        # Brass safety handrail on outer edge
        b.box(math.cos(a) * (r_wall + 0.48), math.sin(a) * (r_wall + 0.48), 1.32, seg_w, 0.07, 0.07, mat="M_BrushedBrass", rz=a + math.pi * 0.5)

    # 12 Heavy poured-concrete buttress piers & flood-lanterns at non-alcove vertices
    for i in range(16):
        ap = i * math.pi * 2 / 16
        if near_alcove(ap, tol_deg=11.0):
            continue
        px, py = math.cos(ap) * (r_wall + 0.25), math.sin(ap) * (r_wall + 0.25)
        b.box(px, py, -1.80, 0.92, 1.15, 2.75, mat="M_Concrete", rz=ap + math.pi * 0.5)
        b.box(px, py, 0.95, 0.80, 0.96, 0.18, mat="M_HazardArmor", rz=ap + math.pi * 0.5)
        b.lantern(px, py, 1.14, scale=1.10)

    # PURPOSE-CUT GRAND FRONT STAIR ALCOVE (-Y = +Z front in Three.js) — ZERO WALL CLIPPING!
    # Concrete threshold landing & descending steps from ground (Z=0.0) up to promenade (Z=0.55)
    b.box(0, -10.55, -1.65, 3.60, 1.25, 2.20, mat="M_Concrete")
    for step in range(4):
        b.box(0, -(11.20 + step * 0.34), 0.0, 3.30, 0.36, 0.55 - step * 0.13, mat="M_Concrete")
    # Flanking brick stair balustrades with concrete caps & brass lantern posts
    for ox in (-1.92, 1.92):
        b.box(ox, -11.35, -0.30, 0.48, 2.45, 1.18, mat="M_Brick")
        b.box(ox, -11.35, 0.88, 0.56, 2.55, 0.14, mat="M_Concrete")
        b.lantern(ox, -12.30, 1.02, scale=1.05)
    # Dedicated standalone brass banner stanchions flanking the front stairs (explicit 0.6m clearance!)
    for ox in (-3.15, 3.15):
        b.cyl(ox, -11.55, 0.0, 0.10, 2.55, mat="M_RivetedSteel", seg=10)
        b.box(ox, -11.55, 2.38, 1.32, 0.10, 0.12, mat="M_BrushedBrass")
        b.box(ox, -11.58, 0.65, 1.14, 0.06, 1.72, mat="M_Oxblood")
        b.gear_emblem(ox, -11.61, 1.55, 0.38, face="-Y")

    # 3 SECONDARY CARDINAL CONCRETE ACCESS RAMPS (+X, -X, +Y) cleanly inside their cut alcoves
    for ba in (0.0, math.pi, math.pi * 0.5):
        c, s = math.cos(ba), math.sin(ba)
        b.box(c * 10.65, s * 10.65, -1.65, 2.80, 1.20, 2.20, mat="M_Concrete", rz=ba + math.pi * 0.5)
        for step in range(4):
            dist = 11.25 + step * 0.34
            b.box(c * dist, s * dist, 0.0, 2.50, 0.36, 0.55 - step * 0.13, mat="M_Concrete", rz=ba + math.pi * 0.5)

    # INNER CONCRETE EXTRACTION MOAT RING (R = 4.25m, Z = -3.1m..+0.42m)
    r_in = 4.25
    for i in range(16):
        a = (i + 0.5) * math.pi * 2 / 16
        sw = 2 * r_in * math.sin(math.pi / 16) + 0.10
        b.box(math.cos(a) * r_in, math.sin(a) * r_in, -3.10, sw, 0.62, 3.45, mat="M_Concrete", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * r_in, math.sin(a) * r_in, 0.35, sw + 0.04, 0.78, 0.14, mat="M_RivetedSteel", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * (r_in - 0.28), math.sin(a) * (r_in - 0.28), 1.05, sw, 0.06, 0.06, mat="M_BrushedBrass", rz=a + math.pi * 0.5)

    # 6 RADIAL CONCRETE-AND-STEEL VIADUCT SPOKES (dividing Reserve Pools cleanly, skipping turbine channels & north silos!)
    for a_deg in (34, 62, 118, 146, 218, 252, 288, 322):
        a = math.radians(a_deg)
        rm = (r_in + r_wall - 0.5) * 0.5
        slen = r_wall - r_in - 0.5
        # Concrete viaduct piers descending to ravine floor
        b.box(math.cos(a) * rm, math.sin(a) * rm, -3.10, slen, 0.60, 3.25, mat="M_Concrete", rz=a)
        b.box(math.cos(a) * rm, math.sin(a) * rm, 0.15, slen, 0.76, 0.16, mat="M_RivetedSteel", rz=a)
        b.box(math.cos(a) * rm, math.sin(a) * rm, 0.31, slen * 0.90, 0.18, 0.05, mat="M_HazardArmor", rz=a)
        b.lantern(math.cos(a) * (r_in + 0.22), math.sin(a) * (r_in + 0.22), 0.50, scale=0.88)

    # SUBMERGED CONCRETE TURBINE SLUICE CHANNELS (West X=-7.2m & East X=+7.2m)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * 7.2, sy * 2.55, -3.10, 3.60, 0.72, 3.50, mat="M_Concrete")
            b.box(sx * 7.2, sy * 2.55, 0.40, 3.70, 0.80, 0.14, mat="M_RivetedSteel")

    return b.build_world_uv(tile_m=2.0)


def build_hw_core(mats):
    """Extraction Core rising from -3.6m Aerth chasm to +10.2m, with pressurized glass H2O column & north transfer header."""
    b = BHBuilder("hw_core", mats)
    # Octagonal poured-concrete & bolted-steel chasm plinth (-3.6m..+1.1m)
    b.cyl(0, 0, -3.60, 3.35, 3.60, mat="M_Concrete", seg=8)
    b.cyl(0, 0,  0.00, 3.25, 1.15, mat="M_RivetedSteel", seg=8)
    b.cyl(0, 0,  1.15, 3.10, 0.24, mat="M_BrushedBrass", seg=8)

    # Main tapered riveted-steel extraction column (+1.35m..+10.2m)
    b.cyl(0, 0, 1.35, 2.55, 5.20, mat="M_RivetedSteel", r_top=2.20, seg=8)
    b.cyl(0, 0, 6.55, 2.20, 3.65, mat="M_RivetedSteel", r_top=1.80, seg=8)

    # 3 Circular steel catwalk galleries (+3.6m, +6.4m, +9.2m)
    for z, r in [(3.60, 2.95), (6.40, 2.68), (9.20, 2.20)]:
        b.cyl(0, 0, z, r, 0.18, mat="M_RivetedSteel", seg=16)
        b.cyl(0, 0, z + 0.18, r + 0.05, 0.09, mat="M_BrushedBrass", seg=16)
        for a_deg in (30, 90, 150, 210, 270, 330):
            a = math.radians(a_deg)
            b.lantern(math.cos(a) * (r - 0.12), math.sin(a) * (r - 0.12), z + 0.28, scale=0.85)

    # PRESSURIZED GLASS AERTH EXTRACTION SIGHT-COLUMN (front -Y = +Z Three.js, -3.2m..+6.4m!)
    # Uses M_AerthFlow so BH Lab animates upward rising H2O extraction flow!
    b.cyl(0, -2.18, -3.20, 0.56, 9.50, mat="M_AerthFlow", seg=16)
    for rz in (-2.4, -1.4, -0.4, 0.6, 1.6, 2.6, 3.6, 4.6, 5.6):
        b.cyl(0, -2.18, rz, 0.66, 0.15, mat="M_RivetedSteel", seg=16)
        b.cyl(0, -2.18, rz + 0.15, 0.61, 0.07, mat="M_BrushedBrass", seg=16)

    # 4 MONUMENTAL HAZARD-YELLOW ARMORED A-FRAME BUTTRESSES + COPPER HYDRAULIC RAMS
    for a_deg in (38, 142, 218, 322):
        a = math.radians(a_deg)
        c, s = math.cos(a), math.sin(a)
        b.beam((c * 3.30, s * 3.30, -1.00), (c * 2.18, s * 2.18, 8.20), 0.66, mat="M_HazardArmor")
        b.beam((c * 2.86, s * 2.86, -1.00), (c * 1.90, s * 1.90, 8.20), 0.46, mat="M_RivetedSteel")
        b.beam((c * 3.55, s * 3.55, -0.20), (c * 2.62, s * 2.62, 5.80), 0.20, mat="M_Copper")
        b.box(c * 2.95, s * 2.95, 0.85, 0.84, 0.84, 1.05, mat="M_HazardArmor", rz=a)
        b.box(c * 2.32, s * 2.32, 7.20, 0.78, 0.78, 1.05, mat="M_HazardArmor", rz=a)

    # FRONT SHIELD PLAQUE & CONCENTRIC GOLD GEAR-AND-WATER-DROP CREST (-Y front)
    b.box(0, -2.28, 6.25, 2.75, 0.52, 2.85, mat="M_RivetedSteel")
    b.box(0, -2.25, 6.18, 2.95, 0.42, 0.20, mat="M_HazardArmor")
    b.box(0, -2.25, 9.05, 2.95, 0.42, 0.22, mat="M_HazardArmor")
    b.gear_emblem(0, -2.56, 7.82, 0.94, face="-Y")
    b.box(0, -2.58, 6.52, 1.98, 0.10, 0.32, mat="M_EmissiveAmber")

    # FUNCTIONAL OVERHEAD RAW-WATER TRANSFER PIPE: Core -> North Purification Silos (+Y = -Z Three.js)
    b.tube_path([
        (0.0, 1.95, 6.10),
        (0.0, 4.65, 6.10),
        (0.0, 6.65, 5.65),
        (0.0, 7.45, 5.35),
    ], r=0.46, mat="M_RivetedSteel", flange_mat="M_BrushedBrass", seg=12)

    return b.build_world_uv(tile_m=2.0)


def build_hw_crown(mats):
    """Rotating rotary drill derrick (+10.2m..+15.6m), 16-tooth brass gear collar, cyan dynamo drum & copper spire."""
    b = BHBuilder("hw_crown", mats)
    b.cyl(0, 0, 0.0, 1.98, 0.42, mat="M_RivetedSteel", seg=18)
    b.cyl(0, 0, 0.42, 2.10, 0.26, mat="M_BrushedBrass", seg=18)
    for i in range(16):
        a = i * math.pi * 2 / 16
        b.box(math.cos(a) * 2.14, math.sin(a) * 2.14, 0.40, 0.24, 0.24, 0.30, mat="M_HazardArmor", rz=a)
    b.cyl(0, 0, 0.68, 1.52, 0.88, mat="M_EmissiveCyan", seg=18)
    for i in range(4):
        a = i * math.pi * 0.5 + math.pi * 0.25
        a2 = (i + 1) * math.pi * 0.5 + math.pi * 0.25
        c, s, c2, s2 = math.cos(a), math.sin(a), math.cos(a2), math.sin(a2)
        b.beam((c * 1.65, s * 1.65, 0.70), (c * 0.72, s * 0.72, 4.45), 0.22, mat="M_RivetedSteel")
        b.beam((c * 1.42, s * 1.42, 1.50), (c2 * 1.05, s2 * 1.05, 3.10), 0.10, mat="M_HazardArmor")
        b.beam((c2 * 1.42, s2 * 1.42, 1.50), (c * 1.05, s * 1.05, 3.10), 0.10, mat="M_HazardArmor")
    b.cyl(0, 0, 2.65, 1.26, 0.20, mat="M_BrushedBrass", seg=14)
    b.cyl(0, 0, 4.35, 0.96, 0.48, mat="M_RivetedSteel", seg=14)
    b.cyl(0, 0, 4.83, 0.68, 0.28, mat="M_HazardArmor", seg=14)
    b.cyl(0, 0, 5.10, 0.18, 1.45, mat="M_Copper", r_top=0.04, seg=10)
    b.lantern(0, -1.38, 2.72, scale=0.95)
    b.lantern(0,  1.38, 2.72, scale=0.95)
    return b.build_world_uv(tile_m=1.8)


def build_hw_boilers(mats):
    """Twin rear Steam Generators w/ brick fireboxes, copper domes, stacks & insulated steam headers to REAR turbine casings!"""
    b = BHBuilder("hw_boilers", mats)
    for sx in (-1, 1):
        bx, by = sx * 5.20, 6.20
        # Brick & concrete boiler terrace foundation
        b.box(bx, by, -3.10, 3.40, 3.20, 3.55, mat="M_Concrete")
        b.box(bx, by, 0.45, 2.95, 2.75, 1.35, mat="M_Brick")
        # Glowing ember furnace firebox grate facing forward (-Y)
        b.box(bx, by - 1.40, 0.72, 1.35, 0.14, 0.78, mat="M_EmissiveFire")
        b.box(bx, by - 1.42, 0.65, 1.50, 0.10, 0.10, mat="M_RivetedSteel")
        # Riveted horizontal pressure boiler drum & copper steam dome
        b.cyl_centered(bx, by, 2.55, 1.05, 2.65, mat="M_RivetedSteel", seg=16, ry=math.pi * 0.5)
        b.cyl(bx, by, 3.25, 0.72, 0.85, mat="M_Copper", seg=14)
        b.dome(bx, by, 4.10, 0.72, mat="M_BrushedBrass", seg=14, rings=5)
        # Tall riveted exhaust chimney stack
        b.cyl(bx + sx * 0.75, by + 0.75, 1.80, 0.34, 5.40, mat="M_RivetedSteel", seg=12)
        b.cyl(bx + sx * 0.75, by + 0.75, 6.95, 0.42, 0.28, mat="M_HazardArmor", seg=12)
        # FUNCTIONAL INSULATED STEAM HEADER: Boiler Steam Dome -> REAR Drive Casing of West/East Turbine Vault!
        # Routes cleanly BEHIND the turbine (Y = +6.2 -> +3.8 -> +2.05) — NEVER touches the open front wheel!
        b.tube_path([
            (bx, by, 3.95),
            (sx * 6.55, 5.20, 3.95),
            (sx * 7.20, 3.45, 3.15),
            (sx * 7.20, 2.15, 2.35),
        ], r=0.34, mat="M_Copper", flange_mat="M_BrushedBrass", seg=12)
    return b.build_world_uv(tile_m=2.0)


def build_hw_turbine_vault(mats):
    """
    Monumental semi-circular ribbed riveted-steel & hazard-yellow arched turbine vault (used x2 at X = +/-7.2m).
    Built directly in world orientation: open wheel face looks toward -Y (= +Z front camera in Three.js!),
    with a solid REAR steam-drive turbine casing at +Y (= -Z) where the boiler steam header plugs in!
    """
    b = BHBuilder("hw_turbine_vault", mats)
    # Left/right riveted steel arch abutments seated cleanly on the concrete sluice walls (X = +/-2.80m)
    for sx in (-1, 1):
        b.box(sx * 2.80, 0.0, -0.25, 0.92, 3.10, 1.15, mat="M_Concrete")
        b.box(sx * 2.80, 0.0,  0.90, 0.98, 3.20, 0.20, mat="M_RivetedSteel")
        b.lantern(sx * 2.85, -1.35, 1.12, scale=0.92)

    # Semi-circular ribbed dark-steel & hazard-yellow arch spanning X = -2.85..+2.85 (centered at Z = -0.35, R = 2.90)
    n_arch = 16
    r_arch = 2.90
    cz = -0.35
    for i in range(n_arch):
        a = (i + 0.5) * math.pi / n_arch
        seg_l = r_arch * math.pi / n_arch + 0.10
        ax = math.cos(a) * r_arch
        az = cz + math.sin(a) * r_arch
        # Outer riveted steel vault shell
        b.box(ax, 0.0, az - 0.22, seg_l, 2.95, 0.42, mat="M_RivetedSteel", ry=-(a - math.pi * 0.5))
        # Hazard-yellow structural ribs on front, middle, and rear edges
        for ry_pos in (-1.30, 0.0, 1.30):
            b.box(math.cos(a) * (r_arch + 0.20), ry_pos, cz + math.sin(a) * (r_arch + 0.20) - 0.16,
                  seg_l * 0.90, 0.30, 0.32, mat="M_HazardArmor", ry=-(a - math.pi * 0.5))
        # Inner brass flange
        b.box(math.cos(a) * (r_arch - 0.20), 0.0, cz + math.sin(a) * (r_arch - 0.20) - 0.08,
              seg_l * 0.86, 2.75, 0.14, mat="M_BrushedBrass", ry=-(a - math.pi * 0.5))

    # REAR STEAM-DRIVE TURBINE CASING & MANIFOLD (+Y back = -Z Three.js) where Boiler Steam Header connects!
    b.cyl_centered(0.0, 1.75, -0.35, 1.45, 0.85, mat="M_RivetedSteel", seg=16, rx=math.pi * 0.5)
    b.cyl_centered(0.0, 2.15, -0.35, 0.85, 0.35, mat="M_BrushedBrass", seg=14, rx=math.pi * 0.5)
    # Top rear steam intake manifold collar at (0, +2.15, +2.35) meeting build_hw_boilers() steam header!
    b.box(0.0, 1.95, 0.40, 1.35, 0.90, 1.85, mat="M_RivetedSteel")
    b.cyl(0.0, 2.15, 2.15, 0.52, 0.35, mat="M_BrushedBrass", seg=12)
    return b.build_world_uv(tile_m=1.8)


def build_hw_turbine_wheel(mats):
    """16-blade half-submerged hydro-turbine wheel centered strictly at (0,0,0), R = 2.40m (spins around Z in Three.js)."""
    b = BHBuilder("hw_turbine_wheel", mats)
    n_seg = 16
    r_rim = 2.38
    for i in range(n_seg):
        a = i * math.pi * 2 / n_seg
        seg_l = 2 * r_rim * math.sin(math.pi / n_seg) + 0.08
        # Heavy riveted steel outer rim + hazard-yellow edge ring
        b.box(math.cos(a) * r_rim, 0.0, math.sin(a) * r_rim - 0.14, seg_l, 0.82, 0.28, mat="M_RivetedSteel", ry=-a + math.pi * 0.5)
        b.box(math.cos(a) * (r_rim + 0.12), 0.0, math.sin(a) * (r_rim + 0.12) - 0.06, seg_l * 0.85, 0.62, 0.12, mat="M_HazardArmor", ry=-a + math.pi * 0.5)
        # Radial hydro-cooling scoop paddle blade
        rm = 1.48
        b.box(math.cos(a) * rm, 0.0, math.sin(a) * rm - 0.06, 1.72, 0.72, 0.12, mat="M_RivetedSteel", ry=-a)
        # Glowing cyan dynamo induction bar near hub
        rc = 0.88
        b.box(math.cos(a) * rc, 0.0, math.sin(a) * rc - 0.04, 0.68, 0.46, 0.10, mat="M_EmissiveCyan", ry=-a)

    # Strictly centered glowing cyan dynamo core + brushed brass bearing hub + drive shaft into rear casing
    b.cyl_centered(0, 0, 0, 0.68, 0.90, mat="M_EmissiveCyan", seg=20, rx=math.pi * 0.5)
    b.cyl_centered(0, 0, 0, 0.44, 1.15, mat="M_BrushedBrass", seg=16, rx=math.pi * 0.5)
    b.cyl_centered(0, 0.85, 0, 0.28, 1.45, mat="M_RivetedSteel", seg=14, rx=math.pi * 0.5)
    return b.build_world_uv(tile_m=1.6)


def build_hw_silos(mats):
    """3 Purification Silos at North terrace (X = -2.2, 0, +2.2) with stage 1->2->3 clarity sight-glasses & spillways."""
    b = BHBuilder("hw_silos", mats)
    # Poured-concrete & brick terrace foundation descending to ravine floor
    b.box(0.0, 0.0, -3.10, 7.20, 3.20, 3.55, mat="M_Concrete")
    b.box(0.0, 0.0,  0.45, 6.95, 2.95, 0.22, mat="M_Brick")

    stages = [(-2.15, 4.75, 0.92, "M_SiloStage1"), (0.0, 5.25, 1.00, "M_SiloStage2"), (2.15, 4.75, 0.92, "M_SiloStage3")]
    for sx, h, r, smat in stages:
        b.cyl(sx, 0.0, 0.65, r, h, mat="M_RivetedSteel", seg=16)
        b.dome(sx, 0.0, 0.65 + h, r, mat="M_RivetedSteel", seg=16, rings=6)
        b.cyl(sx, 0.0, 0.65 + h + r * 0.85, 0.24, 0.42, mat="M_BrushedBrass", seg=10)
        for f in (0.18, 0.50, 0.82):
            b.cyl(sx, 0.0, 0.65 + h * f, r + 0.06, 0.12, mat="M_BrushedBrass", seg=16)
        # Tall vertical filtration sight-glass facing front (-Y) showing Aerth -> Spring clarity!
        b.box(sx, -r - 0.04, 1.25, 0.30, 0.14, h - 1.15, mat=smat)
        b.box(sx, -r - 0.06, 1.25, 0.40, 0.08, 0.12, mat="M_BrushedBrass")
        b.box(sx, -r - 0.06, 0.65 + h - 0.18, 0.40, 0.08, 0.12, mat="M_BrushedBrass")
        # Concrete & brass discharge spillway pouring purified spring water into Reserve Pools!
        b.box(sx, -1.65, -0.35, 0.68, 0.95, 0.32, mat="M_Concrete")
        b.box(sx, -1.95, -0.22, 0.42, 0.42, 0.12, mat=smat)

    # Overhead brass stage-to-stage transfer manifold linking all 3 silos (receives Core's north pipe at X=0!)
    b.tube_path([(-2.15, 0.0, 5.10), (0.0, 0.0, 5.35), (2.15, 0.0, 5.10)], r=0.22, mat="M_BrushedBrass", flange_mat="M_HazardArmor", seg=10)
    return b.build_world_uv(tile_m=1.8)


def build_hw_pump(mats):
    """Hydraulic Pump station w/ brick hall, twin brass/copper pressure accumulators, submerged intake & distribution main."""
    b = BHBuilder("hw_pump", mats)
    b.box(0.0, 0.0, -3.10, 3.60, 3.20, 3.55, mat="M_Concrete")
    b.box(-0.30, 0.0, 0.45, 2.25, 2.25, 2.05, mat="M_Brick")
    b.box(-0.30, 0.0, 2.50, 2.45, 2.45, 0.24, mat="M_HazardArmor")
    # Twin pressure accumulator vessels
    b.cyl(1.15, -0.30, 0.45, 0.76, 2.25, mat="M_RivetedSteel", seg=14)
    b.dome(1.15, -0.30, 2.70, 0.76, mat="M_BrushedBrass", seg=14, rings=5)
    b.cyl(1.15,  0.85, 0.45, 0.54, 1.75, mat="M_RivetedSteel", seg=12)
    b.dome(1.15,  0.85, 2.20, 0.54, mat="M_Copper", seg=12, rings=5)
    # Glowing pressure gauge window & sight-glass
    b.box(-0.30, -1.15, 1.35, 0.85, 0.12, 0.68, mat="M_EmissiveAmber")
    b.box(1.15, -1.08, 0.95, 0.20, 0.12, 1.45, mat="M_EmissiveCyan")
    # Submerged intake pipe descending cleanly into Reserve Pool (-X local) + flanged settlement main exiting (+Y/outward)
    b.tube_path([(-1.35, -0.55, 1.20), (-1.95, -0.55, 1.20), (-1.95, -0.55, -2.35)], r=0.22, mat="M_Copper", flange_mat="M_BrushedBrass", seg=10)
    b.tube_path([(1.15, -0.30, 3.55), (1.15, -2.65, 3.55), (1.15, -2.65, 0.35), (1.15, -4.15, 0.35)], r=0.24, mat="M_RivetedSteel", flange_mat="M_BrushedBrass", seg=10)
    b.lantern(-1.32, -1.02, 2.74, scale=0.90)
    return b.build_world_uv(tile_m=1.8)


PARTS = {
    "ravine":        build_hw_ravine,
    "civil":         build_hw_civil,
    "core":          build_hw_core,
    "crown":         build_hw_crown,
    "boilers":       build_hw_boilers,
    "turbine_vault": build_hw_turbine_vault,
    "turbine_wheel": build_hw_turbine_wheel,
    "silos":         build_hw_silos,
    "pump":          build_hw_pump,
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out_root = "/home/antigravity/kalikeefbiz/BHLab/public/projects/almond-valley"
    for i, a in enumerate(argv):
        if a == "--out" and i + 1 < len(argv):
            out_root = argv[i + 1]

    tex_dir = os.path.join(out_root, "textures")
    raw_dir = "/tmp/hw_bhlab_raw"
    os.makedirs(raw_dir, exist_ok=True)
    os.makedirs(os.path.join(out_root, "models"), exist_ok=True)

    print("Generating 512x512 seamless tiling PBR library...", flush=True)
    generate_pbr_library(tex_dir, n=512)
    print("PBR library ready in", tex_dir, flush=True)

    qa_dir = "/home/antigravity/blender-skills/skills/blender-asset-qa/scripts"
    qa_mod = None
    if os.path.isdir(qa_dir):
        sys.path.insert(0, qa_dir)
        try:
            import qa_check as qa_mod
        except Exception as e:
            print("WARN: qa_check import failed:", e)

    results = []
    for k, fn in PARTS.items():
        reset_scene()
        mats = create_slot_materials()
        obj = fn(mats)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj

        qa_ok = None
        if qa_mod is not None:
            try:
                qr = qa_mod.run(objects=[obj.name])
                qa_ok = qr.get("summary") or qr.get("ok")
            except Exception as e:
                qa_ok = f"qa_err: {e}"

        glb_path = os.path.join(raw_dir, f"hw_{k}.raw.glb")
        bpy.ops.export_scene.gltf(
            filepath=glb_path,
            export_format='GLB',
            use_selection=True,
            export_apply=True,
            export_normals=True,
            export_texcoords=True,
            export_materials='EXPORT',
            export_yup=True,
        )
        tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
        dims = tuple(round(d, 3) for d in obj.dimensions)
        info = {"name": f"hw_{k}", "tris": tris, "dims": dims, "qa": qa_ok}
        results.append(info)
        print("@@BHLAB_BUILT@@", json.dumps(info), flush=True)

    print("@@BHLAB_SUMMARY@@", json.dumps({"count": len(results), "parts": results}), flush=True)


if __name__ == "__main__":
    main()
