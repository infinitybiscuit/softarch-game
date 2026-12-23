"""Build Keystone's characters in Blender and export them as glTF.

Run from the repo root (needs Blender as a Python module: pip install bpy):
    python art/characters.py

Everything here is original and made from simple shapes, so the models can be
rebuilt or restyled by editing this file. Each character is a rigid-skinned
rig (every part follows exactly one bone), which suits the chunky, toy-like
style and keeps the files tiny.

Bones: root > hips > spine > head, arm.L / arm.R on the spine, leg.L / leg.R
on the hips. Animations: Idle, Run, Jump, Fall, Talk, Wave.
The character faces -Z in three.js (+Y here, before glTF's axis swap).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'assets', 'models')
FPS = 30


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


_mats = {}
def material(name, rgb, rough=0.7, metal=0.0, emit=None):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(rgb), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(emit), 1)
        b.inputs['Emission Strength'].default_value = 1.0
    _mats[name] = m
    return m


def srgb(h):
    """0xRRGGBB (sRGB, as a designer picks it) to linear floats for Blender."""
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def finish(obj, mat, bone, bevel=0.0, subdiv=0, smooth=True):
    """Round off a part, give it a material, and bind it fully to one bone."""
    bpy.context.view_layer.objects.active = obj
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'NONE'
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if subdiv:
        mod = obj.modifiers.new('sub', 'SUBSURF')
        mod.levels = subdiv
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        bpy.ops.object.shade_smooth()
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    vg = obj.vertex_groups.new(name=bone)
    vg.add(range(len(obj.data.vertices)), 1.0, 'REPLACE')
    return obj


def box(size, loc, mat, bone, bevel=0.04, subdiv=0, smooth=True):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, mat, bone, bevel, subdiv, smooth)


def ball(radius, loc, mat, bone, scale=(1, 1, 1), segs=16, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=loc, segments=segs, ring_count=rings)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, mat, bone)


def cyl(radius, depth, loc, mat, bone, verts=16, rot=(0, 0, 0), scale=(1, 1, 1), bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=loc, vertices=verts, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    return finish(o, mat, bone, bevel)


def dome(radius, loc, mat, bone, scale=(1, 1, 1)):
    """Top half of a sphere (a hard hat or a cap of hair)."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=(0, 0, 0), segments=20, ring_count=12)
    o = bpy.context.active_object
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    for v in o.data.vertices:
        v.select = v.co.z < -0.001
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.delete(type='VERT')
    bpy.ops.object.mode_set(mode='OBJECT')
    o.location = loc
    o.scale = scale
    bpy.ops.object.transform_apply(location=True, scale=True)
    return finish(o, mat, bone)


# Bone layout (head, tail) in metres. Limbs point down so a rotation about the
# bone's X axis swings them forwards and backwards.
BONES = {
    'root': ((0, 0, 0), (0, 0, 0.3), None),
    'hips': ((0, 0, 0.72), (0, 0, 0.9), 'root'),
    'spine': ((0, 0, 0.9), (0, 0, 1.28), 'hips'),
    'head': ((0, 0, 1.28), (0, 0, 1.75), 'spine'),
    'arm.L': ((0.36, 0, 1.2), (0.38, 0, 0.72), 'spine'),
    'arm.R': ((-0.36, 0, 1.2), (-0.38, 0, 0.72), 'spine'),
    'leg.L': ((0.13, 0, 0.72), (0.13, 0, 0.05), 'hips'),
    'leg.R': ((-0.13, 0, 0.72), (-0.13, 0, 0.05), 'hips'),
}


