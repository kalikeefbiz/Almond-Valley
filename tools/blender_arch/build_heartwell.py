"""
Almond Valley — Hero Heartwell Water Extraction Complex (Blender 5.3).
Faithful modular rebuild of the 7 Heartwell parts from concept sheets 85E10B23 & 89A66C0D:
  1. hw_base_ring        — Circular stone citadel wall, 16 piers w/ glowing lanterns, 8 radial pool spokes, oxblood/gold banners
  2. hw_core             — Extraction Core tower, 4 bold yellow armored A-frame buttresses, glowing cyan shaft, gold gear-drop crest, twin arched intake pipes
  3. hw_crown            — Rotating rotary drill derrick, gear collar, cyan drill ring & spire
  4. hw_turbine_housing  — Monumental semi-circular ribbed black-alloy & hazard-yellow arched turbine housing (used x2)
  5. hw_turbine_wheel    — 16-blade spoked hydro-turbine wheel with glowing cyan dynamo core (used x2)
  6. hw_silos            — 3 tall riveted Purification Silos w/ cyan sight-glasses + 2 domed Steam Generators w/ glowing fireboxes & twin stacks
  7. hw_pump_house       — Hydraulic Pump station w/ domed accumulator, brass manifold pipes & gauge window

Bakes 1024x1024 BaseColor (weathered PBR + Cycles AO), Tangent Normal, and Emissive maps per part,
runs EL4CTEO/blender-skills qa_check.py on every part, and exports clean single-mesh GLBs.
"""
import json
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
import bmesh
from mathutils import Matrix, Vector, Euler
from arch_lib import reset_scene, srgb_to_linear, _find_node, ArchBuilder


# High-contrast weathered industrial palette tuned to Heartwell concept art (85E10B23 / 89A66C0D)
HW_PAL = {
    "alloy":      (0.24, 0.26, 0.29, 1.0),
    "alloy_d":    (0.15, 0.17, 0.20, 1.0),
    "alloy_l":    (0.38, 0.40, 0.44, 1.0),
    "yellow":     (0.94, 0.66, 0.12, 1.0),
    "yellow_d":   (0.72, 0.46, 0.08, 1.0),
    "brass":      (0.80, 0.58, 0.22, 1.0),
    "copper":     (0.68, 0.38, 0.19, 1.0),
    "stone":      (0.52, 0.48, 0.42, 1.0),
    "stone_d":    (0.35, 0.32, 0.28, 1.0),
    "oxblood":    (0.52, 0.10, 0.08, 1.0),
    "gold_crest": (0.98, 0.78, 0.24, 1.0),
    "cyan_glow":  (0.24, 0.94, 1.00, 1.0),
    "amber_glow": (1.00, 0.68, 0.18, 1.0),
    "fire_glow":  (1.00, 0.46, 0.10, 1.0),
}


