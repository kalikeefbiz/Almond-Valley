"""
Almond Valley — Blender 5.3 Building Pack Generator.
Usage:
  blender -b --factory-startup --python-exit-code 1 -P tools/blender_arch/build_pack.py -- [building_names...|all] [--size 1024] [--samples 10] [--out public/models]
"""
import json
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
from arch_lib import ArchBuilder, reset_scene, create_material_library, bake_and_export


# ------------------------------------------------------------------ HOUSING (4 tiers, 2x2 = 4x4m)

def build_frontier(mats):
    b = ArchBuilder("frontier", mats)
    # Stone corner footings & low deck
    b.box(0, 0.25, 0.0, 3.2, 2.7, 0.24, mat="stone_d")
    b.box(0, 0.25, 0.24, 3.1, 2.6, 0.08, mat="plank")
    # Plank cabin walls (2.8 x 2.3)
    b.box(0, 0.30, 0.32, 2.8, 2.2, 1.85, mat="timber")
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * 1.40, 0.30 + sy * 1.10, 0.24, 0.14, 0.14, 2.0, mat="timber_d")
    # Mono-pitch corrugated tin roof (slopes down toward front -Y)
    b.shed_roof(0, 0.30, 2.05, 2.95, 2.35, 0.55, mat="roof_tin", overhang=0.26)
    # Front lean-to canvas shade awning
    b.box(0, -1.20, 1.72, 2.5, 0.95, 0.06, mat="canvas", rx=0.22)
    for sx in (-1.15, 1.15):
        b.box(sx, -1.62, 0.0, 0.09, 0.09, 1.68, mat="timber_d")
    # Door & window on front (-Y = -0.80)
    b.door(-0.52, -0.80, 0.32, w=0.58, h=1.18, face="-Y")
    b.window(0.62, -0.80, 1.35, w=0.52, h=0.50, face="-Y")
    b.window(1.40, 0.30, 1.35, w=0.46, h=0.46, face="+X")
    # Stove pipe + frontier props
    b.cyl(1.05, 1.05, 2.25, 0.10, 0.95, mat="alloy", seg=8)
    b.barrel(1.18, -1.18, 0.0)
    b.crates(-1.25, -1.18, 0.0, count=2)
    return b.build_object()


def build_settler(mats):
    b = ArchBuilder("settler", mats)
    # Stone foundation
    b.box(0, 0.35, 0.0, 3.35, 2.55, 0.34, mat="stone")
    # Timber cabin body
    b.box(0, 0.35, 0.34, 3.20, 2.40, 1.95, mat="timber")
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * 1.60, 0.35 + sy * 1.20, 0.30, 0.16, 0.16, 2.02, mat="timber_d")
    b.box(0, 0.35, 2.22, 3.32, 2.52, 0.12, mat="timber_d")
    # Gable rusted-iron roof
    b.gable_roof(0, 0.35, 2.30, 3.24, 2.44, 1.12, roof_mat="roof_rust", gable_mat="plank", overhang=0.30)
    # Stone chimney on right side
    b.chimney(1.32, 0.72, 0.0, 3.85, w=0.52, mat="stone_d")
    # Covered front porch
    b.porch(0, -1.28, 0.28, 3.15, 0.92, 2.08, rail=True, canopy_mat="roof_rust")
    # Front door, shuttered windows & lantern
    b.door(-0.48, -0.85, 0.34, w=0.60, h=1.22, face="-Y", steps=False)
    b.window(0.68, -0.85, 1.42, w=0.56, h=0.56, face="-Y", shutters="timber_d")
    b.window(-1.60, 0.35, 1.42, w=0.52, h=0.54, face="-X")
    b.window(1.60, -0.15, 1.42, w=0.50, h=0.52, face="+X")
    b.lantern(-0.08, -1.52, 1.72)
    b.barrel(-1.38, -1.25, 0.36, r=0.17, h=0.46)
    return b.build_object()


def build_insulated(mats):
    b = ArchBuilder("insulated", mats)
    # Heavy dressed stone plinth + corner quoins
    b.box(0, 0.25, 0.0, 3.55, 2.80, 0.50, mat="stone")
    b.box(0, 0.25, 0.50, 3.35, 2.60, 2.15, mat="plaster")
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * 1.68, 0.25 + sy * 1.30, 0.45, 0.22, 0.22, 2.25, mat="stone_d")
    # Mid timber belt course & eave beam
    b.box(0, 0.25, 1.55, 3.44, 2.68, 0.10, mat="timber_d")
    b.box(0, 0.25, 2.58, 3.48, 2.72, 0.14, mat="timber_d")
    # Steep insulated roof + ridge vent cupola
    b.gable_roof(0, 0.25, 2.68, 3.40, 2.66, 1.28, roof_mat="roof_dark", gable_mat="timber", overhang=0.32)
    b.box(0, 0.25, 3.85, 1.10, 0.56, 0.44, mat="alloy_l")
    b.gable_roof(0, 0.25, 4.28, 1.14, 0.62, 0.26, roof_mat="roof_tin", gable_mat="alloy", overhang=0.12)
    # Front porch
    b.porch(0, -1.42, 0.42, 3.30, 0.88, 2.25, rail=True, canopy_mat="roof_dark")
    # Windows & door
    b.door(0.0, -1.05, 0.50, w=0.64, h=1.24, face="-Y", steps=False)
    for sx in (-1.02, 1.02):
        b.window(sx, -1.05, 1.62, w=0.52, h=0.60, face="-Y", shutters="oxblood")
    b.window(-1.68, 0.25, 1.62, w=0.56, h=0.58, face="-X", shutters="timber_d")
    # Thermal water exchanger tank + brass pipe on +X side
    b.cyl(1.92, 0.45, 0.20, 0.34, 1.65, mat="alloy", seg=12)
    b.dome(1.92, 0.45, 1.85, 0.34, mat="alloy", seg=12, rings=4)
    b.cyl(1.92, 0.45, 0.70, 0.37, 0.08, mat="brass", seg=12)
    b.cyl(1.92, 0.45, 1.50, 0.37, 0.08, mat="brass", seg=12)
    b.chimney(-1.35, 1.10, 0.0, 4.30, w=0.50, mat="stone_d")
    b.lantern(0.46, -1.68, 1.85)
    return b.build_object()


