"""Build Keystone's environment props in Blender and export them as glTF.

Run from the repo root (needs Blender as a Python module: pip install bpy):
    python art/props.py          (both packs)
    python art/props.py act2     (only the Act 2 pack)

Each prop is one mesh with per-face vertex colours, so the game can draw many
copies as one instanced mesh. Faces painted a timber colour go in a second
material, so the game can give them wood grain. A second set of texture
coordinates says what each face is made of (paint, steel, iron or glass),
and soft shading in the corners is baked into the vertex colours. Every prop is centred on
its bounding box and sized exactly like the collision box the game already
uses for it, so a model can replace a plain box without moving anything.
Axes here: x = width, y = depth, z = height. "Front" is +x for the rack.
"""
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'assets', 'models')


def srgb(h):
    """0xRRGGBB as picked by eye. Byte colour layers store sRGB, so no conversion."""
    return [((h >> s) & 255) / 255 for s in (16, 8, 0)] + [1.0]


def is_wood(h):
    """Is this a timber colour? (web/src/build.js uses the same rule.)"""
    r, g, b = ((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255
    hi, lo = max(r, g, b), min(r, g, b)
    if hi == lo or r != hi or b != lo:
        return False
    hue, sat, light = 60 * (g - b) / (hi - lo), (hi - lo) / hi, (hi + lo) / 2
    return 21 <= hue <= 41 and 0.26 <= sat <= 0.66 and light < 0.66


# What a face is made of: its column in the little lookup picture in web/src/props.js.
PAINT, STEEL, DARK_IRON, GLASSY = 0, 1, 2, 3


def made_of(h, metal):
    r, g, b = ((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255
    hi, lo = max(r, g, b), min(r, g, b)
    sat = (hi - lo) / hi if hi else 0
    if h in (0x2a4450, 0x3a4a56, 0x7fa6b4):
        return GLASSY
    if h == 0xb8c0c4 or (metal >= 0.25 and sat < 0.22 and 0.42 < hi < 0.86):
        return STEEL
    if metal >= 0.25 and sat < 0.3 and hi <= 0.42:
        return DARK_IRON
    return PAINT


def rounder(r, segs):
    """Enough sides to look round close up. Few-sided shapes (4 to 8) are meant to be that way."""
    return segs if segs < 10 else max(segs, 28 if r > 0.5 else 22 if r > 0.12 else 14)


SOFT_FROM = 0.09     # boxes thinner than this keep hard edges (nobody would see them, and they cost triangles)


class Prop:
    """Collects bevelled boxes and cylinders into one mesh with vertex colours."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new('Color')
        self.tag = self.bm.faces.layers.int.new('paint')

    def _paint(self, faces, color):
        c = srgb(color)
        for f in faces:
            f[self.tag] = color
            f.smooth = True
            for loop in f.loops:
                loop[self.col] = c

    def box(self, size, centre, color, bevel=0.0, rot_z=0.0):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=Vector(size), verts=tmp.verts)
        if not bevel and min(size) >= SOFT_FROM:
            bevel = min(0.014, min(size) * 0.12)      # nothing real has a perfectly sharp edge
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges, offset=min(bevel, min(size) * 0.45), segments=2 if bevel > 0.03 else 1, affect='EDGES', profile=0.5)
        if rot_z:
            bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=__import__('mathutils').Matrix.Rotation(rot_z, 3, 'Z'))
        bmesh.ops.translate(tmp, vec=Vector(centre), verts=tmp.verts)
        self._merge(tmp, color)

    def cyl(self, r, depth, centre, color, axis='Z', segs=12):
        tmp = bmesh.new()
        segs = rounder(r, segs)
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=depth)
        from mathutils import Matrix
        if axis == 'X':
            bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
        elif axis == 'Y':
            bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
        bmesh.ops.translate(tmp, vec=Vector(centre), verts=tmp.verts)
        self._merge(tmp, color)

    def beam(self, p0, p1, w, color, h=None):
        """A square-section bar from point p0 to point p1 (for legs, chains and braces)."""
        a, b = Vector(p0), Vector(p1)
        d = b - a
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=Vector((w, h or w, d.length)), verts=tmp.verts)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=rot)
        bmesh.ops.translate(tmp, vec=(a + b) / 2, verts=tmp.verts)
        self._merge(tmp, color)

    def frustum(self, r1, r2, depth, centre, color, segs=12, spin=0.0):
        """A cone with its top cut off: r1 at the bottom, r2 at the top. segs=4 gives a square one."""
        from mathutils import Matrix
        tmp = bmesh.new()
        if segs >= 12:
            segs = rounder(max(r1, r2), segs)
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=segs, radius1=r1, radius2=r2, depth=depth)
        if spin:
            bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(spin, 3, 'Z'))
        bmesh.ops.translate(tmp, vec=Vector(centre), verts=tmp.verts)
        self._merge(tmp, color)

    def dome(self, r, centre, color, segs=16, rings=8, squash=1.0):
        """The top half of a sphere, sitting on its flat side."""
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=rounder(r, segs), v_segments=max(rings, 12), radius=r)
        bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if v.co.z < -1e-4], context='VERTS')
        for v in tmp.verts:
            v.co.z *= squash
        bmesh.ops.translate(tmp, vec=Vector(centre), verts=tmp.verts)
        self._merge(tmp, color)

    def slab(self, size, centre, rot, color, bevel=0.0):
        """A box turned any way you like: rot is (x, y, z) in radians."""
        from mathutils import Euler
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=Vector(size), verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges, offset=bevel, segments=1, affect='EDGES', profile=0.5)
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Euler(rot).to_matrix())
        bmesh.ops.translate(tmp, vec=Vector(centre), verts=tmp.verts)
        self._merge(tmp, color)

    def prism(self, outline, z0, z1, color):
        """A flat outline [(x, y), ...], going anticlockwise, pulled up from z0 to z1."""
        tmp = bmesh.new()
        lo = [tmp.verts.new((x, y, z0)) for x, y in outline]
        hi = [tmp.verts.new((x, y, z1)) for x, y in outline]
        n = len(outline)
        tmp.faces.new(hi)
        tmp.faces.new(lo[::-1])
        for i in range(n):
            j = (i + 1) % n
            tmp.faces.new((lo[i], lo[j], hi[j], hi[i]))
        self._merge(tmp, color)

    def _merge(self, tmp, color):
        me = bpy.data.meshes.new('tmp')
        tmp.to_mesh(me)
        tmp.free()
        before = set(self.bm.faces)
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        self.bm.faces.ensure_lookup_table()
        self._paint([f for f in self.bm.faces if f not in before], color)

    def build(self, rough=0.6, metal=0.3):
        me = bpy.data.meshes.new(self.name)
        woody = self._finish(metal)
        self.bm.to_mesh(me)
        self.bm.free()
        me.set_sharp_from_angle(angle=math.radians(36))
        me.color_attributes.active_color_name = 'Color'
        me.color_attributes.render_color_index = me.color_attributes.find('Color')
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        m = bpy.data.materials.new(self.name + 'Mat')
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = metal
        attr = m.node_tree.nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Color'
        m.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
        me.materials.append(m)
        if woody:
            w = m.copy()
            w.name = self.name + 'Wood'
            me.materials.append(w)
        mod = obj.modifiers.new('normals', 'WEIGHTED_NORMAL')     # flat faces stay flat, bevels catch the light
        mod.keep_sharp = True
        return obj

    def _finish(self, metal):
        """Texture coordinates in metres, what each face is made of, and shading in the corners."""
        bm = self.bm
        bm.verts.ensure_lookup_table()
        bm.normal_update()
        uv = bm.loops.layers.uv.new('UVMap')
        kind = bm.loops.layers.uv.new('Kind')
        tree = BVHTree.FromBMesh(bm)
        low = min(v.co.z for v in bm.verts)
        big = max((v.co - bm.verts[0].co).length for v in bm.verts) if len(bm.verts) else 1
        reach = min(1.1, max(0.25, big * 0.35))
        rays = []
        for i in range(20):                                       # evenly spread over a hemisphere
            t = (i + 0.5) / 20
            r, a = math.sqrt(t), i * 2.399963
            rays.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - t)))
        woody = False
        for f in bm.faces:
            n = f.normal
            wood = is_wood(f[self.tag])
            woody |= wood
            f.material_index = 1 if wood else 0
            k = (made_of(f[self.tag], metal) + 0.5) / 4
            ax = max(range(3), key=lambda i: abs(n[i]))
            mid = f.calc_center_median()
            u = n.orthogonal().normalized()
            v = n.cross(u)
            span = [max(l.vert.co[i] for l in f.loops) - min(l.vert.co[i] for l in f.loops) for i in range(3)]
            for l in f.loops:
                c = l.vert.co
                a, b = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[ax]
                sa, sb = ((span[1], span[2]), (span[0], span[2]), (span[0], span[1]))[ax]
                if wood and sa > sb:
                    a, b = b, a                                   # grain runs the long way
                l[uv].uv = (a, b)
                l[kind].uv = (k, 0.5)
                at = c + (mid - c) * min(0.25, 0.02 / max((mid - c).length, 1e-4)) + n * 0.004
                open_ = 0.0
                for x, y, z in rays:
                    d = u * x + v * y + n * z
                    hit = tree.ray_cast(at, d, reach)[3]
                    if d.z < 0 and low > -0.2:                    # the ground gets in the way too
                        g = (at.z - low) / -d.z
                        hit = g if hit is None else min(hit, g)
                    open_ += 1.0 if hit is None or hit > reach else hit / reach
                shade = 0.58 + 0.42 * open_ / len(rays)
                col = l[self.col]
                l[self.col] = (col[0] * shade, col[1] * shade, col[2] * shade, 1.0)
        return woody


def rack():
    """A 42U server rack, 1.1 wide (front to back along x), 2.4 tall, 1.2 deep."""
    p = Prop('Rack')
    W, H, D = 1.1, 2.4, 1.2
    body, door, slat, steel, label = 0x22272f, 0x2c323c, 0x3b4350, 0x9aa3ad, 0x3b7bd4
    p.box((W - 0.06, D, H - 0.1), (0, 0, 0.02), body, 0.03)                      # cabinet
    p.box((W, D + 0.02, 0.06), (0, 0, H / 2 - 0.03), body, 0.02)                 # top cap
    p.box((W, D + 0.02, 0.08), (0, 0, -H / 2 + 0.12), body, 0.02)                # plinth
    for sx in (-1, 1):                                                           # feet
        for sy in (-1, 1):
            p.cyl(0.035, 0.08, (sx * (W / 2 - 0.08), sy * (D / 2 - 0.08), -H / 2 + 0.04), steel, segs=8)
    fx = W / 2 - 0.02                                                            # front door
    p.box((0.04, D - 0.12, H - 0.36), (fx, 0, 0.03), door, 0.01)
    for i in range(16):                                                          # perforated slats
        z = -H / 2 + 0.32 + i * 0.12
        p.box((0.02, D - 0.24, 0.07), (fx + 0.025, 0, z), slat, 0.008)
    p.box((0.05, 0.04, 0.32), (fx + 0.04, D / 2 - 0.13, 0.1), steel, 0.01)        # handle
    p.box((0.01, 0.3, 0.05), (fx + 0.03, 0, H / 2 - 0.16), label, 0.0)           # asset label
    for sy in (-1, 1):                                                           # side panel seams
        p.box((0.9, 0.01, 0.02), (0, sy * (D / 2 + 0.003), 0.4), slat, 0.0)
        p.box((0.9, 0.01, 0.02), (0, sy * (D / 2 + 0.003), -0.4), slat, 0.0)
    return p.build(rough=0.5, metal=0.5)


def door_frame():
    """The steel frame round a world door: 4.6 wide, 4.6 tall, 0.8 deep, opening 3.4 by 4."""
    p = Prop('DoorFrame')
    steel, dark, yellow, black = 0x3d4752, 0x262c33, 0xf2c230, 0x1c1f24
    for sx in (-1, 1):
        p.box((0.6, 0.8, 4.0), (sx * 2.0, 0, -0.3), steel, 0.05)                  # pillars
        p.box((0.7, 0.9, 0.2), (sx * 2.0, 0, -2.2), dark, 0.03)                   # pillar feet
        for i in range(8):                                                       # hazard stripes on the inner edge
            p.box((0.04, 0.82, 0.25), (sx * 1.69, 0, -2.0 + i * 0.5 + 0.12), yellow if i % 2 else black, 0.0)
    p.box((4.6, 0.8, 0.6), (0, 0, 2.0), steel, 0.05)                             # lintel
    p.box((4.7, 0.9, 0.12), (0, 0, 2.3 - 0.06), dark, 0.03)                       # cap
    for sx in (-1, 1):                                                           # bolts
        for z in (1.85, 2.15):
            p.cyl(0.05, 0.84, (sx * 1.9, 0, z), dark, axis='Y', segs=8)
    return p.build(rough=0.45, metal=0.6)


def platform():
    """A module platform: 3.6 square, 0.8 thick, with a tread plate and an underside truss."""
    p = Prop('Platform')
    body, plate, tread, rim, strut = 0x2f3a48, 0x3c4859, 0x4a5a70, 0x222a36, 0x1e2630
    p.box((3.6, 3.6, 0.3), (0, 0, 0.25), body, 0.06)                             # deck slab
    p.box((3.3, 3.3, 0.04), (0, 0, 0.41), plate, 0.01)                           # tread plate
    for i in range(7):                                                           # raised tread bars
        for j in range(7):
            rot = math.pi / 4 if (i + j) % 2 else -math.pi / 4
            p.box((0.16, 0.04, 0.02), (-1.35 + i * 0.45, -1.35 + j * 0.45, 0.435), tread, 0.0, rot_z=rot)
    for sx in (-1, 1):                                                           # rims
        p.box((0.1, 3.6, 0.12), (sx * 1.75, 0, 0.4), rim, 0.02)
        p.box((3.6, 0.1, 0.12), (0, sx * 1.75, 0.4), rim, 0.02)
    for sx in (-1, 1):                                                           # underside girders
        p.box((0.2, 3.2, 0.4), (sx * 1.2, 0, -0.1), strut, 0.03)
        p.box((3.2, 0.2, 0.4), (0, sx * 1.2, -0.1), strut, 0.03)
    p.box((0.5, 0.5, 0.4), (0, 0, -0.2), strut, 0.05)                            # hub where the cables plug in
    return p.build(rough=0.55, metal=0.45)


def crate():
    """A 0.6 m wooden crate with a frame and a diagonal brace."""
    p = Prop('Crate')
    S = 0.6
    board, frame, stamp = 0xa8784a, 0x7a5532, 0x3b2a1a
    p.box((S - 0.06, S - 0.06, S - 0.06), (0, 0, 0), board, 0.01)
    e = 0.07
    for a in (-1, 1):
        for b in (-1, 1):
            p.box((S, e, e), (0, a * (S / 2 - e / 2), b * (S / 2 - e / 2)), frame, 0.01)
            p.box((e, S, e), (a * (S / 2 - e / 2), 0, b * (S / 2 - e / 2)), frame, 0.01)
            p.box((e, e, S), (a * (S / 2 - e / 2), b * (S / 2 - e / 2), 0), frame, 0.01)
    for sx in (-1, 1):                                                           # braces on two faces
        p.box((0.02, 0.06, 0.7), (sx * (S / 2 - 0.01), 0, 0), frame, 0.0)
        bpy.context.view_layer.update()
    for sy in (-1, 1):
        p.box((0.06, 0.02, 0.7), (0, sy * (S / 2 - 0.01), 0), frame, 0.0)
    p.box((0.2, 0.005, 0.1), (0, S / 2 + 0.001, 0.12), stamp, 0.0)               # stencil mark
    return p.build(rough=0.85, metal=0.0)


def plank():
    """The fast bridge: two narrow boards on battens, 8.2 long, 0.55 wide, 0.25 thick. No rails, on purpose."""
    p = Prop('Plank')
    L, W, T = 8.2, 0.55, 0.25
    wood, dark, worn, nail = 0xb8863b, 0x7a5532, 0xd2a868, 0x5a5f66
    for sy in (-1, 1):                                                           # two boards with a gap
        p.box((L, W / 2 - 0.02, 0.1), (0, sy * W / 4, T / 2 - 0.05), wood, 0.015)
        for i in range(6):                                                       # grain streaks
            p.box((L * 0.9, 0.012, 0.004), (0.1 * (i % 2), sy * W / 4 - 0.08 + i * 0.03, T / 2 + 0.001), dark, 0.0)
    for i in range(9):                                                           # battens underneath
        x = -L / 2 + 0.2 + i * (L - 0.4) / 8
        p.box((0.12, W, 0.15), (x, 0, -T / 2 + 0.075), dark, 0.01)
        for sy in (-1, 1):
            p.cyl(0.018, 0.01, (x, sy * W / 4, T / 2 + 0.003), nail, segs=6)
    for sx in (-1, 1):                                                           # scuffed ends where boots land
        p.box((0.5, W - 0.06, 0.006), (sx * (L / 2 - 0.3), 0, T / 2 + 0.002), worn, 0.0)
    return p.build(rough=0.8, metal=0.0)


def deck():
    """The sturdy bridge deck: steel grating on two girders, 8.2 long, 2.6 wide, 0.4 thick."""
    p = Prop('Deck')
    L, W, T = 8.2, 2.6, 0.4
    steel, grate, girder, yellow, black = 0x6c7a89, 0x4d5866, 0x3a434e, 0xf2c230, 0x1c1f24
    p.box((L, W - 0.3, 0.06), (0, 0, T / 2 - 0.05), grate, 0.0)                  # grating base
    for i in range(41):                                                          # grating bars across the deck
        p.box((0.05, W - 0.3, 0.03), (-L / 2 + 0.1 + i * (L - 0.2) / 40, 0, T / 2 - 0.015), steel, 0.0)
    for sy in (-1, 1):                                                           # edge girders and kick plates
        p.box((L, 0.15, T), (0, sy * (W / 2 - 0.075), 0), girder, 0.02)
        p.box((L, 0.04, 0.08), (0, sy * (W / 2 - 0.02), T / 2 - 0.04), steel, 0.01)
        for i in range(9):                                                       # bolt heads along the girder
            p.cyl(0.03, 0.02, (-L / 2 + 0.3 + i * (L - 0.6) / 8, sy * (W / 2 + 0.005), 0), steel, axis='Y', segs=6)
    for i in range(5):                                                           # cross members underneath
        p.box((0.14, W - 0.3, 0.22), (-L / 2 + 0.3 + i * (L - 0.6) / 4, 0, -T / 2 + 0.11), girder, 0.02)
    for sx in (-1, 1):                                                           # hazard stripes at each end
        for i in range(10):
            p.box((0.12, (W - 0.3) / 10 - 0.01, 0.008), (sx * (L / 2 - 0.08), -W / 2 + 0.15 + (i + 0.5) * (W - 0.3) / 10, T / 2 + 0.003),
                  yellow if i % 2 else black, 0.0)
    return p.build(rough=0.5, metal=0.6)


def rail():
    """A handrail for the sturdy bridge: 8.2 long, 0.15 deep, 0.9 tall. Posts, two tubes and a toe board."""
    p = Prop('Rail')
    L, D, H = 8.2, 0.15, 0.9
    steel, post, toe = 0x9aa6b4, 0x5d6875, 0xf2c230
    p.cyl(0.04, L, (0, 0, H / 2 - 0.04), steel, axis='X', segs=10)               # top tube
    p.cyl(0.025, L, (0, 0, 0.0), steel, axis='X', segs=8)                        # mid tube
    p.box((L, 0.02, 0.12), (0, 0, -H / 2 + 0.06), toe, 0.0)                      # toe board
    for i in range(9):                                                           # posts
        x = -L / 2 + 0.1 + i * (L - 0.2) / 8
        p.box((0.06, 0.06, H - 0.02), (x, 0, -0.01), post, 0.01)
        p.box((0.12, D, 0.03), (x, 0, -H / 2 + 0.015), post, 0.005)              # base plate
    return p.build(rough=0.35, metal=0.7)


def gate():
    """The slow safety gate: 0.3 thick, 2.4 wide, 2.6 tall. Striped frame round a mesh panel."""
    p = Prop('Gate')
    T, W, H = 0.3, 2.4, 2.6
    red, white, mesh, dark, lamp = 0xc0392b, 0xe8e4dc, 0x2a3038, 0x1c1f24, 0xffb020
    for i in range(10):                                                          # striped top and bottom bars
        c = red if i % 2 else white
        for z in (H / 2 - 0.1, -H / 2 + 0.1):
            p.box((T, W / 10, 0.2), (0, -W / 2 + (i + 0.5) * W / 10, z), c, 0.0)
    for sy in (-1, 1):                                                           # striped side bars
        for i in range(11):
            p.box((T, 0.2, (H - 0.4) / 11), (0, sy * (W / 2 - 0.1), -H / 2 + 0.2 + (i + 0.5) * (H - 0.4) / 11), red if i % 2 else white, 0.0)
    p.box((0.04, W - 0.4, H - 0.4), (0, 0, 0), dark, 0.0)                       # panel backing
    for i in range(9):                                                           # wire mesh
        p.box((0.08, 0.025, H - 0.4), (0, -W / 2 + 0.2 + (i + 0.5) * (W - 0.4) / 9, 0), mesh, 0.0)
    for i in range(9):
        p.box((0.08, W - 0.4, 0.025), (0, 0, -H / 2 + 0.2 + (i + 0.5) * (H - 0.4) / 9), mesh, 0.0)
    p.box((0.32, 0.5, 0.36), (0, 0, 0.1), white, 0.02)                          # sign plate
    p.box((0.33, 0.36, 0.08), (0, 0, 0.16), red, 0.0)                            # no-entry bar
    p.cyl(0.08, 0.1, (0, 0, H / 2 - 0.02), lamp, segs=10)                        # beacon on top
    return p.build(rough=0.55, metal=0.2)


def partition():
    """The strange wall: a home-made aisle partition, 6 wide, 0.4 deep, 3 tall.

    Plywood sheets screwed to a steel frame, with a blue cold-side stripe on the
    front (-y) and a red hot-side stripe on the back (+y), and a vent grille.
    """
    p = Prop('Partition')
    W, D, H = 6.0, 0.4, 3.0
    ply, seam, steel, red, blue, paper, grille = 0x8c6d4f, 0x6a5038, 0x3d4752, 0xc0392b, 0x3b7bd4, 0xf3ecd8, 0x262c33
    for i in range(3):                                                           # three plywood sheets
        x = -W / 2 + 0.1 + (i + 0.5) * (W - 0.2) / 3
        p.box(((W - 0.2) / 3 - 0.03, D - 0.1, H - 0.25), (x, 0, -0.05), ply, 0.01)
        for sy in (-1, 1):                                                       # screw rows and a seam batten
            for z in (-1.1, 0, 1.1):
                p.cyl(0.02, 0.01, (x - 0.85, sy * (D / 2 - 0.045), z), steel, axis='Y', segs=6)
                p.cyl(0.02, 0.01, (x + 0.85, sy * (D / 2 - 0.045), z), steel, axis='Y', segs=6)
            p.box((1.8, 0.012, 0.03), (x, sy * (D / 2 - 0.048), 0.3), seam, 0.0)
    for x in (-W / 2 + 0.06, -1, 1, W / 2 - 0.06):                               # steel posts
        p.box((0.12, D, H), (x, 0, 0), steel, 0.02)
    p.box((W, D, 0.1), (0, 0, -H / 2 + 0.05), steel, 0.02)                       # floor track
    p.box((W, D, 0.12), (0, 0, H / 2 - 0.06), steel, 0.02)                       # head track
    p.box((W - 0.25, 0.02, 0.14), (0, -(D / 2 - 0.04), H / 2 - 0.3), blue, 0.0)  # cold side stripe
    p.box((W - 0.25, 0.02, 0.14), (0, D / 2 - 0.04, H / 2 - 0.3), red, 0.0)      # hot side stripe
    p.box((1.2, D - 0.06, 0.5), (2.0, 0, 0.9), grille, 0.0)                      # vent grille
    for i in range(6):
        p.box((1.15, D - 0.02, 0.04), (2.0, 0, 0.7 + i * 0.08), steel, 0.0)
    p.box((0.4, 0.01, 0.5), (0.0, -(D / 2 - 0.04), 0.2), paper, 0.0)             # the ticket, taped on
    for dx in (-0.15, 0.15):
        p.box((0.12, 0.012, 0.04), (dx, -(D / 2 - 0.04), 0.45), 0xd8d0b0, 0.0)
    return p.build(rough=0.75, metal=0.1)


# ── The Observatory (Chapter 2) ──
# Props marked "placed by hand" are not centred on a collision box: the game
# puts them at a known origin, written in each docstring.
STONE, STONE_D, STONE_L, MORTAR = 0x7a7166, 0x5a534b, 0x958b7e, 0x4a443d
BRASS, BRASS_D, IRON, WOOD, WOOD_D = 0xc9a24a, 0x8a6a2a, 0x2e3238, 0x8a5f38, 0x5e3e22
WARM = 0xffd27a


def tower():
    """The observatory tower: an 8 x 8 stone block, 4 tall, with a parapet round its roof.

    Placed by hand: the origin is the centre of the 8 x 8 x 4 body, so the roof is at
    z = +2 and the parapet stands above it. The parapet has a gap on the east side
    (+x, y = 1.2 .. 3.0) where the outside stair arrives. Front door on the south (-y).
    """
    p = Prop('Tower')
    W, H = 8.0, 4.0
    p.box((W - 0.1, W - 0.1, H), (0, 0, 0), STONE, 0.04)
    for i in range(8):                                                           # stone courses
        z = -H / 2 + 0.25 + i * 0.5
        p.box((W + 0.02, W + 0.02, 0.04), (0, 0, z), MORTAR, 0.0)
    for sx in (-1, 1):                                                           # corner quoins
        for sy in (-1, 1):
            for i in range(8):
                long = i % 2 == 0
                p.box((0.9 if long else 0.6, 0.6 if long else 0.9, 0.46), (sx * (W / 2 - (0.4 if long else 0.25)), sy * (W / 2 - (0.25 if long else 0.4)), -H / 2 + 0.25 + i * 0.5), STONE_L, 0.0)
    p.box((W + 0.3, W + 0.3, 0.18), (0, 0, -H / 2 + 0.09), STONE_D, 0.03)       # plinth
    p.box((W + 0.24, W + 0.24, 0.16), (0, 0, H / 2 - 0.12), STONE_L, 0.03)       # cornice
    for i in range(4):                                                           # roof paving, 2 m flags
        for j in range(4):
            p.box((1.94, 1.94, 0.02), (-W / 2 + 1 + i * 2, -W / 2 + 1 + j * 2, H / 2 + 0.005), STONE_L if (i + j) % 2 else STONE, 0.0)
    # Tall arched windows, lit warm from inside, on three faces.
    def window(x, y, along_x):
        sx, sy = (1.0, 0.12) if along_x else (0.12, 1.0)
        p.box((sx + (0.3 if along_x else 0.06), sy + (0.06 if along_x else 0.3), 1.7), (x, y, 0.3), STONE_D, 0.02)
        p.box((sx * 0.8 if along_x else 0.14, 0.14 if along_x else sy * 0.8, 1.4), (x, y, 0.25), WARM, 0.0)
        p.box((0.06 if along_x else 0.16, 0.16 if along_x else 0.06, 1.4), (x, y, 0.25), IRON, 0.0)   # mullion
    for x in (-2.2, 2.2):
        window(x, W / 2, True)
        window(x, -W / 2, True)
    window(-W / 2, -2.0, False)
    window(-W / 2, 2.0, False)
    window(W / 2, -2.4, False)
    # Front door on the south face.
    p.box((1.6, 0.2, 2.4), (0, -W / 2 - 0.02, -H / 2 + 1.2), STONE_D, 0.03)
    p.box((1.2, 0.12, 2.1), (0, -W / 2 - 0.06, -H / 2 + 1.05), WOOD_D, 0.01)
    for i in range(4):
        p.box((0.04, 0.14, 2.0), (-0.45 + i * 0.3, -W / 2 - 0.08, -H / 2 + 1.0), WOOD, 0.0)
    p.cyl(0.05, 0.08, (0.4, -W / 2 - 0.14, -H / 2 + 1.0), BRASS, axis='Y', segs=8)
    # Parapet round the roof, with a gap for the stair on the east side.
    PH, PT = 0.7, 0.3
    z = H / 2 + PH / 2
    for sy in (-1, 1):
        p.box((W, PT, PH), (0, sy * (W / 2 - PT / 2), z), STONE_L, 0.04)
    p.box((PT, W, PH), (-W / 2 + PT / 2, 0, z), STONE_L, 0.04)
    p.box((PT, 4 + 1.2, PH), (W / 2 - PT / 2, -4 + (4 + 1.2) / 2, z), STONE_L, 0.04)   # east, south of the gap
    p.box((PT, 1.0, PH), (W / 2 - PT / 2, 3.5, z), STONE_L, 0.04)                     # east, north of the gap
    for i in range(9):                                                           # merlon caps
        for sy in (-1, 1):
            p.box((0.5, PT + 0.08, 0.12), (-W / 2 + 0.25 + i * 0.94, sy * (W / 2 - PT / 2), H / 2 + PH + 0.06), STONE, 0.02)
    return p.build(rough=0.9, metal=0.0)


def dome_hut():
    """The little domed room on the roof, 3 x 3. Placed by hand: origin at the centre of its base."""
    p = Prop('Dome')
    p.cyl(1.42, 1.5, (0, 0, 0.75), STONE, segs=16)
    p.cyl(1.5, 0.14, (0, 0, 1.5), STONE_L, segs=16)
    p.cyl(1.5, 0.12, (0, 0, 0.06), STONE_D, segs=16)
    p.dome(1.42, (0, 0, 1.55), 0x9fb3c4, segs=20, rings=10)
    for i in range(10):                                                          # copper ribs
        a = i / 10 * math.tau
        for k in range(4):
            t0, t1 = k / 4 * math.pi / 2, (k + 1) / 4 * math.pi / 2
            p.beam((1.44 * math.cos(t0) * math.cos(a), 1.44 * math.cos(t0) * math.sin(a), 1.55 + 1.44 * math.sin(t0)),
                   (1.44 * math.cos(t1) * math.cos(a), 1.44 * math.cos(t1) * math.sin(a), 1.55 + 1.44 * math.sin(t1)), 0.05, 0x6f8799)
    p.box((0.5, 1.6, 1.0), (0, 0.95, 2.35), IRON, 0.02, rot_z=0)                 # the slit, facing north (+y)
    p.cyl(0.16, 1.2, (0, 1.3, 2.6), BRASS, axis='Y', segs=10)                    # a big telescope poking out
    p.box((1.0, 0.1, 1.3), (0, -1.43, 0.65), WOOD_D, 0.01)                       # door
    p.box((1.0, 0.04, 0.5), (0, -1.47, 1.1), WARM, 0.0)                          # lit transom
    return p.build(rough=0.6, metal=0.35)


def stair():
    """The outside stair up the tower: 13 steps of 4/13 m and a 1.6 m landing, 1.6 wide.

    Placed by hand: origin on the ground at the middle of the bottom step's front
    edge. It climbs towards +y (north in the game).
    """
    p = Prop('Stair')
    W, RISE, RUN, N = 1.6, 4 / 13, 0.65, 13
    for i in range(N):
        depth = RUN if i < N - 1 else 1.6
        y0 = i * RUN
        top = (i + 1) * RISE
        p.box((W, depth, 0.12), (0, y0 + depth / 2, top - 0.06), STONE_L, 0.02)     # tread
        p.box((W - 0.04, depth, top - 0.12), (0, y0 + depth / 2, (top - 0.12) / 2), STONE, 0.0)
        p.box((W + 0.02, 0.04, 0.04), (0, y0 + 0.02, top - 0.12), MORTAR, 0.0)       # nosing shadow
    end = (N - 1) * RUN + 1.6
    for k in range(N):                                                           # iron balustrade on the outer side
        y = k * RUN + RUN / 2
        p.box((0.05, 0.05, 0.95), (W / 2 - 0.05, y, (k + 1) * RISE + 0.47), IRON, 0.0)
    p.beam((W / 2 - 0.05, 0, RISE + 0.95), (W / 2 - 0.05, (N - 1) * RUN, N * RISE + 0.95), 0.07, BRASS_D)
    p.beam((W / 2 - 0.05, (N - 1) * RUN, N * RISE + 0.95), (W / 2 - 0.05, end, N * RISE + 0.95), 0.07, BRASS_D)
    p.box((0.05, 0.05, 0.95), (W / 2 - 0.05, end - 0.05, N * RISE + 0.47), IRON, 0.0)
    return p.build(rough=0.85, metal=0.1)


def telescope():
    """A brass telescope on a tripod, 0.9 x 0.9 x 1.7, looking along +x and a little up."""
    p = Prop('Telescope')
    top = (0, 0, 0.2)
    for k in range(3):
        a = k / 3 * math.tau + math.pi / 3
        p.beam(top, (0.42 * math.cos(a), 0.42 * math.sin(a), -0.85), 0.05, WOOD)
        p.beam((0.21 * math.cos(a), 0.21 * math.sin(a), -0.35), (0.21 * math.cos(a + math.tau / 3), 0.21 * math.sin(a + math.tau / 3), -0.35), 0.025, BRASS_D)
        p.cyl(0.04, 0.04, (0.42 * math.cos(a), 0.42 * math.sin(a), -0.83), IRON, segs=6)
    p.cyl(0.09, 0.14, (0, 0, 0.25), BRASS_D, segs=10)                            # mount
    p.box((0.12, 0.2, 0.2), (0, 0, 0.38), IRON, 0.02)                            # fork
    tilt = math.radians(14)
    def along(t, z0=0.5):
        return (t * math.cos(tilt), 0, z0 + t * math.sin(tilt))
    p.beam(along(-0.45), along(0.45), 0.18, BRASS)                               # main tube
    p.beam(along(0.42), along(0.47), 0.24, BRASS_D)                              # dew cap ring
    p.beam(along(0.0), along(0.04), 0.22, BRASS_D)                               # middle ring
    p.beam(along(-0.45), along(-0.6), 0.07, IRON)                                # eyepiece
    p.beam(along(0.47), along(0.475), 0.15, 0x9fd8ff)                            # lens glass
    p.beam((0.05, 0, 0.62), (0.3, 0, 0.68), 0.04, BRASS_D)                       # finder scope
    return p.build(rough=0.35, metal=0.75)


def tablet():
    """A decision slate, 0.6 wide, 0.12 thick, 0.8 tall, with brass corners."""
    p = Prop('Tablet')
    W, D, H = 0.6, 0.12, 0.8
    p.box((W - 0.04, D, H - 0.04), (0, 0, 0), 0x3a4048, 0.03)
    for sy in (-1, 1):
        for i in range(4):                                                       # chalk lines
            p.box((0.36 - (i % 2) * 0.1, 0.005, 0.025), (-0.04 + (i % 2) * 0.05, sy * (D / 2 + 0.002), 0.18 - i * 0.12), 0xd8dde3, 0.0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.box((0.1, D + 0.02, 0.1), (sx * (W / 2 - 0.05), 0, sz * (H / 2 - 0.05)), BRASS, 0.01)
    p.box((W, D + 0.03, 0.05), (0, 0, -H / 2 + 0.025), WOOD_D, 0.01)
    return p.build(rough=0.7, metal=0.2)


def weight():
    """A cast-iron weight with a handle, 0.55 x 0.55 x 0.5."""
    p = Prop('Weight')
    p.frustum(0.38, 0.27, 0.36, (0, 0, -0.07), 0x3a3f46, segs=4, spin=math.pi / 4)
    p.frustum(0.39, 0.39, 0.05, (0, 0, -0.225), 0x2a2e33, segs=4, spin=math.pi / 4)
    p.box((0.3, 0.3, 0.03), (0, 0, 0.12), BRASS_D, 0.0)
    for sx in (-1, 1):
        p.beam((sx * 0.13, 0, 0.11), (sx * 0.09, 0, 0.25), 0.05, IRON)
    p.beam((-0.1, 0, 0.24), (0.1, 0, 0.24), 0.06, IRON)
    return p.build(rough=0.55, metal=0.6)


def scale_stand():
    """The balance's base and pillar. Placed by hand: origin on the ground under the pivot (pivot at z = 3.4)."""
    p = Prop('ScaleStand')
    p.box((2.0, 1.2, 0.3), (0, 0, 0.15), STONE_D, 0.04)
    p.box((1.4, 0.9, 0.3), (0, 0, 0.45), STONE, 0.04)
    p.cyl(0.2, 2.8, (0, 0, 2.0), BRASS_D, segs=12)
    for z in (0.75, 1.8, 2.9):
        p.cyl(0.26, 0.1, (0, 0, z), BRASS, segs=12)
    p.box((0.2, 0.5, 0.5), (0, 0, 3.3), BRASS, 0.03)                             # pivot block
    # A half-moon dial above the pivot that the beam's pointer sweeps across.
    for i in range(11):
        a = math.radians(-35 + i * 7)
        r = 0.95
        p.box((0.04, 0.03, 0.14 if i % 5 else 0.22), (r * math.sin(a), -0.2, 3.4 + r * math.cos(a)), 0x1c1f24, 0.0, rot_z=0)
    p.box((1.3, 0.04, 0.5), (0, -0.18, 4.25), 0xe9dcc0, 0.02)
    p.beam((0, -0.15, 3.4), (0, -0.15, 4.0), 0.05, BRASS_D)
    return p.build(rough=0.45, metal=0.6)


def scale_beam():
    """The balance beam, 5.2 long. Placed by hand: origin at the pivot. Pans hang from x = +-2.5."""
    p = Prop('ScaleBeam')
    p.box((5.2, 0.16, 0.22), (0, 0, 0), BRASS, 0.04)
    p.frustum(0.14, 0.05, 0.25, (0, 0, 0.2), BRASS, segs=8)
    p.beam((0, -0.12, 0.0), (0, -0.12, 0.9), 0.05, 0xc0392b)                     # pointer
    for sx in (-1, 1):
        p.cyl(0.1, 0.24, (sx * 2.5, 0, 0), BRASS_D, axis='Y', segs=10)
        p.frustum(0.16, 0.16, 0.3, (sx * 2.65, 0, 0), BRASS, segs=8)
    p.cyl(0.07, 0.4, (0, 0, 0), IRON, axis='Y', segs=8)                          # axle
    return p.build(rough=0.35, metal=0.8)


def scale_pan():
    """One hanging pan. Placed by hand: origin at the hook, the dish's top surface at z = -1.78."""
    p = Prop('ScalePan')
    for k in range(4):
        a = k / 4 * math.tau + math.pi / 4
        p.beam((0, 0, -0.08), (0.8 * math.cos(a), 0.8 * math.sin(a), -1.72), 0.03, IRON)
    p.cyl(0.08, 0.12, (0, 0, -0.06), BRASS_D, segs=8)
    p.frustum(0.6, 0.95, 0.16, (0, 0, -1.86), BRASS, segs=20)
    p.cyl(0.9, 0.02, (0, 0, -1.79), BRASS_D, segs=20)
    return p.build(rough=0.35, metal=0.8)


def lever():
    """A brass lever on a pedestal, 0.8 x 0.6 x 1.2."""
    p = Prop('Lever')
    p.box((0.8, 0.6, 0.7), (0, 0, -0.25), STONE, 0.04)
    p.box((0.7, 0.5, 0.06), (0, 0, 0.12), BRASS_D, 0.01)
    p.box((0.12, 0.4, 0.06), (0, 0, 0.15), IRON, 0.0)                            # slot
    p.beam((0, 0, 0.15), (0, 0.15, 0.55), 0.06, BRASS)
    p.cyl(0.08, 0.1, (0, 0.17, 0.58), 0xc0392b, segs=10)
    p.box((0.5, 0.02, 0.24), (0, -0.31, -0.05), 0xe9dcc0, 0.0)                    # brass plate label
    return p.build(rough=0.5, metal=0.5)


def draft_table():
    """The architect's drafting table, 2.0 x 1.1 x 1.2, with a tilted board, plans and a lamp."""
    p = Prop('DraftTable')
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.beam((sx * 0.85, sy * 0.45, -0.6), (sx * 0.8, sy * 0.4, 0.2), 0.07, WOOD_D)
    p.box((1.8, 0.9, 0.06), (0, 0, -0.35), WOOD_D, 0.01)                         # shelf
    p.box((0.5, 0.4, 0.08), (-0.4, 0, -0.28), 0xe9dcc0, 0.0)                     # rolled plans on the shelf
    p.cyl(0.05, 0.7, (0.3, 0.1, -0.28), 0x9fc3e6, axis='X', segs=8)
    p.cyl(0.05, 0.7, (0.3, -0.1, -0.28), 0xe9dcc0, axis='X', segs=8)
    tilt = math.radians(20)
    def board(y, z):  # a point on the tilted board, front edge low (-y)
        return (0, y * math.cos(tilt), 0.3 + y * math.sin(tilt) + z)
    # The board itself: build it from a flat box, tilted round x.
    from mathutils import Matrix
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=Vector((1.9, 1.0, 0.05)), verts=tmp.verts)
    bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(tilt, 3, 'X'))
    bmesh.ops.translate(tmp, vec=Vector((0, 0, 0.32)), verts=tmp.verts)
    p._merge(tmp, 0xe8e2d4)
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=Vector((1.3, 0.7, 0.01)), verts=tmp.verts)
    bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(tilt, 3, 'X'))
    bmesh.ops.translate(tmp, vec=Vector((-0.1, 0.02, 0.36)), verts=tmp.verts)
    p._merge(tmp, 0x2f6db5)                                                      # a blueprint
    for i in range(5):                                                           # white lines on the blueprint
        y = -0.25 + i * 0.12
        a, b = board(y, 0.07), board(y, 0.07)
        p.beam((-0.65, a[1], a[2]), (0.45, b[1], b[2]), 0.012, 0xd8e8ff)
    p.beam((-0.2, board(-0.3, 0.07)[1], board(-0.3, 0.07)[2]), (-0.2, board(0.3, 0.07)[1], board(0.3, 0.07)[2]), 0.012, 0xd8e8ff)
    p.beam((0.85, 0.45, 0.4), (0.85, 0.45, 1.0), 0.04, IRON)                     # lamp arm
    p.beam((0.85, 0.45, 1.0), (0.55, 0.2, 0.95), 0.04, IRON)
    p.frustum(0.12, 0.05, 0.14, (0.55, 0.2, 0.88), 0x2e7d5b, segs=10)
    p.cyl(0.05, 0.02, (0.55, 0.2, 0.8), WARM, segs=8)
    return p.build(rough=0.7, metal=0.1)


