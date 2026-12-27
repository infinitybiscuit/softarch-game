"""Build Keystone's characters and export them as glTF.

Run from the repo root:
    pip install bpy numpy scipy scikit-image
    python art/characters.py            (everyone, four at a time)
    python art/characters.py engineer   (just the ones named)

Everyone is sculpted in code by art/sculpt.py (see there for how), so the
people are original and can be restyled by editing CHARACTERS below. This file
turns a sculpture into something a phone can draw: a thinned-out mesh, one
painted texture for the whole person, a skeleton, and the animations.

Bones: root > hips > spine > head; arm, fore (forearm) and thigh, shin, foot
on each side. Animations: Idle, Run, Jump, Fall, Talk, Wave.
The character faces -Z in three.js (+Y here, before glTF's axis swap).
"""
import math
import os
import subprocess
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector
from scipy import ndimage
from skimage import measure

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sculpt
from sculpt import Person, step

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'assets', 'models')
FPS = 30
TEX_W, TEX_H = 1536, 768        # the left half is the body, the right half the head
BODY_TRIS, HEAD_TRIS = 5800, 4400


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


# ── From a field to a mesh ───────────────────────────────────
def contour(fn, lo, hi, cell):
    """Marching cubes over a box, evaluated in slices to keep memory down."""
    ax = [np.arange(a, b + cell, cell, np.float32) for a, b in zip(lo, hi)]
    vol = np.empty([len(a) for a in ax], np.float32)
    n = 24
    for i in range(0, len(ax[0]), n):
        g = np.stack(np.meshgrid(ax[0][i:i + n], ax[1], ax[2], indexing='ij'), -1).astype(np.float32)
        vol[i:i + n] = fn(g)
    v, f, _, _ = measure.marching_cubes(vol, 0.0, spacing=(cell,) * 3)
    return v + np.array(lo), f


def thin_out(name, verts, faces, tris):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts.tolist(), [], faces[:, ::-1].tolist())
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    # Drop stray crumbs that marching cubes leaves inside folds.
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me)
    seen, keep = set(), []
    for v0 in bm.verts:
        if v0 in seen:
            continue
        stack, isle = [v0], []
        seen.add(v0)
        while stack:
            v = stack.pop(); isle.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in seen:
                    seen.add(w); stack.append(w)
        if len(isle) < 160:
            keep += isle
    bmesh.ops.delete(bm, geom=keep, context='VERTS')
    bm.to_mesh(me); bm.free()
    mod = ob.modifiers.new('thin', 'DECIMATE')
    mod.ratio = min(1, tris / max(1, len(me.polygons)))
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    return ob


def unwrap(ob, u0, u1):
    """Lay the surface out flat between u0 and u1 across the texture."""
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.004, correct_aspect=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = ob.data.uv_layers.active.data
    a = np.empty(len(uv) * 2, np.float32)
    uv.foreach_get('uv', a)
    a = a.reshape(-1, 2)
    a = (a - a.min(0)) / (a.max(0) - a.min(0)) * 0.992 + 0.004
    a[:, 0] = u0 + a[:, 0] * (u1 - u0)
    uv.foreach_set('uv', a.ravel())


def arrays(ob):
    me = ob.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    vi = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', vi)
    li = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', li)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
    no = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', no)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv)
    return co.reshape(-1, 3)[vi.reshape(-1, 3)], no.reshape(-1, 3)[vi.reshape(-1, 3)], uv.reshape(-1, 2)[li.reshape(-1, 3)]


