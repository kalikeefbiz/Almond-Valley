"""
Almond Valley — AA-Quality Frostpunk-Scale Mini-Ravine Hero Heartwell (Blender 5.3).
Monumental 24m x 24m (12x12 cell) carved canyon-ravine engineering wonder rising ~19.2m into the sky.
7 modular parts preserving independent animation & per-subsystem wear:
  1. hw_base_ring        — Carved terraced canyon mini-ravine, steel retaining buttresses, steam vents,
                           16 flood-lantern piers, 8 radial viaduct spokes, 4 cardinal gantry stairs,
                           oxblood/gold Almond Valley banners, glowing cyan deep-aquifer chasm ring
  2. hw_core             — Towering 11.6m Extraction Core, 4 yellow armored A-frame buttresses w/ trusses,
                           3 circular catwalk decks, prominent glowing electric-cyan vertical shaft,
                           concentric gold gear-and-water-drop crest, twin curved overhead intake mains
  3. hw_crown            — Sky-piercing 7.6m rotary drill derrick (reaches ~19.2m!), 16-tooth brass gear,
                           glowing cyan dynamo drum, cross-braced lattice tower & copper spire
  4. hw_turbine_housing  — Monumental semi-circular ribbed dark-alloy & hazard-yellow arched turbine vault (x2)
  5. hw_turbine_wheel    — Massive 16-blade spoked hydro-turbine wheel w/ centered glowing cyan dynamo hub (x2)
  6. hw_silos            — 3 towering riveted Purification Silos w/ cyan sight-glasses + 2 domed Steam Generators
  7. hw_pump_house       — Hydraulic Pump station w/ twin accumulator domes, brass manifold & gauge window

Bakes 4 true 1024x1024 PBR maps per part in Cycles:
  - BaseColor (weathered multi-layer PBR + Cycles AO)
  - Normal (high-frequency tangent-space rivets, panel seams, stratified canyon rock)
  - ORM / metallicRoughnessTexture (R = Parallax Height, G = Roughness, B = Metallic)
  - Emissive (electric cyan aquifer/dynamos/sight-glasses, warm amber lanterns, orange fireboxes)
Runs EL4CTEO/blender-skills qa_check.py on every part and exports clean single-mesh GLBs.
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
import numpy as np
from mathutils import Matrix, Vector, Euler
from arch_lib import reset_scene, srgb_to_linear, _find_node, ArchBuilder


# AA Weathered Industrial & Canyon Ravine Palette (tuned to Heartwell concept sheets 85E10B23 / 89A66C0D)
HW_PAL = {
    "alloy":      (0.28, 0.30, 0.34, 1.0),
    "alloy_d":    (0.17, 0.19, 0.22, 1.0),
    "alloy_l":    (0.44, 0.47, 0.52, 1.0),
    "yellow":     (0.95, 0.67, 0.12, 1.0),
    "yellow_d":   (0.74, 0.47, 0.08, 1.0),
    "brass":      (0.84, 0.62, 0.24, 1.0),
    "copper":     (0.76, 0.42, 0.22, 1.0),
    "stone":      (0.54, 0.49, 0.43, 1.0),
    "stone_d":    (0.36, 0.33, 0.29, 1.0),
    "ravine":     (0.46, 0.31, 0.22, 1.0),
    "ravine_d":   (0.28, 0.20, 0.16, 1.0),
    "oxblood":    (0.54, 0.10, 0.08, 1.0),
    "gold_crest": (0.98, 0.80, 0.26, 1.0),
    "cyan_glow":  (0.24, 0.94, 1.00, 1.0),
    "amber_glow": (1.00, 0.68, 0.18, 1.0),
    "fire_glow":  (1.00, 0.46, 0.10, 1.0),
}


def make_hw_material(
    name,
    base_srgb,
    kind="metal",
    metallic=0.82,
    roughness=0.36,
    ao_strength=0.52,
    bump_strength=0.65,
    emit_srgb=None,
    emit_strength=0.0,
):
    """
    AA Weathered PBR shader with spatial roughness breakup, multi-scale height relief
    (for both tangent normal map AND Three.js Parallax Occlusion Mapping), Cycles AO,
    and true Emission. Stores metadata on the material for fast ORM Height/Metallic packing.
    """
    mat = bpy.data.materials.new(name=name)
    mat["_hw_metallic"] = float(metallic)
    nt = mat.node_tree
    bsdf = _find_node(nt, 'BSDF_PRINCIPLED')
    out = _find_node(nt, 'OUTPUT_MATERIAL')
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    if out is None:
        out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    lin = srgb_to_linear(base_srgb)
    # Keep Metallic = 0.0 during Cycles DIFFUSE color bake so metals don't bake black!
    # Real metallic value is baked cleanly into the ORM Blue channel afterwards.
    bsdf.inputs['Metallic'].default_value = 0.0

    if emit_srgb is not None and emit_strength > 0:
        elin = srgb_to_linear(emit_srgb)
        bsdf.inputs['Base Color'].default_value = elin
        bsdf.inputs['Roughness'].default_value = 0.22
        bsdf.inputs['Emission Color'].default_value = elin
        bsdf.inputs['Emission Strength'].default_value = emit_strength
        return mat

    tex_coord = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    nt.links.new(tex_coord.outputs['Object'], mapping.inputs['Vector'])

    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 4.8
    noise.inputs['Detail'].default_value = 9.0
    noise.inputs['Roughness'].default_value = 0.72
    nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

    if kind == "ravine":
        # Stratified sedimentary canyon rock & basalt ledges (high parallax relief!)
        wave = nt.nodes.new('ShaderNodeTexWave')
        wave.wave_type = 'BANDS'
        wave.bands_direction = 'Z'
        wave.inputs['Scale'].default_value = 2.6
        wave.inputs['Distortion'].default_value = 4.5
        wave.inputs['Detail'].default_value = 6.0
        nt.links.new(mapping.outputs['Vector'], wave.inputs['Vector'])

        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs['Scale'].default_value = 3.2
        nt.links.new(mapping.outputs['Vector'], vor.inputs['Vector'])

        mix_h = nt.nodes.new('ShaderNodeMix')
        mix_h.data_type = 'FLOAT'
        mix_h.inputs['Factor'].default_value = 0.45
        nt.links.new(wave.outputs['Fac'], mix_h.inputs['A'])
        nt.links.new(vor.outputs['Distance'], mix_h.inputs['B'])
        height_out = mix_h.outputs['Result']

        mix_c = nt.nodes.new('ShaderNodeMix')
        mix_c.data_type = 'RGBA'
        mix_c.inputs['A'].default_value = (lin[0] * 0.58, lin[1] * 0.54, lin[2] * 0.50, 1.0)
        mix_c.inputs['B'].default_value = (min(1.0, lin[0] * 1.24), min(1.0, lin[1] * 1.18), min(1.0, lin[2] * 1.12), 1.0)
        nt.links.new(height_out, mix_c.inputs['Factor'])
        color_out = mix_c.outputs['Result']

    elif kind == "stone":
        # Heavy ashlar masonry courses with deep mortar joints & weathered pitting
        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.offset = 0.5
        brick.inputs['Scale'].default_value = 1.65
        brick.inputs['Mortar Size'].default_value = 0.032
        brick.inputs['Mortar Smooth'].default_value = 0.14
        brick.inputs['Brick Width'].default_value = 0.90
        brick.inputs['Row Height'].default_value = 0.40
        brick.inputs['Color1'].default_value = lin
        brick.inputs['Color2'].default_value = (lin[0] * 0.72, lin[1] * 0.69, lin[2] * 0.65, 1.0)
        brick.inputs['Mortar'].default_value = (lin[0] * 0.24, lin[1] * 0.22, lin[2] * 0.19, 1.0)
        nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])

        mix_s = nt.nodes.new('ShaderNodeMix')
        mix_s.data_type = 'RGBA'
        mix_s.blend_type = 'MULTIPLY'
        mix_s.inputs['Factor'].default_value = 0.30
        nt.links.new(brick.outputs['Color'], mix_s.inputs['A'])
        nt.links.new(noise.outputs['Fac'], mix_s.inputs['B'])
        color_out = mix_s.outputs['Result']

        mix_h = nt.nodes.new('ShaderNodeMix')
        mix_h.data_type = 'FLOAT'
        mix_h.inputs['Factor'].default_value = 0.25
        nt.links.new(brick.outputs['Fac'], mix_h.inputs['A'])
        nt.links.new(noise.outputs['Fac'], mix_h.inputs['B'])
        height_out = mix_h.outputs['Result']

    elif kind == "armor":
        # Industrial hazard-yellow / brass armor plates with panel seams & chipped oil-grime edges
        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.offset = 0.0
        brick.inputs['Scale'].default_value = 1.5
        brick.inputs['Mortar Size'].default_value = 0.022
        brick.inputs['Mortar Smooth'].default_value = 0.10
        brick.inputs['Brick Width'].default_value = 1.15
        brick.inputs['Row Height'].default_value = 0.72
        brick.inputs['Color1'].default_value = lin
        brick.inputs['Color2'].default_value = (min(1.0, lin[0] * 1.08), min(1.0, lin[1] * 1.06), min(1.0, lin[2] * 1.04), 1.0)
        brick.inputs['Mortar'].default_value = (lin[0] * 0.28, lin[1] * 0.26, lin[2] * 0.24, 1.0)
        nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])

        grime = srgb_to_linear((0.20, 0.16, 0.12, 1.0))
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.50
        ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
        ramp.color_ramp.elements[1].position = 0.80
        ramp.color_ramp.elements[1].color = (0.48, 0.48, 0.48, 1)
        nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])

        mix_c = nt.nodes.new('ShaderNodeMix')
        mix_c.data_type = 'RGBA'
        nt.links.new(brick.outputs['Color'], mix_c.inputs['A'])
        mix_c.inputs['B'].default_value = grime
        nt.links.new(ramp.outputs['Color'], mix_c.inputs['Factor'])
        color_out = mix_c.outputs['Result']
        height_out = brick.outputs['Fac']

    else:
        # Heavy riveted steel / brushed brass / copper hull plates with recessed seams & subtle patina
        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.offset = 0.0
        brick.inputs['Scale'].default_value = 1.85
        brick.inputs['Mortar Size'].default_value = 0.022
        brick.inputs['Mortar Smooth'].default_value = 0.08
        brick.inputs['Brick Width'].default_value = 1.05
        brick.inputs['Row Height'].default_value = 0.62
        brick.inputs['Color1'].default_value = lin
        brick.inputs['Color2'].default_value = (min(1.0, lin[0] * 1.18), min(1.0, lin[1] * 1.18), min(1.0, lin[2] * 1.20), 1.0)
        brick.inputs['Mortar'].default_value = (lin[0] * 0.28, lin[1] * 0.28, lin[2] * 0.30, 1.0)
        nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])

        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.inputs['Scale'].default_value = 14.0
        nt.links.new(mapping.outputs['Vector'], vor.inputs['Vector'])

        mix_m = nt.nodes.new('ShaderNodeMix')
        mix_m.data_type = 'RGBA'
        mix_m.blend_type = 'MULTIPLY'
        mix_m.inputs['Factor'].default_value = 0.28
        nt.links.new(brick.outputs['Color'], mix_m.inputs['A'])
        nt.links.new(noise.outputs['Fac'], mix_m.inputs['B'])
        color_out = mix_m.outputs['Result']

        mix_h = nt.nodes.new('ShaderNodeMix')
        mix_h.data_type = 'FLOAT'
        mix_h.inputs['Factor'].default_value = 0.22
        nt.links.new(brick.outputs['Fac'], mix_h.inputs['A'])
        nt.links.new(vor.outputs['Distance'], mix_h.inputs['B'])
        height_out = mix_h.outputs['Result']

    # Cycles AO for deep mechanical crevice grounding
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 8
    ao.inputs['Distance'].default_value = 1.65
    ao.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)

    mix_ao = nt.nodes.new('ShaderNodeMix')
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs['Factor'].default_value = ao_strength
    nt.links.new(color_out, mix_ao.inputs['A'])
    nt.links.new(ao.outputs['AO'], mix_ao.inputs['B'])
    nt.links.new(mix_ao.outputs['Result'], bsdf.inputs['Base Color'])

    # Spatially varying roughness (oily smudges, matte crevices, gleaming exposed metal edges)
    rmap = nt.nodes.new('ShaderNodeMapRange')
    rmap.inputs['From Min'].default_value = 0.25
    rmap.inputs['From Max'].default_value = 0.78
    rmap.inputs['To Min'].default_value = max(0.14, roughness - 0.14)
    rmap.inputs['To Max'].default_value = min(0.96, roughness + 0.16)
    nt.links.new(noise.outputs['Fac'], rmap.inputs['Value'])
    nt.links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    # Store height output node name so bake_hw_part can pack Height into ORM.R cleanly
    h_out_node = nt.nodes.new('ShaderNodeMath')
    h_out_node.name = "HW_HEIGHT_TAP"
    h_out_node.operation = 'MULTIPLY'
    h_out_node.inputs[1].default_value = 1.0
    nt.links.new(height_out, h_out_node.inputs[0])

    if bump_strength > 0:
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = bump_strength
        bump.inputs['Distance'].default_value = 0.08
        nt.links.new(height_out, bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    return mat


def create_hw_materials():
    return {
        "alloy":      make_hw_material("HW_Alloy",     HW_PAL["alloy"],      "metal",  0.86, 0.36, 0.54, 0.72),
        "alloy_d":    make_hw_material("HW_AlloyD",    HW_PAL["alloy_d"],    "metal",  0.82, 0.42, 0.56, 0.68),
        "alloy_l":    make_hw_material("HW_AlloyL",    HW_PAL["alloy_l"],    "metal",  0.90, 0.30, 0.48, 0.70),
        "yellow":     make_hw_material("HW_Yellow",    HW_PAL["yellow"],     "armor",  0.30, 0.42, 0.46, 0.55),
        "yellow_d":   make_hw_material("HW_YellowD",   HW_PAL["yellow_d"],   "armor",  0.34, 0.48, 0.50, 0.55),
        "brass":      make_hw_material("HW_Brass",     HW_PAL["brass"],      "metal",  0.94, 0.26, 0.42, 0.50),
        "copper":     make_hw_material("HW_Copper",    HW_PAL["copper"],     "metal",  0.92, 0.28, 0.44, 0.50),
        "stone":      make_hw_material("HW_Stone",     HW_PAL["stone"],      "stone",  0.00, 0.86, 0.58, 0.82),
        "stone_d":    make_hw_material("HW_StoneD",    HW_PAL["stone_d"],    "stone",  0.00, 0.88, 0.60, 0.82),
        "ravine":     make_hw_material("HW_Ravine",    HW_PAL["ravine"],     "ravine", 0.00, 0.90, 0.62, 0.90),
        "ravine_d":   make_hw_material("HW_RavineD",   HW_PAL["ravine_d"],   "ravine", 0.00, 0.92, 0.64, 0.90),
        "oxblood":    make_hw_material("HW_Oxblood",   HW_PAL["oxblood"],    "armor",  0.06, 0.72, 0.45, 0.30),
        "gold_crest": make_hw_material("HW_GoldCrest", HW_PAL["gold_crest"], "metal",  0.96, 0.22, 0.32, 0.40),
        "cyan_glow":  make_hw_material("HW_CyanGlow",  HW_PAL["cyan_glow"],  "metal",  0.00, 0.20, 0.0,  0.0, HW_PAL["cyan_glow"],  1.45),
        "amber_glow": make_hw_material("HW_AmberGlow", HW_PAL["amber_glow"], "metal",  0.00, 0.22, 0.0,  0.0, HW_PAL["amber_glow"], 1.35),
        "fire_glow":  make_hw_material("HW_FireGlow",  HW_PAL["fire_glow"],  "metal",  0.00, 0.22, 0.0,  0.0, HW_PAL["fire_glow"],  1.45),
    }


class HWBuilder(ArchBuilder):
    """Extends ArchBuilder with curved pipes, centered cylinders, emblems, lanterns, and non-recentering export."""

    def tube_path(self, pts, r, mat="alloy", flange_mat="brass", seg=12):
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
                sret = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=6, radius=r * 1.15)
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
        bx, by = pt(0, -0.04)
        self.cyl_centered(bx, by, cz, r * 1.06, 0.10, mat="alloy_d", seg=20, rx=math.pi * 0.5, rz=rot_z)
        gx, gy = pt(0, -0.09)
        self.cyl_centered(gx, gy, cz, r * 0.84, 0.09, mat="gold_crest", seg=20, rx=math.pi * 0.5, rz=rot_z)
        for i in range(10):
            a = i * math.pi * 2 / 10
            tx, ty = pt(math.cos(a) * r * 0.90, -0.09)
            self.box(tx, ty, cz + math.sin(a) * r * 0.90 - r * 0.11, r * 0.23, 0.09, r * 0.22, mat="gold_crest", rz=rot_z)
        ix, iy = pt(0, -0.125)
        self.cyl_centered(ix, iy, cz, r * 0.56, 0.06, mat="alloy_d", seg=18, rx=math.pi * 0.5, rz=rot_z)
        dx, dy = pt(0, -0.15)
        self.cyl_centered(dx, dy, cz - r * 0.14, r * 0.25, 0.07, mat="gold_crest", seg=14, rx=math.pi * 0.5, rz=rot_z)
        self.cyl(dx, dy, cz - r * 0.14, r * 0.22, r * 0.44, mat="gold_crest", r_top=0.02, seg=10)

    def hw_lantern(self, cx, cy, z0, scale=1.0):
        """Warm amber industrial pier lantern with dark-alloy base & brass hood."""
        s = scale
        self.box(cx, cy, z0, 0.34 * s, 0.34 * s, 0.18 * s, mat="alloy")
        self.box(cx, cy, z0 + 0.18 * s, 0.24 * s, 0.24 * s, 0.34 * s, mat="amber_glow")
        self.box(cx, cy, z0 + 0.52 * s, 0.38 * s, 0.38 * s, 0.10 * s, mat="brass")

    def build_keep_origin(self):
        """Finalize bmesh keeping exact local origin for modular Heartwell assembly & pivots."""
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


# ------------------------------------------------------------------ 1. BASE RING (Carved Mini-Ravine & Citadel)

def build_hw_base_ring(mats):
    b = HWBuilder("hw_base_ring", mats)

    # Deep dark basalt ravine floor (above y=0 ground plane -> zero z-fighting!)
    b.cyl(0, 0, 0.02, 11.45, 0.24, mat="ravine_d", seg=32)
    # Glowing electric-cyan deep-aquifer chasm floor ring beneath the central Extraction Core!
    b.cyl(0, 0, 0.24, 4.35, 0.14, mat="cyan_glow", seg=24)

    # CARVED TERRACED CANYON-ROCK MINI-RAVINE EMBANKMENT (3 stepped stratified rock rings rising to z=2.45m!)
    n_seg = 16
    for tier, r_t, w_t, h_t, m_t in [
        (0, 11.45, 1.15, 0.95, "ravine"),
        (1, 10.95, 1.05, 1.75, "ravine_d"),
        (2, 10.55, 0.85, 2.38, "stone"),
    ]:
        for i in range(n_seg):
            a = (i + 0.5) * math.pi * 2 / n_seg
            seg_w = 2 * r_t * math.sin(math.pi / n_seg) + 0.22
            # Subtle organic stagger on outer rock tiers so it reads like carved canyon stone
            jitter = (0.14 if (i % 2 == 0) else -0.10) if tier < 2 else 0.0
            b.box(math.cos(a) * (r_t + jitter), math.sin(a) * (r_t + jitter), 0.0,
                  seg_w, w_t, h_t + jitter * 0.6, mat=m_t, rz=a + math.pi * 0.5)

    # UPPER CIRCULAR CITADEL PROMENADE & BRASS RAILINGS (R = 10.45m, z = 2.38..2.60m)
    r_out = 10.45
    for i in range(n_seg):
        a = (i + 0.5) * math.pi * 2 / n_seg
        seg_w = 2 * r_out * math.sin(math.pi / n_seg) + 0.18
        b.box(math.cos(a) * r_out, math.sin(a) * r_out, 2.38, seg_w, 1.25, 0.20, mat="stone_d", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * (r_out + 0.52), math.sin(a) * (r_out + 0.52), 3.10, seg_w, 0.09, 0.09, mat="brass", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * (r_out - 0.52), math.sin(a) * (r_out - 0.52), 3.05, seg_w, 0.08, 0.08, mat="alloy_l", rz=a + math.pi * 0.5)

        # Heavy riveted steel-and-stone buttress pier + towering warm amber flood-lantern at every vertex
        ap = i * math.pi * 2 / n_seg
        px, py = math.cos(ap) * (r_out + 0.42), math.sin(ap) * (r_out + 0.42)
        b.box(px, py, 0.0, 1.05, 1.35, 2.75, mat="stone_d", rz=ap + math.pi * 0.5)
        b.box(px, py, 2.75, 0.90, 1.05, 0.22, mat="yellow_d", rz=ap + math.pi * 0.5)
        # Riveted alloy steel anchor brace pinning the ravine embankment
        b.beam((math.cos(ap) * (r_out + 1.25), math.sin(ap) * (r_out + 1.25), 0.15),
               (math.cos(ap) * (r_out + 0.55), math.sin(ap) * (r_out + 0.55), 2.55), 0.28, mat="alloy")
        b.hw_lantern(math.cos(ap) * (r_out + 0.35), math.sin(ap) * (r_out + 0.35), 2.98, scale=1.25)

        # Industrial steam-vent exhaust grates on alternating outer ravine bays
        if i % 2 == 1:
            vx, vy = math.cos(a) * (r_out + 1.05), math.sin(a) * (r_out + 1.05)
            b.box(vx, vy, 0.95, 1.10, 0.65, 0.72, mat="alloy_d", rz=a + math.pi * 0.5)
            b.box(vx, vy, 1.67, 0.95, 0.50, 0.10, mat="brass", rz=a + math.pi * 0.5)

    # INNER EXTRACTION MOAT WALL & CATWALK (R = 4.55m, z = 0.24..2.52m)
    r_in = 4.55
    for i in range(16):
        a = (i + 0.5) * math.pi * 2 / 16
        sw = 2 * r_in * math.sin(math.pi / 16) + 0.12
        b.box(math.cos(a) * r_in, math.sin(a) * r_in, 0.24, sw, 0.65, 2.15, mat="stone_d", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * r_in, math.sin(a) * r_in, 2.39, sw + 0.06, 0.85, 0.16, mat="alloy_l", rz=a + math.pi * 0.5)
        b.box(math.cos(a) * (r_in - 0.30), math.sin(a) * (r_in - 0.30), 3.00, sw, 0.08, 0.08, mat="brass", rz=a + math.pi * 0.5)

    # 8 MASSIVE RADIAL STEEL-AND-STONE VIADUCT SPOKES dividing the Reserve Pools (skip turbine bays at 0 & pi)
    spoke_angles = [math.radians(a) for a in (30, 62, 118, 150, 210, 245, 295, 330)]
    for a in spoke_angles:
        rm = (r_in + r_out - 0.5) * 0.5
        slen = (r_out - r_in - 0.4)
        b.box(math.cos(a) * rm, math.sin(a) * rm, 0.24, slen, 0.72, 1.95, mat="stone", rz=a)
        b.box(math.cos(a) * rm, math.sin(a) * rm, 2.19, slen, 0.86, 0.18, mat="alloy", rz=a)
        # Yellow safety curb stripes along spoke walkway
        b.box(math.cos(a) * rm, math.sin(a) * rm, 2.37, slen * 0.92, 0.22, 0.06, mat="yellow_d", rz=a)
        # Inner lantern post on spoke junction
        b.hw_lantern(math.cos(a) * (r_in + 0.25), math.sin(a) * (r_in + 0.25), 2.55, scale=1.05)

    # GRAND FRONT MONUMENTAL STAIRS (-Y in Blender = +Z front in Three.js)
    for step in range(6):
        b.box(0, -(r_out + 0.65 + step * 0.34), 0.0, 3.60 - step * 0.14, 0.40, 2.38 - step * 0.38, mat="stone")
    # Flanking heavy alloy stair balustrades & oxblood-and-gold Almond Valley banners!
    for ox in (-2.05, 2.05):
        b.box(ox, -(r_out + 1.45), 0.0, 0.42, 2.10, 1.65, mat="alloy_d")
        b.hw_lantern(ox, -(r_out + 2.35), 1.65, scale=1.15)
    for ox in (-2.75, 2.75):
        b.box(ox, -(r_out + 0.85), 2.42, 1.40, 0.12, 0.14, mat="brass")
        b.box(ox, -(r_out + 0.88), 0.55, 1.22, 0.07, 1.88, mat="oxblood")
        b.gear_emblem(ox, -(r_out + 0.92), 1.55, 0.42, face="-Y")

    # 3 SECONDARY CARDINAL INDUSTRIAL GANTRY RAMPS (+X, -X, +Y)
    for ba in (0.0, math.pi, math.pi * 0.5):
        c, s = math.cos(ba), math.sin(ba)
        for step in range(5):
            dist = r_out + 0.68 + step * 0.34
            b.box(c * dist, s * dist, 0.0, 2.45, 0.40, 2.30 - step * 0.44, mat="stone_d", rz=ba + math.pi * 0.5)

    return b.build_keep_origin()


# ------------------------------------------------------------------ 2. TOWERING EXTRACTION CORE (H = 11.6m)

def build_hw_core(mats):
    b = HWBuilder("hw_core", mats)

    # Massive octagonal bolted-iron & concrete chasm plinth rising out of the cyan aquifer
    b.cyl(0, 0, 0.0, 3.85, 2.15, mat="alloy_d", seg=8)
    b.cyl(0, 0, 2.15, 3.62, 0.32, mat="brass", seg=8)

    # Towering tapered riveted-alloy extraction column (H = 11.6m!)
    b.cyl(0, 0, 2.40, 2.95, 5.40, mat="alloy", r_top=2.55, seg=8)
    b.cyl(0, 0, 7.80, 2.55, 3.80, mat="alloy_l", r_top=2.05, seg=8)

    # 3 Stacked Circular Steel-Grate Maintenance Catwalk Galleries with brass rails & work lamps
    for z, r in [(4.75, 3.35), (7.65, 3.05), (10.55, 2.45)]:
        b.cyl(0, 0, z, r, 0.22, mat="alloy_d", seg=16)
        b.cyl(0, 0, z + 0.22, r + 0.06, 0.11, mat="brass", seg=16)
        for a_deg in range(0, 360, 60):
            a = math.radians(a_deg)
            b.hw_lantern(math.cos(a) * (r - 0.12), math.sin(a) * (r - 0.12), z + 0.33, scale=0.95)

    # ICONIC GLOWING ELECTRIC-CYAN VERTICAL EXTRACTION SHAFT (front -Y & back +Y, gleaming from chasm to emblem!)
    for sy in (-1, 1):
        b.cyl(0, sy * 2.58, 0.25, 0.68, 6.85, mat="cyan_glow", seg=16)
        # Ribbed dark-alloy containment rings & brass induction coils around the cyan shaft
        for rz in (1.10, 2.05, 3.00, 3.95, 4.90, 5.85, 6.75):
            b.cyl(0, sy * 2.58, rz, 0.80, 0.18, mat="alloy_d", seg=16)
            b.cyl(0, sy * 2.58, rz + 0.18, 0.74, 0.08, mat="brass", seg=16)
        # Glowing cyan splash collar at the aquifer water base
        b.cyl(0, sy * 2.58, 0.12, 1.15, 0.36, mat="cyan_glow", seg=16)

    # 4 MONUMENTAL BOLTED HAZARD-YELLOW ARMORED A-FRAME BUTTRESSES + HYDRAULIC PISTONS
    for a_deg in (38, 142, 218, 322):
        a = math.radians(a_deg)
        c, s = math.cos(a), math.sin(a)
        # Outer hazard-yellow armored leg climbing 9.4m!
        b.beam((c * 3.70, s * 3.70, 0.60), (c * 2.48, s * 2.48, 9.20), 0.76, mat="yellow")
        # Inner dark-alloy structural spine
        b.beam((c * 3.22, s * 3.22, 0.60), (c * 2.15, s * 2.15, 9.20), 0.54, mat="alloy_d")
        # Exposed copper hydraulic piston ram running beside the buttress
        b.beam((c * 3.92, s * 3.92, 1.10), (c * 2.95, s * 2.95, 6.80), 0.24, mat="copper")
        # Heavy bolted knee & shoulder armor plates
        b.box(c * 3.35, s * 3.35, 1.85, 0.96, 0.96, 1.25, mat="yellow_d", rz=a)
        b.box(c * 2.88, s * 2.88, 5.20, 0.92, 0.92, 1.15, mat="yellow", rz=a)
        b.box(c * 2.58, s * 2.58, 8.20, 0.88, 0.88, 1.20, mat="yellow", rz=a)

    # MONUMENTAL FRONT SHIELD PLAQUE + CONCENTRIC GOLD GEAR-AND-WATER-DROP CREST (-Y front!)
    b.box(0, -2.65, 7.05, 3.05, 0.58, 3.20, mat="alloy_d")
    b.box(0, -2.62, 6.95, 3.30, 0.48, 0.24, mat="yellow")
    b.box(0, -2.62, 10.18, 3.30, 0.48, 0.26, mat="yellow")
    b.gear_emblem(0, -2.96, 8.82, 1.05, face="-Y")
    # Glowing golden industrial HEARTWELL fascia bar beneath crest
    b.box(0, -2.98, 7.35, 2.25, 0.12, 0.38, mat="amber_glow")

    # TWIN MASSIVE CURVED OVERHEAD RIVETED INTAKE MAINS (Core -> West & East Turbine Vaults at X = +/-7.8m!)
    for sx in (-1, 1):
        b.tube_path([
            (sx * 2.15, 0.0, 7.20),
            (sx * 4.45, 0.0, 7.20),
            (sx * 6.40, 0.0, 6.60),
            (sx * 7.65, 0.0, 5.45),
        ], r=0.62, mat="alloy_l", flange_mat="brass", seg=12)
        # Secondary lower copper hydraulic return pipe
        b.tube_path([
            (sx * 2.55, -0.85, 3.85),
            (sx * 5.05, -0.85, 3.85),
            (sx * 6.95, -0.55, 2.95),
        ], r=0.30, mat="copper", flange_mat="brass", seg=10)

    return b.build_keep_origin()


# ------------------------------------------------------------------ 3. SKY-PIERCING ROTARY CROWN & DRILL DERRICK (H = 7.6m)

def build_hw_crown(mats):
    b = HWBuilder("hw_crown", mats)
    # Heavy 16-tooth brass rotary gear collar
    b.cyl(0, 0, 0.0, 2.25, 0.48, mat="alloy_d", seg=18)
    b.cyl(0, 0, 0.48, 2.38, 0.30, mat="brass", seg=18)
    for i in range(16):
        a = i * math.pi * 2 / 16
        b.box(math.cos(a) * 2.42, math.sin(a) * 2.42, 0.46, 0.28, 0.28, 0.34, mat="yellow", rz=a)
    # Tall glowing electric-cyan dynamo energy drum
    b.cyl(0, 0, 0.78, 1.72, 1.05, mat="cyan_glow", seg=18)
    # 4-leg cross-braced steel oil-derrick lattice tower
    for i in range(4):
        a = i * math.pi * 0.5 + math.pi * 0.25
        a2 = (i + 1) * math.pi * 0.5 + math.pi * 0.25
        c, s = math.cos(a), math.sin(a)
        c2, s2 = math.cos(a2), math.sin(a2)
        b.beam((c * 1.92, s * 1.92, 0.80), (c * 0.85, s * 0.85, 5.45), 0.26, mat="alloy")
        b.beam((c * 1.78, s * 1.78, 2.10), (c * 1.05, s * 1.05, 4.45), 0.18, mat="yellow")
        # Diagonal lattice X-braces between legs
        b.beam((c * 1.65, s * 1.65, 1.85), (c2 * 1.25, s2 * 1.25, 3.65), 0.11, mat="alloy_l")
        b.beam((c2 * 1.65, s2 * 1.65, 1.85), (c * 1.25, s * 1.25, 3.65), 0.11, mat="alloy_l")
    # Mid pressure collar, upper drive cap, dual warm beacons & copper finial spire
    b.cyl(0, 0, 3.25, 1.48, 0.24, mat="brass", seg=14)
    b.cyl(0, 0, 5.25, 1.12, 0.58, mat="alloy", seg=14)
    b.cyl(0, 0, 5.83, 0.82, 0.34, mat="yellow", seg=14)
    b.cyl(0, 0, 6.17, 0.24, 1.65, mat="copper", r_top=0.05, seg=10)
    b.hw_lantern(0, -1.62, 3.32, scale=1.15)
    b.hw_lantern(0,  1.62, 3.32, scale=1.15)
    return b.build_keep_origin()


# ------------------------------------------------------------------ 4. MONUMENTAL ARCHED TURBINE HOUSING (used x2)

def build_hw_turbine_housing(mats):
    """
    Monumental semi-circular ribbed black-alloy & hazard-yellow arched turbine vault.
    HW_PLACE rotates by ry = PI/2 so the open wheel face points directly toward +Z (front camera).
    """
    b = HWBuilder("hw_turbine_housing", mats)
    # Heavy terraced stone-and-steel ravine piers supporting the arch
    for sy in (-1, 1):
        b.box(0, sy * 3.25, 0.0, 3.45, 1.25, 2.20, mat="stone_d")
        b.box(0, sy * 3.25, 2.20, 3.60, 1.38, 0.26, mat="alloy")
        # Glowing furnace heat vent grate on outer pier face
        b.box(0, sy * 3.90, 0.85, 1.45, 0.16, 0.65, mat="fire_glow")
        b.hw_lantern(-1.45, sy * 3.45, 2.48, scale=1.10)
        b.hw_lantern( 1.45, sy * 3.45, 2.48, scale=1.10)

    # Semi-circular ribbed dark-alloy vault arch (centered at z = 2.45, R = 3.30)
    n_arch = 16
    r_arch = 3.30
    cz = 2.45
    for i in range(n_arch):
        a = (i + 0.5) * math.pi / n_arch
        seg_l = r_arch * math.pi / n_arch + 0.10
        ay = math.cos(a) * r_arch
        az = cz + math.sin(a) * r_arch
        # Outer dark-alloy riveted vault shell
        b.box(0, ay, az - 0.24, 3.35, seg_l, 0.48, mat="alloy", rx=a - math.pi * 0.5)
        # Bold hazard-yellow armored ribs on front, center, and rear edges
        for rx_pos in (-1.48, 0.0, 1.48):
            b.box(rx_pos, math.cos(a) * (r_arch + 0.22), cz + math.sin(a) * (r_arch + 0.22) - 0.18,
                  0.36, seg_l * 0.92, 0.36, mat="yellow", rx=a - math.pi * 0.5)
        # Inner brass structural flange
        b.box(0, math.cos(a) * (r_arch - 0.22), cz + math.sin(a) * (r_arch - 0.22) - 0.10,
              3.10, seg_l * 0.86, 0.18, mat="brass", rx=a - math.pi * 0.5)

    # Top intake manifold collar where the Core's curved overhead main connects
    b.cyl(0, 0, cz + r_arch + 0.06, 0.90, 0.72, mat="alloy_d", seg=14)
    b.cyl(0, 0, cz + r_arch + 0.62, 1.05, 0.22, mat="brass", seg=14)
    return b.build_keep_origin()


# ------------------------------------------------------------------ 5. MASSIVE SPOKED HYDRO-TURBINE WHEEL (used x2)

def build_hw_turbine_wheel(mats):
    """
    Massive 16-blade spoked hydro-turbine wheel with centered glowing electric-cyan dynamo hub.
    Spins cleanly around local Z in Three.js (wheel plane = XZ in Blender).
    """
    b = HWBuilder("hw_turbine_wheel", mats)
    n_seg = 16
    r_rim = 2.75
    for i in range(n_seg):
        a = i * math.pi * 2 / n_seg
        seg_l = 2 * r_rim * math.sin(math.pi / n_seg) + 0.09
        b.box(math.cos(a) * r_rim, 0, math.sin(a) * r_rim - 0.16, seg_l, 0.80, 0.34, mat="alloy", ry=-a + math.pi * 0.5)
        b.box(math.cos(a) * (r_rim + 0.14), 0, math.sin(a) * (r_rim + 0.14) - 0.08, seg_l * 0.86, 0.62, 0.16, mat="yellow", ry=-a + math.pi * 0.5)
        # Radial turbine paddle blade from hub to rim
        rm = 1.72
        b.box(math.cos(a) * rm, 0, math.sin(a) * rm - 0.07, 1.98, 0.70, 0.14, mat="alloy_l", ry=-a)
        # Glowing cyan radial dynamo vane near the hub
        rc = 1.00
        b.box(math.cos(a) * rc, 0, math.sin(a) * rc - 0.05, 0.82, 0.48, 0.12, mat="cyan_glow", ry=-a)

    # Strictly centered glowing cyan dynamo core + brass bearing hub!
    b.cyl_centered(0, 0, 0, 0.82, 0.92, mat="cyan_glow", seg=20, rx=math.pi * 0.5)
    b.cyl_centered(0, 0, 0, 0.52, 1.12, mat="brass", seg=16, rx=math.pi * 0.5)
    b.cyl_centered(0, 0, 0, 0.30, 1.26, mat="alloy_d", seg=14, rx=math.pi * 0.5)
    return b.build_keep_origin()


# ------------------------------------------------------------------ 6. PURIFICATION SILOS & TWIN STEAM GENERATORS

def build_hw_silos(mats):
    b = HWBuilder("hw_silos", mats)
    # Curved ravine terrace stone foundation
    b.box(0, 0, 0.0, 9.20, 3.85, 0.72, mat="stone_d")
    # 3 Towering riveted Purification Silos (left & center)
    for sx, h, r in [(-3.05, 5.45, 1.14), (-0.65, 6.25, 1.26), (1.70, 5.35, 1.12)]:
        b.cyl(sx, 0.12, 0.72, r, h, mat="alloy", seg=16)
        b.dome(sx, 0.12, 0.72 + h, r, mat="alloy_l", seg=16, rings=6)
        b.cyl(sx, 0.12, 0.72 + h + r * 0.86, 0.32, 0.52, mat="brass", seg=10)
        for f in (0.18, 0.52, 0.85):
            b.cyl(sx, 0.12, 0.72 + h * f, r + 0.07, 0.14, mat="brass", seg=16)
        # Bright vertical glowing cyan sight-glass tube facing front (-Y)
        b.box(sx, 0.12 - r - 0.04, 1.45, 0.32, 0.18, h - 1.35, mat="cyan_glow")
        b.box(sx, 0.12 - r - 0.06, 1.45, 0.44, 0.09, 0.14, mat="brass")
        b.box(sx, 0.12 - r - 0.06, 0.72 + h - 0.22, 0.44, 0.09, 0.14, mat="brass")

    # Overhead brass transfer manifold linking all 3 silos
    b.tube_path([(-3.05, 0.12, 5.80), (-0.65, 0.12, 6.40), (1.70, 0.12, 5.70)], r=0.24, mat="brass", flange_mat="yellow", seg=10)

    # Twin domed Steam Generator Boilers on right (+X) with glowing orange fireboxes & tall exhaust stacks!
    for bx, br, bh in [(3.55, 1.05, 2.75), (3.55, 0.78, 2.25)]:
        by = 0.25 if br > 0.9 else -1.10
        b.cyl(bx, by, 0.72, br, bh, mat="alloy_d", seg=14)
        b.dome(bx, by, 0.72 + bh, br, mat="copper", seg=14, rings=5)
        b.cyl(bx, by, 0.72 + bh * 0.55, br + 0.06, 0.14, mat="brass", seg=14)
        b.box(bx, by - br - 0.03, 1.12, br * 0.95, 0.18, 0.95, mat="fire_glow")
        b.cyl(bx, by + br * 0.35, 0.72 + bh + 0.25, 0.28, 3.20, mat="alloy", seg=10)
        b.cyl(bx, by + br * 0.35, 0.72 + bh + 3.10, 0.36, 0.24, mat="yellow", seg=10)

    return b.build_keep_origin()


# ------------------------------------------------------------------ 7. HYDRAULIC PUMP HOUSE

def build_hw_pump_house(mats):
    b = HWBuilder("hw_pump_house", mats)
    b.box(0, 0, 0.0, 4.10, 3.55, 0.65, mat="stone_d")
    # Main riveted pump hall
    b.box(-0.35, 0.0, 0.65, 2.55, 2.45, 2.35, mat="alloy")
    b.box(-0.35, 0.0, 3.00, 2.75, 2.65, 0.32, mat="yellow")
    # Twin domed hydraulic accumulator vessels
    b.cyl(1.30, -0.35, 0.65, 0.88, 2.55, mat="alloy_l", seg=14)
    b.dome(1.30, -0.35, 3.20, 0.88, mat="brass", seg=14, rings=5)
    b.cyl(1.30,  0.95, 0.65, 0.62, 2.05, mat="alloy", seg=12)
    b.dome(1.30,  0.95, 2.70, 0.62, mat="copper", seg=12, rings=5)
    # Glowing cyan sight-glass & warm pressure gauge window
    b.box(1.30, -1.26, 1.15, 0.24, 0.14, 1.75, mat="cyan_glow")
    b.box(-0.35, -1.26, 1.60, 0.95, 0.14, 0.78, mat="amber_glow")
    # Heavy copper & brass manifold pipe array
    b.tube_path([(-1.45, -0.75, 1.40), (-1.45, -1.70, 1.40), (0.65, -1.70, 1.40), (1.30, -1.15, 1.40)], r=0.24, mat="copper", flange_mat="brass", seg=10)
    b.tube_path([(-0.90, 0.0, 3.30), (-0.90, 0.0, 4.25), (1.30, -0.35, 4.15)], r=0.22, mat="brass", flange_mat="yellow", seg=10)
    b.hw_lantern(-1.45, -1.15, 3.32, scale=1.0)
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


# ------------------------------------------------------------------ 4-MAP AA PBR + PARALLAX BAKING

def _add_bake_target(obj, img):
    for mat in obj.data.materials:
        if mat and mat.use_nodes:
            nt = mat.node_tree
            node = nt.nodes.new('ShaderNodeTexImage')
            node.image = img
            nt.nodes.active = node


def _remove_bake_targets(obj, img):
    for mat in obj.data.materials:
        if mat and mat.use_nodes:
            nt = mat.node_tree
            for n in list(nt.nodes):
                if n.type == 'TEX_IMAGE' and n.image == img:
                    nt.nodes.remove(n)


def bake_hw_part(obj, glb_path, tex_size=1024, samples=8):
    """Bake 1024x1024 BaseColor+AO, Tangent Normal, ORM (R=Parallax Height, G=Roughness, B=Metallic), and Emissive."""
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.015)
    bpy.ops.object.mode_set(mode='OBJECT')

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = False
    scene.render.bake.margin = 10
    scene.render.bake.use_clear = True

    # 1. BaseColor + AO (diffuse color pass, samples = 8)
    scene.cycles.samples = samples
    color_img = bpy.data.images.new(f"{obj.name}_Color", width=tex_size, height=tex_size, alpha=False)
    color_img.colorspace_settings.name = 'sRGB'
    _add_bake_target(obj, color_img)
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True
    bpy.ops.object.bake(type='DIFFUSE')
    _remove_bake_targets(obj, color_img)

    # 2. Tangent Normal (deterministic -> 2 samples is crisp & fast!)
    scene.cycles.samples = 2
    norm_img = bpy.data.images.new(f"{obj.name}_Normal", width=tex_size, height=tex_size, alpha=False)
    norm_img.colorspace_settings.name = 'Non-Color'
    _add_bake_target(obj, norm_img)
    scene.render.bake.normal_space = 'TANGENT'
    bpy.ops.object.bake(type='NORMAL')
    _remove_bake_targets(obj, norm_img)

    # 3. True Emissive pass (cyan energy, amber lanterns, orange fireboxes)
    emit_img = bpy.data.images.new(f"{obj.name}_Emissive", width=tex_size, height=tex_size, alpha=False)
    emit_img.colorspace_settings.name = 'sRGB'
    _add_bake_target(obj, emit_img)
    bpy.ops.object.bake(type='EMIT')
    _remove_bake_targets(obj, emit_img)

    # 4. Roughness pass
    rough_img = bpy.data.images.new(f"{obj.name}_Rough", width=tex_size, height=tex_size, alpha=False)
    rough_img.colorspace_settings.name = 'Non-Color'
    _add_bake_target(obj, rough_img)
    bpy.ops.object.bake(type='ROUGHNESS')
    _remove_bake_targets(obj, rough_img)

    # 5. Height (R) + Metallic (B) pass via Emission override
    for mat in obj.data.materials:
        if not (mat and mat.use_nodes):
            continue
        nt = mat.node_tree
        bsdf = _find_node(nt, 'BSDF_PRINCIPLED')
        if not bsdf:
            continue
        mval = float(mat.get("_hw_metallic", 0.0))
        comb = nt.nodes.new('ShaderNodeCombineColor')
        comb.inputs['Green'].default_value = 0.0
        comb.inputs['Blue'].default_value = mval
        htap = nt.nodes.get("HW_HEIGHT_TAP")
        if htap:
            nt.links.new(htap.outputs['Value'], comb.inputs['Red'])
        else:
            comb.inputs['Red'].default_value = 0.5
        nt.links.new(comb.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 1.0

    hm_img = bpy.data.images.new(f"{obj.name}_HM", width=tex_size, height=tex_size, alpha=False)
    hm_img.colorspace_settings.name = 'Non-Color'
    _add_bake_target(obj, hm_img)
    bpy.ops.object.bake(type='EMIT')
    _remove_bake_targets(obj, hm_img)

    # Pack ORM (R = Height for Parallax, G = Roughness, B = Metallic) in NumPy
    n_px = tex_size * tex_size
    r_arr = np.empty(n_px * 4, dtype=np.float32)
    hm_arr = np.empty(n_px * 4, dtype=np.float32)
    rough_img.pixels.foreach_get(r_arr)
    hm_img.pixels.foreach_get(hm_arr)
    r_arr = r_arr.reshape((n_px, 4))
    hm_arr = hm_arr.reshape((n_px, 4))

    orm_arr = np.ones((n_px, 4), dtype=np.float32)
    orm_arr[:, 0] = np.clip(hm_arr[:, 0], 0.0, 1.0)     # R = Parallax Height
    orm_arr[:, 1] = np.clip(r_arr[:, 0], 0.08, 1.0)     # G = Roughness
    orm_arr[:, 2] = np.clip(hm_arr[:, 2], 0.0, 1.0)     # B = Metallic

    orm_img = bpy.data.images.new(f"{obj.name}_ORM", width=tex_size, height=tex_size, alpha=False)
    orm_img.colorspace_settings.name = 'Non-Color'
    orm_img.pixels.foreach_set(orm_arr.ravel())
    orm_img.pack()
    color_img.pack()
    norm_img.pack()
    emit_img.pack()

    # Build final single-material PBR graph (glTF 2.0 standard metallicRoughnessTexture + normal + emissive)
    final_mat = bpy.data.materials.new(name=f"M_{obj.name}_AA")
    fnt = final_mat.node_tree
    fbsdf = _find_node(fnt, 'BSDF_PRINCIPLED')
    fout = _find_node(fnt, 'OUTPUT_MATERIAL')
    if fbsdf is None:
        fbsdf = fnt.nodes.new('ShaderNodeBsdfPrincipled')
    if fout is None:
        fout = fnt.nodes.new('ShaderNodeOutputMaterial')
    fnt.links.new(fbsdf.outputs['BSDF'], fout.inputs['Surface'])

    t_col = fnt.nodes.new('ShaderNodeTexImage')
    t_col.image = color_img
    fnt.links.new(t_col.outputs['Color'], fbsdf.inputs['Base Color'])

    t_orm = fnt.nodes.new('ShaderNodeTexImage')
    t_orm.image = orm_img
    sep = fnt.nodes.new('ShaderNodeSeparateColor')
    fnt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
    fnt.links.new(sep.outputs['Green'], fbsdf.inputs['Roughness'])
    fnt.links.new(sep.outputs['Blue'], fbsdf.inputs['Metallic'])

    t_norm = fnt.nodes.new('ShaderNodeTexImage')
    t_norm.image = norm_img
    nmap = fnt.nodes.new('ShaderNodeNormalMap')
    nmap.inputs['Strength'].default_value = 1.0
    fnt.links.new(t_norm.outputs['Color'], nmap.inputs['Color'])
    fnt.links.new(nmap.outputs['Normal'], fbsdf.inputs['Normal'])

    t_emit = fnt.nodes.new('ShaderNodeTexImage')
    t_emit.image = emit_img
    fnt.links.new(t_emit.outputs['Color'], fbsdf.inputs['Emission Color'])
    fbsdf.inputs['Emission Strength'].default_value = 1.0

    obj.data.materials.clear()
    obj.data.materials.append(final_mat)
    for poly in obj.data.polygons:
        poly.material_index = 0

    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_yup=True,
    )

    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    dims = tuple(round(d, 3) for d in obj.dimensions)
    return {"name": obj.name, "tris": tris, "dims": dims, "glb": glb_path}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = []
    tex_size = 1024
    samples = 8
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