def workbench():
    """The developers' workbench, 2.4 x 1.0 x 0.95, with a vice, tools and a laptop."""
    p = Prop('Workbench')
    p.box((2.4, 1.0, 0.1), (0, 0, 0.42), WOOD, 0.02)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((0.1, 0.1, 0.85), (sx * 1.1, sy * 0.42, -0.05), WOOD_D, 0.01)
        p.box((0.1, 0.84, 0.08), (sx * 1.1, 0, -0.3), WOOD_D, 0.0)
    p.box((2.2, 0.08, 0.08), (0, 0.42, -0.3), WOOD_D, 0.0)
    p.box((2.2, 0.9, 0.04), (0, 0, -0.38), WOOD_D, 0.0)                           # lower shelf
    p.box((0.5, 0.3, 0.2), (-0.6, 0.1, -0.26), 0xc0392b, 0.02)                   # toolbox
    p.box((0.3, 0.3, 0.18), (0.95, -0.38, 0.55), IRON, 0.02)                     # vice
    p.box((0.06, 0.4, 0.04), (0.95, -0.55, 0.55), 0x9aa3ad, 0.0)
    p.box((0.55, 0.38, 0.02), (-0.1, -0.05, 0.48), 0x2a2d33, 0.005)               # laptop base
    p.box((0.55, 0.02, 0.36), (-0.1, 0.14, 0.66), 0x2a2d33, 0.005)               # laptop lid
    p.box((0.5, 0.005, 0.3), (-0.1, 0.128, 0.66), 0x5be37d, 0.0)                 # green code on screen
    for i in range(5):
        p.box((0.3 - (i % 3) * 0.06, 0.004, 0.02), (-0.2 + (i % 3) * 0.03, 0.125, 0.76 - i * 0.05), 0x1c3a26, 0.0)
    p.box((2.4, 0.06, 0.6), (0, 0.5, 0.75), 0x6b5a46, 0.01)                       # pegboard
    for i, c in enumerate((0x9aa3ad, 0xf2c230, 0x9aa3ad, 0x3b7bd4, 0x9aa3ad)):
        p.box((0.06, 0.04, 0.3), (-0.9 + i * 0.4, 0.46, 0.78), c, 0.01)           # tools on hooks
    return p.build(rough=0.8, metal=0.1)