def make_hw_material(name, base_srgb, kind="metal", ao_strength=0.68, bump_strength=0.45, emit_srgb=None, emit_strength=0.0):
    """Weathered industrial PBR shader with heavy oil-grime crevices, edge contrast, AO, and optional true Cycles Emission."""
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = _find_node(nt, 'BSDF_PRINCIPLED')
    out = _find_node(nt, 'OUTPUT_MATERIAL')
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    if out is None:
        out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    lin = srgb_to_linear(base_srgb)
    bsdf.inputs['Metallic'].default_value = 0.0  # keep Cycles DIFFUSE color bake non-black
    bsdf.inputs['Roughness'].default_value = 0.55 if kind in ("metal", "armor", "brass") else 0.85

    if emit_srgb is not None and emit_strength > 0:
        elin = srgb_to_linear(emit_srgb)
        bsdf.inputs['Base Color'].default_value = elin
        bsdf.inputs['Emission Color'].default_value = elin
        bsdf.inputs['Emission Strength'].default_value = emit_strength
        return mat

    tex_coord = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    nt.links.new(tex_coord.outputs['Object'], mapping.inputs['Vector'])

    if kind == "stone":
        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.offset = 0.5
        brick.inputs['Scale'].default_value = 1.9
        brick.inputs['Mortar Size'].default_value = 0.028
        brick.inputs['Mortar Smooth'].default_value = 0.15
        brick.inputs['Brick Width'].default_value = 0.85
        brick.inputs['Row Height'].default_value = 0.38
        brick.inputs['Color1'].default_value = lin
        brick.inputs['Color2'].default_value = (lin[0] * 0.68, lin[1] * 0.66, lin[2] * 0.62, 1.0)
        brick.inputs['Mortar'].default_value = (lin[0] * 0.25, lin[1] * 0.23, lin[2] * 0.20, 1.0)
        nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])

        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 6.5
        noise.inputs['Detail'].default_value = 7.0
        noise.inputs['Roughness'].default_value = 0.7
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

        mix_s = nt.nodes.new('ShaderNodeMix')
        mix_s.data_type = 'RGBA'
        mix_s.blend_type = 'MULTIPLY'
        mix_s.inputs['Factor'].default_value = 0.35
        nt.links.new(brick.outputs['Color'], mix_s.inputs['A'])
        nt.links.new(noise.outputs['Fac'], mix_s.inputs['B'])
        color_out = mix_s.outputs['Result']
        height_out = brick.outputs['Fac']

    elif kind == "armor":
        # Weathered hazard-yellow / brass armor with chipped soot & grime patches
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 4.2
        noise.inputs['Detail'].default_value = 8.0
        noise.inputs['Roughness'].default_value = 0.72
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.inputs['Scale'].default_value = 9.0
        nt.links.new(mapping.outputs['Vector'], vor.inputs['Vector'])

        grime = srgb_to_linear((0.24, 0.16, 0.08, 1.0))
        mix_c = nt.nodes.new('ShaderNodeMix')
        mix_c.data_type = 'RGBA'
        mix_c.inputs['A'].default_value = lin
        mix_c.inputs['B'].default_value = grime
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.45
        ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
        ramp.color_ramp.elements[1].position = 0.78
        ramp.color_ramp.elements[1].color = (0.55, 0.55, 0.55, 1)
        nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], mix_c.inputs['Factor'])
        color_out = mix_c.outputs['Result']
        height_out = vor.outputs['Distance']

    else:  # riveted dark alloy / brass / banner
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 5.0
        noise.inputs['Detail'].default_value = 7.0
        noise.inputs['Roughness'].default_value = 0.68
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.offset = 0.0
        brick.inputs['Scale'].default_value = 2.2
        brick.inputs['Mortar Size'].default_value = 0.016
        brick.inputs['Brick Width'].default_value = 1.0
        brick.inputs['Row Height'].default_value = 0.65
        brick.inputs['Color1'].default_value = lin
        brick.inputs['Color2'].default_value = (min(1.0, lin[0] * 1.16), min(1.0, lin[1] * 1.16), min(1.0, lin[2] * 1.16), 1.0)
        brick.inputs['Mortar'].default_value = (lin[0] * 0.35, lin[1] * 0.35, lin[2] * 0.38, 1.0)
        nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])

        mix_m = nt.nodes.new('ShaderNodeMix')
        mix_m.data_type = 'RGBA'
        mix_m.blend_type = 'MULTIPLY'
        mix_m.inputs['Factor'].default_value = 0.32
        nt.links.new(brick.outputs['Color'], mix_m.inputs['A'])
        nt.links.new(noise.outputs['Fac'], mix_m.inputs['B'])
        color_out = mix_m.outputs['Result']
        height_out = brick.outputs['Fac']

    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 10
    ao.inputs['Distance'].default_value = 1.15
    ao.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)

    mix_ao = nt.nodes.new('ShaderNodeMix')
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs['Factor'].default_value = ao_strength
    nt.links.new(color_out, mix_ao.inputs['A'])
    nt.links.new(ao.outputs['AO'], mix_ao.inputs['B'])
    nt.links.new(mix_ao.outputs['Result'], bsdf.inputs['Base Color'])

    if height_out is not None and bump_strength > 0:
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = bump_strength
        bump.inputs['Distance'].default_value = 0.05
        nt.links.new(height_out, bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    return mat


def create_hw_materials():
    return {
        "alloy":      make_hw_material("HW_Alloy",     HW_PAL["alloy"],      "metal", 0.70, 0.50),
        "alloy_d":    make_hw_material("HW_AlloyD",    HW_PAL["alloy_d"],    "metal", 0.72, 0.45),
        "alloy_l":    make_hw_material("HW_AlloyL",    HW_PAL["alloy_l"],    "metal", 0.65, 0.48),
        "yellow":     make_hw_material("HW_Yellow",    HW_PAL["yellow"],     "armor", 0.58, 0.38),
        "yellow_d":   make_hw_material("HW_YellowD",   HW_PAL["yellow_d"],   "armor", 0.62, 0.40),
        "brass":      make_hw_material("HW_Brass",     HW_PAL["brass"],      "armor", 0.52, 0.35),
        "copper":     make_hw_material("HW_Copper",    HW_PAL["copper"],     "armor", 0.56, 0.35),
        "stone":      make_hw_material("HW_Stone",     HW_PAL["stone"],      "stone", 0.72, 0.65),
        "stone_d":    make_hw_material("HW_StoneD",    HW_PAL["stone_d"],    "stone", 0.75, 0.65),
        "oxblood":    make_hw_material("HW_Oxblood",   HW_PAL["oxblood"],    "metal", 0.50, 0.25),
        "gold_crest": make_hw_material("HW_GoldCrest", HW_PAL["gold_crest"], "armor", 0.35, 0.25),
        "cyan_glow":  make_hw_material("HW_CyanGlow",  HW_PAL["cyan_glow"],  "metal", 0.0, 0.0, HW_PAL["cyan_glow"], 1.35),
        "amber_glow": make_hw_material("HW_AmberGlow", HW_PAL["amber_glow"], "metal", 0.0, 0.0, HW_PAL["amber_glow"], 1.25),
        "fire_glow":  make_hw_material("HW_FireGlow",  HW_PAL["fire_glow"],  "metal", 0.0, 0.0, HW_PAL["fire_glow"], 1.35),
    }


class HWBuilder(ArchBuilder):
    """Extends ArchBuilder with curved pipes, segmented rings, gears, and non-recentering option."""

    def tube_path(self, pts, r, mat="alloy", flange_mat="brass", seg=10):
        """Extrude a segmented industrial pipe along 3D polyline `pts` with brass flanges at joints."""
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
            if i > 0:
                # Joint sphere + brass flange collar
                sret = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=6, radius=r * 1.12)
                bmesh.ops.transform(self.bm, matrix=Matrix.Translation(v1), verts=sret['verts'])
                self._assign_mat(list({f for v in sret['verts'] for f in v.link_faces}), flange_mat)

    def cyl_centered(self, cx, cy, cz, r, length, mat="alloy", seg=16, rx=0.0, ry=0.0, rz=0.0):
        """Create a cylinder centered strictly at (cx, cy, cz) before Euler rotation (no Z-shift offset)."""
        ret = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=length)
        M = Matrix.Translation((cx, cy, cz)) @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(self.bm, matrix=M, verts=ret['verts'])
        self._assign_mat(list({f for v in ret['verts'] for f in v.link_faces}), mat)

    def gear_emblem(self, cx, cy, cz, r, face="-Y"):
        """Sculpted Almond Valley gear-with-water-drop emblem (gold on dark alloy), perfectly centered."""
        rot_z = {"-Y": 0.0, "+Y": math.pi, "+X": math.pi * 0.5, "-X": -math.pi * 0.5}[face]
        c, s = math.cos(rot_z), math.sin(rot_z)
        def pt(lx, ly): return cx + lx * c - ly * s, cy + lx * s + ly * c
        # Backing disc
        bx, by = pt(0, -0.03)
        self.cyl_centered(bx, by, cz, r * 1.06, 0.08, mat="alloy_d", seg=18, rx=math.pi * 0.5, rz=rot_z)
        # Gold gear ring + 10 concentric gear teeth
        gx, gy = pt(0, -0.07)
        self.cyl_centered(gx, gy, cz, r * 0.84, 0.07, mat="gold_crest", seg=18, rx=math.pi * 0.5, rz=rot_z)
        for i in range(10):
            a = i * math.pi * 2 / 10
            tx, ty = pt(math.cos(a) * r * 0.90, -0.07)
            self.box(tx, ty, cz + math.sin(a) * r * 0.90 - r * 0.11, r * 0.23, 0.07, r * 0.22, mat="gold_crest", rz=rot_z)
        # Inner dark recess
        ix, iy = pt(0, -0.095)
        self.cyl_centered(ix, iy, cz, r * 0.56, 0.05, mat="alloy_d", seg=16, rx=math.pi * 0.5, rz=rot_z)
        # Gold water drop centered inside the recess
        dx, dy = pt(0, -0.115)
        self.cyl_centered(dx, dy, cz - r * 0.14, r * 0.25, 0.06, mat="gold_crest", seg=14, rx=math.pi * 0.5, rz=rot_z)
        self.cyl(dx, dy, cz - r * 0.14, r * 0.22, r * 0.44, mat="gold_crest", r_top=0.02, seg=10)

    def hw_lantern(self, cx, cy, z0, scale=1.0):
        """Warm amber industrial pier lantern with iron cage."""
        s = scale
        self.box(cx, cy, z0, 0.28 * s, 0.28 * s, 0.14 * s, mat="alloy")
        self.box(cx, cy, z0 + 0.14 * s, 0.20 * s, 0.20 * s, 0.28 * s, mat="amber_glow")
        self.box(cx, cy, z0 + 0.42 * s, 0.30 * s, 0.30 * s, 0.08 * s, mat="brass")

    def build_keep_origin(self):
        """Finalize bmesh keeping exact local origin (crucial for modular Heartwell assembly & pivots!)."""
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        for k in self.mat_list:
            obj.data.materials.append(self.mats[k])
        mesh.update()
        return obj