# ── Paint ────────────────────────────────────────────────────
def bake(person, ob, only, img):
    """Ask the sculpture what every texel looks like, and write it into the images."""
    P, N, UV = arrays(ob)
    W, H = TEX_W, TEX_H
    px = UV * [W, H] - 0.5
    T, X, Y, B = [], [], [], []
    for i, t in enumerate(px):
        x0, y0 = np.floor(t.min(0)).astype(int); x1, y1 = np.ceil(t.max(0)).astype(int)
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        gx, gy = gx.ravel(), gy.ravel()
        (ax, ay), (bx, by), (cx, cy) = t
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9:
            continue
        a = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
        b = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
        c = 1 - a - b
        ok = (a > -0.02) & (b > -0.02) & (c > -0.02) & (gx >= 0) & (gy >= 0) & (gx < W) & (gy < H)
        T.append(np.full(ok.sum(), i)); X.append(gx[ok]); Y.append(gy[ok]); B.append(np.stack([a, b, c], -1)[ok])
    T, X, Y, B = np.concatenate(T), np.concatenate(X), np.concatenate(Y), np.concatenate(B).astype(np.float32)
    p = (P[T] * B[..., None]).sum(1).astype(np.float32)
    nrm = (N[T] * B[..., None]).sum(1)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    f = lambda q: person.field(q, only)

    def chunks(fn, q, n=160000):
        r = [fn(q[i:i + n]) for i in range(0, len(q), n)]
        return [np.concatenate(z) for z in zip(*r)] if isinstance(r[0], tuple) else np.concatenate(r)
    # Slide each point from the thinned mesh onto the true surface.
    for _ in range(2):
        p = p - nrm * np.clip(chunks(f, p), -0.006, 0.006)[:, None].astype(np.float32)
    col, rough, metal, h = chunks(lambda q: person.paint(q, only), p)
    # The true surface normal, with the fine relief added.
    e = 0.0007
    tet = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)
    g = 0
    for k in tet:
        q = p + k * e
        g = g + k * (chunks(f, q) - chunks(lambda r: person.paint(r, only), q)[3])[:, None]
    g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9
    g = np.where((g * nrm).sum(1, keepdims=True) < 0.15, nrm, g)
    # Creases where light struggles to reach.
    ao = np.zeros(len(p), np.float32)
    for d, w in ((0.006, 0.45), (0.015, 0.3), (0.035, 0.25)):
        ao += w * np.clip(chunks(f, p + g.astype(np.float32) * d) / d, 0, 1)
    ao = np.clip(0.35 + 0.65 * ao * 1.12, 0, 1)
    # Into each triangle's own tangent frame, worked out the way three.js does it.
    e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
    d1, d2 = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]
    det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
    det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]
    tan = ((e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det)[T]
    bit = ((e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det)[T]
    tan = tan - nrm * (tan * nrm).sum(1, keepdims=True); bit = bit - nrm * (bit * nrm).sum(1, keepdims=True)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9; bit /= np.linalg.norm(bit, axis=1, keepdims=True) + 1e-9
    tn = np.stack([(g * tan).sum(1), (g * bit).sum(1), np.maximum((g * nrm).sum(1), 0.05)], 1)
    tn /= np.linalg.norm(tn, axis=1, keepdims=True)
    img['col'][Y, X] = col * (0.45 + 0.55 * ao)[:, None]
    img['nor'][Y, X] = tn * 0.5 + 0.5
    img['orm'][Y, X] = np.stack([ao, rough, metal], 1)
    img['hit'][Y, X] = True


def image(name, arr, scale=1):
    """A numpy picture as a Blender image, bled outwards past the seams first."""
    a = arr
    if scale > 1:
        a = a.reshape(a.shape[0] // scale, scale, a.shape[1] // scale, scale, 3).mean((1, 3))
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False)
    if name != 'col':
        im.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = a
    im.pixels.foreach_set(px.ravel())
    path = os.path.join(tempfile.mkdtemp(), name + '.png')
    im.filepath_raw = path
    im.file_format = 'PNG'
    im.save()
    return bpy.data.images.load(path)


def material(img):
    near = ndimage.distance_transform_edt(~img['hit'], return_distances=False, return_indices=True)
    pic = {k: img[k][near[0], near[1]] for k in ('col', 'nor', 'orm')}
    m = bpy.data.materials.new('Person')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']

    def tex(key, scale):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image(key, pic[key], scale)
        if key != 'col':
            t.image.colorspace_settings.name = 'Non-Color'
        return t
    nt.links.new(tex('col', 1).outputs['Color'], b.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tex('nor', 1).outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tex('orm', 2).outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
    return m


# ── Bones and weights ────────────────────────────────────────
S, E, W = sculpt.SHOULDER, sculpt.ELBOW, sculpt.WRIST
BONES = {
    'root': ((0, 0, 0), (0, 0, 0.3), None),
    'hips': ((0, 0, 0.93), (0, 0, 1.03), 'root'),
    'spine': ((0, 0, 1.03), (0, 0, 1.46), 'hips'),
    'head': ((0, -0.02, 1.53), (0, -0.02, 1.80), 'spine'),
}
for _s, _n in ((1, 'L'), (-1, 'R')):
    BONES['arm.' + _n] = ((_s * S[0], S[1], S[2]), (_s * S[0], S[1], E[2]), 'spine')
    BONES['fore.' + _n] = ((_s * E[0], E[1], E[2]), (_s * E[0], E[1], W[2]), 'arm.' + _n)
    BONES['leg.' + _n] = ((_s * 0.09, 0, 0.90), (_s * 0.09, 0, 0.505), 'hips')
    BONES['shin.' + _n] = ((_s * 0.097, 0.0, 0.505), (_s * 0.097, 0.0, 0.10), 'leg.' + _n)
    BONES['foot.' + _n] = ((_s * 0.10, -0.022, 0.085), (_s * 0.10, -0.022, 0.0), 'shin.' + _n)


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


def weigh(person, ob, only):
    """How much each bone moves each point: soft at the joints, solid in between."""
    n = len(ob.data.vertices)
    co = np.empty(n * 3, np.float32); ob.data.vertices.foreach_get('co', co)
    p = co.reshape(-1, 3)
    z, ax = p[:, 2], np.abs(p[:, 0])
    w = {b: np.zeros(n, np.float32) for b in BONES}
    head = step(1.485, 1.575, z)
    if only == 'head':
        long = step(1.60, 1.50, z) * (p[:, 1] < -0.03) if person.style == 'long' else 0
        head = np.maximum(step(1.485, 1.565, z), long)
        w['head'], w['spine'] = head, 1 - head
    else:
        ds = person.parts(p, 'body')
        arm_d = np.minimum(np.minimum(ds['sleeve'], ds['hand']), ds['cuff'])
        body_d = np.minimum(np.minimum(person.torso(p), ds['trousers']), np.minimum(ds['shoe'], ds['apron']))
        arm = step(-0.012, 0.012, body_d - arm_d)
        arm = np.where(z > 1.33, step(0.128, 0.208, ax) * step(1.30, 1.35, z) + arm * (1 - step(1.30, 1.35, z)), arm)
        arm = np.where((z < 1.30) & (ax < 0.15), 0, arm)
        fore = step(E[2] + 0.055, E[2] - 0.055, z)
        leg = step(0.955, 0.830, z)
        shin = step(0.505 + 0.06, 0.505 - 0.06, z)
        foot = step(0.125, 0.075, z)
        ap = (ds['apron'] < np.minimum(ds['trousers'], ds['shoe']))
        leg = np.where(ap, leg * 0.45, leg); shin = np.where(ap, 0, shin)
        side = np.where(p[:, 0] >= 0, 1, 0)
        soft = np.clip(p[:, 0] / 0.03 * 0.5 + 0.5, 0, 1)          # the two legs share the middle
        spine = step(0.965, 1.075, z)
        rest = 1 - arm
        w['head'] = rest * head
        w['spine'] = rest * (1 - head) * spine
        w['hips'] = rest * (1 - spine) * (1 - leg)
        for nme, s, sf in (('L', side, soft), ('R', 1 - side, 1 - soft)):
            w['arm.' + nme] = arm * (1 - fore) * s
            w['fore.' + nme] = arm * fore * s
            w['leg.' + nme] = rest * (1 - spine) * leg * (1 - shin) * sf
            w['shin.' + nme] = rest * leg * shin * (1 - foot) * s
            w['foot.' + nme] = rest * leg * shin * foot * s
    for b, a in w.items():
        g = ob.vertex_groups.new(name=b)
        for i in np.nonzero(a > 0.004)[0]:
            g.add([int(i)], float(a[i]), 'REPLACE')


def wire(points, r, seg=6, closed=False):
    """A thin round wire through some points, for spectacles."""
    cu = bpy.data.curves.new('wire', 'CURVE')
    cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.resolution_u = 2
    sp = cu.splines.new('POLY')
    sp.points.add(len(points) - 1)
    for a, b in zip(sp.points, points):
        a.co = (*b, 1)
    sp.use_cyclic_u = closed
    ob = bpy.data.objects.new('wire', cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.shade_smooth()
    return bpy.context.active_object


def spectacles(look):
    if not (look.get('glasses') or look.get('specs')):
        return []
    r = 0.0011 if look.get('specs') else 0.0019
    out = []
    for s in (1, -1):
        c = Vector((s * 0.0325, 0.0985, 1.6850))
        rim = []
        for i in range(20):
            a = 2 * math.pi * i / 20
            ex = 1.0 if look.get('specs') else 0.62
            rx, rz = 0.0215, 0.0190 if look.get('specs') else 0.0165
            ca, sa = math.cos(a), math.sin(a)
            x = rx * math.copysign(abs(ca) ** ex, ca); z = rz * math.copysign(abs(sa) ** ex, sa)
            rim.append(c + Vector((x, -5.0 * max(0, x * s) ** 2 - 0.10 * abs(x) * (x * s > 0), z)))
        out.append(wire(rim, r, closed=True))
        out.append(wire([(s * 0.0535, 0.0930, 1.690), (s * 0.0745, 0.070, 1.690), (s * 0.0830, 0.010, 1.688), (s * 0.0825, -0.010, 1.680)], r))
    out.append(wire([(-0.0115, 0.0990, 1.690), (0, 0.1035, 1.6925), (0.0115, 0.0990, 1.690)], r))
    return out


def build(look):
    """The whole person: returns the rig with its skinned, painted mesh."""
    person = Person(look)
    body = thin_out('body', *contour(lambda p: person.field(p, 'body'), (-0.36, -0.21, -0.01), (0.36, 0.26, 1.565), 0.0052), BODY_TRIS)
    head = thin_out('head', *contour(lambda p: smax_low(person.field(p, 'head'), p, person.style == 'long'), (-0.135, -0.165, 1.44 if person.style == 'long' else 1.455), (0.135, 0.165, 1.86), 0.0030), HEAD_TRIS)
    unwrap(body, 0.0, 0.5)
    unwrap(head, 0.5, 1.0)
    img = {k: np.zeros((TEX_H, TEX_W, 3), np.float32) for k in ('col', 'nor', 'orm')}
    img['hit'] = np.zeros((TEX_H, TEX_W), bool)
    bake(person, body, 'body', img)
    bake(person, head, 'head', img)
    extra = spectacles(look)
    if extra:   # their paint is a little dark patch kept in the corner of the picture
        s = slice(TEX_H - 6, TEX_H), slice(TEX_W // 2 - 4, TEX_W // 2 + 4)
        img['col'][s] = [0.10, 0.08, 0.07] if look.get('glasses') else [0.45, 0.36, 0.22]
        img['nor'][s] = [0.5, 0.5, 1.0]; img['orm'][s] = [1, 0.25, 0.7]; img['hit'][s] = True
        for o in extra:
            lay = o.data.uv_layers.new(name='UVMap')
            lay.data.foreach_set('uv', [0.5, 1 - 2 / TEX_H] * len(o.data.loops))
            g = o.vertex_groups.new(name='head')
            g.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    mat = material(img)
    weigh(person, body, 'body')
    weigh(person, head, 'head')
    rig = armature(look['name'])
    bpy.ops.object.select_all(action='DESELECT')
    for o in [head, body, *extra]:
        o.data.uv_layers[0].name = 'UVMap'
        o.data.materials.clear(); o.data.materials.append(mat)
        o.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = look['name'] + 'Body'
    ob.parent = rig
    mod = ob.modifiers.new('rig', 'ARMATURE')
    mod.object = rig
    return rig


def smax_low(d, p, long):
    """Trim the head's open neck below the collar."""
    return d if long else np.maximum(d, 1.466 - p[..., 2])


# ── Animation ────────────────────────────────────────────────
def key(rig, frame, pose, lift=0.0):
    for bn in BONES:
        pb = rig.pose.bones[bn]
        pb.rotation_mode = 'XYZ'
        x, y, z = pose.get(bn, (0, 0, 0))
        if '.' in bn:      # limb bones hang downwards, so their X axis turns the other way
            x = -x
        pb.rotation_euler = [math.radians(a) for a in (x, y, z)]
        pb.keyframe_insert('rotation_euler', frame=frame)
    pb = rig.pose.bones['root']
    pb.location = (0, lift, 0)                      # bone Y points up along the root bone
    pb.keyframe_insert('location', frame=frame)


def action(rig, name, frames):
    """frames: list of (frame, pose, lift). Bones not named stay at rest."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for f, pose, *lift in frames:
        key(rig, f, pose, *lift)
    # Park it on its own NLA track so the exporter writes every action.
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, int(frames[0][0]), act)
    rig.animation_data.action = None


def animate(rig, wave=False):
    # X rotation: on a limb, negative swings it forwards. A knee bends with a
    # positive X, an elbow with a negative one. On the spine, negative leans forwards.
    rest = {'fore.L': (-14, 0, 0), 'fore.R': (-14, 0, 0), 'arm.L': (2, 0, -1), 'arm.R': (2, 0, 1)}
    idle = []
    for i in range(9):                              # breathing, with the weight shifting from foot to foot
        a = 2 * math.pi * i / 8
        b, s = math.sin(a * 2), math.sin(a)
        idle.append((1 + i * 15, {**rest, 'spine': (0.8 * b, 0, -0.8 * s), 'head': (-0.8 * b - 1, 5 * math.sin(a + 0.6), 0.6 * s),
                                  'hips': (0, 0, 1.0 * s), 'leg.L': (0, 0, -1.0 * s), 'leg.R': (0, 0, -1.0 * s),
                                  'arm.L': (2 + b, 0, -1 - 0.8 * b), 'arm.R': (2 + b, 0, 1 + 0.8 * b),
                                  'fore.L': (-15 - 2 * s, 0, 0), 'fore.R': (-15 + 2 * s, 0, 0)}, 0.0))
    action(rig, 'Idle', idle)
    run = []
    for i in range(17):
        a = 2 * math.pi * i / 16
        pose = {'spine': (-9, 7 * math.cos(a), 0), 'hips': (-3, -6 * math.cos(a), 1.5 * math.sin(a)), 'head': (6, -3 * math.cos(a), 0)}
        for n, ph, sg in (('L', a, 1), ('R', a + math.pi, -1)):
            c, s = math.cos(ph), math.sin(ph)
            pose['leg.' + n] = (-14 - 38 * c, 0, 0)
            pose['shin.' + n] = (16 + 78 * max(0, -math.sin(ph - 0.35)) ** 1.3 + 14 * max(0, s), 0, 0)
            pose['foot.' + n] = (-8 * c + 22 * max(0, math.sin(ph - 0.9)), 0, 0)
            pose['arm.' + n] = (6 + 34 * c, 0, -5 * sg)
            pose['fore.' + n] = (-82 + 16 * c, 0, 0)
        run.append((1 + i, pose, -0.030 + 0.055 * abs(math.sin(a))))
    action(rig, 'Run', run)
    up = {'leg.L': (-58, 0, 0), 'shin.L': (72, 0, 0), 'leg.R': (6, 0, 0), 'shin.R': (32, 0, 0), 'foot.L': (18, 0, 0), 'foot.R': (28, 0, 0),
          'arm.L': (34, 0, -14), 'fore.L': (-62, 0, 0), 'arm.R': (-74, 0, 12), 'fore.R': (-58, 0, 0), 'spine': (-6, 0, 0), 'head': (4, 0, 0)}
    action(rig, 'Jump', [(1, up), (11, {**up, 'leg.L': (-50, 0, 0), 'arm.R': (-84, 0, 16)})])
    fall = lambda k: {'leg.L': (-26 + k, 0, -3), 'shin.L': (34, 0, 0), 'leg.R': (4 - k, 0, 3), 'shin.R': (30 + k, 0, 0), 'foot.L': (20, 0, 0), 'foot.R': (20, 0, 0),
                      'arm.L': (-14, 0, -48 - k), 'arm.R': (-14, 0, 48 + k), 'fore.L': (-34, 0, 0), 'fore.R': (-34, 0, 0), 'spine': (-5, 0, 0), 'head': (-6, 0, 0)}
    action(rig, 'Fall', [(1, fall(0)), (9, fall(6)), (17, fall(0))])
    talk = []
    for i, (hx, hy, ax_, fx, lx) in enumerate([(0, 0, -16, -62, -14), (-4, 5, -26, -88, -16), (2, -4, -20, -70, -30), (-5, 3, -30, -96, -44), (1, -2, -18, -66, -22), (0, 0, -16, -62, -14)]):
        talk.append((1 + i * 11, {**rest, 'head': (hx, hy, 0), 'spine': (0, hy * 0.4, 0), 'arm.R': (ax_, 0, 5), 'fore.R': (fx, 0, 0), 'arm.L': (0, 0, -2), 'fore.L': (lx, 0, 0)}))
    action(rig, 'Talk', talk)
    if wave:
        w = lambda k: {**rest, 'head': (0, 0, -3), 'arm.R': (-46, 0, 62), 'fore.R': (-30, 0, 84 + k), 'spine': (0, 0, 1)}
        action(rig, 'Wave', [(1, w(-16)), (8, w(18)), (15, w(-16)), (22, w(18)), (29, w(-16))])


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
        export_apply=False, export_yup=True, export_texcoords=True,
        export_image_format='WEBP', export_image_quality=80,
        export_skins=True, export_def_bones=False,
    )
    print('wrote', path, os.path.getsize(path), 'bytes')


# What each person looks like. Colours are 0xRRGGBB.
#   skin, hair, eyes, top, trousers, shoes    colours (hair also colours the brows)
#   style      short, neat (side parting), crop, balding, curly, bob, long, bun
#   fem, girth (metres round the middle), age (0 to 1), stubble (0 to 1), jaw, nose
#   jacket     a suit jacket in the top colour, over a shirt in the collar colour
#   collar     shirt collar colour; tie, tie_wide, tie_stripe; apron; stripe (reflective bands)
#   hat        colour, with hat_kind cap, hard or captain; beard; glasses or specs (thin wire)
CHARACTERS = {
    # The player: a red shirt, a thin black tie and neat dark hair (a nod to 1970s synth-pop stage wear).
    'engineer': dict(name='Engineer', skin=0xdba583, top=0xb81c26, tie=0x101114, tie_wide=0.25, hair=0x1f1712, style='neat', trousers=0x1c1e24, shoes=0x141210, age=0.2),
    'merchant': dict(name='Merchant', skin=0x8d5a3b, top=0x2b7f75, apron=0xd8ccb0, hair=0x1c1410, style='curly', trousers=0x4a3b2e, age=0.4, stubble=0.5, wave=True),
    'florist': dict(name='Florist', fem=True, skin=0xecc0a0, top=0xb84a6c, apron=0x5f8a50, hair=0xa8562a, style='bun', eyes=0x4a7058, trousers=0x3e3550, wave=True),
    'porter': dict(name='Porter', skin=0x6b4630, top=0x4c613a, hat=0x7d5a38, hair=0x14100c, style='crop', trousers=0x3a3328, stubble=0.6, girth=0.012, wave=True),
    'clerk': dict(name='Clerk', skin=0xc08a66, top=0x2b3a5c, jacket=True, collar=0xe9e2d0, hair=0x8c8c8c, style='short', glasses=True, trousers=0x2a2d36, age=0.7, wave=True),
    'organiser': dict(name='Organiser', fem=True, skin=0xe2b090, top=0xc99a20, hat=0x2e6d50, hair=0x5a3820, style='bob', trousers=0x34405a, wave=True),
    # The Measures Floor (Chapter 6).
    'supervisor': dict(name='Supervisor', skin=0xe3bc9c, top=0xb4bcc0, tie=0x2e5a46, hair=0xa08a62, style='neat', trousers=0x3a3f46, age=0.6, girth=0.02, wave=True),
    'developer': dict(name='Developer', fem=True, skin=0xa06a4a, top=0x55705f, collar=0xe9e2d0, hair=0x201510, style='curly', glasses=True, trousers=0x2e3440, wave=True),
    'reviewer': dict(name='Reviewer', fem=True, skin=0xeac6aa, top=0xb8a47c, hair=0x64402a, style='long', eyes=0x5a7080, trousers=0x4a4238, wave=True),
    # The Departments (Chapter 7).
    'facilities': dict(name='Facilities', skin=0xd09c76, top=0xc8651c, stripe=True, collar=0xe0d4b8, hair=0x5a3f26, style='short', trousers=0x3a3f46, stubble=0.7, girth=0.015, wave=True),
    'mover': dict(name='Mover', skin=0x92623f, top=0x365880, hat=0x2a2c30, hair=0x16110d, style='crop', trousers=0x2e4a6a, stubble=0.5, wave=True),
    'seller': dict(name='Seller', fem=True, skin=0xe8c0a0, top=0x28867a, jacket=True, collar=0xeee9df, hair=0x15110f, style='bob', trousers=0x2c2c34, wave=True),
    'cashier': dict(name='Cashier', skin=0xc08a6a, top=0x30363e, jacket=True, collar=0xe6e2d8, tie=0x9a7424, hair=0x7c7c7c, style='balding', glasses=True, trousers=0x26282e, age=0.8, wave=True),
    'storeman': dict(name='Storeman', skin=0x744a31, top=0x80652c, hat=0xe0ae14, hat_kind='hard', hair=0x120e0b, style='crop', trousers=0x3a3328, stubble=0.4, age=0.5, wave=True),
    'analyst': dict(name='Analyst', fem=True, skin=0xe0b292, top=0x587698, collar=0xe9e2d0, hair=0x9a4e26, style='long', glasses=True, eyes=0x55745a, trousers=0x3e3a48, wave=True),
    # The Workshop (Chapter 8).
    'manager': dict(name='Manager', skin=0xe2b294, top=0x3a4658, jacket=True, collar=0xf0ede4, tie=0xb0822e, tie_stripe=True, hair=0x50341f, style='neat', eyes=0x56707e, trousers=0x323c4c, age=0.55, girth=0.018, wave=True),
    'screens': dict(name='Screens', fem=True, skin=0xe9c0a2, top=0x477f8a, hair=0x8c4424, style='bob', eyes=0x4c6c50, trousers=0x3a3a48, wave=True),
    'records': dict(name='Records', skin=0xdfb99a, top=0x7a6c46, collar=0xe4dcc6, tie=0x5a2e22, hair=0x241b14, style='neat', specs=True, trousers=0x4a4434, age=0.5, wave=True),
    'rules': dict(name='Rules', fem=True, skin=0x93624a, top=0x6e5278, apron=0xb8a886, hair=0x2a1e18, style='bun', trousers=0x34303c, age=0.5, wave=True),
    # The Ferry Terminal (Chapter 9).
    'captain': dict(name='Captain', fem=True, skin=0x7d5038, top=0x1e2e42, jacket=True, collar=0xf0ede4, hat=0xeae4d4, hat_kind='captain', tie=0x15191f, hair=0x15100d, style='bun', trousers=0x1c2430, age=0.4, wave=True),
    'shedkeeper': dict(name='Shedkeeper', skin=0xd49e7c, top=0xb58a1e, beard=0x8a7c6c, hair=0x8a7c6c, style='balding', eyes=0x5a7078, trousers=0x35414c, age=0.9, girth=0.026, wave=True),
    'gilly': dict(name='Gilly', skin=0xcf9d76, top=0x5e4688, collar=0xe4dccb, hair=0xcfcdc8, style='short', beard=0xd6d3cc, glasses=True, eyes=0x4c6a80, trousers=0x3b3f48, age=0.9, girth=0.01, wave=True),
}


def main(cid):
    look = CHARACTERS[cid]
    reset()
    rig = build(look)
    animate(rig, wave=look.get('wave', False))
    export(rig, cid + '.glb')


if __name__ == '__main__':
    todo = sys.argv[1:] or list(CHARACTERS)
    if len(todo) == 1:
        main(todo[0])
    else:   # each in its own process, a few at a time
        jobs = max(1, os.cpu_count() or 1)
        running, bad = [], []
        while todo or running:
            while todo and len(running) < jobs:
                c = todo.pop(0)
                running.append((c, subprocess.Popen([sys.executable, os.path.abspath(__file__), c], stdout=subprocess.DEVNULL)))
            c, pr = running.pop(0)
            (bad.append(c) if pr.wait() else print('built', c))
        if bad:
            sys.exit(f'failed: {bad}')