def fix_board():
    """The ticket board on the roof, 2.4 x 0.2 x 2.2: two posts and a cork panel full of notes."""
    p = Prop('FixBoard')
    for sx in (-1, 1):
        p.box((0.12, 0.12, 2.2), (sx * 1.1, 0, 0), WOOD_D, 0.02)
    p.box((2.0, 0.08, 1.2), (0, 0, 0.35), 0xa77b4f, 0.02)                        # cork
    p.box((2.1, 0.1, 0.08), (0, 0, 0.98), WOOD_D, 0.01)
    p.box((2.1, 0.1, 0.08), (0, 0, -0.28), WOOD_D, 0.01)
    notes = [(-0.6, 0.55, 0xf3ecd8), (-0.15, 0.6, 0xfff1a8), (0.45, 0.5, 0xf3ecd8), (-0.55, 0.1, 0xbfe3ff), (0.1, 0.12, 0xf3ecd8), (0.6, 0.05, 0xffc0b0)]
    for x, z, c in notes:
        p.box((0.36, 0.01, 0.3), (x, -0.045, z), c, 0.0)
        p.cyl(0.02, 0.02, (x, -0.055, z + 0.12), 0xc0392b, axis='Y', segs=6)
    p.box((0.5, 0.012, 0.4), (0.0, -0.05, 0.5), 0xff6b4a, 0.0)                   # the urgent ticket
    return p.build(rough=0.85, metal=0.0)