# ------------------------------------------------------------------ 1. BASE RING (Citadel & Reserve Pool Spokes)

def build_hw_base_ring(mats):
    b = HWBuilder("hw_base_ring", mats)
    # Dark stone basin floor (underwater bed)
    b.cyl(0, 0, 0.0, 7.55, 0.26, mat="stone_d", seg=32)

    # Outer monumental stone-and-iron retaining wall (R = 7.05..7.55, H = 1.45)
    n_seg = 16
    r_out = 7.30
    for i in range(n_seg):
        a = (i + 0.5) * math.pi * 2 / n_seg
        seg_w = 2 * r_out * math.sin(math.pi / n_seg) + 0.12
        # Stone retaining wall segment
        b.box(math.cos(a) * r_out, math.sin(a) * r_out, 0.0, seg_w, 0.62, 1.38, mat="stone", rz=a + math.pi * 0.5)
        # Upper walkway rim & dark iron coping
        b.box(math.cos(a) * (r_out - 0.08), math.sin(a) * (r_out - 0.08), 1.38, seg_w + 0.04, 0.86, 0.14, mat="stone_d", rz=a + math.pi * 0.5)
        # Brass handrail along outer walkway
        b.box(math.cos(a) * (r_out + 0.28), math.sin(a) * (r_out + 0.28), 1.92, seg_w, 0.07, 0.07, mat="brass", rz=a + math.pi * 0.5)

        # Heavy buttress pier at each vertex angle + glowing amber pier lantern!
        ap = i * math.pi * 2 / n_seg
        px, py = math.cos(ap) * (r_out + 0.22), math.sin(ap) * (r_out + 0.22)
        b.box(px, py, 0.0, 0.72, 0.88, 1.58, mat="stone_d", rz=ap + math.pi * 0.5)
        b.box(px, py, 1.58, 0.62, 0.74, 0.14, mat="yellow_d", rz=ap + math.pi * 0.5)
        b.hw_lantern(math.cos(ap) * (r_out + 0.18), math.sin(ap) * (r_out + 0.18), 1.72, scale=0.95)

    # Inner circular catwalk wall around the central extraction moat (R = 3.05)
    r_in = 3.05
    for i in range(16):
        a = (i + 0.5) * math.pi * 2 / 16
        sw = 2 * r_in * math.sin(math.pi / 16) + 0.08
        b.box(math.cos(a) * r_in, math.sin(a) * r_in, 0.20, sw, 0.42, 1.25, mat="stone_d", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * r_in, math.sin(a) * r_in, 1.45, sw + 0.04, 0.54, 0.10, mat="alloy_l", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * (r_in - 0.18), math.sin(a) * (r_in - 0.18), 1.88, sw, 0.06, 0.06, mat="brass", rz=a + math.pi * 0.5)

    # 8 Radial stone spokes dividing the Reserve Pools into segmented bays (skip exact turbine centers at 0 and pi!)
    spoke_angles = [math.radians(a) for a in (30, 62, 118, 150, 210, 245, 295, 330)]
    for a in spoke_angles:
        rm = (r_in + r_out - 0.4) * 0.5
        slen = (r_out - r_in - 0.3)
        b.box(math.cos(a) * rm, math.sin(a) * rm, 0.22, slen, 0.48, 1.18, mat="stone", rz=a)
        b.box(math.cos(a) * rm, math.sin(a) * rm, 1.40, slen, 0.56, 0.09, mat="alloy", rz=a)
        # Inner lantern post on spoke junction
        b.hw_lantern(math.cos(a) * (r_in + 0.15), math.sin(a) * (r_in + 0.15), 1.52, scale=0.8)

    # Front grand stone steps (-Y in Blender = +Z front in Three.js!)
    for step in range(4):
        b.box(0, -(r_out + 0.45 + step * 0.34), 0.0, 2.30 - step * 0.12, 0.38, 1.28 - step * 0.30, mat="stone")
    # Flanking oxblood-and-gold Heartwell banners on outer citadel wall!
    for ba, face in [(-math.pi * 0.5, "-Y"), (math.pi * 0.5, "+Y"), (0.0, "+X"), (math.pi, "-X")]:
        bx, by = math.cos(ba) * (r_out + 0.42), math.sin(ba) * (r_out + 0.42)
        if face == "-Y":
            # Twin banners flanking the front stairs
            for ox in (-1.65, 1.65):
                b.box(ox, -(r_out + 0.36), 1.38, 0.96, 0.08, 0.09, mat="brass")
                b.box(ox, -(r_out + 0.38), 0.24, 0.82, 0.05, 1.14, mat="oxblood")
                b.gear_emblem(ox, -(r_out + 0.40), 0.86, 0.26, face="-Y")
        else:
            b.box(bx, by, 1.38, 0.96, 0.08, 0.09, mat="brass", rz=ba + math.pi * 0.5)
            b.box(bx, by, 0.24, 0.82, 0.05, 1.14, mat="oxblood", rz=ba + math.pi * 0.5)

    return b.build_keep_origin()