def build_climate(mats):
    b = ArchBuilder("climate", mats)
    # Grand stone base
    b.box(0, 0.15, 0.0, 3.65, 3.10, 0.45, mat="stone")
    # Lower floor
    b.box(0, 0.20, 0.45, 3.40, 2.80, 1.90, mat="plaster")
    # Upper floor (2-story)
    b.box(0, 0.30, 2.35, 3.45, 2.55, 1.75, mat="timber")
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * 1.72, 0.25 + sy * 1.32, 0.40, 0.20, 0.20, 3.72, mat="alloy")
    b.box(0, 0.20, 2.30, 3.62, 2.98, 0.14, mat="brass")
    # Upper front balcony
    b.box(0, -1.25, 2.28, 3.25, 0.72, 0.12, mat="plank")
    b.box(0, -1.56, 2.40, 3.20, 0.08, 0.65, mat="alloy_l")
    b.box(0, -1.56, 3.04, 3.25, 0.10, 0.08, mat="brass")
    # Roof + climate condenser penthouse
    b.gable_roof(0, 0.30, 4.08, 3.50, 2.65, 1.05, roof_mat="roof_dark", gable_mat="alloy_l", overhang=0.30)
    b.box(-0.35, 0.35, 4.85, 1.45, 0.95, 0.62, mat="alloy")
    b.box(-0.35, -0.14, 4.96, 1.15, 0.06, 0.36, mat="brass")
    # Glowing cyan aether climate unit on +X side
    b.aether_tank(1.92, 0.35, 0.30, r=0.40, h=1.85)
    b.beam((1.65, 0.35, 2.05), (1.10, 0.35, 3.10), 0.10, mat="brass")
    # Ground & upper windows + door
    b.door(0.0, -1.20, 0.45, w=0.68, h=1.28, face="-Y")
    for sx in (-1.05, 1.05):
        b.window(sx, -1.20, 1.42, w=0.56, h=0.62, face="-Y")
    for sx in (-1.05, 0.0, 1.05):
        b.window(sx, -0.98, 3.22, w=0.52, h=0.62, face="-Y")
    b.window(-1.72, 0.25, 1.42, w=0.56, h=0.58, face="-X")
    b.window(-1.72, 0.25, 3.22, w=0.56, h=0.58, face="-X")
    b.banner(-1.25, -1.52, 2.32, w=0.40, h=0.82, face="-Y")
    return b.build_object()


# ------------------------------------------------------------------ CIVIC & LANDMARKS

def build_watertower(mats):
    """Iconic Almond Valley Water Tower from the Buildable Structures catalog."""
    b = ArchBuilder("watertower", mats)
    # Stone foundation plinth
    b.box(0, 0, 0.0, 3.30, 3.30, 0.32, mat="stone_d")
    # 4 stone pier pads + 4 battered dark-timber legs
    leg_bot = 1.25
    leg_top = 0.98
    deck_z = 2.75
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * leg_bot, sy * leg_bot, 0.32, 0.46, 0.46, 0.36, mat="stone")
            b.beam((sx * leg_bot, sy * leg_bot, 0.55), (sx * leg_top, sy * leg_top, deck_z), 0.20, mat="timber_d")
    # Horizontal & X-bracing on all 4 sides
    mid_z = 1.65
    mid_r = (leg_bot + leg_top) * 0.5
    for s in (-1, 1):
        # X-axis sides
        b.beam((-mid_r, s * mid_r, mid_z), (mid_r, s * mid_r, mid_z), 0.13, mat="timber")
        b.beam((-leg_bot, s * leg_bot, 0.65), (mid_r, s * mid_r, mid_z), 0.10, mat="timber_d")
        b.beam((leg_bot, s * leg_bot, 0.65), (-mid_r, s * mid_r, mid_z), 0.10, mat="timber_d")
        b.beam((-mid_r, s * mid_r, mid_z), (leg_top, s * leg_top, deck_z), 0.10, mat="timber_d")
        b.beam((mid_r, s * mid_r, mid_z), (-leg_top, s * leg_top, deck_z), 0.10, mat="timber_d")
        # Y-axis sides
        b.beam((s * mid_r, -mid_r, mid_z), (s * mid_r, mid_r, mid_z), 0.13, mat="timber")
        b.beam((s * leg_bot, -leg_bot, 0.65), (s * mid_r, mid_r, mid_z), 0.10, mat="timber_d")
        b.beam((s * leg_bot, leg_bot, 0.65), (s * mid_r, -mid_r, mid_z), 0.10, mat="timber_d")
        b.beam((s * mid_r, -mid_r, mid_z), (s * leg_top, leg_top, deck_z), 0.10, mat="timber_d")
        b.beam((s * mid_r, mid_r, mid_z), (s * leg_top, -leg_top, deck_z), 0.10, mat="timber_d")

    # Central vertical riser pipe + brass valve wheel
    b.cyl(0, 0, 0.32, 0.28, deck_z - 0.25, mat="alloy", seg=10)
    b.cyl(0, 0, 1.35, 0.35, 0.12, mat="brass", seg=10)
    b.cyl(0, -0.35, 1.05, 0.20, 0.06, mat="hazard", seg=10, rx=math.pi * 0.5)

    # Octagonal/round timber catwalk deck & handrail
    b.cyl(0, 0, deck_z, 1.62, 0.16, mat="plank", seg=12)
    for i in range(12):
        a = i * math.pi * 2 / 12
        b.box(math.cos(a) * 1.54, math.sin(a) * 1.54, deck_z + 0.16, 0.08, 0.08, 0.55, mat="timber_d")
        a2 = (i + 1) * math.pi * 2 / 12
        b.beam((math.cos(a) * 1.54, math.sin(a) * 1.54, deck_z + 0.68),
               (math.cos(a2) * 1.54, math.sin(a2) * 1.54, deck_z + 0.68), 0.06, mat="timber_d")

    # Main iron-and-timber cylindrical water tank
    tank_z = deck_z + 0.16
    tank_h = 2.15
    b.cyl(0, 0, tank_z, 1.24, tank_h, mat="alloy_l", seg=16)
    # Riveted brass & iron hoops
    for f in (0.14, 0.42, 0.70, 0.92):
        b.cyl(0, 0, tank_z + tank_h * f, 1.29, 0.09, mat="brass" if f in (0.14, 0.92) else "alloy", seg=16)
    # Glowing cyan sight-glass gauge on front-right
    b.box(0.55, -1.16, tank_z + 0.35, 0.16, 0.12, 1.35, mat="aether")
    # Front gold emblem plate (water drop badge)
    b.cyl(0, -1.26, tank_z + 1.05, 0.40, 0.08, mat="oxblood", seg=12, rx=math.pi * 0.5)
    b.cyl(0, -1.30, tank_z + 1.05, 0.28, 0.06, mat="hazard", seg=12, rx=math.pi * 0.5)
    # Conical iron roof + brass finial cupola
    b.cyl(0, 0, tank_z + tank_h, 1.44, 0.88, mat="roof_dark", r_top=0.14, seg=16)
    b.cyl(0, 0, tank_z + tank_h + 0.82, 0.22, 0.32, mat="brass", r_top=0.05, seg=10)

    # Ground barrels & crates
    b.barrel(-1.15, -1.10, 0.32)
    b.crates(0.85, -1.15, 0.32, count=2)
    return b.build_object()


