"""
Almond Valley — Blender 5.3 Procedural Architectural Kit & PBR Baker.
Follows EL4CTEO/blender-skills (Blender 5.3) & Hood Hero's code-built architecture approach.

Builds clean, low-poly, game-ready buildings with real 3D architectural depth,
procedural PBR materials with crevice Ambient Occlusion baked into albedo,
tangent-space normal maps, and single-mesh/single-material GLB export for mobile Three.js.
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

# Almond Valley palette (linear-friendly sRGB tuples matching docs/ART_DIRECTION.md)
PAL = {
    "stone":      (0.56, 0.51, 0.45, 1.0),
    "stone_d":    (0.38, 0.34, 0.30, 1.0),
    "timber":     (0.50, 0.31, 0.18, 1.0),
    "timber_d":   (0.26, 0.16, 0.10, 1.0),
    "plank":      (0.62, 0.42, 0.24, 1.0),
    "plaster":    (0.72, 0.60, 0.46, 1.0),
    "roof_rust":  (0.46, 0.24, 0.16, 1.0),
    "roof_dark":  (0.30, 0.20, 0.16, 1.0),
    "roof_tin":   (0.50, 0.48, 0.46, 1.0),
    "alloy":      (0.18, 0.19, 0.21, 1.0),
    "alloy_l":    (0.30, 0.32, 0.35, 1.0),
    "brass":      (0.76, 0.56, 0.20, 1.0),
    "hazard":     (0.86, 0.60, 0.10, 1.0),
    "oxblood":    (0.46, 0.11, 0.08, 1.0),
    "canvas":     (0.80, 0.72, 0.56, 1.0),
    "canvas_red": (0.64, 0.18, 0.14, 1.0),
    "window":     (1.00, 0.74, 0.28, 1.0),  # triggers joinAtmosphere night glow
    "aether":     (0.28, 0.88, 1.00, 1.0),
    "white":      (0.88, 0.85, 0.78, 1.0),
    "red_cross":  (0.76, 0.14, 0.12, 1.0),
    "foliage":    (0.34, 0.44, 0.18, 1.0),
    "dirt":       (0.48, 0.34, 0.23, 1.0),
}


def srgb_to_linear(c):
    def conv(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (conv(c[0]), conv(c[1]), conv(c[2]), c[3] if len(c) > 3 else 1.0)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    return scene


def _find_node(nt, ntype):
    for n in nt.nodes:
        if n.type == ntype:
            return n
    return None


def make_proc_material(name, base_srgb, kind="plain", ao_strength=0.58, bump_strength=0.35, unlit_glow=False):
    """Create a procedural Blender 5.3 material with AO baked into Base Color and procedural Bump."""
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
    bsdf.inputs['Roughness'].default_value = 0.85 if kind not in ("brass", "alloy", "alloy_l") else 0.45
    bsdf.inputs['Metallic'].default_value = 0.0  # keep diffuse bake non-black (metallic=1 makes diffuse pass black in Cycles!)

    if unlit_glow:
        bsdf.inputs['Base Color'].default_value = lin
        return mat

    tex_coord = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    nt.links.new(tex_coord.outputs['Object'], mapping.inputs['Vector'])

    # Procedural pattern per material kind
    color_out = None
    height_out = None

    if kind == "wood":
        # Elongated wood grain + plank seams
        m_grain = nt.nodes.new('ShaderNodeMapping')
        m_grain.inputs['Scale'].default_value = (1.5, 1.5, 6.0)
        nt.links.new(mapping.outputs['Vector'], m_grain.inputs['Vector'])
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 6.0
        noise.inputs['Detail'].default_value = 6.0
        noise.inputs['Roughness'].default_value = 0.65
        nt.links.new(m_grain.outputs['Vector'], noise.inputs['Vector'])

        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.offset = 0.5
        brick.inputs['Scale'].default_value = 3.2
        brick.inputs['Mortar Size'].default_value = 0.018
        brick.inputs['Mortar Smooth'].default_value = 0.1
        brick.inputs['Brick Width'].default_value = 1.6
        brick.inputs['Row Height'].default_value = 0.28
        brick.inputs['Color1'].default_value = lin
        brick.inputs['Color2'].default_value = (lin[0] * 0.78, lin[1] * 0.76, lin[2] * 0.72, 1.0)
        brick.inputs['Mortar'].default_value = (lin[0] * 0.32, lin[1] * 0.28, lin[2] * 0.24, 1.0)
        nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])

        mix_g = nt.nodes.new('ShaderNodeMix')
        mix_g.data_type = 'RGBA'
        mix_g.blend_type = 'MULTIPLY'
        mix_g.inputs['Factor'].default_value = 0.28
        nt.links.new(brick.outputs['Color'], mix_g.inputs['A'])
        nt.links.new(noise.outputs['Fac'], mix_g.inputs['B'])
        color_out = mix_g.outputs['Result']
        height_out = brick.outputs['Fac']

    elif kind == "stone":
        brick = nt.nodes.new('ShaderNodeTexBrick')
        brick.offset = 0.5
        brick.inputs['Scale'].default_value = 2.6
        brick.inputs['Mortar Size'].default_value = 0.032
        brick.inputs['Mortar Smooth'].default_value = 0.15
        brick.inputs['Brick Width'].default_value = 0.75
        brick.inputs['Row Height'].default_value = 0.35
        brick.inputs['Color1'].default_value = lin
        brick.inputs['Color2'].default_value = (lin[0] * 0.74, lin[1] * 0.72, lin[2] * 0.68, 1.0)
        brick.inputs['Mortar'].default_value = (lin[0] * 0.35, lin[1] * 0.32, lin[2] * 0.28, 1.0)
        nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])

        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 9.0
        noise.inputs['Detail'].default_value = 6.0
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

        mix_s = nt.nodes.new('ShaderNodeMix')
        mix_s.data_type = 'RGBA'
        mix_s.blend_type = 'MULTIPLY'
        mix_s.inputs['Factor'].default_value = 0.25
        nt.links.new(brick.outputs['Color'], mix_s.inputs['A'])
        nt.links.new(noise.outputs['Fac'], mix_s.inputs['B'])
        color_out = mix_s.outputs['Result']
        height_out = brick.outputs['Fac']

    elif kind == "corrugated":
        wave = nt.nodes.new('ShaderNodeTexWave')
        wave.wave_type = 'BANDS'
        wave.bands_direction = 'X'
        wave.inputs['Scale'].default_value = 7.5
        wave.inputs['Distortion'].default_value = 0.2
        nt.links.new(mapping.outputs['Vector'], wave.inputs['Vector'])

        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 3.5
        noise.inputs['Detail'].default_value = 5.0
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

        rust_col = srgb_to_linear((0.52, 0.22, 0.11, 1.0))
        mix_r = nt.nodes.new('ShaderNodeMix')
        mix_r.data_type = 'RGBA'
        mix_r.inputs['A'].default_value = lin
        mix_r.inputs['B'].default_value = rust_col
        nt.links.new(noise.outputs['Fac'], mix_r.inputs['Factor'])

        mix_w = nt.nodes.new('ShaderNodeMix')
        mix_w.data_type = 'RGBA'
        mix_w.blend_type = 'MULTIPLY'
        mix_w.inputs['Factor'].default_value = 0.22
        nt.links.new(mix_r.outputs['Result'], mix_w.inputs['A'])
        nt.links.new(wave.outputs['Fac'], mix_w.inputs['B'])
        color_out = mix_w.outputs['Result']
        height_out = wave.outputs['Fac']

    elif kind == "metal":
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 5.5
        noise.inputs['Detail'].default_value = 6.0
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

        mix_m = nt.nodes.new('ShaderNodeMix')
        mix_m.data_type = 'RGBA'
        mix_m.inputs['A'].default_value = (lin[0] * 0.82, lin[1] * 0.82, lin[2] * 0.85, 1.0)
        mix_m.inputs['B'].default_value = (min(1.0, lin[0] * 1.18), min(1.0, lin[1] * 1.18), min(1.0, lin[2] * 1.18), 1.0)
        nt.links.new(noise.outputs['Fac'], mix_m.inputs['Factor'])
        color_out = mix_m.outputs['Result']
        height_out = noise.outputs['Fac']

    else:  # cloth, plaster, plain
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 6.5
        noise.inputs['Detail'].default_value = 4.0
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])

        mix_p = nt.nodes.new('ShaderNodeMix')
        mix_p.data_type = 'RGBA'
        mix_p.inputs['A'].default_value = (lin[0] * 0.86, lin[1] * 0.85, lin[2] * 0.83, 1.0)
        mix_p.inputs['B'].default_value = (min(1.0, lin[0] * 1.10), min(1.0, lin[1] * 1.10), min(1.0, lin[2] * 1.10), 1.0)
        nt.links.new(noise.outputs['Fac'], mix_p.inputs['Factor'])
        color_out = mix_p.outputs['Result']
        height_out = noise.outputs['Fac']

    # Subtle ground-up grime + crevice Ambient Occlusion baked right into albedo
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 8
    ao.inputs['Distance'].default_value = 0.85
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
        bump.inputs['Distance'].default_value = 0.04
        nt.links.new(height_out, bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    return mat


def create_material_library():
    """Return dict of shared procedural materials for Almond Valley architecture."""
    return {
        "stone":      make_proc_material("M_Stone",      PAL["stone"],      "stone",      0.62, 0.55),
        "stone_d":    make_proc_material("M_StoneD",     PAL["stone_d"],    "stone",      0.65, 0.55),
        "timber":     make_proc_material("M_Timber",     PAL["timber"],     "wood",       0.55, 0.42),
        "timber_d":   make_proc_material("M_TimberD",    PAL["timber_d"],   "wood",       0.55, 0.35),
        "plank":      make_proc_material("M_Plank",      PAL["plank"],      "wood",       0.52, 0.38),
        "plaster":    make_proc_material("M_Plaster",    PAL["plaster"],    "plain",      0.55, 0.25),
        "roof_rust":  make_proc_material("M_RoofRust",   PAL["roof_rust"],  "corrugated", 0.50, 0.65),
        "roof_dark":  make_proc_material("M_RoofDark",   PAL["roof_dark"],  "corrugated", 0.50, 0.60),
        "roof_tin":   make_proc_material("M_RoofTin",    PAL["roof_tin"],   "corrugated", 0.50, 0.60),
        "alloy":      make_proc_material("M_Alloy",      PAL["alloy"],      "metal",      0.55, 0.30),
        "alloy_l":    make_proc_material("M_AlloyL",     PAL["alloy_l"],    "metal",      0.52, 0.30),
        "brass":      make_proc_material("M_Brass",      PAL["brass"],      "metal",      0.40, 0.22),
        "hazard":     make_proc_material("M_Hazard",     PAL["hazard"],     "metal",      0.42, 0.22),
        "oxblood":    make_proc_material("M_Oxblood",    PAL["oxblood"],    "plain",      0.45, 0.20),
        "canvas":     make_proc_material("M_Canvas",     PAL["canvas"],     "plain",      0.48, 0.22),
        "canvas_red": make_proc_material("M_CanvasRed",  PAL["canvas_red"], "plain",      0.48, 0.22),
        "window":     make_proc_material("M_Window",     PAL["window"],     "plain",      0.0,  0.0, unlit_glow=True),
        "aether":     make_proc_material("M_Aether",     PAL["aether"],     "plain",      0.0,  0.0, unlit_glow=True),
        "white":      make_proc_material("M_White",      PAL["white"],      "plain",      0.40, 0.15),
        "red_cross":  make_proc_material("M_RedCross",   PAL["red_cross"],  "plain",      0.30, 0.10),
        "foliage":    make_proc_material("M_Foliage",    PAL["foliage"],    "plain",      0.48, 0.45),
        "water":      make_proc_material("M_Water",      (0.16, 0.58, 0.72, 1.0), "plain", 0.20, 0.15),
        "dirt":       make_proc_material("M_Dirt",       PAL["dirt"],       "plain",      0.55, 0.35),
    }


class ArchBuilder:
    """
    Blender bmesh architectural builder.
    Uses Blender Z-up coordinates internally (X = right, Y = back/-front, Z = up).
    In Almond Valley Three.js (+Z is front), glTF exporter maps Blender (-Y -> +Z, Z -> +Y),
    so building the FRONT facade facing -Y in Blender makes it face +Z in Three.js!
    """

    def __init__(self, name, mats):
        self.name = name
        self.mats = mats
        self.mat_list = list(mats.keys())
        self.mat_idx = {k: i for i, k in enumerate(self.mat_list)}
        self.bm = bmesh.new()

    def _assign_mat(self, faces, mat_key):
        idx = self.mat_idx[mat_key]
        for f in faces:
            f.material_index = idx

    def box(self, cx, cy, z0, sx, sy, sz, mat="timber", rx=0.0, ry=0.0, rz=0.0, bevel=0.0):
        """Add an axis-aligned (or rotated) box with bottom at z0 (when unrotated)."""
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret['verts']
        m = Matrix.Translation((cx, cy, z0 + sz * 0.5))
        if rx or ry or rz:
            m = m @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()
        m = m @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.transform(self.bm, matrix=m, verts=verts)
        faces = list({f for v in verts for f in v.link_faces})
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            b_ret = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
            faces.extend(b_ret.get('faces', []))
        self._assign_mat(faces, mat)
        return faces

    def cyl(self, cx, cy, z0, r_bot, h, mat="alloy", r_top=None, seg=12, rx=0.0, ry=0.0, rz=0.0):
        """Add a cylinder with bottom at z0 (when vertical)."""
        if r_top is None:
            r_top = r_bot
        ret = bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=seg,
            radius1=r_bot, radius2=r_top, depth=h
        )
        verts = ret['verts']
        m = Matrix.Translation((cx, cy, z0 + h * 0.5))
        if rx or ry or rz:
            m = m @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(self.bm, matrix=m, verts=verts)
        faces = list({f for v in verts for f in v.link_faces})
        self._assign_mat(faces, mat)
        return faces

    def dome(self, cx, cy, z0, r, mat="alloy", seg=12, rings=6):
        """Add a hemisphere dome sitting at z0."""
        ret = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings * 2, radius=r)
        verts = ret['verts']
        # Flatten bottom half to z=0
        for v in verts:
            if v.co.z < 0:
                v.co.z = 0
        bmesh.ops.transform(self.bm, matrix=Matrix.Translation((cx, cy, z0)), verts=verts)
        faces = list({f for v in verts for f in v.link_faces})
        self._assign_mat(faces, mat)
        return faces

    def beam(self, p1, p2, thick, mat="timber_d"):
        """Add a rectangular strut connecting 3D points p1 -> p2."""
        v1, v2 = Vector(p1), Vector(p2)
        d = v2 - v1
        length = d.length
        if length < 1e-4:
            return
        mid = (v1 + v2) * 0.5
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret['verts']
        m = Matrix.Translation(mid) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((thick, thick, length, 1.0))
        bmesh.ops.transform(self.bm, matrix=m, verts=verts)
        faces = list({f for v in verts for f in v.link_faces})
        self._assign_mat(faces, mat)

    def gable_roof(self, cx, cy, z0, w, d, h, roof_mat="roof_rust", gable_mat="timber", trim_mat="timber_d", overhang=0.28, ridge_y=False):
        """
        True architectural gable roof: solid gable end triangles + thick overhanging sloped roof slabs
        + ridge cap + fascia beams. Ridge runs along X by default (or Y if ridge_y=True).
        """
        along = d if ridge_y else w
        across = w if ridge_y else d
        ha = along * 0.5
        hc = across * 0.5

        # Solid triangular gable prism (slightly inset from overhang)
        def to_world(lx, ly, lz):
            if ridge_y:
                return Vector((cx + ly, cy + lx, z0 + lz))
            return Vector((cx + lx, cy + ly, z0 + lz))

        v_l0 = self.bm.verts.new(to_world(-ha, -hc, 0))
        v_l1 = self.bm.verts.new(to_world(-ha,  hc, 0))
        v_lt = self.bm.verts.new(to_world(-ha,   0, h))
        v_r0 = self.bm.verts.new(to_world( ha, -hc, 0))
        v_r1 = self.bm.verts.new(to_world( ha,  hc, 0))
        v_rt = self.bm.verts.new(to_world( ha,   0, h))

        gfaces = [
            self.bm.faces.new((v_l0, v_l1, v_lt)),
            self.bm.faces.new((v_r1, v_r0, v_rt)),
            self.bm.faces.new((v_l0, v_r0, v_r1, v_l1)),
            self.bm.faces.new((v_l0, v_lt, v_rt, v_r0)),
            self.bm.faces.new((v_l1, v_r1, v_rt, v_lt)),
        ]
        self._assign_mat(gfaces, gable_mat)

        # Two thick sloped roof panels with generous overhang
        slope_len = math.hypot(hc + overhang, h + overhang * (h / max(0.01, hc)))
        angle = math.atan2(h, hc)
        panel_thick = 0.09
        panel_len = along + overhang * 2.0

        for side in (-1, 1):
            mid_across = side * (hc + overhang - 0.02) * 0.5
            mid_z = z0 + h * 0.5 + 0.04 - (overhang * 0.5) * (h / max(0.01, hc))
            if ridge_y:
                self.box(cx + mid_across, cy, mid_z - panel_thick * 0.5, slope_len, panel_len, panel_thick,
                         mat=roof_mat, ry=side * angle)
            else:
                self.box(cx, cy + mid_across, mid_z - panel_thick * 0.5, panel_len, slope_len, panel_thick,
                         mat=roof_mat, rx=-side * angle)

        # Ridge cap
        if ridge_y:
            self.box(cx, cy, z0 + h + 0.01, 0.20, panel_len + 0.04, 0.11, mat=trim_mat)
        else:
            self.box(cx, cy, z0 + h + 0.01, panel_len + 0.04, 0.20, 0.11, mat=trim_mat)

    def shed_roof(self, cx, cy, z0, w, d, h_drop, mat="roof_tin", trim_mat="timber_d", overhang=0.22):
        """Sloped mono-pitch roof (higher at back +Y, sloping down toward front -Y)."""
        slope_len = math.hypot(d + overhang * 2, h_drop)
        angle = math.atan2(h_drop, d + overhang * 2)
        self.box(cx, cy, z0 + h_drop * 0.5, w + overhang * 2, slope_len, 0.09, mat=mat, rx=angle)
        self.box(cx, cy - d * 0.5 - overhang + 0.05, z0 - 0.06, w + overhang * 2, 0.08, 0.12, mat=trim_mat)

    def window(self, cx, cy, cz, w=0.52, h=0.58, face="-Y", shutters=None):
        """Framed glowing window with sill, lintel, mullions, and optional shutters."""
        # face in ("-Y", "+Y", "-X", "+X")
        rot_z = {"-Y": 0.0, "+Y": math.pi, "+X": math.pi * 0.5, "-X": -math.pi * 0.5}[face]
        c, s = math.cos(rot_z), math.sin(rot_z)

        def pt(lx, ly):
            return cx + lx * c - ly * s, cy + lx * s + ly * c

        # Glass pane
        gx, gy = pt(0, -0.02)
        self.box(gx, gy, cz - h * 0.5, w, 0.05, h, mat="window", rz=rot_z)
        # Mullions (cross)
        mx, my = pt(0, -0.045)
        self.box(mx, my, cz - h * 0.5, 0.045, 0.04, h, mat="timber_d", rz=rot_z)
        self.box(mx, my, cz - 0.02, w, 0.04, 0.045, mat="timber_d", rz=rot_z)
        # Side jambs
        for sx in (-1, 1):
            jx, jy = pt(sx * (w * 0.5 + 0.04), -0.04)
            self.box(jx, jy, cz - h * 0.5 - 0.04, 0.08, 0.08, h + 0.08, mat="timber_d", rz=rot_z)
        # Lintel & projecting sill
        lx, ly = pt(0, -0.05)
        self.box(lx, ly, cz + h * 0.5, w + 0.18, 0.10, 0.08, mat="timber_d", rz=rot_z)
        sx2, sy2 = pt(0, -0.07)
        self.box(sx2, sy2, cz - h * 0.5 - 0.08, w + 0.22, 0.14, 0.07, mat="stone", rz=rot_z)
        if shutters:
            for side in (-1, 1):
                shx, shy = pt(side * (w * 0.5 + 0.18), -0.04)
                self.box(shx, shy, cz - h * 0.5, 0.22, 0.04, h, mat=shutters, rz=rot_z)

    def door(self, cx, cy, z0, w=0.62, h=1.18, face="-Y", steps=True):
        """Recessed timber door with frame, brass knob, and stone threshold step."""
        rot_z = {"-Y": 0.0, "+Y": math.pi, "+X": math.pi * 0.5, "-X": -math.pi * 0.5}[face]
        c, s = math.cos(rot_z), math.sin(rot_z)

        def pt(lx, ly):
            return cx + lx * c - ly * s, cy + lx * s + ly * c

        dx, dy = pt(0, -0.02)
        self.box(dx, dy, z0, w, 0.07, h, mat="timber_d", rz=rot_z)
        for sx in (-1, 1):
            jx, jy = pt(sx * (w * 0.5 + 0.045), -0.04)
            self.box(jx, jy, z0, 0.09, 0.10, h + 0.05, mat="timber_d", rz=rot_z)
        lx, ly = pt(0, -0.05)
        self.box(lx, ly, z0 + h, w + 0.20, 0.12, 0.10, mat="timber_d", rz=rot_z)
        kx, ky = pt(w * 0.32, -0.065)
        self.box(kx, ky, z0 + h * 0.48, 0.07, 0.06, 0.07, mat="brass", rz=rot_z)
        if steps:
            stx, sty = pt(0, -0.22)
            self.box(stx, sty, 0.0, w + 0.36, 0.42, max(0.14, z0 * 0.7), mat="stone_d", rz=rot_z)

    def chimney(self, cx, cy, z0, h, w=0.46, mat="stone_d"):
        """Tapered stone chimney with corbeled crown."""
        self.box(cx, cy, z0, w, w, h, mat=mat)
        self.box(cx, cy, z0 + h - 0.14, w + 0.12, w + 0.12, 0.14, mat="stone")
        self.box(cx, cy, z0 + h, w * 0.72, w * 0.72, 0.10, mat="alloy")

    def stack(self, cx, cy, z0, h, r=0.22):
        """Industrial black-alloy smokestack with brass & hazard-yellow bands."""
        self.cyl(cx, cy, z0, r, h, mat="alloy", r_top=r * 0.80, seg=10)
        self.cyl(cx, cy, z0 + h * 0.42, r * 0.98, 0.14, mat="hazard", seg=10)
        self.cyl(cx, cy, z0 + h - 0.28, r * 0.92, 0.14, mat="brass", seg=10)
        self.cyl(cx, cy, z0 + h - 0.04, r * 0.94, 0.10, mat="alloy", seg=10)

    def banner(self, cx, cy, z_top, w=0.48, h=0.95, face="-Y"):
        """Oxblood hanging banner with gold trim bar and gold water-drop/gear emblem."""
        rot_z = {"-Y": 0.0, "+Y": math.pi, "+X": math.pi * 0.5, "-X": -math.pi * 0.5}[face]
        c, s = math.cos(rot_z), math.sin(rot_z)

        def pt(lx, ly):
            return cx + lx * c - ly * s, cy + lx * s + ly * c

        bx, by = pt(0, -0.04)
        self.box(bx, by, z_top - 0.05, w + 0.14, 0.06, 0.06, mat="brass", rz=rot_z)
        self.box(bx, by, z_top - h, w, 0.04, h - 0.04, mat="oxblood", rz=rot_z)
        # Gold emblem medallion in center
        ex, ey = pt(0, -0.065)
        self.cyl(ex, ey, z_top - h * 0.55, w * 0.28, 0.03, mat="brass", seg=10, rx=math.pi * 0.5, rz=rot_z)

    def lantern(self, cx, cy, z):
        """Hanging frontier lantern with warm glowing core."""
        self.box(cx, cy, z + 0.14, 0.18, 0.18, 0.05, mat="alloy")
        self.box(cx, cy, z, 0.12, 0.12, 0.14, mat="window")
        self.box(cx, cy, z - 0.04, 0.16, 0.16, 0.04, mat="alloy")

    def crates(self, cx, cy, z0=0.0, count=3):
        """Cluster of strapped timber supply crates."""
        offs = [(0.0, 0.0, 0.0, 0.44, 0.12), (0.48, 0.08, 0.0, 0.42, -0.25), (0.20, 0.04, 0.44, 0.36, 0.38)]
        for i in range(min(count, len(offs))):
            ox, oy, oz, s, rz = offs[i]
            self.box(cx + ox, cy + oy, z0 + oz, s, s, s, mat="plank" if i % 2 == 0 else "timber", rz=rz)
            self.box(cx + ox, cy + oy, z0 + oz + s * 0.42, s + 0.03, s + 0.03, 0.06, mat="timber_d", rz=rz)

    def barrel(self, cx, cy, z0=0.0, r=0.20, h=0.56):
        self.cyl(cx, cy, z0, r, h, mat="timber", seg=9)
        self.cyl(cx, cy, z0 + h * 0.20, r * 1.05, 0.05, mat="alloy", seg=9)
        self.cyl(cx, cy, z0 + h * 0.76, r * 1.05, 0.05, mat="alloy", seg=9)

    def porch(self, cx, cy, z0, w, d, roof_z, rail=True, canopy_mat="roof_rust"):
        """Front timber porch with deck, posts, optional railing, steps, and sloped porch roof."""
        # Deck
        self.box(cx, cy, 0.0, w, d, z0, mat="stone_d")
        self.box(cx, cy, z0, w + 0.08, d + 0.08, 0.08, mat="plank")
        # Front steps
        self.box(cx, cy - d * 0.5 - 0.18, 0.0, min(1.1, w * 0.42), 0.36, z0 * 0.55, mat="timber")
        # Posts
        n_posts = max(2, int(round(w / 1.5)) + 1)
        for i in range(n_posts):
            px = cx - w * 0.5 + 0.10 + i * (w - 0.20) / (n_posts - 1)
            self.box(px, cy - d * 0.5 + 0.10, z0 + 0.08, 0.11, 0.11, roof_z - z0 - 0.08, mat="timber_d")
        # Railing (leaving center opening for steps)
        if rail and w >= 1.8:
            side_w = (w - 1.15) * 0.5
            for s in (-1, 1):
                rx = cx + s * (w * 0.5 - side_w * 0.5)
                self.box(rx, cy - d * 0.5 + 0.10, z0 + 0.55, side_w, 0.07, 0.07, mat="timber_d")
                self.box(rx, cy - d * 0.5 + 0.10, z0 + 0.28, side_w, 0.05, 0.05, mat="timber")
        # Sloped porch roof
        self.shed_roof(cx, cy, roof_z - 0.16, w + 0.16, d + 0.16, 0.26, mat=canopy_mat, overhang=0.14)

    def aether_tank(self, cx, cy, z0, r=0.38, h=1.35):
        """Glowing cyan aether condenser cylinder with brass bands and cap."""
        self.cyl(cx, cy, z0, r * 1.12, 0.14, mat="alloy", seg=12)
        self.cyl(cx, cy, z0 + 0.14, r * 0.88, h - 0.28, mat="aether", seg=12)
        for f in (0.28, 0.55, 0.82):
            self.cyl(cx, cy, z0 + h * f, r * 1.02, 0.08, mat="brass", seg=12)
        for i in range(4):
            a = i * math.pi * 0.5 + math.pi * 0.25
            self.box(cx + math.cos(a) * r * 0.96, cy + math.sin(a) * r * 0.96, z0 + 0.14, 0.06, 0.06, h - 0.28, mat="alloy")
        self.dome(cx, cy, z0 + h - 0.14, r * 1.05, mat="alloy", seg=12, rings=4)
        self.cyl(cx, cy, z0 + h + r * 0.85, r * 0.25, 0.18, mat="brass", seg=8)

    def build_object(self):
        """Finalize bmesh into a clean Blender mesh object grounded at z=0, centered X/Y."""
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        for k in self.mat_list:
            obj.data.materials.append(self.mats[k])

        # Center X/Y and ground min Z = 0
        xs = [v.co.x for v in mesh.vertices]
        ys = [v.co.y for v in mesh.vertices]
        zs = [v.co.z for v in mesh.vertices]
        cx = (min(xs) + max(xs)) * 0.5
        cy = (min(ys) + max(ys)) * 0.5
        zmin = min(zs)
        for v in mesh.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= zmin
        mesh.update()
        return obj


def bake_and_export(obj, glb_path, tex_size=1024, samples=12):
    """
    Smart-UV unwrap `obj`, Cycles-bake Diffuse (color + AO) and Tangent Normal maps,
    replace materials with a single baked Principled BSDF, and export to GLB.
    """
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1

    # Ensure active & selected
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Smart UV unwrap into a clean non-overlapping atlas
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.015, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Create target bake images
    img_col = bpy.data.images.new(f"{obj.name}_Color", width=tex_size, height=tex_size, alpha=False)
    img_col.colorspace_settings.name = 'sRGB'
    img_nrm = bpy.data.images.new(f"{obj.name}_Normal", width=tex_size, height=tex_size, alpha=False)
    img_nrm.colorspace_settings.name = 'Non-Color'

    # Helper to attach active bake Image Texture node to every material slot
    def set_bake_target(img):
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

    # 1) Bake Diffuse Color (includes procedural textures + AO node baked into Base Color)
    set_bake_target(img_col)
    scene.render.bake.margin = 8
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True
    bpy.ops.object.bake(type='DIFFUSE')

    # 2) Bake Tangent-Space Normal Map
    set_bake_target(img_nrm)
    scene.render.bake.normal_space = 'TANGENT'
    bpy.ops.object.bake(type='NORMAL')

    # Pack images so glTF embeds them cleanly
    img_col.pack()
    img_nrm.pack()

    # Replace all material slots with ONE clean baked PBR material
    baked_mat = bpy.data.materials.new(name=f"M_{obj.name}_Baked")
    nt = baked_mat.node_tree
    bsdf = _find_node(nt, 'BSDF_PRINCIPLED')
    out = _find_node(nt, 'OUTPUT_MATERIAL')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['Roughness'].default_value = 0.88

    tex_c = nt.nodes.new('ShaderNodeTexImage')
    tex_c.image = img_col
    nt.links.new(tex_c.outputs['Color'], bsdf.inputs['Base Color'])

    tex_n = nt.nodes.new('ShaderNodeTexImage')
    tex_n.image = img_nrm
    nrm_node = nt.nodes.new('ShaderNodeNormalMap')
    nrm_node.inputs['Strength'].default_value = 0.85
    nt.links.new(tex_n.outputs['Color'], nrm_node.inputs['Color'])
    nt.links.new(nrm_node.outputs['Normal'], bsdf.inputs['Normal'])

    obj.data.materials.clear()
    obj.data.materials.append(baked_mat)

    # Export GLB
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