# ------------------------------------------------------------------ 2. EXTRACTION CORE TOWER

def build_hw_core(mats):
    b = HWBuilder("hw_core", mats)
    # Heavy octagonal riveted-iron plinth
    b.cyl(0, 0, 0.0, 2.65, 1.35, mat="alloy_d", seg=8)
    b.cyl(0, 0, 1.35, 2.45, 0.22, mat="brass", seg=8)

    # Central dark-alloy extraction tower column (H = 7.2m)
    b.cyl(0, 0, 1.50, 1.95, 3.60, mat="alloy", r_top=1.70, seg=8)
    b.cyl(0, 0, 5.10, 1.72, 2.05, mat="alloy_l", r_top=1.35, seg=8)
    # Brass mechanical collars & catwalk decks
    for z, r in [(3.10, 2.25), (5.05, 2.05), (6.85, 1.58)]:
        b.cyl(0, 0, z, r, 0.16, mat="alloy_d", seg=12)
        b.cyl(0, 0, z + 0.16, r + 0.04, 0.08, mat="brass", seg=12)

    # ICONIC GLOWING ELECTRIC-CYAN VERTICAL EXTRACTION SHAFT (front -Y and back +Y, protruding cleanly in front of plinth!)
    for sy in (-1, 1):
        b.cyl(0, sy * 1.82, 0.25, 0.46, 4.10, mat="cyan_glow", seg=14)
        # Ribbed dark steel containment rings around the cyan shaft
        for rz in (0.85, 1.55, 2.25, 2.95, 3.65):
            b.cyl(0, sy * 1.82, rz, 0.55, 0.13, mat="alloy_d", seg=14)
        # Glowing cyan splash collar at the water base
        b.cyl(0, sy * 1.82, 0.12, 0.78, 0.28, mat="cyan_glow", seg=14)

    # 4 MASSIVE BOLTED HAZARD-YELLOW ARMORED A-FRAME BUTTRESSES (signature Heartwell silhouette!)
    for a_deg in (38, 142, 218, 322):
        a = math.radians(a_deg)
        c, s = math.cos(a), math.sin(a)
        # Lower angled yellow armor leg
        b.beam((c * 2.45, s * 2.45, 0.45), (c * 1.68, s * 1.68, 5.20), 0.52, mat="yellow")
        # Inner dark-alloy structural spine
        b.beam((c * 2.18, s * 2.18, 0.45), (c * 1.50, s * 1.50, 5.20), 0.38, mat="alloy_d")
        # Yellow shoulder armor plates & bolted knee brackets
        b.box(c * 2.15, s * 2.15, 1.25, 0.66, 0.66, 0.85, mat="yellow_d", rz=a)
        b.box(c * 1.78, s * 1.78, 4.45, 0.62, 0.62, 0.92, mat="yellow", rz=a)

    # FRONT ICONIC SHIELD PLAQUE + SCULPTED GOLD GEAR-AND-WATER-DROP CREST (-Y front!)
    b.box(0, -1.78, 4.25, 1.95, 0.42, 2.05, mat="alloy_d")
    b.box(0, -1.76, 4.20, 2.12, 0.34, 0.16, mat="yellow")
    b.box(0, -1.76, 6.22, 2.12, 0.34, 0.18, mat="yellow")
    b.gear_emblem(0, -1.99, 5.38, 0.68, face="-Y")
    # Glowing gold "HEARTWELL" nameplate bar beneath crest
    b.box(0, -2.01, 4.45, 1.45, 0.08, 0.26, mat="amber_glow")

    # TWIN MASSIVE CURVED OVERHEAD RIVETED INTAKE PIPES (Core -> West & East Turbine Housings!)
    for sx in (-1, 1):
        b.tube_path([
            (sx * 1.45, 0.0, 4.40),
            (sx * 2.95, 0.0, 4.40),
            (sx * 4.25, 0.0, 4.05),
            (sx * 5.05, 0.0, 3.30),
        ], r=0.44, mat="alloy_l", flange_mat="brass", seg=10)
        # Secondary lower hydraulic return pipe
        b.tube_path([
            (sx * 1.75, -0.55, 2.35),
            (sx * 3.35, -0.55, 2.35),
            (sx * 4.55, -0.35, 1.75),
        ], r=0.22, mat="copper", flange_mat="brass", seg=8)

    # Warm amber work lanterns around the core catwalks
    for a_deg in (0, 60, 120, 180, 240, 300):
        a = math.radians(a_deg)
        b.hw_lantern(math.cos(a) * 2.12, math.sin(a) * 2.12, 3.28, scale=0.85)

    return b.build_keep_origin()