def build_school(mats):
    """Frontier Schoolhouse with bell cupola, oxblood banner & wide porch (3x2 = 6x4m)."""
    b = ArchBuilder("school", mats)
    # Stone plinth
    b.box(0, 0.25, 0.0, 5.40, 3.00, 0.38, mat="stone")
    # Main timber hall
    b.box(0, 0.25, 0.38, 5.15, 2.75, 2.30, mat="timber")
    for sx in (-1, 0, 1):
        for sy in (-1, 1):
            b.box(sx * 2.56, 0.25 + sy * 1.36, 0.35, 0.18, 0.18, 2.36, mat="timber_d")
    b.box(0, 0.25, 2.60, 5.26, 2.86, 0.14, mat="timber_d")
    # Main gable roof
    b.gable_roof(0, 0.25, 2.70, 5.20, 2.80, 1.30, roof_mat="roof_rust", gable_mat="plank", overhang=0.32)
    # Cross-gable entry wing on right-front (matching catalog!)
    b.box(1.35, -0.55, 0.38, 1.85, 1.75, 2.35, mat="plank")
    b.gable_roof(1.35, -0.55, 2.72, 1.88, 1.80, 1.10, roof_mat="roof_rust", gable_mat="timber", overhang=0.24, ridge_y=True)
    # Oxblood & gold banner on front cross-gable
    b.banner(1.35, -1.44, 3.45, w=0.58, h=1.05, face="-Y")
    # Bell cupola on main ridge
    b.box(-0.65, 0.25, 3.72, 0.92, 0.92, 0.85, mat="timber_d")
    b.cyl(-0.65, 0.25, 3.92, 0.24, 0.36, mat="brass", r_top=0.12, seg=10)
    b.cyl(-0.65, 0.25, 4.57, 0.72, 0.52, mat="roof_dark", r_top=0.06, seg=4, rz=math.pi * 0.25)
    # Covered front porch along left & center
    b.porch(-0.85, -1.52, 0.32, 3.40, 0.88, 2.20, rail=True, canopy_mat="roof_rust")
    # Entry door & tall classroom windows
    b.door(-0.45, -1.12, 0.38, w=0.68, h=1.32, face="-Y", steps=False)
    for wx in (-1.90, -1.20):
        b.window(wx, -1.12, 1.56, w=0.54, h=0.72, face="-Y")
    b.window(1.35, -1.42, 1.56, w=0.66, h=0.74, face="-Y")
    for wy in (-0.30, 0.80):
        b.window(-2.58, wy, 1.56, w=0.54, h=0.68, face="-X")
    b.chimney(-2.20, 1.15, 0.0, 4.35, w=0.52, mat="stone_d")
    b.lantern(-0.85, -1.78, 1.82)
    b.crates(2.25, -1.35, 0.0, count=2)
    return b.build_object()


def build_medical(mats):
    """Medical Post with canvas shade awning & crisp Red Cross signage (2x2 = 4x4m)."""
    b = ArchBuilder("medical", mats)
    # Stone plinth
    b.box(0, 0.25, 0.0, 3.55, 2.75, 0.36, mat="stone")
    # Clinic timber & cream-plaster body
    b.box(0, 0.25, 0.36, 3.35, 2.50, 2.00, mat="plaster")
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * 1.66, 0.25 + sy * 1.24, 0.34, 0.16, 0.16, 2.06, mat="timber_d")
    # Gable roof + roof vent
    b.gable_roof(0, 0.25, 2.34, 3.40, 2.56, 1.10, roof_mat="roof_tin", gable_mat="white", overhang=0.28)
    b.box(0, 0.25, 3.38, 0.80, 0.50, 0.36, mat="alloy_l")
    # Prominent white clinic signboard with crisp Red Cross above front awning!
    b.box(0, -1.04, 2.32, 1.38, 0.12, 0.88, mat="white")
    b.box(0, -1.11, 2.48, 0.56, 0.05, 0.18, mat="red_cross")
    b.box(0, -1.11, 2.29, 0.18, 0.05, 0.56, mat="red_cross")
    # Canvas triage shade awning over front porch
    b.box(0, -1.42, 0.0, 3.40, 0.92, 0.28, mat="stone_d")
    b.box(0, -1.42, 0.28, 3.44, 0.96, 0.08, mat="plank")
    b.box(0, -1.42, 1.98, 3.45, 1.05, 0.08, mat="canvas", rx=0.22)
    for sx in (-1.56, -0.52, 0.52, 1.56):
        b.box(sx, -1.84, 0.34, 0.09, 0.09, 1.56, mat="timber_d")
    # Door & glowing windows
    b.door(0.0, -1.00, 0.36, w=0.66, h=1.24, face="-Y", steps=False)
    for sx in (-1.05, 1.05):
        b.window(sx, -1.00, 1.44, w=0.54, h=0.56, face="-Y")
    b.window(-1.68, 0.25, 1.44, w=0.54, h=0.56, face="-X")
    b.window(1.68, 0.25, 1.44, w=0.54, h=0.56, face="+X")
    b.lantern(-0.52, -1.72, 1.65)
    b.lantern(0.52, -1.72, 1.65)
    return b.build_object()