def armature(name):
    arm = bpy.data.armatures.new(name + 'Rig')
    rig = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for bn, (h, t, parent) in BONES.items():
        b = arm.edit_bones.new(bn)
        b.head, b.tail = Vector(h), Vector(t)
        b.roll = 0
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def build_body(look):
    """All the parts of one character. Returns the list of mesh objects."""
    skin = material(look['name'] + '_skin', look['skin'], 0.6)
    top = material(look['name'] + '_top', look['top'], 0.75)
    trousers = material('trousers', look.get('trousers', 0x2b3446), 0.8)
    boots = material('boots', 0x23262c, 0.55)
    dark = material('eyes', 0x15171c, 0.3)
    parts = []
    # Legs and boots
    for side, bn in ((1, 'leg.L'), (-1, 'leg.R')):
        x = 0.13 * side
        parts.append(box((0.2, 0.22, 0.62), (x, 0, 0.42), trousers, bn, 0.06, 1))
        parts.append(box((0.22, 0.32, 0.14), (x, 0.04, 0.07), boots, bn, 0.05, 1))
    # Hips and torso
    parts.append(box((0.5, 0.3, 0.22), (0, 0, 0.78), trousers, 'hips', 0.08, 1))
    parts.append(box((0.6, 0.36, 0.5), (0, 0, 1.08), top, 'spine', 0.1, 1))
    if look.get('stripe'):
        hv = material('reflective', 0xdfe6ee, 0.35, 0.3)
        parts.append(box((0.62, 0.38, 0.06), (0, 0, 1.0), hv, 'spine', 0.02, 1))
        parts.append(box((0.62, 0.38, 0.06), (0, 0, 1.18), hv, 'spine', 0.02, 1))
    if look.get('apron'):
        ap = material(look['name'] + '_apron', look['apron'], 0.85)
        parts.append(box((0.5, 0.06, 0.62), (0, 0.19, 0.98), ap, 'spine', 0.03, 1))
        parts.append(box((0.62, 0.38, 0.05), (0, 0, 1.28), ap, 'spine', 0.02, 1))   # apron strap
    if look.get('tie'):
        # A narrow dark tie on a buttoned-up shirt: a little collar, a knot and a long thin blade.
        tie = material(look['name'] + '_tie', look['tie'], 0.5)
        parts.append(box((0.3, 0.3, 0.05), (0, 0.03, 1.335), top, 'spine', 0.02, 1))      # shirt collar
        parts.append(box((0.07, 0.04, 0.06), (0, 0.185, 1.29), tie, 'spine', 0.015))      # knot
        parts.append(box((0.05, 0.03, 0.36), (0, 0.19, 1.08), tie, 'spine', 0.01))        # blade
        parts.append(box((0.07, 0.03, 0.05), (0, 0.19, 0.89), tie, 'spine', 0.015))       # tip
    if look.get('collar'):
        c = material(look['name'] + '_collar', look['collar'], 0.7)
        parts.append(box((0.4, 0.3, 0.06), (0, 0, 1.34), c, 'spine', 0.03, 1))
    # Arms and hands
    for side, bn in ((1, 'arm.L'), (-1, 'arm.R')):
        x = 0.37 * side
        parts.append(box((0.17, 0.2, 0.48), (x, 0, 0.98), top, bn, 0.07, 1))
        parts.append(ball(0.09, (x, 0.0, 0.69), skin, bn))
    # Neck and head (a little big, for a friendly toy-like look)
    parts.append(cyl(0.09, 0.1, (0, 0, 1.36), skin, 'head'))
    parts.append(box((0.46, 0.42, 0.42), (0, 0, 1.58), skin, 'head', 0.14, 1))
    # Eyes and brows
    for side in (1, -1):
        parts.append(ball(0.04, (0.1 * side, 0.205, 1.6), dark, 'head', scale=(0.8, 0.5, 1.15), segs=10, rings=6))
    parts.append(ball(0.045, (0, 0.215, 1.545), skin, 'head', scale=(1, 0.8, 0.9), segs=10, rings=6))   # nose
    parts.append(box((0.11, 0.03, 0.025), (0, 0.205, 1.465), material('mouth', 0x6e3229, 0.6), 'head', 0.01))
    if look.get('hat'):
        hat = material(look['name'] + '_hat', look['hat'], 0.4, 0.1)
        parts.append(dome(0.27, (0, 0, 1.74), hat, 'head', scale=(1, 1.05, 0.8)))
        parts.append(cyl(0.3, 0.04, (0, 0.06, 1.74), hat, 'head', 24, scale=(1, 1.15, 1)))
        parts.append(box((0.05, 0.3, 0.05), (0, 0.02, 1.95), hat, 'head', 0.02))   # ridge
    if look.get('hair'):
        hair = material(look['name'] + '_hair', look['hair'], 0.9)
        parts.append(dome(0.26, (0, -0.02, 1.72), hair, 'head', scale=(1, 1, 0.55)))
        for side in (1, -1):
            parts.append(box((0.05, 0.2, 0.12), (0.235 * side, -0.06, 1.66), hair, 'head', 0.02))
    if look.get('neat'):
        # Short, neat, side-parted hair: a close cap, trimmed sides and a sweep at the front.
        neat = material(look['name'] + '_neat', look['neat'], 0.35)
        parts.append(dome(0.262, (0, -0.015, 1.665), neat, 'head', scale=(1, 1.04, 0.66)))   # a close cap down to the temples
        parts.append(box((0.34, 0.1, 0.06), (0.04, 0.17, 1.8), neat, 'head', 0.025, 1))         # sweep at the front
    if look.get('beard'):
        beard = material(look['name'] + '_beard', look['beard'], 0.95)
        parts.append(box((0.44, 0.14, 0.2), (0, 0.17, 1.42), beard, 'head', 0.07, 1))
        parts.append(box((0.22, 0.06, 0.05), (0, 0.23, 1.52), beard, 'head', 0.02))   # moustache
    if look.get('glasses'):
        rim = material('glasses', 0x2a2d33, 0.3, 0.6)
        for side in (1, -1):
            parts.append(cyl(0.065, 0.02, (0.1 * side, 0.225, 1.6), rim, 'head', 14, rot=(math.pi / 2, 0, 0)))
        parts.append(box((0.08, 0.02, 0.015), (0, 0.23, 1.62), rim, 'head', 0))
    if look.get('specs'):
        # Open wire frames, so the eyes show through.
        rim = material('specs', 0x3a2c20, 0.4, 0.3)
        for side in (1, -1):
            bpy.ops.mesh.primitive_torus_add(location=(0.1 * side, 0.232, 1.6), rotation=(math.pi / 2, 0, 0),
                                             major_radius=0.072, minor_radius=0.011, major_segments=20, minor_segments=6)
            parts.append(finish(bpy.context.active_object, rim, 'head'))
        parts.append(box((0.06, 0.018, 0.016), (0, 0.235, 1.615), rim, 'head', 0))
    return parts