# ------------------------------------------------------------------ 3. ROTATING CROWN & DRILL DERRICK

def build_hw_crown(mats):
    b = HWBuilder("hw_crown", mats)
    # Heavy brass rotary gear collar
    b.cyl(0, 0, 0.0, 1.55, 0.36, mat="alloy_d", seg=16)
    b.cyl(0, 0, 0.36, 1.62, 0.22, mat="brass", seg=16)
    for i in range(12):
        a = i * math.pi * 2 / 12
        b.box(math.cos(a) * 1.64, math.sin(a) * 1.64, 0.34, 0.22, 0.22, 0.26, mat="yellow", rz=a)
    # Glowing cyan energy ring inside crown
    b.cyl(0, 0, 0.58, 1.15, 0.55, mat="cyan_glow", seg=16)
    # 4-leg tapered steel drill derrick cage
    for i in range(4):
        a = i * math.pi * 0.5 + math.pi * 0.25
        c, s = math.cos(a), math.sin(a)
        b.beam((c * 1.28, s * 1.28, 0.55), (c * 0.58, s * 0.58, 3.35), 0.18, mat="alloy")
        b.beam((c * 1.18, s * 1.18, 1.45), (c * 0.72, s * 0.72, 2.75), 0.14, mat="yellow")
    # Upper drill drive cap & finial spire
    b.cyl(0, 0, 1.95, 1.05, 0.18, mat="brass", seg=12)
    b.cyl(0, 0, 3.25, 0.78, 0.42, mat="alloy", seg=12)
    b.cyl(0, 0, 3.67, 0.56, 0.24, mat="yellow", seg=12)
    b.cyl(0, 0, 3.90, 0.16, 1.35, mat="brass", r_top=0.04, seg=8)
    b.hw_lantern(0, -1.12, 1.98, scale=0.8)
    b.hw_lantern(0,  1.12, 1.98, scale=0.8)
    return b.build_keep_origin()