def build_station(mats):
    """High Noon Rail Station with grand central gable, clock badge & platform canopy (4x2 = 8x4m)."""
    b = ArchBuilder("station", mats)
    # Wide stone passenger platform
    b.box(0, 0.0, 0.0, 7.60, 3.60, 0.42, mat="stone")
    b.box(0, -1.78, 0.38, 7.65, 0.14, 0.08, mat="hazard")
    # Central two-story depot hall
    b.box(0, 0.35, 0.42, 3.20, 2.40, 3.10, mat="timber")
    b.gable_roof(0, 0.35, 3.50, 3.28, 2.48, 1.35, roof_mat="roof_dark", gable_mat="plank", overhang=0.28, ridge_y=True)
    # Flanking single-story waiting wings
    for sx in (-2.55, 2.55):
        b.box(sx, 0.35, 0.42, 2.15, 2.10, 2.15, mat="timber")
        b.gable_roof(sx, 0.35, 2.55, 2.20, 2.18, 0.85, roof_mat="roof_rust", gable_mat="timber", overhang=0.22)
    # Heavy corner pilasters
    for px in (-3.60, -1.60, 1.60, 3.60):
        b.box(px, -0.85, 0.42, 0.18, 0.18, 2.20, mat="alloy")
    # Brass station clock & oxblood banner on central front gable
    b.cyl(0, -0.88, 3.85, 0.44, 0.10, mat="brass", seg=14, rx=math.pi * 0.5)
    b.cyl(0, -0.92, 3.85, 0.34, 0.08, mat="window", seg=14, rx=math.pi * 0.5)
    b.banner(-1.05, -0.86, 3.15, w=0.44, h=0.92, face="-Y")
    b.banner(1.05, -0.86, 3.15, w=0.44, h=0.92, face="-Y")
    # Long iron-and-timber platform canopy across front (-Y)
    b.box(0, -1.32, 2.25, 7.35, 1.15, 0.10, mat="alloy_l", rx=0.15)
    b.box(0, -1.86, 2.10, 7.35, 0.08, 0.16, mat="brass")
    for px in (-3.25, -1.60, 0.0, 1.60, 3.25):
        if px != 0.0:
            b.box(px, -1.65, 0.42, 0.12, 0.12, 1.75, mat="alloy")
            b.lantern(px, -1.78, 1.88)
    # Arched-style tall depot windows & double entry doors
    b.door(0.0, -0.85, 0.42, w=0.92, h=1.42, face="-Y", steps=False)
    for wx in (-2.95, -2.15, 2.15, 2.95):
        b.window(wx, -0.70, 1.48, w=0.52, h=0.78, face="-Y")
    for wx in (-0.90, 0.0, 0.90):
        b.window(wx, -0.85, 2.68, w=0.48, h=0.62, face="-Y")
    # Luggage crates & cargo barrels on platform
    b.crates(-3.30, -1.25, 0.42, count=3)
    b.barrel(3.25, -1.20, 0.42)
    b.stack(1.30, 1.15, 2.60, 2.10, r=0.18)
    return b.build_object()


def build_betting(mats):
    """Frontier Betting Hall / Saloon with balcony, western pediment & glowing lanterns (3x2 = 6x4m)."""
    b = ArchBuilder("betting", mats)
    b.box(0, 0.25, 0.0, 5.45, 3.05, 0.36, mat="stone_d")
    # Two-story timber hall
    b.box(0, 0.28, 0.36, 5.20, 2.70, 3.25, mat="timber")
    # Stepped western false-front pediment
    b.box(0, -1.04, 3.60, 5.30, 0.22, 0.65, mat="timber_d")
    b.box(0, -1.04, 4.25, 3.20, 0.24, 0.55, mat="oxblood")
    b.box(0, -1.06, 4.78, 3.38, 0.28, 0.14, mat="brass")
    b.cyl(0, -1.18, 4.50, 0.32, 0.08, mat="hazard", seg=12, rx=math.pi * 0.5)
    # Gable roof behind false front
    b.gable_roof(0, 0.32, 3.56, 5.10, 2.60, 1.05, roof_mat="roof_dark", gable_mat="timber", overhang=0.22)
    # Covered lower porch + upper balcony
    b.porch(0, -1.42, 0.30, 5.15, 0.85, 2.15, rail=True, canopy_mat="canvas_red")
    # Upper balcony railing
    b.box(0, -1.42, 2.18, 5.10, 0.78, 0.10, mat="plank")
    b.box(0, -1.78, 2.28, 5.05, 0.07, 0.62, mat="timber_d")
    for px in (-2.45, -1.22, 0.0, 1.22, 2.45):
        b.box(px, -1.78, 2.28, 0.10, 0.10, 1.32, mat="timber_d")
    # Saloon double door + glowing windows on both floors
    b.door(0.0, -1.06, 0.36, w=0.88, h=1.34, face="-Y", steps=False)
    for wx in (-1.75, -0.95, 0.95, 1.75):
        b.window(wx, -1.06, 1.38, w=0.52, h=0.64, face="-Y")
    for wx in (-1.65, 0.0, 1.65):
        b.window(wx, -1.06, 2.92, w=0.56, h=0.68, face="-Y")
    # Warm lanterns along porch
    for lx in (-2.0, -0.68, 0.68, 2.0):
        b.lantern(lx, -1.68, 1.82)
    b.barrel(2.25, -1.40, 0.36)
    return b.build_object()


# ------------------------------------------------------------------ PRODUCTION & CIVIC EXPANSION