def bind(rig, parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = rig.name + 'Body'
    body.parent = rig
    mod = body.modifiers.new('rig', 'ARMATURE')
    mod.object = rig
    return body


# ── Animation ────────────────────────────────────────────────
def key(rig, frame, pose):
    """pose: {bone: (rx, ry, rz) in degrees, or ('loc', (x, y, z))}."""
    for bn, val in pose.items():
        pb = rig.pose.bones[bn]
        if val and val[0] == 'loc':
            pb.location = val[1]
            pb.keyframe_insert('location', frame=frame)
        else:
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = [math.radians(a) for a in val]
            pb.keyframe_insert('rotation_euler', frame=frame)


ALL = ['root', 'hips', 'spine', 'head', 'arm.L', 'arm.R', 'leg.L', 'leg.R']


def action(rig, name, frames):
    """frames: list of (frame, pose). Every bone not named is keyed at rest."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for f, pose in frames:
        full = {b: (0, 0, 0) for b in ALL}
        full.update(pose)
        loc = full.pop('lift', 0)
        key(rig, f, full)
        key(rig, f, {'root': ('loc', (0, loc, 0))})   # bone Y points up along the root bone
    for fc in getattr(act, 'fcurves', []):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
    # Park it on its own NLA track so the exporter writes every action.
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, frames[0][0], act)
    rig.animation_data.action = None
    return act


def animate(rig, wave=False):
    # Bone X rotation: positive swings a limb backwards, negative forwards.
    action(rig, 'Idle', [
        (1, {'spine': (0, 0, 0), 'arm.L': (0, 0, -4), 'arm.R': (0, 0, 4)}),
        (31, {'spine': (-2, 0, 0), 'head': (3, 0, 0), 'arm.L': (-3, 0, -6), 'arm.R': (-3, 0, 6), 'lift': 0.01}),
        (61, {'spine': (0, 0, 0), 'arm.L': (0, 0, -4), 'arm.R': (0, 0, 4)}),
    ])
    s = 40
    action(rig, 'Run', [
        (1, {'leg.L': (-s, 0, 0), 'leg.R': (s, 0, 0), 'arm.L': (s, 0, -6), 'arm.R': (-s, 0, 6), 'spine': (-8, 0, 3), 'hips': (0, 0, -6)}),
        (5, {'leg.L': (-s * 0.2, 0, 0), 'leg.R': (s * 0.2, 0, 0), 'arm.L': (s * 0.2, 0, -6), 'arm.R': (-s * 0.2, 0, 6), 'spine': (-8, 0, 0), 'lift': 0.07}),
        (9, {'leg.L': (s, 0, 0), 'leg.R': (-s, 0, 0), 'arm.L': (-s, 0, -6), 'arm.R': (s, 0, 6), 'spine': (-8, 0, -3), 'hips': (0, 0, 6)}),
        (13, {'leg.L': (s * 0.2, 0, 0), 'leg.R': (-s * 0.2, 0, 0), 'arm.L': (-s * 0.2, 0, -6), 'arm.R': (s * 0.2, 0, 6), 'spine': (-8, 0, 0), 'lift': 0.07}),
        (17, {'leg.L': (-s, 0, 0), 'leg.R': (s, 0, 0), 'arm.L': (s, 0, -6), 'arm.R': (-s, 0, 6), 'spine': (-8, 0, 3), 'hips': (0, 0, -6)}),
    ])
    action(rig, 'Jump', [
        (1, {'leg.L': (-35, 0, 0), 'leg.R': (10, 0, 0), 'arm.L': (-150, 0, -15), 'arm.R': (-150, 0, 15), 'spine': (5, 0, 0), 'head': (-8, 0, 0)}),
        (11, {'leg.L': (-30, 0, 0), 'leg.R': (14, 0, 0), 'arm.L': (-160, 0, -20), 'arm.R': (-160, 0, 20), 'spine': (6, 0, 0), 'head': (-10, 0, 0)}),
    ])
    action(rig, 'Fall', [
        (1, {'leg.L': (-15, 0, 4), 'leg.R': (12, 0, -4), 'arm.L': (-20, 0, -70), 'arm.R': (-20, 0, 70), 'head': (6, 0, 0)}),
        (9, {'leg.L': (-8, 0, 4), 'leg.R': (18, 0, -4), 'arm.L': (-25, 0, -80), 'arm.R': (-25, 0, 80), 'head': (6, 0, 0)}),
        (17, {'leg.L': (-15, 0, 4), 'leg.R': (12, 0, -4), 'arm.L': (-20, 0, -70), 'arm.R': (-20, 0, 70), 'head': (6, 0, 0)}),
    ])
    action(rig, 'Talk', [
        (1, {'head': (0, 0, 0), 'arm.R': (-25, 0, 10), 'arm.L': (0, 0, -4)}),
        (9, {'head': (6, 0, 4), 'arm.R': (-45, 0, 25), 'arm.L': (0, 0, -4)}),
        (17, {'head': (-2, 0, -3), 'arm.R': (-30, 0, 12), 'arm.L': (-5, 0, -8)}),
        (25, {'head': (5, 0, 2), 'arm.R': (-50, 0, 20), 'arm.L': (0, 0, -4)}),
        (33, {'head': (0, 0, 0), 'arm.R': (-25, 0, 10), 'arm.L': (0, 0, -4)}),
    ])
    if wave:
        action(rig, 'Wave', [
            (1, {'arm.R': (-160, 0, 30), 'head': (0, 0, -6)}),
            (7, {'arm.R': (-160, 0, 0), 'head': (0, 0, -6)}),
            (13, {'arm.R': (-160, 0, 30), 'head': (0, 0, -6)}),
            (19, {'arm.R': (-160, 0, 0), 'head': (0, 0, -6)}),
            (25, {'arm.R': (-160, 0, 30), 'head': (0, 0, -6)}),
        ])


def export(rig, filename):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    for c in rig.children:
        c.select_set(True)
    path = os.path.abspath(os.path.join(OUT, filename))
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True,
        export_animations=True, export_animation_mode='NLA_TRACKS',
        export_apply=True, export_yup=True, export_texcoords=False,
        export_skins=True, export_def_bones=False,
    )
    print('wrote', path, os.path.getsize(path), 'bytes')


CHARACTERS = {
    # The player: a red shirt, a thin black tie and neat dark hair (a nod to 1970s synth-pop stage wear).
    'engineer': dict(name='Engineer', skin=0xe2a982, top=0xc8202a, tie=0x14161a, neat=0x1c1712, trousers=0x1a1c22),
    'merchant': dict(name='Merchant', skin=0x8d5a3b, top=0x2f8f83, apron=0xe9dcc0, hair=0x2a1d17, trousers=0x4a3b2e, wave=True),
    'florist': dict(name='Florist', skin=0xf0c4a0, top=0xd0527a, apron=0x6fae5a, hair=0xc4642c, trousers=0x3e3550, wave=True),
    'porter': dict(name='Porter', skin=0x6b4630, top=0x4c6b3a, hat=0x9a6b3c, trousers=0x3a3328, wave=True),
    'clerk': dict(name='Clerk', skin=0xc68f6a, top=0x2b3a5c, collar=0xe9e2d0, hair=0x9a9a9a, glasses=True, trousers=0x2a2d36, wave=True),
    'organiser': dict(name='Organiser', skin=0xe8b48e, top=0xe8b923, hat=0x2e7d5b, trousers=0x34405a, wave=True),
    # The Measures Floor (Chapter 6).
    'supervisor': dict(name='Supervisor', skin=0xe8c1a0, top=0x9aa3a8, tie=0x2e5a46, neat=0xb8a37a, trousers=0x3a3f46, wave=True),
    'developer': dict(name='Developer', skin=0xa86f4e, top=0x5a7a6a, collar=0xe9e2d0, hair=0x2a1a12, glasses=True, trousers=0x2e3440, wave=True),
    'reviewer': dict(name='Reviewer', skin=0xf1cfb2, top=0xc9b48a, hair=0x7a4a2a, trousers=0x4a4238, wave=True),
    # The Departments (Chapter 7).
    'facilities': dict(name='Facilities', skin=0xd8a47c, top=0xe07b22, collar=0xf0e8d0, hair=0x6a4a2a, trousers=0x3a3f46, wave=True),
    'mover': dict(name='Mover', skin=0x9a6a48, top=0x3a5f8a, hat=0x2a2c30, trousers=0x2e4a6a, wave=True),
    'seller': dict(name='Seller', skin=0xf0c8a8, top=0x2a9d8f, hair=0x1a1a1a, trousers=0x34343c, wave=True),
    'cashier': dict(name='Cashier', skin=0xc89070, top=0x30363e, tie=0xb8902a, neat=0x8a8a8a, glasses=True, trousers=0x26282e, wave=True),
    'storeman': dict(name='Storeman', skin=0x7a4e34, top=0x8a6d2e, hat=0xf0c419, trousers=0x3a3328, wave=True),
    'analyst': dict(name='Analyst', skin=0xe6b896, top=0x5e7fa8, collar=0xe9e2d0, hair=0xb05a2a, glasses=True, trousers=0x3e3a48, wave=True),
    # The Workshop (Chapter 8).
    'manager': dict(name='Manager', skin=0xeab898, top=0x3d4a5c, collar=0xf2efe6, tie=0xc8963a, neat=0x5a3a22, trousers=0x2e3644, wave=True),
    'screens': dict(name='Screens', skin=0xf0c6a6, top=0x4f8f9a, collar=0xe9e2d0, hair=0xa8502c, trousers=0x3a3a48, wave=True),
    'records': dict(name='Records', skin=0xe6bfa0, top=0x8a7a4e, tie=0x5a2e22, neat=0x2a2018, specs=True, trousers=0x4a4434, wave=True),
    'rules': dict(name='Rules', skin=0x9a684a, top=0x7a5a86, apron=0xc9b896, hair=0x3a2a22, trousers=0x34303c, wave=True),
    # The Ferry Terminal (Chapter 9).
    'captain': dict(name='Captain', skin=0x8a5a3e, top=0x22344a, collar=0xf2efe6, hat=0xf3ead8, tie=0xd8684a, trousers=0x1c2430, wave=True),
    'shedkeeper': dict(name='Shedkeeper', skin=0xe0ab88, top=0xe0b02c, beard=0x9a8a78, hair=0x9a8a78, trousers=0x3a4650, wave=True),
    'gilly': dict(name='Gilly', skin=0xd9a77c, top=0x6b4fa0, collar=0xe9e2d0, hair=0xd8d8d8, beard=0xe2e2e2, glasses=True, trousers=0x3b3f48, wave=True),
}

if __name__ == '__main__':
    only = sys.argv[1:] or list(CHARACTERS)
    for cid in only:
        look = CHARACTERS[cid]
        reset()
        _mats.clear()
        rig = armature(look['name'])
        bind(rig, build_body(look))
        animate(rig, wave=look.get('wave', False))
        export(rig, cid + '.glb')