# ------------------------------------------------------------------ 4. TWIN ARCHED TURBINE HOUSING (used x2)

def build_hw_turbine_housing(mats):
    """
    Monumental semi-circular ribbed black-alloy & hazard-yellow arched turbine housing.
    Note: HW_PLACE rotates turbine_housing by ry=PI/2 in Three.js, so building the arch
    opening along +/-X (extruded along Y) aligns the open wheel face cleanly toward +Z in game!
    """
    b = HWBuilder("hw_turbine_housing", mats)
    # Heavy stone & alloy base piers supporting the arch
    for sy in (-1, 1):
        b.box(0, sy * 2.20, 0.0, 2.45, 0.85, 1.35, mat="stone_d")
        b.box(0, sy * 2.20, 1.35, 2.55, 0.92, 0.18, mat="alloy")
        b.hw_lantern(-1.05, sy * 2.32, 1.54, scale=0.85)
        b.hw_lantern( 1.05, sy * 2.32, 1.54, scale=0.85)

    # Semi-circular ribbed dark-alloy vault arch (centered at z = 1.55, R = 2.25)
    n_arch = 14
    r_arch = 2.25
    cz = 1.55
    for i in range(n_arch):
        a = (i + 0.5) * math.pi / n_arch
        seg_l = r_arch * math.pi / n_arch + 0.08
        ay = math.cos(a) * r_arch
        az = cz + math.sin(a) * r_arch
        # Outer dark-alloy vault plate
        b.box(0, ay, az - 0.18, 2.30, seg_l, 0.36, mat="alloy", rx=a - math.pi * 0.5)
        # Bold hazard-yellow armored ribs on front, center, and back edges
        for rx_pos in (-1.02, 0.0, 1.02):
            b.box(rx_pos, math.cos(a) * (r_arch + 0.16), cz + math.sin(a) * (r_arch + 0.16) - 0.14,
                  0.26, seg_l * 0.92, 0.28, mat="yellow", rx=a - math.pi * 0.5)
        # Inner brass structural flange
        b.box(0, math.cos(a) * (r_arch - 0.16), cz + math.sin(a) * (r_arch - 0.16) - 0.08,
              2.15, seg_l * 0.85, 0.14, mat="brass", rx=a - math.pi * 0.5)

    # Top intake manifold collar where the Core's curved pipe connects
    b.cyl(0, 0, cz + r_arch + 0.05, 0.62, 0.52, mat="alloy_d", seg=12)
    b.cyl(0, 0, cz + r_arch + 0.45, 0.72, 0.16, mat="brass", seg=12)
    return b.build_keep_origin()


# ------------------------------------------------------------------ 5. SPOKED HYDRO-TURBINE WHEEL (used x2)

def build_hw_turbine_wheel(mats):
    """
    16-blade spoked hydro-turbine wheel with bright glowing electric-cyan dynamo hub.
    Spins around local Z in Three.js (wheel plane = XY in Three.js -> XZ in Blender!).
    """
    b = HWBuilder("hw_turbine_wheel", mats)
    # Center hub at origin (0,0,0) so rotation.z spins cleanly on axis!
    # Outer heavy iron rim (built in XZ plane, depth along Y)
    n_seg = 16
    r_rim = 1.85
    for i in range(n_seg):
        a = i * math.pi * 2 / n_seg
        seg_l = 2 * r_rim * math.sin(math.pi / n_seg) + 0.06
        b.box(math.cos(a) * r_rim, 0, math.sin(a) * r_rim - 0.12, seg_l, 0.55, 0.24, mat="alloy", ry=-a + math.pi * 0.5)
        b.box(math.cos(a) * (r_rim + 0.10), 0, math.sin(a) * (r_rim + 0.10) - 0.06, seg_l * 0.85, 0.42, 0.12, mat="yellow", ry=-a + math.pi * 0.5)
        # Radial turbine paddle blade from hub to rim
        rm = 1.15
        b.box(math.cos(a) * rm, 0, math.sin(a) * rm - 0.05, 1.35, 0.48, 0.10, mat="alloy_l", ry=-a)
        # Glowing cyan radial dynamo vane near the hub!
        rc = 0.68
        b.box(math.cos(a) * rc, 0, math.sin(a) * rc - 0.04, 0.55, 0.34, 0.09, mat="cyan_glow", ry=-a)

    # Central glowing cyan dynamo core + brass bearing hub (strictly centered at origin!)
    b.cyl_centered(0, 0, 0, 0.56, 0.64, mat="cyan_glow", seg=18, rx=math.pi * 0.5)
    b.cyl_centered(0, 0, 0, 0.36, 0.78, mat="brass", seg=16, rx=math.pi * 0.5)
    b.cyl_centered(0, 0, 0, 0.21, 0.88, mat="alloy_d", seg=14, rx=math.pi * 0.5)
    return b.build_keep_origin()