def stall():
    """The lamp seller's stall. Placed by hand: origin on the ground at the middle of the counter.

    Counter 3 x 1.2 x 1.1, front (where customers stand) towards -y. Striped awning on four posts.
    """
    p = Prop('Stall')
    p.box((3.0, 1.2, 1.0), (0, 0, 0.5), WOOD, 0.03)
    p.box((3.1, 1.3, 0.1), (0, 0, 1.05), WOOD_D, 0.02)                            # counter top
    for i in range(6):
        p.box((0.04, 0.02, 0.85), (-1.25 + i * 0.5, -0.61, 0.5), WOOD_D, 0.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((0.1, 0.1, 2.7), (sx * 1.45, sy * 0.55, 1.35), WOOD_D, 0.01)
    from mathutils import Matrix
    for i in range(8):                                                           # sloping striped awning
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=Vector((3.4 / 8, 1.8, 0.05)), verts=tmp.verts)
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.3, 3, 'X'))
        bmesh.ops.translate(tmp, vec=Vector((-1.7 + (i + 0.5) * 3.4 / 8, -0.15, 2.75)), verts=tmp.verts)
        p._merge(tmp, 0xc0392b if i % 2 else 0xf3ecd8)
    for i in range(5):                                                           # hanging lamps (the merchant sells lamps)
        x = -1.2 + i * 0.6
        p.beam((x, -0.75, 2.45), (x, -0.75, 2.1), 0.015, IRON)
        p.frustum(0.1, 0.06, 0.14, (x, -0.75, 2.03), BRASS, segs=8)
        p.cyl(0.07, 0.1, (x, -0.75, 1.92), WARM, segs=8)
    for i, x in enumerate((-1.0, -0.4, 0.5, 1.1)):                               # lamps for sale on the counter
        p.cyl(0.1, 0.05, (x, 0, 1.13), BRASS_D, segs=8)
        p.cyl(0.08, 0.22, (x, 0, 1.27), WARM if i % 2 else 0xffb06a, segs=8)
        p.frustum(0.11, 0.04, 0.08, (x, 0, 1.42), BRASS, segs=8)
    p.box((1.2, 0.04, 0.35), (0, -0.66, 0.78), 0xe9dcc0, 0.01)                   # sign board
    return p.build(rough=0.75, metal=0.1)


def lantern():
    """A lantern post for the terrace wall, 0.3 x 0.3 x 1.6 (the lamp at the top)."""
    p = Prop('Lantern')
    p.box((0.12, 0.12, 1.2), (0, 0, -0.2), IRON, 0.01)
    p.box((0.24, 0.24, 0.06), (0, 0, 0.42), IRON, 0.01)
    p.box((0.18, 0.18, 0.26), (0, 0, 0.58), WARM, 0.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((0.03, 0.03, 0.3), (sx * 0.1, sy * 0.1, 0.58), IRON, 0.0)
    p.frustum(0.17, 0.04, 0.12, (0, 0, 0.77), IRON, segs=4, spin=math.pi / 4)
    return p.build(rough=0.5, metal=0.5)


def parapet():
    """A 2 m length of terrace wall, 0.4 deep, 0.8 tall, drawn many times along each edge."""
    p = Prop('Parapet')
    p.box((2.0, 0.4, 0.66), (0, 0, -0.07), STONE, 0.03)
    p.box((2.02, 0.48, 0.12), (0, 0, 0.34), STONE_L, 0.03)
    p.box((0.03, 0.42, 0.6), (-0.5, 0, -0.08), MORTAR, 0.0)
    p.box((0.03, 0.42, 0.6), (0.5, 0, -0.08), MORTAR, 0.0)
    p.box((2.02, 0.42, 0.03), (0, 0, -0.1), MORTAR, 0.0)
    return p.build(rough=0.9, metal=0.0)



# ── The -ilities Bazaar (Chapter 4) ──
# One colour per kind of architecture characteristic.
KINDS = {
    'Op': (0xe67e22, 0xf6c08a),       # operational: orange
    'Struct': (0x3b7bd4, 0xa9c8f0),   # structural: blue
    'Cloud': (0x7fc4e8, 0xf3f7fb),    # cloud: sky and white
    'Cross': (0x2e9e6a, 0xa8dcc0),    # cross-cutting: green
}
CLOTH = 0xe9dcc0


def market_stall(kind):
    """A market stall for one kind of characteristic. Placed by hand: origin on the ground at the
    middle of the counter. Counter 3 x 1.2 x 1.1, front (where customers stand) towards -y.
    Striped awning in the kind's colours, a back shelf, and a blank sign board over the front.
    """
    c1, c2 = KINDS[kind]
    p = Prop('MarketStall' + kind)
    p.box((3.0, 1.2, 1.0), (0, 0, 0.5), WOOD, 0.03)
    p.box((3.1, 1.3, 0.1), (0, 0, 1.05), WOOD_D, 0.02)                            # counter top
    p.box((3.02, 0.02, 0.5), (0, -0.61, 0.55), c1, 0.0)                           # cloth hung on the front
    for i in range(7):
        p.box((0.2, 0.025, 0.12), (-1.35 + i * 0.45, -0.62, 0.26), c2, 0.0)        # its scalloped hem
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((0.1, 0.1, 2.9 if sy > 0 else 2.6), (sx * 1.45, sy * 0.55, 1.45 if sy > 0 else 1.3), WOOD_D, 0.01)
    p.box((2.9, 0.35, 0.06), (0, 0.45, 1.75), WOOD, 0.01)                         # back shelf
    p.box((2.9, 0.06, 0.5), (0, 0.6, 1.98), WOOD_D, 0.01)
    from mathutils import Matrix
    for i in range(8):                                                           # sloping striped awning
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=Vector((3.4 / 8, 1.9, 0.05)), verts=tmp.verts)
        bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.28, 3, 'X'))
        bmesh.ops.translate(tmp, vec=Vector((-1.7 + (i + 0.5) * 3.4 / 8, -0.15, 2.85)), verts=tmp.verts)
        p._merge(tmp, c1 if i % 2 else c2)
    for i in range(9):                                                           # pennants along the awning's edge
        x = -1.6 + i * 0.4
        p.frustum(0.1, 0.0, 0.22, (x, -1.06, 2.46), c2 if i % 2 else c1, segs=3, spin=math.pi / 2)
    p.box((1.6, 0.06, 0.45), (0, -0.95, 2.2), CLOTH, 0.02)                        # sign board under the awning
    p.box((1.7, 0.07, 0.06), (0, -0.95, 2.45), c1, 0.0)
    for sx in (-1, 1):
        p.beam((sx * 0.7, -0.95, 2.45), (sx * 0.7, -1.0, 2.62), 0.015, IRON)
    return p.build(rough=0.8, metal=0.05)


def arch():
    """The bazaar's gateway. Placed by hand: origin on the ground at the middle of the opening.
    Two pillars 0.8 x 0.8 x 4.2 at x = +-3, a curved lintel on top, lamps on the pillars.
    """
    p = Prop('Arch')
    for sx in (-1, 1):
        p.box((0.9, 0.9, 0.4), (sx * 3, 0, 0.2), STONE_D, 0.04)
        p.box((0.8, 0.8, 3.6), (sx * 3, 0, 2.2), STONE, 0.04)
        for i in range(6):
            p.box((0.82, 0.82, 0.03), (sx * 3, 0, 0.7 + i * 0.6), MORTAR, 0.0)
        p.box((0.95, 0.95, 0.25), (sx * 3, 0, 4.1), STONE_L, 0.04)
        p.box((0.22, 0.22, 0.32), (sx * 3, -0.52, 3.0), WARM, 0.0)                 # lamp on the pillar
        p.frustum(0.2, 0.04, 0.14, (sx * 3, -0.52, 3.24), IRON, segs=4, spin=math.pi / 4)
        p.box((0.06, 0.2, 0.06), (sx * 3, -0.42, 2.84), IRON, 0.0)
    for i in range(11):                                                          # the curved top, in stone blocks
        a = math.pi * (i + 0.5) / 11
        x, z = -math.cos(a) * 3.0, 4.2 + math.sin(a) * 1.0
        p.box((0.62, 0.7, 0.45), (x, 0, z), STONE_L if i % 2 else STONE, 0.03, rot_z=0)
    p.box((2.6, 0.12, 0.6), (0, -0.4, 4.75), WOOD_D, 0.02)                        # name board
    p.box((2.4, 0.04, 0.45), (0, -0.47, 4.75), CLOTH, 0.0)
    for i, (k, (c1, c2)) in enumerate(KINDS.items()):                            # four coloured flags on top
        x = -1.5 + i * 1.0
        p.beam((x, 0, 5.1), (x, 0, 6.0), 0.04, IRON)
        p.box((0.5, 0.02, 0.32), (x + 0.26, 0, 5.8), c1, 0.0)
    return p.build(rough=0.85, metal=0.05)


def plinth():
    """The build yard plinth where the system is stacked: 4 x 4 x 0.8, centred on its box."""
    p = Prop('Plinth')
    p.box((4.0, 4.0, 0.5), (0, 0, -0.15), STONE_D, 0.05)
    p.box((3.6, 3.6, 0.3), (0, 0, 0.25), STONE, 0.04)
    p.cyl(1.0, 0.04, (0, 0, 0.41), BRASS, segs=24)                                # brass ring the system stands on
    p.cyl(0.92, 0.05, (0, 0, 0.42), STONE_L, segs=24)
    for a in range(4):                                                           # corner bollards
        x, y = (1 if a % 2 else -1) * 1.65, (1 if a // 2 else -1) * 1.65
        p.cyl(0.12, 0.4, (x, y, 0.6), BRASS_D, segs=8)
        p.cyl(0.14, 0.05, (x, y, 0.8), BRASS, segs=8)
    return p.build(rough=0.8, metal=0.15)


def block(kind):
    """One characteristic, built into the system: 1.4 x 1.4 x 0.6, centred. Stone with bands in the kind's colour."""
    c1, c2 = KINDS[kind]
    p = Prop('Block' + kind)
    p.box((1.36, 1.36, 0.56), (0, 0, 0), STONE_L, 0.05)
    p.box((1.4, 1.4, 0.12), (0, 0, 0.08), c1, 0.02)
    for sx in (-1, 1):
        p.box((0.3, 0.02, 0.3), (sx * 0.4, -0.7, -0.12), c2, 0.0)
        p.box((0.02, 0.3, 0.3), (0.7, sx * 0.4, -0.12), c2, 0.0)
        p.box((0.3, 0.02, 0.3), (sx * 0.4, 0.7, -0.12), c2, 0.0)
        p.box((0.02, 0.3, 0.3), (-0.7, sx * 0.4, -0.12), c2, 0.0)
    return p.build(rough=0.7, metal=0.1)


def cart():
    """The porter's handcart that brings the requests in: 2.2 x 1.4, bed top at 0.9. Centred on its box (h 0.9)."""
    p = Prop('Cart')
    p.box((2.2, 1.4, 0.12), (0, 0, 0.39), WOOD, 0.02)                             # the bed
    for sy in (-1, 1):
        p.box((2.2, 0.08, 0.3), (0, sy * 0.66, 0.3), WOOD_D, 0.01)                # side boards
    p.box((0.08, 1.4, 0.3), (-1.06, 0, 0.3), WOOD_D, 0.01)
    for sy in (-1, 1):
        p.cyl(0.38, 0.08, (0.15, sy * 0.78, -0.07), WOOD_D, axis='Y', segs=14)    # wheels
        p.cyl(0.3, 0.09, (0.15, sy * 0.78, -0.07), WOOD, axis='Y', segs=14)
        p.cyl(0.07, 0.12, (0.15, sy * 0.8, -0.07), IRON, axis='Y', segs=8)
        p.beam((1.05, sy * 0.5, 0.33), (1.9, sy * 0.5, 0.1), 0.07, WOOD_D)        # handles
    p.cyl(0.04, 1.7, (0.15, 0, -0.07), IRON, axis='Y', segs=6)                    # axle
    p.beam((-0.9, 0, 0.33), (-0.9, 0, -0.45), 0.08, WOOD_D)                       # rest leg
    return p.build(rough=0.85, metal=0.05)


# ── The Bazaar's back rooms (Chapter 5) ──
PAPER = 0xf3ecd8


def post():
    """A tying post in the guild hall: 0.36 x 0.36 x 1.2, centred. Strings tie to the brass ring on top."""
    p = Prop('Post')
    p.box((0.42, 0.42, 0.12), (0, 0, -0.54), STONE_D, 0.03)                     # foot
    p.box((0.26, 0.26, 1.0), (0, 0, -0.02), WOOD, 0.03)
    for z in (-0.3, 0.2):
        p.box((0.28, 0.28, 0.04), (0, 0, z), WOOD_D, 0.0)                         # bands
    p.box((0.2, 0.02, 0.26), (0, -0.14, 0.05), PAPER, 0.0)                         # plaque on the front
    p.box((0.22, 0.015, 0.03), (0, -0.145, 0.19), BRASS_D, 0.0)
    p.cyl(0.17, 0.06, (0, 0, 0.5), BRASS_D, segs=12)                               # cap
    p.cyl(0.11, 0.08, (0, 0, 0.56), BRASS, segs=12)                                # the ring strings tie to
    return p.build(rough=0.7, metal=0.25)


def booth():
    """One ticket window: 1.15 wide, 1.0 deep, 2.6 tall, centred. Customers stand at the front (-y).
    Counter up to 1.0 m, an open window above it (the game drops a shutter into it), a roof and a sign.
    """
    p = Prop('Booth')
    W, D, H = 1.15, 1.0, 2.6
    z0 = -H / 2
    p.box((W, D, 1.0), (0, 0, z0 + 0.5), WOOD, 0.02)                               # counter
    p.box((W + 0.04, D + 0.1, 0.08), (0, -0.05, z0 + 1.02), WOOD_D, 0.01)
    for i in range(3):
        p.box((W - 0.2, 0.02, 0.22), (0, -D / 2 - 0.01, z0 + 0.22 + i * 0.28), WOOD_D, 0.0)   # panels
    for sx in (-1, 1):
        p.box((0.1, D, 1.3), (sx * (W / 2 - 0.05), 0, z0 + 1.7), WOOD_D, 0.01)    # window sides
    p.box((W, 0.08, 1.3), (0, D / 2 - 0.04, z0 + 1.7), 0x4a3a2e, 0.0)              # back wall
    p.box((W + 0.1, D + 0.2, 0.25), (0, -0.05, z0 + 2.47), WOOD_D, 0.02)           # roof
    p.box((W - 0.15, 0.05, 0.2), (0, -D / 2 - 0.12, z0 + 2.48), PAPER, 0.0)       # sign
    p.box((0.5, 0.3, 0.02), (-0.1, 0.05, z0 + 1.07), PAPER, 0.0)                  # ticket roll on the counter
    p.cyl(0.05, 0.12, (0.32, 0.1, z0 + 1.12), BRASS, segs=8)                       # bell
    return p.build(rough=0.75, metal=0.05)


def lectern():
    """The festival's requirements lectern: 0.6 x 0.5 x 1.2, centred, with the scroll on a sloped top."""
    p = Prop('Lectern')
    p.box((0.5, 0.4, 0.08), (0, 0, -0.56), WOOD_D, 0.02)
    p.box((0.16, 0.16, 0.9), (0, 0, -0.1), WOOD, 0.02)
    from mathutils import Matrix
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=Vector((0.6, 0.5, 0.06)), verts=tmp.verts)
    bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.45, 3, 'X'))
    bmesh.ops.translate(tmp, vec=Vector((0, 0, 0.45)), verts=tmp.verts)
    p._merge(tmp, WOOD_D)
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=Vector((0.46, 0.4, 0.02)), verts=tmp.verts)
    bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.45, 3, 'X'))
    bmesh.ops.translate(tmp, vec=Vector((0, -0.015, 0.49)), verts=tmp.verts)
    p._merge(tmp, PAPER)
    for sx in (-1, 1):
        p.beam((sx * 0.25, -0.2, 0.37), (sx * 0.25, 0.17, 0.55), 0.06, BRASS_D)   # scroll rollers
    return p.build(rough=0.8, metal=0.1)