def build_hunter(mats):
    """Hunter's Lodge with steep roof, drying rack, porch & chimney (2x2 = 4x4m)."""
    b = ArchBuilder("hunter", mats)
    b.box(0, 0.35, 0.0, 3.25, 2.45, 0.30, mat="stone_d")
    b.box(0, 0.35, 0.30, 3.05, 2.25, 1.85, mat="timber")
    b.gable_roof(0, 0.35, 2.12, 3.12, 2.30, 1.25, roof_mat="roof_rust", gable_mat="timber_d", overhang=0.32)
    b.porch(0, -1.18, 0.25, 2.95, 0.84, 1.95, rail=False, canopy_mat="roof_rust")
    b.door(-0.42, -0.78, 0.30, w=0.58, h=1.18, face="-Y", steps=False)
    b.window(0.62, -0.78, 1.32, w=0.52, h=0.50, face="-Y")
    b.chimney(-1.25, 0.85, 0.0, 3.75, w=0.46, mat="stone")
    # Outdoor hide-drying rack frame on front-right
    b.box(1.18, -1.45, 0.0, 0.09, 0.09, 1.35, mat="timber_d")
    b.box(1.82, -1.10, 0.0, 0.09, 0.09, 1.35, mat="timber_d")
    b.beam((1.18, -1.45, 1.25), (1.82, -1.10, 1.25), 0.08, mat="timber_d")
    b.box(1.50, -1.28, 0.48, 0.56, 0.06, 0.72, mat="canvas", rz=0.52)
    b.barrel(-1.25, -1.28, 0.0)
    b.lantern(0.05, -1.42, 1.65)
    return b.build_object()


def build_lumber(mats):
    """Lumber Camp with sawmill roof, log stacks & foreman shed (2x2 = 4x4m)."""
    b = ArchBuilder("lumber", mats)
    b.box(0, 0, 0.0, 3.65, 3.55, 0.20, mat="dirt")
    # Open-sided sawmill canopy on left/center
    b.box(-0.55, 0.15, 0.20, 2.35, 2.75, 0.12, mat="plank")
    for sx in (-1.62, 0.52):
        for sy in (-1.12, 1.42):
            b.box(sx, sy, 0.20, 0.14, 0.14, 2.15, mat="timber_d")
    b.gable_roof(-0.55, 0.15, 2.32, 2.40, 2.80, 0.92, roof_mat="roof_rust", gable_mat="timber", overhang=0.25, ridge_y=True)
    # Circular saw table & brass blade
    b.box(-0.55, 0.15, 0.32, 0.75, 1.60, 0.68, mat="alloy")
    b.cyl(-0.55, 0.15, 1.05, 0.36, 0.06, mat="brass", seg=14, ry=math.pi * 0.5)
    # Stacked timber logs on right-front (+X)
    for row, count in [(0, 3), (1, 2), (2, 1)]:
        for i in range(count):
            lx = 1.05 + (i - (count - 1) * 0.5) * 0.34
            lz = 0.36 + row * 0.28
            b.cyl(lx, -0.55, lz, 0.16, 1.65, mat="timber", seg=9, rx=math.pi * 0.5)
    # Small foreman's shack at back-right
    b.box(1.15, 1.02, 0.20, 1.25, 1.25, 1.65, mat="plank")
    b.shed_roof(1.15, 1.02, 1.80, 1.32, 1.32, 0.36, mat="roof_tin", overhang=0.16)
    b.window(1.15, 0.39, 1.15, w=0.48, h=0.46, face="-Y")
    b.stack(1.52, 1.45, 1.85, 1.30, r=0.12)
    return b.build_object()


def build_quarry(mats):
    """Quarry with stepped stone rim, timber A-frame derrick crane & foreman shack (3x3 = 6x6m)."""
    b = ArchBuilder("quarry", mats)
    # Stepped quarry floor & stone perimeter blocks
    b.box(0, 0, 0.0, 5.65, 5.65, 0.22, mat="stone_d")
    b.box(-0.45, 0.35, 0.22, 3.60, 3.40, 0.28, mat="stone")
    # Cut ashlar stone blocks stacked
    for i, (bx, by, bz, s) in enumerate([
        (-1.85, -1.75, 0.22, 0.68), (-1.05, -1.85, 0.22, 0.64), (-1.45, -1.80, 0.88, 0.56),
        (1.65, 1.55, 0.22, 0.72), (0.85, 1.75, 0.22, 0.68),
    ]):
        b.box(bx, by, bz, s, s * 0.82, s * 0.75, mat="stone" if i % 2 == 0 else "stone_d", rz=i * 0.18)
    # Heavy yellow-and-alloy industrial derrick crane
    b.box(-0.20, 0.20, 0.50, 0.85, 0.85, 0.65, mat="alloy")
    b.beam((-0.20, 0.20, 0.90), (-0.20, 0.20, 4.35), 0.26, mat="hazard")
    b.beam((-0.20, 0.20, 3.85), (-1.55, 1.55, 0.50), 0.16, mat="alloy")
    b.beam((-0.20, 0.20, 3.85), (1.15, 1.55, 0.50), 0.16, mat="alloy")
    # Crane jib arm extending over front-left
    b.beam((-0.20, 0.20, 4.10), (-1.85, -1.35, 3.25), 0.20, mat="hazard")
    b.beam((-1.85, -1.35, 3.25), (-1.85, -1.35, 1.75), 0.06, mat="alloy")
    b.box(-1.85, -1.35, 1.20, 0.66, 0.66, 0.56, mat="stone")
    # Foreman's corrugated tool shack at front-right
    b.box(1.65, -1.35, 0.22, 1.95, 1.75, 1.75, mat="timber")
    b.shed_roof(1.65, -1.35, 1.92, 2.05, 1.85, 0.42, mat="roof_rust", overhang=0.20)
    b.door(1.15, -2.23, 0.22, w=0.56, h=1.12, face="-Y", steps=False)
    b.window(2.05, -2.23, 1.22, w=0.52, h=0.48, face="-Y")
    b.crates(0.25, -2.10, 0.22, count=3)
    return b.build_object()