# ------------------------------------------------------------------ 6. PURIFICATION SILOS & STEAM GENERATORS

def build_hw_silos(mats):
    b = HWBuilder("hw_silos", mats)
    # Curved stone foundation pad
    b.box(0, 0, 0.0, 6.20, 2.65, 0.45, mat="stone_d")
    # 3 Tall riveted Purification Silos on left & center
    for sx, h, r in [(-2.05, 3.65, 0.78), (-0.45, 4.15, 0.86), (1.15, 3.55, 0.76)]:
        b.cyl(sx, 0.10, 0.45, r, h, mat="alloy", seg=14)
        b.dome(sx, 0.10, 0.45 + h, r, mat="alloy_l", seg=14, rings=5)
        b.cyl(sx, 0.10, 0.45 + h + r * 0.85, 0.22, 0.35, mat="brass", seg=8)
        for f in (0.18, 0.52, 0.85):
            b.cyl(sx, 0.10, 0.45 + h * f, r + 0.05, 0.10, mat="brass", seg=14)
        # Bright vertical glowing cyan sight-glass tube facing front (-Y)
        b.box(sx, 0.10 - r - 0.02, 0.95, 0.22, 0.12, h - 0.95, mat="cyan_glow")
        b.box(sx, 0.10 - r - 0.04, 0.95, 0.30, 0.06, 0.10, mat="brass")
        b.box(sx, 0.10 - r - 0.04, 0.45 + h - 0.15, 0.30, 0.06, 0.10, mat="brass")

    # Overhead brass transfer manifold linking all 3 silos
    b.tube_path([(-2.05, 0.10, 3.85), (-0.45, 0.10, 4.25), (1.15, 0.10, 3.75)], r=0.16, mat="brass", flange_mat="yellow", seg=8)

    # Domed Steam Generator boiler on right (+X) with glowing orange firebox & tall stack!
    b.cyl(2.45, 0.15, 0.45, 0.82, 2.35, mat="alloy_d", seg=14)
    b.dome(2.45, 0.15, 2.80, 0.82, mat="copper", seg=14, rings=5)
    b.box(2.45, -0.68, 0.65, 0.72, 0.14, 0.68, mat="fire_glow")
    b.cyl(2.45, 0.15, 3.55, 0.24, 1.95, mat="alloy", r_top=0.18, seg=10)
    b.cyl(2.45, 0.15, 4.65, 0.25, 0.16, mat="yellow", seg=10)
    b.hw_lantern(-1.25, -0.95, 0.50, scale=0.85)
    b.hw_lantern( 1.80, -0.95, 0.50, scale=0.85)
    return b.build_keep_origin()


# ------------------------------------------------------------------ 7. HYDRAULIC PUMP HOUSE

def build_hw_pump_house(mats):
    b = HWBuilder("hw_pump_house", mats)
    b.box(0, 0, 0.0, 2.85, 2.35, 0.42, mat="stone_d")
    b.box(-0.25, 0.10, 0.42, 2.05, 1.85, 1.85, mat="alloy")
    b.box(-0.25, 0.10, 2.25, 2.15, 1.95, 0.16, mat="yellow")
    # Domed hydraulic pressure accumulator vessel
    b.cyl(0.95, 0.10, 0.42, 0.62, 2.10, mat="alloy_l", seg=14)
    b.dome(0.95, 0.10, 2.52, 0.62, mat="brass", seg=14, rings=5)
    b.cyl(0.95, 0.10, 1.25, 0.66, 0.10, mat="brass", seg=14)
    # Glowing amber pressure gauge window + cyan sight bar
    b.box(-0.45, -0.85, 1.05, 0.75, 0.10, 0.65, mat="amber_glow")
    b.box(0.95, -0.54, 0.85, 0.18, 0.10, 1.25, mat="cyan_glow")
    # Curved distribution pipes dipping into the Reserve Pool
    b.tube_path([(-0.95, -0.45, 1.85), (-0.95, -1.35, 1.85), (-0.95, -1.55, 0.25)], r=0.18, mat="copper", flange_mat="brass", seg=8)
    b.tube_path([( 0.25, -0.45, 1.85), ( 0.25, -1.35, 1.85), ( 0.25, -1.55, 0.25)], r=0.18, mat="copper", flange_mat="brass", seg=8)
    b.hw_lantern(-1.15, -0.95, 0.45, scale=0.8)
    return b.build_keep_origin()


PARTS = {
    "base_ring":       build_hw_base_ring,
    "core":            build_hw_core,
    "crown":           build_hw_crown,
    "turbine_housing": build_hw_turbine_housing,
    "turbine_wheel":   build_hw_turbine_wheel,
    "silos":           build_hw_silos,
    "pump_house":      build_hw_pump_house,
}