def council_table():
    """The guild's council table: 3.6 wide, 1.6 deep, 0.8 tall, centred, with papers and a candle."""
    p = Prop('CouncilTable')
    W, D, H = 3.6, 1.6, 0.8
    p.box((W, D, 0.1), (0, 0, H / 2 - 0.05), WOOD, 0.03)
    p.box((W - 0.2, D - 0.2, 0.12), (0, 0, H / 2 - 0.16), WOOD_D, 0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((0.12, 0.12, H - 0.1), (sx * (W / 2 - 0.2), sy * (D / 2 - 0.2), -0.05), WOOD_D, 0.02)
    p.box((W - 0.5, 0.06, 0.06), (0, 0, -H / 2 + 0.15), WOOD_D, 0.0)              # stretcher
    p.box((1.4, 0.6, 0.005), (0, 0, H / 2 + 0.003), 0x2e6b4a, 0.0)                # green cloth runner
    for x, y, r in ((-1.2, 0.3, 0.2), (1.1, -0.35, -0.3), (0.6, 0.4, 0.1)):
        p.box((0.32, 0.42, 0.01), (x, y, H / 2 + 0.01), PAPER, 0.0, rot_z=r)       # papers
    p.cyl(0.08, 0.03, (-0.4, 0.45, H / 2 + 0.015), BRASS, segs=10)                 # candle stick
    p.cyl(0.035, 0.2, (-0.4, 0.45, H / 2 + 0.13), 0xf6efe0, segs=8)
    p.cyl(0.02, 0.04, (-0.4, 0.45, H / 2 + 0.25), WARM, segs=6)
    return p.build(rough=0.75, metal=0.05)


# ── The Measures Floor (Chapter 6) ──
# A quiet open-plan office: pale desks, green screens, beige steel.
DESK, DESK_L, STEEL, BEIGE, SCREEN, SCREEN_D = 0xd9d6cc, 0xeae7dd, 0x6a7078, 0xc9c1a6, 0x7fe0a8, 0x1c3a2c


def desk():
    """An office desk with a chunky green-screen terminal: 1.6 x 0.8 x 1.2, centred.
    The desk top is 0.75 above the floor; the screen faces the front (-y, +z in the game)."""
    p = Prop('Desk')
    W, D, H = 1.6, 0.8, 1.2
    z0 = -H / 2
    p.box((W, D, 0.05), (0, 0, z0 + 0.725), DESK, 0.01)                          # top
    for sx in (-1, 1):
        p.box((0.04, D - 0.1, 0.7), (sx * (W / 2 - 0.05), 0, z0 + 0.35), STEEL, 0.005)   # side panels
    p.box((W - 0.1, 0.03, 0.4), (0, D / 2 - 0.08, z0 + 0.45), STEEL, 0.0)        # modesty panel
    p.box((0.4, D - 0.15, 0.55), (0.5, 0, z0 + 0.42), BEIGE, 0.01)               # drawer pedestal
    for i in range(3):
        p.box((0.36, 0.01, 0.14), (0.5, -(D - 0.15) / 2 - 0.005, z0 + 0.26 + i * 0.17), DESK_L, 0.0)
        p.box((0.1, 0.02, 0.015), (0.5, -(D - 0.15) / 2 - 0.015, z0 + 0.3 + i * 0.17), STEEL, 0.0)
    # The terminal: a deep beige box with a small dark screen and a green glow on it.
    p.box((0.5, 0.42, 0.4), (-0.1, 0.1, z0 + 0.98), BEIGE, 0.04)
    p.box((0.38, 0.02, 0.27), (-0.1, -0.115, z0 + 1.0), SCREEN_D, 0.0)
    for i in range(4):
        p.box((0.24 - (i % 2) * 0.08, 0.005, 0.022), (-0.15 + (i % 2) * 0.04, -0.127, z0 + 1.07 - i * 0.045), SCREEN, 0.0)
    p.box((0.3, 0.3, 0.05), (-0.1, 0.1, z0 + 0.775), BEIGE, 0.01)                 # stand
    p.box((0.5, 0.18, 0.03), (-0.1, -0.22, z0 + 0.765), DESK_L, 0.005)           # keyboard
    p.box((0.22, 0.28, 0.01), (0.45, -0.1, z0 + 0.755), 0xf3ecd8, 0.0, rot_z=0.15)   # a sheet of paper
    return p.build(rough=0.7, metal=0.1)


def terminal():
    """A standing terminal: 0.7 x 0.5 x 1.3, centred, screen tilted towards the front (-y)."""
    from mathutils import Matrix
    p = Prop('Terminal')
    p.box((0.6, 0.45, 0.08), (0, 0, -0.61), STEEL, 0.02)
    p.box((0.42, 0.32, 0.85), (0, 0.04, -0.17), BEIGE, 0.03)
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=Vector((0.7, 0.42, 0.42)), verts=tmp.verts)
    bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.5, 3, 'X'))
    bmesh.ops.translate(tmp, vec=Vector((0, 0.02, 0.4)), verts=tmp.verts)
    p._merge(tmp, BEIGE)
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=Vector((0.56, 0.02, 0.3)), verts=tmp.verts)
    bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.5, 3, 'X'))
    bmesh.ops.translate(tmp, vec=Vector((0, -0.18, 0.5)), verts=tmp.verts)
    p._merge(tmp, SCREEN)
    p.box((0.5, 0.2, 0.04), (0, -0.2, 0.24), DESK_L, 0.01)                         # keyboard ledge
    return p.build(rough=0.6, metal=0.15)


def cabinet():
    """A four-drawer filing cabinet: 0.6 x 0.7 x 1.3, centred, drawers at the front (-y)."""
    p = Prop('Cabinet')
    p.box((0.6, 0.7, 1.3), (0, 0, 0), BEIGE, 0.02)
    for i in range(4):
        z = -0.48 + i * 0.32
        p.box((0.52, 0.02, 0.27), (0, -0.355, z), 0xd6cfb6, 0.01)
        p.box((0.16, 0.03, 0.03), (0, -0.37, z + 0.06), STEEL, 0.0)              # handle
        p.box((0.1, 0.01, 0.05), (0, -0.37, z + 0.0), 0xf3ecd8, 0.0)             # label slot
    p.box((0.4, 0.01, 0.1), (0.05, -0.368, 0.6), 0xffc0b0, 0.0)                   # a slip sticking out
    return p.build(rough=0.6, metal=0.25)


def conveyor():
    """One section of the change pipeline's belt: 1.2 wide, 2.0 long (y), 0.8 tall, centred."""
    p = Prop('Conveyor')
    W, L, H = 1.2, 2.0, 0.8
    for sx in (-1, 1):
        p.box((0.08, L, 0.18), (sx * (W / 2 - 0.04), 0, H / 2 - 0.12), 0xd9b23a, 0.01)   # yellow side rails
        for sy in (-1, 1):
            p.box((0.08, 0.08, H - 0.15), (sx * (W / 2 - 0.08), sy * (L / 2 - 0.15), -0.08), STEEL, 0.01)
    for i in range(6):
        p.cyl(0.05, W - 0.2, (0, -L / 2 + 0.17 + i * 0.33, H / 2 - 0.1), 0x9aa0a8, axis='X', segs=8)
    p.box((W - 0.16, L, 0.03), (0, 0, H / 2 - 0.035), 0x24272b, 0.0)              # the belt
    p.box((W - 0.2, L - 0.3, 0.04), (0, 0, -H / 2 + 0.2), STEEL, 0.0)             # shelf below
    return p.build(rough=0.6, metal=0.4)


def check_arch():
    """A check station over the belt: 2.4 wide, 0.6 deep, 2.6 tall, centred.
    A lamp box on top shows whether a check is fitted (the game adds the light)."""
    p = Prop('CheckArch')
    W, D, H = 2.4, 0.6, 2.6
    for sx in (-1, 1):
        p.box((0.24, D, H - 0.3), (sx * (W / 2 - 0.12), 0, -0.15), DESK, 0.03)
        p.box((0.3, D + 0.06, 0.1), (sx * (W / 2 - 0.12), 0, -H / 2 + 0.05), STEEL, 0.02)
        for i in range(5):
            p.box((0.02, D - 0.1, 0.03), (sx * (W / 2 - 0.25), 0, -0.6 + i * 0.25), 0x9aa0a8, 0.0)   # sensor grille
    p.box((W, D, 0.3), (0, 0, H / 2 - 0.15), DESK, 0.03)
    p.box((0.9, 0.04, 0.18), (0, -D / 2 - 0.01, H / 2 - 0.15), SCREEN_D, 0.0)     # display
    p.box((0.7, 0.01, 0.06), (0, -D / 2 - 0.035, H / 2 - 0.15), SCREEN, 0.0)
    return p.build(rough=0.55, metal=0.2)


def fork():
    """A doorway in the approvals corridor: 1.1 wide, 0.25 deep, 2.3 tall, centred.
    Frame only; the game puts a dark plane in the opening. A small sign above it."""
    p = Prop('Fork')
    W, D, H = 1.1, 0.25, 2.3
    frame = 0xb7a45e
    for sx in (-1, 1):
        p.box((0.1, D, H - 0.25), (sx * (W / 2 - 0.05), 0, -0.125), frame, 0.01)
    p.box((W, D, 0.1), (0, 0, H / 2 - 0.3), frame, 0.01)
    p.box((0.8, 0.04, 0.2), (0, -D / 2 - 0.01, H / 2 - 0.1), 0x2a2c22, 0.0)      # sign plate
    p.box((0.6, 0.01, 0.05), (0, -D / 2 - 0.035, H / 2 - 0.1), 0xf3ecd8, 0.0)
    return p.build(rough=0.85, metal=0.0)


def diorama():
    """The estate as planned, as a model on a table: 2.4 x 1.6 x 1.0, centred.
    Low pale walls of a tidy floor plan on top (the game adds the drift)."""
    p = Prop('Diorama')
    W, D, H = 2.4, 1.6, 1.0
    p.box((W, D, 0.08), (0, 0, H / 2 - 0.14), DESK, 0.02)
    p.box((W - 0.2, D - 0.2, 0.02), (0, 0, H / 2 - 0.09), 0x8a9a8e, 0.0)         # the model's floor
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((0.08, 0.08, H - 0.18), (sx * (W / 2 - 0.15), sy * (D / 2 - 0.15), -0.09), STEEL, 0.01)
    plan = [((1.6, 0.03, 0.12), (0, -0.45)), ((1.6, 0.03, 0.12), (0, 0.45)), ((0.03, 0.9, 0.12), (-0.8, 0)),
            ((0.03, 0.9, 0.12), (0.8, 0)), ((0.03, 0.5, 0.12), (-0.25, -0.2)), ((0.6, 0.03, 0.12), (0.3, 0.05)),
            ((0.03, 0.4, 0.12), (0.4, 0.25))]
    for size, (x, y) in plan:
        p.box(size, (x, y, H / 2 - 0.02), 0xf0eee6, 0.0)
    p.box((0.5, 0.02, 0.12), (0, -D / 2 + 0.02, H / 2 - 0.2), 0xf3ecd8, 0.0)       # brass-less paper label
    return p.build(rough=0.75, metal=0.05)


# ── The Departments (Chapter 7) ──
# The same office, half-way through a reorganisation that nobody finished.
FABRIC, FABRIC_D, TRIM, CORK, PAPER = 0x7f8a9a, 0x5f6878, 0xa9adb2, 0xb88a52, 0xf3ecd8


def chair():
    """A swivel office chair: 0.6 x 0.6 x 1.0, centred, facing the front (-y)."""
    p = Prop('Chair')
    z0 = -0.5
    for i in range(5):   # a five-star base on castors
        a = i * 2 * math.pi / 5
        p.beam((0, 0, z0 + 0.07), (math.cos(a) * 0.27, math.sin(a) * 0.27, z0 + 0.05), 0.04, 0x2a2c30)
        p.cyl(0.03, 0.03, (math.cos(a) * 0.27, math.sin(a) * 0.27, z0 + 0.02), 0x1a1b1e, axis='X', segs=6)
    p.cyl(0.03, 0.38, (0, 0, z0 + 0.26), STEEL, segs=8)                          # gas lift
    p.box((0.5, 0.48, 0.08), (0, -0.02, z0 + 0.48), FABRIC, 0.03)                # seat
    p.box((0.46, 0.07, 0.46), (0, 0.22, z0 + 0.78), FABRIC, 0.03)                # back
    p.box((0.05, 0.05, 0.3), (0, 0.24, z0 + 0.58), 0x2a2c30, 0.0)                # back strut
    for sx in (-1, 1):
        p.box((0.05, 0.3, 0.04), (sx * 0.25, -0.02, z0 + 0.66), 0x2a2c30, 0.01)  # arm rests
        p.box((0.04, 0.04, 0.16), (sx * 0.25, 0.08, z0 + 0.57), 0x2a2c30, 0.0)
    p.box((0.2, 0.01, 0.12), (0.08, 0.18, z0 + 0.86), FABRIC_D, 0.0)             # a worn patch
    return p.build(rough=0.85, metal=0.1)


def plant(fresh=False):
    """An office pot plant: 0.5 x 0.5 x 1.1, centred. Neglected, the leaves have given up;
    fresh (PlantGreen), it's been watered and the leaves stand up."""
    p = Prop('PlantGreen' if fresh else 'Plant')
    z0 = -0.55
    p.frustum(0.18, 0.23, 0.36, (0, 0, z0 + 0.18), 0xa65a3a, segs=10)            # terracotta pot
    p.cyl(0.21, 0.03, (0, 0, z0 + 0.34), 0x2a1e14 if fresh else 0x3a2a1e, segs=10)   # soil
    p.cyl(0.02, 0.45, (0, 0, z0 + 0.58), 0x5a5a32, segs=6)                        # the stem
    leaves = [(0.0, 0.5, 0x7a8a3a), (1.3, 0.35, 0x8a8a40), (2.5, 0.2, 0xa0904a), (3.6, 0.45, 0x6e7e36),
              (4.7, 0.1, 0xb09a52), (5.6, 0.3, 0x7a8a3a)]
    if fresh:
        leaves = [(a, -0.35, c) for a, _, c in [(0.0, 0, 0x3f8a3a), (1.05, 0, 0x4a9a42), (2.1, 0, 0x37803a), (3.15, 0, 0x4a9a42), (4.2, 0, 0x3f8a3a), (5.25, 0, 0x55a84a)]]
    for a, droop, c in leaves:   # each leaf hangs a little lower than the last
        x, y = math.cos(a), math.sin(a)
        top = (x * 0.05, y * 0.05, z0 + 0.8 - droop * 0.2)
        tip = (x * 0.24, y * 0.24, z0 + 0.58 - droop * 0.5)
        p.beam(top, tip, 0.07, c, h=0.015)
    if not fresh:
        p.box((0.12, 0.08, 0.01), (0.16, -0.12, z0 + 0.01), 0xa0904a, 0.0, rot_z=0.6)   # a fallen leaf
    return p.build(rough=0.9, metal=0.0)