def build_office(mats):
    """Community Office with symmetrical pediment, oxblood banner & comms mast (3x2 = 6x4m)."""
    b = ArchBuilder("office", mats)
    b.box(0, 0.25, 0.0, 5.45, 3.05, 0.42, mat="stone")
    b.box(0, 0.25, 0.42, 5.20, 2.75, 2.35, mat="plaster")
    for sx in (-2.58, -1.10, 1.10, 2.58):
        b.box(sx, -1.12, 0.42, 0.18, 0.18, 2.38, mat="timber_d")
    b.gable_roof(0, 0.25, 2.76, 5.25, 2.82, 1.20, roof_mat="roof_dark", gable_mat="timber", overhang=0.30)
    # Central civic entry pediment & banner
    b.box(0, -0.65, 0.42, 2.15, 1.35, 2.50, mat="timber")
    b.gable_roof(0, -0.65, 2.90, 2.20, 1.40, 0.95, roof_mat="roof_dark", gable_mat="plank", overhang=0.22, ridge_y=True)
    b.banner(0, -1.36, 3.65, w=0.56, h=1.02, face="-Y")
    # Covered front porch
    b.porch(0, -1.55, 0.36, 2.35, 0.78, 2.18, rail=False, canopy_mat="roof_dark")
    b.door(0.0, -1.32, 0.42, w=0.72, h=1.34, face="-Y", steps=False)
    for wx in (-1.85, 1.85):
        b.window(wx, -1.12, 1.62, w=0.64, h=0.70, face="-Y", shutters="oxblood")
    b.window(-2.60, 0.25, 1.62, w=0.58, h=0.68, face="-X")
    b.window(2.60, 0.25, 1.62, w=0.58, h=0.68, face="+X")
    # Brass & iron radio/signal mast on roof
    b.cyl(1.85, 0.55, 3.45, 0.10, 1.65, mat="alloy", r_top=0.04, seg=8)
    b.box(1.85, 0.55, 4.55, 0.85, 0.06, 0.06, mat="brass")
    b.box(1.85, 0.55, 4.85, 0.55, 0.06, 0.06, mat="brass")
    b.lantern(-0.78, -1.80, 1.85)
    b.lantern(0.78, -1.80, 1.85)
    return b.build_object()


def build_depot(mats):
    """Trade Depot with two-story timber freight hall, loading dock & yellow jib crane (3x3 = 6x6m)."""
    b = ArchBuilder("depot", mats)
    # Raised stone freight platform
    b.box(0, 0.0, 0.0, 5.65, 5.50, 0.46, mat="stone")
    # Two-story main freight warehouse on left/center
    b.box(-0.75, 0.55, 0.46, 3.85, 3.45, 3.15, mat="timber")
    for sx in (-2.65, -0.75, 1.15):
        for sy in (-1.15, 2.25):
            b.box(sx, sy, 0.46, 0.18, 0.18, 3.18, mat="timber_d")
    b.gable_roof(-0.75, 0.55, 3.60, 3.92, 3.52, 1.25, roof_mat="roof_rust", gable_mat="plank", overhang=0.30)
    # Wide freight bay door & upper hoist dormer
    b.box(-0.75, -1.18, 0.46, 1.55, 0.10, 1.65, mat="timber_d")
    b.box(-0.75, -1.24, 1.25, 1.62, 0.06, 0.12, mat="brass")
    b.window(-1.95, -1.18, 2.65, w=0.56, h=0.58, face="-Y")
    b.window(-0.75, -1.18, 2.65, w=0.56, h=0.58, face="-Y")
    b.window(0.45, -1.18, 2.65, w=0.56, h=0.58, face="-Y")
    # Loading canopy
    b.shed_roof(-0.75, -1.62, 2.15, 3.80, 0.92, 0.24, mat="roof_dark", overhang=0.14)
    # Yellow industrial boom crane on right side (+X)
    b.box(1.90, -0.20, 0.46, 1.05, 1.05, 1.15, mat="alloy")
    b.cyl(1.90, -0.20, 1.60, 0.36, 0.42, mat="hazard", seg=10)
    b.beam((1.90, -0.20, 1.85), (2.45, -1.95, 4.25), 0.22, mat="hazard")
    b.beam((1.90, -0.20, 2.95), (2.45, -1.95, 4.25), 0.08, mat="alloy")
    b.beam((2.45, -1.95, 4.25), (2.45, -1.95, 2.25), 0.06, mat="alloy")
    b.box(2.45, -1.95, 1.65, 0.72, 0.72, 0.62, mat="plank")
    # Cargo stacks on loading dock
    b.crates(-2.20, -1.90, 0.46, count=3)
    b.barrel(0.75, -1.85, 0.46)
    b.barrel(1.22, -1.95, 0.46)
    b.banner(-2.05, -1.22, 2.15, w=0.46, h=0.90, face="-Y")
    return b.build_object()


def build_farm(mats):
    """Canyon Farm with irrigated raised beds, water cistern, shade pergola & farmhouse shed (3x3 = 6x6m)."""
    b = ArchBuilder("farm", mats)
    # Packed stone & dirt terrace base
    b.box(0, 0, 0.0, 5.70, 5.70, 0.18, mat="dirt")
    # 4 irrigated raised timber crop beds on left & front
    for row in range(4):
        ry = -1.85 + row * 1.15
        b.box(-0.95, ry, 0.18, 3.30, 0.86, 0.24, mat="timber")
        b.box(-0.95, ry, 0.42, 3.12, 0.68, 0.16, mat="foliage")
        # Drip irrigation brass pipe along bed
        b.cyl(-0.95, ry, 0.56, 0.035, 3.10, mat="brass", seg=6, ry=math.pi * 0.5)
    # Stone irrigation channel & cistern tank at back-right
    b.box(1.55, 1.55, 0.18, 1.85, 1.85, 0.26, mat="stone")
    b.cyl(1.75, 1.75, 0.44, 0.68, 1.45, mat="timber", seg=12)
    b.cyl(1.75, 1.75, 0.78, 0.72, 0.08, mat="alloy", seg=12)
    b.cyl(1.75, 1.75, 1.42, 0.72, 0.08, mat="alloy", seg=12)
    b.cyl(1.75, 1.75, 1.86, 0.62, 0.06, mat="water", seg=12)
    # Farmer's timber tool shed & shade porch at front-right
    b.box(1.65, -1.10, 0.18, 1.85, 2.35, 1.85, mat="timber")
    b.gable_roof(1.65, -1.10, 2.00, 1.92, 2.42, 0.85, roof_mat="roof_rust", gable_mat="plank", overhang=0.24, ridge_y=True)
    b.door(1.65, -2.28, 0.18, w=0.58, h=1.18, face="-Y", steps=False)
    b.window(0.72, -1.10, 1.25, w=0.52, h=0.50, face="-X")
    b.crates(1.65, 0.35, 0.18, count=2)
    return b.build_object()