def bake_hw_part(obj, glb_path, tex_size=1024, samples=12):
    """Smart-UV unwrap, Cycles-bake Diffuse+AO, Tangent Normal, and Emissive maps, and export GLB."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.012, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')

    img_col = bpy.data.images.new(f"{obj.name}_Color", width=tex_size, height=tex_size, alpha=False)
    img_col.colorspace_settings.name = 'sRGB'
    img_nrm = bpy.data.images.new(f"{obj.name}_Normal", width=tex_size, height=tex_size, alpha=False)
    img_nrm.colorspace_settings.name = 'Non-Color'
    img_emi = bpy.data.images.new(f"{obj.name}_Emissive", width=tex_size, height=tex_size, alpha=False)
    img_emi.colorspace_settings.name = 'sRGB'

    def set_target(img):
        for mat in obj.data.materials:
            if not mat:
                continue
            nt = mat.node_tree
            node = nt.nodes.get("__BAKE_TARGET__")
            if node is None:
                node = nt.nodes.new('ShaderNodeTexImage')
                node.name = "__BAKE_TARGET__"
            node.image = img
            for n in nt.nodes:
                n.select = False
            node.select = True
            nt.nodes.active = node

    scene.render.bake.margin = 8
    # 1) Diffuse color + baked AO
    set_target(img_col)
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True
    bpy.ops.object.bake(type='DIFFUSE')

    # 2) Tangent-space normal map
    set_target(img_nrm)
    scene.render.bake.normal_space = 'TANGENT'
    bpy.ops.object.bake(type='NORMAL')

    # 3) Emissive map (pure electric cyan shafts/cores + warm amber lanterns/fireboxes!)
    set_target(img_emi)
    bpy.ops.object.bake(type='EMIT')

    img_col.pack()
    img_nrm.pack()
    img_emi.pack()

    # Single unified baked material with BaseColor + Normal + Emissive
    baked = bpy.data.materials.new(name=f"M_{obj.name}_Hero")
    nt = baked.node_tree
    bsdf = _find_node(nt, 'BSDF_PRINCIPLED')
    out = _find_node(nt, 'OUTPUT_MATERIAL')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['Roughness'].default_value = 0.78
    bsdf.inputs['Emission Strength'].default_value = 1.0

    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = img_col
    nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])

    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img_nrm
    nrm = nt.nodes.new('ShaderNodeNormalMap'); nrm.inputs['Strength'].default_value = 0.90
    nt.links.new(tn.outputs['Color'], nrm.inputs['Color'])
    nt.links.new(nrm.outputs['Normal'], bsdf.inputs['Normal'])

    te = nt.nodes.new('ShaderNodeTexImage'); te.image = img_emi
    nt.links.new(te.outputs['Color'], bsdf.inputs['Emission Color'])

    obj.data.materials.clear()
    obj.data.materials.append(baked)

    os.makedirs(os.path.dirname(os.path.abspath(glb_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_tangents=False,
        export_materials='EXPORT',
        export_yup=True,
    )
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    dims = tuple(round(d, 3) for d in obj.dimensions)
    return {"name": obj.name, "tris": tris, "dims": dims, "glb": glb_path}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = []
    tex_size = 1024
    samples = 10
    out_dir = os.path.join(os.path.dirname(SCRIPT_DIR), "..", "public", "models", "heartwell")

    i = 0
    while i < len(argv):
        if argv[i] == "--size":
            tex_size = int(argv[i + 1]); i += 2
        elif argv[i] == "--samples":
            samples = int(argv[i + 1]); i += 2
        elif argv[i] == "--out":
            out_dir = argv[i + 1]; i += 2
        else:
            names.append(argv[i]); i += 1

    if not names or "all" in names:
        names = list(PARTS.keys())

    qa_dir = "/home/antigravity/blender-skills/skills/blender-asset-qa/scripts"
    qa_mod = None
    if os.path.isdir(qa_dir):
        sys.path.insert(0, qa_dir)
        try:
            import qa_check as qa_mod
        except Exception as e:
            print("WARN: qa_check import failed:", e)

    results = []
    for k in names:
        if k not in PARTS:
            raise SystemExit(f"Unknown Heartwell part '{k}'. Valid: {', '.join(PARTS)}")
        reset_scene()
        mats = create_hw_materials()
        obj = PARTS[k](mats)
        qa_ok = None
        if qa_mod is not None:
            try:
                qr = qa_mod.run(objects=[obj.name])
                qa_ok = qr.get("summary") or qr.get("ok")
            except Exception as e:
                qa_ok = f"qa_err: {e}"
        glb_path = os.path.abspath(os.path.join(out_dir, f"hw_{k}.raw.glb"))
        info = bake_hw_part(obj, glb_path, tex_size=tex_size, samples=samples)
        info["qa"] = qa_ok
        results.append(info)
        print("@@HW_BUILT@@", json.dumps(info), flush=True)

    print("@@HW_SUMMARY@@", json.dumps({"count": len(results), "parts": results}), flush=True)


if __name__ == "__main__":
    main()