def cooler():
    """A water cooler: 0.4 x 0.4 x 1.3, centred, with a big blue bottle on top."""
    p = Prop('Cooler')
    z0 = -0.65
    p.box((0.36, 0.36, 0.85), (0, 0, z0 + 0.425), 0xe6e4dc, 0.03)
    p.box((0.2, 0.04, 0.12), (0, -0.19, z0 + 0.62), 0x3a3c40, 0.01)               # tap recess
    p.box((0.04, 0.03, 0.04), (-0.05, -0.215, z0 + 0.64), 0x2f6fd0, 0.0)           # cold tap
    p.box((0.04, 0.03, 0.04), (0.05, -0.215, z0 + 0.64), 0xd03a2f, 0.0)            # hot tap
    p.box((0.22, 0.06, 0.02), (0, -0.2, z0 + 0.5), 0x9aa0a8, 0.0)                  # drip tray
    p.cyl(0.15, 0.38, (0, 0, z0 + 1.07), 0x6fb0e6, segs=14)                         # the bottle
    p.frustum(0.15, 0.05, 0.08, (0, 0, z0 + 0.87), 0x6fb0e6, segs=14)
    p.cyl(0.13, 0.02, (0, 0, z0 + 1.0), 0x9fd0f6, segs=14)                          # water line
    return p.build(rough=0.35, metal=0.05)


def screen():
    """A cubicle partition panel: 2.0 wide x 0.08 deep x 1.4 tall, centred. Grey fabric, steel trim."""
    p = Prop('Screen')
    W, D, H = 2.0, 0.08, 1.4
    p.box((W - 0.06, D - 0.02, H - 0.08), (0, 0, -0.03), FABRIC, 0.01)
    p.box((W, D, 0.05), (0, 0, H / 2 - 0.025), TRIM, 0.01)                         # top rail
    for sx in (-1, 1):
        p.box((0.04, D + 0.01, H - 0.05), (sx * (W / 2 - 0.02), 0, -0.025), TRIM, 0.005)
        p.box((0.08, 0.3, 0.04), (sx * (W / 2 - 0.2), 0, -H / 2 + 0.02), 0x3a3c40, 0.0)   # feet
    for sy in (-1, 1):   # a few pinned notes and a pushpin scar on each side
        p.box((0.16, 0.005, 0.16), (-0.5, sy * (D / 2 + 0.002), 0.25), 0xf5e27a, 0.0)
        p.box((0.22, 0.005, 0.28), (0.35, sy * (D / 2 + 0.002), 0.05), PAPER, 0.0)
        p.box((0.3, 0.005, 0.06), (0.1, sy * (D / 2 + 0.002), -0.3), FABRIC_D, 0.0)
    return p.build(rough=0.95, metal=0.05)


def switchbox():
    """Where two departments' line meets: 0.6 x 0.4 x 1.3, centred. A grey pillar with a
    desk phone on one side of the top and a wire in-tray on the other (the game lights the one in use)."""
    p = Prop('Switchbox')
    z0 = -0.65
    p.box((0.5, 0.34, 1.0), (0, 0, z0 + 0.5), 0x8a8f96, 0.02)
    p.box((0.58, 0.4, 0.04), (0, 0, z0 + 1.02), 0x5f646b, 0.01)                    # top plate
    p.box((0.3, 0.02, 0.2), (0, -0.175, z0 + 0.7), 0x2a2c30, 0.0)                   # label plate
    p.box((0.22, 0.005, 0.05), (0, -0.188, z0 + 0.72), PAPER, 0.0)
    # The phone, on the left.
    p.box((0.2, 0.2, 0.07), (-0.14, 0, z0 + 1.08), 0x2f3236, 0.02)
    p.box((0.22, 0.06, 0.05), (-0.14, 0.05, z0 + 1.14), 0x1e2023, 0.02)            # handset
    p.box((0.1, 0.06, 0.01), (-0.14, -0.06, z0 + 1.117), 0xb8bcc0, 0.0)            # keypad
    p.beam((-0.25, 0.05, z0 + 1.12), (-0.25, 0.05, z0 + 0.6), 0.015, 0x1e2023)      # curly cord
    # The in-tray, on the right, with a note in it.
    p.box((0.22, 0.26, 0.015), (0.14, 0, z0 + 1.05), 0x9aa0a8, 0.0)
    for sx in (-1, 1):
        p.box((0.01, 0.26, 0.07), (0.14 + sx * 0.11, 0, z0 + 1.08), 0x9aa0a8, 0.0)
    p.box((0.18, 0.22, 0.01), (0.14, 0, z0 + 1.065), PAPER, 0.0)
    return p.build(rough=0.6, metal=0.4)


def records():
    """The Central Records: 3.0 wide x 0.8 deep x 2.0 tall, centred, five drawer bays at the
    front (-y). The bays are empty; the game slides its own drawers into them."""
    p = Prop('Records')
    W, D, H = 3.0, 0.8, 2.0
    p.box((W, D, 0.1), (0, 0, H / 2 - 0.05), BEIGE, 0.02)                           # top
    p.box((W, D, 0.12), (0, 0, -H / 2 + 0.06), STEEL, 0.02)                         # plinth
    p.box((W, 0.05, H), (0, D / 2 - 0.025, 0), BEIGE, 0.0)                          # back
    for i in range(6):
        x = -W / 2 + 0.05 + i * (W - 0.1) / 5
        p.box((0.1, D, H - 0.2), (x, 0, 0), BEIGE, 0.01)                            # uprights
    for i in range(5):
        x = -W / 2 + 0.05 + (i + 0.5) * (W - 0.1) / 5
        p.box((0.46, D - 0.1, 0.02), (x, 0.03, -0.5), 0x3a3c40, 0.0)                # shelf for each drawer
        p.box((0.46, 0.02, 0.6), (x, D / 2 - 0.06, -0.5), 0x2a2c30, 0.0)            # dark back of the bay
        for k in range(3):   # papers stuffed in above, every which way
            p.box((0.3, 0.02, 0.4), (x - 0.1 + k * 0.1, -0.05 + k * 0.08, 0.35 + k * 0.05), PAPER if k != 1 else 0xf5e27a, 0.0, rot_z=0.3 * (k - 1))
    p.box((1.4, 0.02, 0.18), (0, -D / 2 - 0.01, H / 2 - 0.2), 0x2a2c30, 0.0)          # name plate
    p.box((1.2, 0.01, 0.08), (0, -D / 2 - 0.022, H / 2 - 0.2), 0xd9b23a, 0.0)
    return p.build(rough=0.6, metal=0.25)


def drawer():
    """One filing drawer, pulled out: 0.5 x 0.7 x 0.3, centred, its handle at the front (-y)."""
    p = Prop('Drawer')
    p.box((0.46, 0.66, 0.02), (0, 0.02, -0.14), 0xbab29a, 0.0)                       # floor
    for sx in (-1, 1):
        p.box((0.02, 0.66, 0.24), (sx * 0.22, 0.02, -0.03), 0xbab29a, 0.0)
    p.box((0.46, 0.02, 0.24), (0, 0.34, -0.03), 0xbab29a, 0.0)
    p.box((0.5, 0.03, 0.3), (0, -0.335, 0), 0xd6cfb6, 0.01)                          # front
    p.box((0.18, 0.03, 0.03), (0, -0.36, 0.05), STEEL, 0.0)
    p.box((0.14, 0.01, 0.05), (0, -0.355, -0.04), PAPER, 0.0)                         # label
    for k in range(7):   # hanging files
        p.box((0.4, 0.015, 0.22), (0, -0.25 + k * 0.08, 0.0), 0x7aa86a if k % 3 == 0 else 0xd8c890, 0.0)
    return p.build(rough=0.7, metal=0.15)


def trolley():
    """A removals trolley with a stack of boxes: 1.2 x 0.8 x 1.3, centred, handle at the back (+y)."""
    p = Prop('Trolley')
    z0 = -0.65
    p.box((1.1, 0.75, 0.05), (0, 0, z0 + 0.16), 0x3a5f8a, 0.01)                      # deck
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.cyl(0.07, 0.05, (sx * 0.45, sy * 0.28, z0 + 0.07), 0x1a1b1e, axis='X', segs=10)
    p.beam((-0.45, 0.36, z0 + 0.18), (-0.45, 0.38, z0 + 1.25), 0.04, STEEL)
    p.beam((0.45, 0.36, z0 + 0.18), (0.45, 0.38, z0 + 1.25), 0.04, STEEL)
    p.beam((-0.45, 0.38, z0 + 1.25), (0.45, 0.38, z0 + 1.25), 0.05, 0x2a2c30)         # handle
    stack = [((0.5, 0.45, 0.35), (-0.24, -0.05, 0.37), 0.05), ((0.45, 0.4, 0.32), (0.27, 0.0, 0.36), -0.08),
             ((0.48, 0.42, 0.3), (-0.2, -0.04, 0.7), 0.12), ((0.36, 0.32, 0.25), (0.15, 0.02, 1.0), -0.2)]
    for size, (x, y, z), r in stack:
        p.box(size, (x, y, z0 + z), 0xb08a5a, 0.01, rot_z=r)
        p.box((size[0] + 0.005, 0.06, size[2] + 0.005), (x, y, z0 + z), 0xd8c08a, 0.0, rot_z=r)   # tape
    return p.build(rough=0.8, metal=0.1)


def corkboard():
    """A notice board on legs: 1.6 wide x 0.3 deep x 1.9 tall, centred, the board facing the front (-y)."""
    p = Prop('Corkboard')
    z0 = -0.95
    for sx in (-1, 1):
        p.box((0.06, 0.06, 1.8), (sx * 0.74, 0, z0 + 0.9), STEEL, 0.01)
        p.box((0.08, 0.3, 0.04), (sx * 0.74, 0, z0 + 0.02), 0x3a3c40, 0.0)
    p.box((1.6, 0.05, 1.0), (0, 0, z0 + 1.35), 0x8a6a42, 0.01)                         # frame
    p.box((1.48, 0.06, 0.88), (0, -0.005, z0 + 1.35), CORK, 0.0)
    notes = [(-0.5, 1.6, 0.25, 0.3, PAPER, 0.1), (-0.15, 1.5, 0.3, 0.22, 0xf5e27a, -0.15), (0.3, 1.65, 0.22, 0.2, 0xf0a0b0, 0.2),
             (0.5, 1.2, 0.3, 0.36, PAPER, -0.05), (-0.45, 1.1, 0.2, 0.2, 0x9fd0f6, 0.3)]
    for x, z, w, h, c, r in notes:
        tmp_w = w
        p.box((tmp_w, 0.01, h), (x, -0.04, z0 + z), c, 0.0)
        p.box((0.025, 0.02, 0.025), (x, -0.05, z0 + z + h / 2 - 0.03), 0xd03a2f, 0.0)   # pin
    return p.build(rough=0.9, metal=0.05)


def archive_box():
    """A cardboard archive box with a lid: 0.45 x 0.35 x 0.3, centred."""
    p = Prop('Archive')
    p.box((0.44, 0.34, 0.26), (0, 0, -0.02), 0xc9a878, 0.01)
    p.box((0.46, 0.36, 0.06), (0, 0, 0.12), 0xb8986a, 0.01)
    p.box((0.18, 0.005, 0.1), (0, -0.172, -0.02), PAPER, 0.0)
    p.box((0.1, 0.01, 0.04), (0.14, -0.172, 0.04), 0x5a4a32, 0.0)                     # hand hole
    return p.build(rough=0.95, metal=0.0)