def build_mine(mats):
    """Iron Mine with tall steel-and-timber shaft headframe, winding wheel, hoist house & ore carts (3x3 = 6x6m)."""
    b = ArchBuilder("mine", mats)
    b.box(0, 0, 0.0, 5.70, 5.70, 0.26, mat="stone_d")
    # Dark mine shaft collar
    b.box(-0.95, 0.45, 0.26, 1.95, 1.95, 0.32, mat="alloy")
    # Tall battered A-frame headframe tower
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.beam((-0.95 + sx * 0.92, 0.45 + sy * 0.92, 0.45),
                   (-0.95 + sx * 0.48, 0.45 + sy * 0.48, 4.95), 0.18, mat="alloy")
    b.box(-0.95, 0.45, 4.88, 1.25, 1.25, 0.20, mat="hazard")
    # Winding sheave wheel at top of headframe
    b.cyl(-0.95, 0.45, 5.55, 0.68, 0.16, mat="brass", seg=14, ry=math.pi * 0.5)
    # Angled backstay braces toward hoist house
    b.beam((-1.42, 0.45, 4.85), (1.35, 0.45, 1.95), 0.14, mat="alloy")
    b.beam((-0.48, 0.45, 4.85), (1.35, 0.45, 1.95), 0.14, mat="alloy")
    # Corrugated hoist & pump house on +X
    b.box(1.55, 0.45, 0.26, 2.15, 2.85, 2.10, mat="alloy_l")
    b.gable_roof(1.55, 0.45, 2.34, 2.22, 2.92, 0.95, roof_mat="roof_dark", gable_mat="alloy", overhang=0.22, ridge_y=True)
    b.window(1.55, -0.98, 1.45, w=0.58, h=0.52, face="-Y")
    b.stack(2.15, 1.35, 2.20, 2.65, r=0.20)
    # Ore cart & iron ingots at front
    b.box(-0.95, -1.65, 0.26, 1.15, 0.78, 0.65, mat="alloy")
    b.box(-0.95, -1.65, 0.88, 0.95, 0.62, 0.28, mat="stone")
    b.crates(1.25, -1.85, 0.26, count=3)
    return b.build_object()


def build_refinery(mats):
    """Aether Plant (Industrial Plant from catalog) with glowing cyan columns, brass manifolds & alloy hall (4x3 = 8x6m)."""
    b = ArchBuilder("refinery", mats)
    b.box(0, 0, 0.0, 7.65, 5.65, 0.36, mat="stone_d")
    # Main dark-alloy processing hall on left/center
    b.box(-1.35, 0.35, 0.36, 4.20, 3.85, 2.65, mat="alloy")
    b.gable_roof(-1.35, 0.35, 3.00, 4.30, 3.95, 1.15, roof_mat="roof_dark", gable_mat="alloy_l", overhang=0.25)
    # Brass trim & glowing industrial bays
    b.box(-1.35, -1.60, 2.60, 4.25, 0.14, 0.22, mat="hazard")
    b.door(-1.35, -1.58, 0.36, w=1.05, h=1.45, face="-Y", steps=False)
    for wx in (-2.65, -0.05):
        b.window(wx, -1.58, 1.55, w=0.68, h=0.65, face="-Y")
    # Twin tall glowing cyan Aether Condenser Towers on right (+X)
    b.aether_tank(1.85, 0.85, 0.36, r=0.72, h=3.65)
    b.aether_tank(2.95, -0.65, 0.36, r=0.62, h=3.15)
    b.aether_tank(1.55, -1.45, 0.36, r=0.45, h=2.10)
    # Overhead brass transfer pipes linking condensers to hall
    b.beam((-0.20, 0.85, 2.85), (1.85, 0.85, 2.85), 0.18, mat="brass")
    b.beam((1.85, 0.85, 2.55), (2.95, -0.65, 2.55), 0.14, mat="brass")
    b.stack(-2.75, 1.65, 2.80, 2.65, r=0.26)
    b.stack(-1.85, 1.65, 2.80, 2.35, r=0.22)
    b.banner(-2.75, -1.62, 2.50, w=0.52, h=1.02, face="-Y")
    b.crates(-0.15, -2.15, 0.36, count=2)
    return b.build_object()


def build_generator(mats):
    """Steam Generator with riveted boiler drum, tall brass-banded stack & timber fuel bunker (2x2 = 4x4m)."""
    b = ArchBuilder("generator", mats)
    b.box(0, 0, 0.0, 3.65, 3.65, 0.32, mat="stone_d")
    # Horizontal riveted steam boiler drum
    b.cyl(-0.35, 0.15, 1.35, 0.88, 2.35, mat="alloy", seg=14, ry=math.pi * 0.5)
    for ox in (-1.05, -0.35, 0.35):
        b.cyl(ox, 0.15, 1.35, 0.93, 0.10, mat="brass", seg=14, ry=math.pi * 0.5)
    # Glowing firebox grate on front (-Y)
    b.box(-0.35, -0.74, 0.65, 0.88, 0.12, 0.65, mat="window")
    b.box(-0.35, 0.15, 0.32, 2.15, 1.25, 0.62, mat="stone")
    # Tall smokestack & brass pressure dome
    b.cyl(-0.35, 0.15, 2.18, 0.34, 0.45, mat="brass", seg=10)
    b.stack(0.95, 0.55, 0.32, 4.15, r=0.26)
    # Side power transformer coil & hazard guard
    b.box(1.15, -0.95, 0.32, 0.95, 0.95, 1.35, mat="alloy_l")
    b.box(1.15, -1.44, 0.42, 0.96, 0.06, 0.22, mat="hazard")
    b.cyl(1.15, -0.95, 1.67, 0.18, 0.55, mat="brass", seg=10)
    b.crates(-1.25, -1.25, 0.32, count=2)
    return b.build_object()


def build_reclaim(mats):
    """Reclamation Works with twin circular settling basins, filter house & brass pipes (3x2 = 6x4m)."""
    b = ArchBuilder("reclaim", mats)
    b.box(0, 0, 0.0, 5.65, 3.65, 0.28, mat="stone_d")
    # Twin circular water settling tanks on left/center
    for cx in (-1.70, 0.15):
        b.cyl(cx, 0.0, 0.28, 0.86, 0.82, mat="stone", seg=16)
        b.cyl(cx, 0.0, 1.06, 0.76, 0.06, mat="water", seg=16)
        b.cyl(cx, 0.0, 1.12, 0.88, 0.08, mat="alloy", seg=16)
    # Overhead bridge pipe between basins
    b.beam((-1.70, 0.0, 1.35), (1.85, 0.0, 1.65), 0.14, mat="brass")
    # Pump & filter house on right (+X)
    b.box(1.85, 0.10, 0.28, 1.65, 2.85, 2.15, mat="alloy_l")
    b.gable_roof(1.85, 0.10, 2.42, 1.72, 2.92, 0.85, roof_mat="roof_dark", gable_mat="alloy", overhang=0.20, ridge_y=True)
    b.window(1.85, -1.33, 1.42, w=0.56, h=0.54, face="-Y")
    b.aether_tank(1.85, 1.10, 0.28, r=0.35, h=1.65)
    b.barrel(-0.75, -1.30, 0.28)
    return b.build_object()