def trestle():
    """A trestle table for laying cards out on: 2.0 x 1.1 x 0.85, centred."""
    p = Prop('Trestle')
    p.box((2.0, 1.1, 0.06), (0, 0, 0.395), WOOD, 0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.beam((sx * 0.75, sy * 0.1, 0.36), (sx * 0.75, sy * 0.46, -0.425), 0.06, WOOD_D)
        p.box((0.05, 0.62, 0.05), (sx * 0.75, 0, -0.12), WOOD_D, 0.0)
    p.box((1.5, 0.05, 0.05), (0, 0, -0.12), WOOD_D, 0.0)
    return p.build(rough=0.85, metal=0.05)


def worker(part):
    """A maker at a bench, 1.7 tall, centred, facing the front (-y). The coat and the rest are two
    props, so the game can tint a whole crowd's coats by trade and leave their faces alone."""
    z0 = -0.85
    if part == 'coat':
        p = Prop('WorkerCoat')
        p.box((0.56, 0.36, 0.72), (0, 0, z0 + 0.94), 0xffffff, 0.09)
        for sx in (-1, 1):   # sleeves, reaching forward to the bench
            p.beam((sx * 0.34, 0.02, z0 + 1.22), (sx * 0.3, -0.24, z0 + 0.92), 0.16, 0xf0f0f0)
        p.box((0.3, 0.02, 0.4), (0, -0.185, z0 + 0.92), 0xd8d8d8, 0.0)
        return p.build(rough=0.85, metal=0.0)
    p = Prop('WorkerBody')
    for sx in (-1, 1):
        p.box((0.2, 0.22, 0.6), (sx * 0.13, 0, z0 + 0.34), 0x2f3440, 0.04)
        p.box((0.2, 0.32, 0.12), (sx * 0.13, -0.04, z0 + 0.06), 0x23262c, 0.03)
        p.box((0.12, 0.14, 0.12), (sx * 0.29, -0.3, z0 + 0.88), 0xd8a88a, 0.04)      # hands
    p.box((0.4, 0.38, 0.38), (0, -0.03, z0 + 1.5), 0xd8a88a, 0.1)                    # head
    p.box((0.44, 0.4, 0.14), (0, 0.01, z0 + 1.7), 0x4a3526, 0.06)                    # hair
    p.box((0.44, 0.12, 0.26), (0, 0.16, z0 + 1.58), 0x4a3526, 0.05)
    for sx in (-1, 1):
        p.box((0.05, 0.02, 0.07), (sx * 0.09, -0.225, z0 + 1.52), 0x15171c, 0.0)
    return p.build(rough=0.8, metal=0.0)


def film_camera():
    """The training film's camera on its tripod: 0.9 x 0.9 x 1.6, centred, lens to the front (-y)."""
    p = Prop('FilmCamera')
    z0 = -0.8
    for i in range(3):
        a = math.pi / 2 + i * 2 * math.pi / 3
        p.beam((0, 0, z0 + 1.15), (math.cos(a) * 0.42, math.sin(a) * 0.42, z0), 0.045, 0x2a2c30)
    p.box((0.16, 0.16, 0.1), (0, 0, z0 + 1.18), IRON, 0.02)
    p.box((0.24, 0.5, 0.28), (0, 0.04, z0 + 1.38), 0x33363c, 0.03)
    p.cyl(0.09, 0.18, (0, -0.28, z0 + 1.38), 0x1a1b1e, axis='Y', segs=12)
    p.cyl(0.07, 0.02, (0, -0.375, z0 + 1.38), 0x5a86b0, axis='Y', segs=12)
    p.box((0.2, 0.16, 0.1), (0, 0.0, z0 + 1.57), 0x24262a, 0.02)
    p.beam((0.13, -0.22, z0 + 1.6), (0.13, 0.15, z0 + 1.6), 0.07, 0x6a6e74)         # a furry microphone
    p.box((0.03, 0.02, 0.03), (0.08, -0.215, z0 + 1.48), 0xff3020, 0.0)              # the red light
    return p.build(rough=0.55, metal=0.3)


def pallet():
    """A low pallet: 2.3 x 1.7 x 0.16, centred."""
    p = Prop('Pallet')
    for i in range(6):
        p.box((0.32, 1.7, 0.04), (-0.98 + i * 0.392, 0, 0.06), WOOD if i % 2 else 0xa9825a, 0.008)
    for sy in (-0.75, 0, 0.75):
        p.box((2.3, 0.12, 0.11), (0, sy, -0.02), WOOD_D, 0.01)
    return p.build(rough=0.9, metal=0.0)


def timber_rack():
    """A rack of timber and offcuts against a wall: 3.0 x 0.8 x 2.4, centred, open to the front (-y)."""
    p = Prop('TimberRack')
    z0 = -1.2
    for sx in (-1, 0, 1):
        p.box((0.09, 0.09, 2.4), (sx * 1.42, 0.3, 0), IRON, 0.01)
        for z in (0.35, 1.05, 1.75):
            p.beam((sx * 1.42, 0.3, z0 + z), (sx * 1.42, -0.36, z0 + z + 0.06), 0.06, IRON)
    tones = (WOOD, 0xa9825a, WOOD_D, 0xb8956a, 0x8a6a48)
    for k, z in enumerate((0.35, 1.05, 1.75)):
        for i in range(6 - k):
            ln = 2.5 + ((i * 7 + k * 3) % 5) * 0.12
            p.box((ln, 0.09, 0.05 + (i % 3) * 0.02), (((i * 5 + k) % 4 - 1.5) * 0.06, 0.2 - i * 0.1, z0 + z + 0.11 + (i % 2) * 0.02), tones[(i + k) % 5], 0.0)
    return p.build(rough=0.85, metal=0.1)


def pendant():
    """A workshop lamp on its flex: 0.8 x 0.8 x 1.2, centred, shade at the bottom."""
    p = Prop('Pendant')
    p.box((0.02, 0.02, 0.85), (0, 0, 0.175), 0x1a1b1e, 0.0)
    p.frustum(0.4, 0.1, 0.28, (0, 0, -0.4), 0x2f4a42, segs=16)
    p.cyl(0.12, 0.05, (0, 0, -0.55), 0xfff2c8, segs=12)
    return p.build(rough=0.5, metal=0.3)


# ── The Ferry Terminal (Chapter 9) ───────────────────────────
# Streamline Moderne: long low lines, rounded ends, speed stripes, portholes,
# ship's rails. All of these stand on the floor (z = 0) and face -y.
CREAM, CREAM_D, SEA, CORAL, NAVY, GLASS, CHROME = 0xf3ead8, 0xd9cdb6, 0x2f6a6c, 0xd8684a, 0x22344a, 0x2a4450, 0xb8c0c4


def capsule(x0, x1, r, o=0.0, left=True, right=True, segs=14):
    """An outline from x0 to x1, 2r deep, with rounded ends where asked. o pushes it outwards."""
    pts = []
    R = r + o
    if right:
        pts += [(x1 - r + R * math.cos(a), R * math.sin(a)) for a in (-math.pi / 2 + math.pi * i / segs for i in range(segs + 1))]
    else:
        pts += [(x1, -R), (x1, R)]
    if left:
        pts += [(x0 + r + R * math.cos(a), R * math.sin(a)) for a in (math.pi / 2 + math.pi * i / segs for i in range(segs + 1))]
    else:
        pts += [(x0, R), (x0, -R)]
    return pts


def around(outline, step):
    """Points spaced evenly along an outline."""
    out = []
    n = len(outline)
    carry = 0.0
    for i in range(n):
        a, b = Vector(outline[i]), Vector(outline[(i + 1) % n])
        d = (b - a).length
        while carry < d:
            out.append(tuple(a + (b - a) * (carry / d)))
            carry += step
        carry -= d
    return out


def ship_rail(p, outline, z, h=0.75, step=1.2, bars=2):
    for x, y in around(outline, step):
        p.box((0.05, 0.05, h), (x, y, z + h / 2), CHROME)
    n = len(outline)
    for k in range(bars):
        zz = z + h * (k + 1) / bars
        for i in range(n):
            a, b = outline[i], outline[(i + 1) % n]
            p.beam((*a, zz), (*b, zz), 0.045, CHROME)


def terminal_wing():
    """Half the terminal: 13 wide, 8 deep, 4.6 tall, round at the -x end. Same back and front."""
    p = Prop('TerminalWing')
    def o(d): return capsule(-6.5, 6.5, 4.0, d, right=False)
    p.prism(o(0.06), 0, 0.45, SEA)
    p.prism(o(0), 0.45, 1.5, CREAM)
    p.prism(o(0.1), 1.42, 1.54, CREAM_D)
    p.prism(o(-0.12), 1.5, 2.95, GLASS)
    p.prism(o(0), 2.95, 4.1, CREAM)
    for z, c in ((3.12, CORAL), (3.36, SEA), (3.6, CORAL)):
        p.prism(o(0.05), z, z + 0.1, c)
    p.prism(o(0.4), 4.05, 4.3, CREAM_D)
    p.prism(o(-0.4), 4.3, 4.6, CREAM)
    for x, y in around(o(-0.03), 1.05):
        p.box((0.08, 0.08, 1.5), (x, y, 2.22), CHROME)
    p.prism(o(-0.04), 2.2, 2.26, CHROME)
    ship_rail(p, o(-0.6), 4.6, step=1.6)
    return p.build(rough=0.55, metal=0.05)


def terminal_bridge():
    """What spans the way through: a roof slab, a ship's bridge on top, and a tall fin."""
    p = Prop('TerminalBridge')
    p.box((8.0, 8.8, 0.5), (0, 0, 4.85), CREAM, 0.08)
    p.box((8.04, 8.9, 0.1), (0, 0, 4.72), CORAL)
    def o(d): return capsule(-3.8, 3.8, 2.4, d)
    p.prism(o(0), 5.1, 5.9, CREAM)
    p.prism(o(-0.12), 5.9, 6.9, GLASS)
    for x, y in around(o(-0.03), 0.95):
        p.box((0.08, 0.08, 1.0), (x, y, 6.4), CHROME)
    p.prism(o(0.35), 6.9, 7.15, CREAM_D)
    p.prism(o(-0.5), 7.15, 7.45, CREAM)
    ship_rail(p, o(-0.6), 7.4, h=0.65, step=1.4)
    p.box((1.0, 2.6, 6.2), (0, 0.2, 9.4), CREAM, 0.2)          # the fin
    for k in range(5):
        p.box((1.1, 2.7, 0.12), (0, 0.2, 10.4 + k * 0.32), CORAL if k % 2 == 0 else SEA)
    p.beam((0, 0.2, 12.4), (0, 0.2, 15.0), 0.09, CHROME)
    p.beam((-1.1, 0.2, 13.8), (1.1, 0.2, 13.8), 0.06, CHROME)
    for sx in (-1, 1):                                        # columns, slim as a ship's
        for sy in (-3.9, 3.9):
            p.cyl(0.16, 4.6, (sx * 3.6, sy, 2.3), CREAM, segs=12)
            p.cyl(0.24, 0.3, (sx * 3.6, sy, 0.15), SEA, segs=12)
    return p.build(rough=0.55, metal=0.05)


def hull(l, w, o=0.0):
    """A boat's outline along y: pointed bow at +y, rounded stern at -y."""
    r = w / 2 + o
    pts = [(r * math.cos(a), -l / 2 + w / 2 + r * math.sin(a)) for a in (math.pi + math.pi * i / 8 for i in range(9))]
    for t in (0.25, 0.5, 0.75, 0.92):
        pts.append((r * (1 - t ** 2.4), l * 0.12 + (l * 0.38 + o) * t))
    pts.append((0, l / 2 + o))
    for t in (0.92, 0.75, 0.5, 0.25):
        pts.append((-r * (1 - t ** 2.4), l * 0.12 + (l * 0.38 + o) * t))
    return pts


def ferry():
    """The ferry: 17 long (bow at +y), 5 wide, sitting on the waterline."""
    p = Prop('Ferry')
    p.prism(hull(17, 5, -0.35), -0.8, 0.1, 0x8a3a2c)
    p.prism(hull(17, 5), 0.1, 1.5, NAVY)
    p.prism(hull(17, 5, 0.06), 1.5, 1.75, CREAM)
    ship_rail(p, hull(17, 5, -0.15), 1.75, h=0.8, step=1.5)
    def deck_y(l, w, y, d=0.0): return [(b, -a + y) for a, b in capsule(-l / 2, l / 2, w / 2, d)][::1]
    p.prism(deck_y(9.6, 3.8, -1.4), 1.75, 3.7, CREAM)
    p.prism(deck_y(9.6, 3.8, -1.4, 0.03), 2.4, 3.1, GLASS)
    p.prism(deck_y(9.6, 3.8, -1.4, 0.25), 3.7, 3.88, CORAL)
    p.prism(deck_y(5.4, 3.0, -0.2), 3.88, 5.4, CREAM)
    p.prism(deck_y(5.4, 3.0, -0.2, 0.03), 4.5, 5.0, GLASS)
    p.prism(deck_y(5.4, 3.0, -0.2, 0.25), 5.4, 5.56, CREAM_D)
    p.frustum(0.85, 0.72, 2.2, (0, -1.2, 6.6), CORAL, segs=16)
    p.frustum(0.75, 0.7, 0.5, (0, -1.2, 7.9), 0x1c2026, segs=16)
    p.cyl(0.79, 0.16, (0, -1.2, 7.0), CREAM, segs=16)
    p.beam((0, 1.4, 5.5), (0, 1.0, 8.6), 0.09, CHROME)
    for i in range(6):
        for sx in (-1, 1):
            p.cyl(0.2, 0.06, (sx * 2.5, -5 + i * 1.4, 0.95), CHROME, axis='X', segs=12)
            p.cyl(0.13, 0.09, (sx * 2.5, -5 + i * 1.4, 0.95), 0xffe2a0, axis='X', segs=12)
    return p.build(rough=0.5, metal=0.1)


def booking_shed():
    """A building nobody designed: leaning zinc, shards of glass and beams that hold up nothing.
    11 wide, 10 deep, open towards +x."""
    p = Prop('BookingShed')
    Z, Z2, RUST, RED, ICE = 0x8c979e, 0x6d7880, 0x9a5a34, 0xc23a28, 0x7fa6b4
    p.slab((0.25, 5.6, 5.4), (-5.3, 2.0, 2.3), (0.07, -0.2, 0.08), Z)
    p.slab((0.25, 5.2, 4.0), (-5.0, -2.7, 1.7), (-0.12, 0.16, -0.1), Z2)
    p.slab((4.4, 0.22, 4.4), (-3.2, 4.9, 1.9), (0.2, 0.09, -0.07), RUST)
    p.slab((3.2, 0.2, 2.8), (0.7, 5.1, 1.2), (-0.12, -0.22, 0.1), Z)
    p.slab((4.8, 0.22, 3.6), (-2.9, -4.9, 1.5), (-0.16, -0.12, 0.08), Z)
    p.slab((2.6, 0.18, 2.2), (1.2, -5.1, 0.9), (0.14, 0.3, -0.12), RUST)
    p.slab((5.2, 4.6, 0.18), (-4.0, 2.2, 5.2), (0.2, 0.32, 0.2), Z2)          # roof planes that never meet
    p.slab((4.6, 4.2, 0.18), (-4.6, -2.6, 4.5), (-0.26, -0.2, -0.3), Z)
    p.slab((3.4, 2.0, 0.14), (-2.6, 0.2, 6.3), (0.5, -0.3, 0.6), ICE)
    p.slab((0.12, 2.4, 2.2), (-5.5, -0.4, 4.6), (0.5, 0.1, 0.2), ICE)
    p.beam((-6.2, -5.4, 0), (-1.2, 4.0, 7.6), 0.2, RED)
    p.beam((-5.8, 5.6, 0), (-3.2, -4.4, 7.0), 0.2, RED)
    p.beam((2.4, 5.6, 0), (-3.4, 3.4, 5.8), 0.16, 0x2c3238)
    p.beam((2.8, -5.6, 0), (-3.0, -3.4, 5.2), 0.16, 0x2c3238)
    p.beam((-4.8, 0.4, 0), (-4.2, -0.6, 8.4), 0.14, 0x2c3238)
    for i in range(7):                                                      # a stair to nowhere
        p.slab((0.9, 0.34, 0.08), (-4.6 + i * 0.1, 4.0 - i * 0.36, 2.3 + i * 0.32), (0, 0.03 * i, 0.1 * i), RUST)
    return p.build(rough=0.5, metal=0.45)


def timetable():
    """A split-flap board on a stand: 1.6 wide, 1.7 tall."""
    p = Prop('Timetable')
    for sx in (-0.6, 0.6):
        p.box((0.08, 0.4, 0.06), (sx, 0, 0.03), IRON)
        p.box((0.07, 0.07, 0.9), (sx, 0, 0.45), IRON)
    p.box((1.6, 0.22, 1.0), (0, 0, 1.2), 0x1f262c, 0.04)
    for r in range(4):
        for c in range(9):
            if c != 5:
                p.box((0.13, 0.02, 0.17), (-0.64 + c * 0.16, -0.115, 1.54 - r * 0.22), 0xf4d35e if c < 5 else 0xf3ead8, 0.0)
    return p.build(rough=0.6, metal=0.2)


def ticket_machine():
    p = Prop('TicketMachine')
    p.box((0.9, 0.7, 1.15), (0, 0, 0.6), CORAL, 0.1)
    p.box((0.7, 0.1, 0.4), (0, -0.34, 0.85), 0xf3ead8, 0.02)
    p.box((0.4, 0.14, 0.05), (0, -0.36, 0.45), 0x1f262c)
    p.box((0.24, 0.26, 0.01), (0, -0.46, 0.44), 0xfff8e8)
    p.cyl(0.3, 0.24, (0, 0, 1.35), 0xfff8e8, axis='X', segs=16)
    p.cyl(0.08, 0.4, (0, 0, 1.35), IRON, axis='X', segs=10)
    p.beam((0.45, 0, 0.7), (0.62, 0, 0.7), 0.06, CHROME)
    p.beam((0.62, 0, 0.7), (0.62, 0, 1.0), 0.06, CHROME)
    return p.build(rough=0.45, metal=0.15)


def tannoy():
    p = Prop('Tannoy')
    p.box((0.6, 0.5, 0.5), (0, 0, 0.25), SEA, 0.06)
    p.box((0.36, 0.03, 0.2), (0, -0.26, 0.3), 0x1f262c)
    p.box((0.09, 0.09, 1.2), (0, 0, 1.0), IRON)
    for sx in (-1, 1):
        for k in range(5):
            r = 0.09 + k * 0.055
            p.cyl(r, 0.09, (sx * (0.14 + k * 0.085), 0, 1.55), CHROME if k < 4 else 0xf4d35e, axis='X', segs=14)
    return p.build(rough=0.4, metal=0.4)


def kettle():
    p = Prop('KettleStove')
    p.box((0.9, 0.7, 0.75), (0, 0, 0.375), 0x3a4046, 0.05)
    p.box((0.5, 0.04, 0.3), (0, -0.35, 0.36), 0x1a1d20)
    p.box((0.42, 0.05, 0.05), (0, -0.38, 0.6), CHROME)
    p.cyl(0.26, 0.04, (0, 0, 0.77), 0x1a1d20, segs=16)
    p.frustum(0.27, 0.2, 0.34, (0, 0, 0.96), CHROME, segs=16)
    p.dome(0.2, (0, 0, 1.13), CHROME, squash=0.5)
    p.cyl(0.04, 0.05, (0, 0, 1.25), 0x1a1d20, segs=8)
    p.beam((0.2, 0, 0.95), (0.42, 0, 1.16), 0.07, CHROME)
    p.beam((-0.2, 0, 1.1), (-0.12, 0, 1.38), 0.03, 0x1a1d20)
    p.beam((-0.12, 0, 1.38), (0.14, 0, 1.38), 0.05, 0x1a1d20)
    return p.build(rough=0.35, metal=0.5)


def lamp_board():
    p = Prop('LampBoard')
    p.box((1.3, 0.3, 1.5), (0, 0, 0.75), 0x8a6a42, 0.04)
    for r in range(3):
        for c in range(4):
            x = -0.45 + c * 0.3
            p.box((0.14, 0.05, 0.2), (x, -0.17, 0.4 + r * 0.42), 0xe8e0cc, 0.0)
            p.box((0.04, 0.12, 0.05), (x, -0.22, 0.43 + r * 0.42 + (0.04 if (r + c) % 2 else -0.04)), 0x1f262c)
    p.box((1.36, 0.36, 0.06), (0, 0, 1.52), WOOD_D)
    return p.build(rough=0.75, metal=0.05)


def pay_press():
    p = Prop('PayPress')
    p.box((1.2, 0.8, 0.7), (0, 0, 0.35), 0x4a5a4a, 0.05)
    p.cyl(0.24, 1.0, (0, 0.1, 0.92), IRON, axis='X', segs=16)
    p.cyl(0.15, 1.0, (0, -0.22, 0.82), 0x1f262c, axis='X', segs=14)
    p.slab((0.7, 0.8, 0.02), (0, -0.55, 0.66), (0.5, 0, 0), 0xfff8e8)
    p.slab((0.6, 0.5, 0.02), (0.1, -0.85, 0.03), (0, 0, 0.4), 0xfff8e8)
    p.cyl(0.26, 0.07, (0.64, 0.1, 0.92), CORAL, axis='X', segs=16)
    return p.build(rough=0.55, metal=0.3)


def counter():
    """A round-ended service counter: 2.4 wide, 0.95 tall."""
    p = Prop('Counter')
    def o(d): return capsule(-1.2, 1.2, 0.45, d)
    p.prism(o(-0.08), 0, 0.14, NAVY)
    p.prism(o(-0.03), 0.14, 0.87, CREAM)
    for z, c in ((0.35, SEA), (0.48, CORAL), (0.61, SEA)):
        p.prism(o(0.0), z, z + 0.05, c)
    p.prism(o(0.06), 0.87, 0.95, WOOD_D)
    return p.build(rough=0.5, metal=0.05)


def room():
    """One room of a building, 1 x 1 x 0.95, in near-white so the game can tint each one."""
    p = Prop('Room')
    p.box((1.0, 1.0, 0.82), (0, 0, 0.41), 0xffffff)
    p.box((1.06, 1.06, 0.09), (0, 0, 0.87), 0xe6e6e6)
    p.box((0.9, 0.9, 0.05), (0, 0, 0.93), 0xb0b0b0)
    p.box((0.26, 0.04, 0.5), (-0.2, -0.5, 0.25), 0x30343a)
    p.box((0.3, 0.04, 0.24), (0.22, -0.5, 0.45), 0x3a4a56)
    for sx in (-1, 1):
        p.box((0.04, 0.4, 0.22), (sx * 0.5, 0, 0.45), 0x3a4a56)
    return p.build(rough=0.75, metal=0.0)


def buoy():
    p = Prop('Buoy')
    p.cyl(0.6, 0.3, (0, 0, 0.05), CORAL, segs=14)
    p.frustum(0.55, 0.22, 0.9, (0, 0, 0.65), CORAL, segs=8)
    p.cyl(0.42, 0.12, (0, 0, 0.65), CREAM, segs=8)
    for a in range(4):
        x, y = 0.2 * math.cos(a * math.pi / 2), 0.2 * math.sin(a * math.pi / 2)
        p.beam((x, y, 1.1), (x * 0.8, y * 0.8, 1.7), 0.04, IRON)
    p.cyl(0.24, 0.05, (0, 0, 1.72), IRON, segs=10)
    return p.build(rough=0.6, metal=0.1)


def mail_boat():
    """A little unmanned boat for messages: 2.4 long, bow at +y."""
    p = Prop('MailBoat')
    p.prism(hull(2.4, 1.0, -0.06), -0.15, 0.05, 0x8a3a2c)
    p.prism(hull(2.4, 1.0), 0.05, 0.38, CREAM)
    p.prism(hull(2.4, 1.0, -0.08), 0.38, 0.42, WOOD)
    p.box((0.5, 0.6, 0.4), (0, -0.35, 0.6), WOOD_D, 0.06)
    p.box((0.52, 0.12, 0.42), (0, -0.35, 0.6), CORAL)
    p.beam((0, 0.35, 0.4), (0, 0.35, 1.3), 0.05, IRON)
    p.box((0.02, 0.4, 0.26), (0, 0.13, 1.16), CORAL)
    return p.build(rough=0.7, metal=0.05)


def notice_frame():
    """A frame on two legs for a notice 1.9 x 1.25: the notice goes at height 1.55, just in front."""
    p = Prop('NoticeFrame')
    for sx in (-0.98, 0.98):
        p.cyl(0.06, 2.3, (sx, 0, 1.15), CHROME, segs=10)
        p.cyl(0.14, 0.06, (sx, 0, 0.03), NAVY, segs=12)
        p.dome(0.08, (sx, 0, 2.3), CORAL, segs=10, rings=6)
    p.box((1.96, 0.08, 1.32), (0, 0, 1.55), NAVY, 0.02)
    return p.build(rough=0.4, metal=0.3)


def quay_lamp():
    p = Prop('QuayLamp')
    p.cyl(0.22, 0.2, (0, 0, 0.1), NAVY, segs=14)
    p.cyl(0.07, 3.3, (0, 0, 1.75), CREAM, segs=10)
    for z in (0.5, 0.62, 0.74):
        p.cyl(0.1, 0.05, (0, 0, z), CORAL, segs=12)
    p.cyl(0.42, 0.06, (0, 0, 3.72), SEA, segs=18)
    p.dome(0.26, (0, 0, 3.4), 0xfff0c8, squash=1.1)
    return p.build(rough=0.45, metal=0.1)


def bollard():
    p = Prop('Bollard')
    p.cyl(0.24, 0.5, (0, 0, 0.25), NAVY, segs=14)
    p.cyl(0.33, 0.14, (0, 0, 0.56), NAVY, segs=14)
    p.cyl(0.25, 0.06, (0, 0, 0.4), CREAM, segs=14)
    return p.build(rough=0.5, metal=0.4)


def quay_seat():
    """A long bench with round ends: 3.0 wide, 0.8 deep."""
    p = Prop('QuaySeat')
    p.prism(capsule(-1.5, 1.5, 0.4), 0.38, 0.5, WOOD)
    p.prism(capsule(-1.3, 1.3, 0.25), 0, 0.38, CREAM)
    p.prism(capsule(-1.3, 1.3, 0.25, 0.02), 0.16, 0.22, SEA)
    return p.build(rough=0.7, metal=0.05)


def near_isle():
    """The first island: a rock, a jetty, a lighthouse and one round office."""
    p = Prop('NearIsle')
    p.frustum(13, 9.5, 2.4, (0, 4, 0.0), 0x5a6458, segs=11)
    p.frustum(9.5, 5, 1.2, (1, 5, 1.8), 0x66745c, segs=9, spin=0.4)
    p.box((2.4, 8, 0.4), (-5, -9, 0.5), WOOD, 0.05)
    p.frustum(1.7, 1.1, 9, (4, 5, 6.6), CREAM, segs=16)
    for z in (4.6, 7.6):
        p.frustum(1.62 - (z - 2) * 0.066, 1.55 - (z - 2) * 0.066, 1.1, (4, 5, z), CORAL, segs=16)
    p.cyl(1.5, 0.2, (4, 5, 11.1), NAVY, segs=16)
    p.cyl(0.8, 1.3, (4, 5, 11.8), 0xfff0c0, segs=12)
    p.dome(1.1, (4, 5, 12.4), CORAL)
    p.cyl(2.6, 2.6, (-3, 4.5, 3.2), CREAM, segs=18)
    p.cyl(2.66, 0.7, (-3, 4.5, 3.4), GLASS, segs=18)
    p.cyl(2.9, 0.25, (-3, 4.5, 4.6), SEA, segs=18)
    return p.build(rough=0.8, metal=0.0)


def far_isles():
    """The branch offices on the horizon: one island for each style still to come (Chapters 10 to 18)."""
    p = Prop('FarIsles')
    ROCK, W1, W2, W3 = 0x5d6c74, 0xc9c0ac, 0xa8917a, 0x8d9aa4
    def isle(i, r=9):
        a = math.radians(-64 + i * 16)
        d = 135 + (i % 3) * 14
        x, y = d * math.sin(a), d * math.cos(a)
        p.frustum(r * 1.25, r, 3.4, (x, y, 0.2), ROCK, segs=10, spin=i)
        return x, y, 1.9
    x, y, z = isle(0)                                    # 10 layered: a palazzo in three storeys
    for k in range(3):
        p.box((9 - k * 0.5, 6, 2.6), (x, y, z + 1.4 + k * 3), W1 if k % 2 else W2)
        p.box((10 - k * 0.5, 7, 0.4), (x, y, z + 2.9 + k * 3), W1)
    x, y, z = isle(1)                                    # 11 modular monolith: a terrace behind one front
    p.box((14, 4, 5), (x, y, z + 2.5), W2)
    p.box((14.4, 4.4, 0.5), (x, y, z + 5.2), W1)
    for k in range(5):
        p.box((0.4, 4.6, 7), (x - 7 + k * 3.5, y, z + 3.5), W1)
    x, y, z = isle(2)                                    # 12 pipeline: an aqueduct
    for k in range(6):
        p.box((0.9, 1.6, 6), (x - 9 + k * 3.6, y, z + 2), W2)
    p.box((20, 1.8, 1.2), (x, y, z + 5.5), W1)
    x, y, z = isle(3)                                    # 13 microkernel: capsules on a core
    p.box((2.4, 2.4, 16), (x, y, z + 8), W3)
    for k in range(9):
        s = (-1, 1)[k % 2]
        p.box((2.6, 2.6, 2.0), (x + s * 2.4, y - (k % 3), z + 2.4 + k * 1.4), W1)
    x, y, z = isle(4)                                    # 14 service-based: gabled halls round a square
    for k in range(4):
        cx = x - 6 + k * 4
        p.box((3.2, 5, 5), (cx, y, z + 2.5), 0x9a5f48)
        for s in range(3):
            p.box((3.2 - s, 5, 1.0), (cx, y, z + 5.5 + s), 0x9a5f48)
    x, y, z = isle(5)                                    # 15 event-driven: bell towers
    for dx, h in ((-5, 11), (0, 15), (5, 9)):
        p.box((2.4, 2.4, h), (x + dx, y, z + h / 2), W1)
        p.frustum(2.0, 0.1, 2.6, (x + dx, y, z + h + 1.3), 0x9a5f48, segs=4, spin=math.pi / 4)
    x, y, z = isle(6)                                    # 16 space-based: fins and saucers
    for dx, h in ((-4.5, 5), (0, 9), (4.5, 6)):
        p.cyl(0.4, h, (x + dx, y, z + h / 2), W1, segs=8)
        p.frustum(3.0, 1.0, 1.0, (x + dx, y, z + h), 0x5fb0b0, segs=14)
    p.slab((0.4, 3, 12), (x + 1, y, z + 6), (0.0, 0.35, 0), CORAL)
    x, y, z = isle(7)                                    # 17 orchestration-driven: one palace, part fallen
    p.box((12, 5, 5), (x, y, z + 2.5), W1)
    p.dome(3.2, (x, y, z + 5), 0x6f9a8a, squash=1.3)
    p.box((3, 4, 8), (x - 6, y, z + 4), W1)
    p.slab((3, 4, 4), (x + 7, y, z + 1.6), (0.1, 0.5, 0.2), W2)
    x, y, z = isle(8)                                    # 18 microservices: steel pavilions, pipes outside
    for k in range(7):
        cx, cy, h = x - 6 + (k % 4) * 4, y + (k // 4) * 4, 4 + (k * 5) % 7
        p.box((2.4, 2.4, h), (cx, cy, z + h / 2), W3)
        p.cyl(0.3, h + 1.5, (cx + 1.5, cy - 1.0, z + h / 2 + 0.7), CHROME, segs=8)
        p.beam((cx, cy - 1.3, z + h * 0.7), (cx + 4, cy - 1.3, z + h * 0.5), 0.35, CHROME)
    return p.build(rough=0.9, metal=0.0)


def export(objs, filename):
    bpy.ops.object.select_all(action='DESELECT')
    for i, o in enumerate(objs):
        o.location.x = i * 6   # spread out in the file; the game only uses each one's shape
        o.select_set(True)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.abspath(os.path.join(OUT, filename))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_texcoords=True, export_apply=True, use_selection=True,
                              export_vertex_color='ACTIVE', export_normals=True)
    print('wrote', path, os.path.getsize(path), 'bytes')


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Which packs to build: both, or only the ones named on the command line (props, act2).
    only = sys.argv[1:] or ['props', 'act2']
    if 'props' in only:   # the hub and Act 1
        export([rack(), door_frame(), platform(), crate(), plank(), deck(), rail(), gate(), partition(),
                tower(), dome_hut(), stair(), telescope(), tablet(), weight(), scale_stand(), scale_beam(), scale_pan(),
                lever(), draft_table(), workbench(), fix_board(), stall(), lantern(), parapet(),
                *[market_stall(k) for k in KINDS], arch(), plinth(), *[block(k) for k in KINDS], cart(),
                post(), booth(), lectern(), council_table(),
                desk(), terminal(), cabinet(), conveyor(), check_arch(), fork(), diorama(),
                chair(), plant(), plant(fresh=True), cooler(), screen(), switchbox(), records(), drawer(), trolley(), corkboard(), archive_box(),
                trestle(), worker('coat'), worker('body'), film_camera(), pallet(), timber_rack(), pendant()], 'props.glb')
    if 'act2' in only:    # the offshore branches, only downloaded when you go there
        export([terminal_wing(), terminal_bridge(), ferry(), booking_shed(), timetable(), ticket_machine(), tannoy(), kettle(), lamp_board(), pay_press(),
                counter(), room(), buoy(), mail_boat(), notice_frame(), quay_lamp(), bollard(), quay_seat(), near_isle(), far_isles()], 'act2.glb')