def build_utility(mats):
    """Utility Depot from catalog: maintenance workshop shed, riveted storage tank, crane arm & stack (3x2 = 6x4m)."""
    b = ArchBuilder("utility", mats)
    b.box(0, 0.15, 0.0, 5.65, 3.45, 0.32, mat="stone")
    # Main timber & corrugated maintenance hall on left/center
    b.box(-0.75, 0.20, 0.32, 3.75, 2.65, 2.15, mat="timber")
    b.gable_roof(-0.75, 0.20, 2.45, 3.85, 2.75, 1.05, roof_mat="roof_rust", gable_mat="plank", overhang=0.26)
    b.porch(-0.75, -1.35, 0.28, 3.65, 0.78, 1.98, rail=False, canopy_mat="roof_dark")
    b.door(-1.55, -1.12, 0.32, w=0.72, h=1.28, face="-Y", steps=False)
    for wx in (-0.35, 0.55):
        b.window(wx, -1.12, 1.42, w=0.56, h=0.54, face="-Y")
    # Riveted cylindrical utility reservoir tank on right (+X)
    b.cyl(1.95, 0.35, 0.32, 0.82, 2.55, mat="alloy_l", seg=14)
    b.dome(1.95, 0.35, 2.85, 0.82, mat="alloy_l", seg=14, rings=5)
    for f in (0.25, 0.65, 0.92):
        b.cyl(1.95, 0.35, 0.32 + 2.55 * f, 0.86, 0.09, mat="brass", seg=14)
    b.stack(-2.15, 1.15, 2.40, 1.85, r=0.18)
    b.crates(1.55, -1.25, 0.32, count=3)
    b.lantern(-0.75, -1.62, 1.72)
    return b.build_object()


def build_shade(mats):
    """Cooling Pavilion: open timber-and-canvas misting hall with central stone water trough & brass mist jets (2x2 = 4x4m)."""
    b = ArchBuilder("shade", mats)
    # Octagonal/square stone plaza plinth
    b.box(0, 0, 0.0, 3.65, 3.65, 0.24, mat="stone")
    # Central stone misting pool with cyan water & brass mister column
    b.box(0, 0, 0.24, 1.55, 1.55, 0.38, mat="stone_d")
    b.box(0, 0, 0.58, 1.32, 1.32, 0.08, mat="water")
    b.cyl(0, 0, 0.45, 0.14, 1.45, mat="brass", seg=10)
    b.cyl(0, 0, 1.82, 0.28, 0.10, mat="aether", seg=10)
    # 4 corner timber pavilion columns + knee braces
    for sx in (-1.45, 1.45):
        for sy in (-1.45, 1.45):
            b.box(sx, sy, 0.24, 0.18, 0.18, 2.35, mat="timber_d")
    # Perimeter shade benches
    for s in (-1.35, 1.35):
        b.box(0, s, 0.24, 1.85, 0.38, 0.38, mat="plank")
    # Layered billowing canvas pavilion roof (double tier for airflow)
    b.cyl(0, 0, 2.52, 2.45, 0.82, mat="canvas", r_top=0.72, seg=4, rz=math.pi * 0.25)
    b.cyl(0, 0, 3.25, 0.92, 0.45, mat="canvas_red", r_top=0.12, seg=4, rz=math.pi * 0.25)
    # Warm lanterns on front columns
    b.lantern(-1.45, -1.56, 2.05)
    b.lantern(1.45, -1.56, 2.05)
    return b.build_object()


BUILDERS = {
    "frontier": build_frontier,
    "settler": build_settler,
    "insulated": build_insulated,
    "climate": build_climate,
    "watertower": build_watertower,
    "school": build_school,
    "medical": build_medical,
    "station": build_station,
    "betting": build_betting,
    "hunter": build_hunter,
    "lumber": build_lumber,
    "quarry": build_quarry,
    "office": build_office,
    "depot": build_depot,
    "farm": build_farm,
    "mine": build_mine,
    "refinery": build_refinery,
    "generator": build_generator,
    "reclaim": build_reclaim,
    "utility": build_utility,
    "shade": build_shade,
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = []
    tex_size = 512
    samples = 10
    out_dir = os.path.join(os.path.dirname(SCRIPT_DIR), "..", "public", "models")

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
        names = list(BUILDERS.keys())

    # Optional QA import from EL4CTEO/blender-skills
    qa_dir = "/home/antigravity/blender-skills/skills/blender-asset-qa/scripts"
    qa_mod = None
    if os.path.isdir(qa_dir):
        sys.path.insert(0, qa_dir)
        try:
            import qa_check as qa_mod
        except Exception as e:
            print("WARN: qa_check import failed:", e)

    results = []
    for name in names:
        if name not in BUILDERS:
            raise SystemExit(f"Unknown building '{name}'. Valid: {', '.join(BUILDERS)}")
        reset_scene()
        mats = create_material_library()
        obj = BUILDERS[name](mats)

        qa_summary = None
        if qa_mod is not None:
            try:
                qa_res = qa_mod.run(objects=[obj.name])
                qa_summary = qa_res.get("summary") or qa_res.get("ok")
            except Exception as e:
                qa_summary = f"qa_err: {e}"

        glb_path = os.path.abspath(os.path.join(out_dir, f"{name}.raw.glb"))
        info = bake_and_export(obj, glb_path, tex_size=tex_size, samples=samples)
        info["qa"] = qa_summary
        results.append(info)
        print("@@BUILT@@", json.dumps(info), flush=True)

    print("@@SUMMARY@@", json.dumps({"count": len(results), "models": results}), flush=True)


if __name__ == "__main__":
    main()
