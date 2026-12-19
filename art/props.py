"""Build Keystone's environment props in Blender and export them as one glTF.

Run from the repo root (needs Blender as a Python module: pip install bpy):
    python art/props.py

Each prop is a single mesh with one material and per-face vertex colours, so
the game can draw many copies as one instanced mesh. Every prop is centred on
its bounding box and sized exactly like the collision box the game already
uses for it, so a model can replace a plain box without moving anything.
Axes here: x = width, y = depth, z = height. "Front" is +x for the rack.
"""
import math
import os

import bpy
import bmesh
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'assets', 'models')


def srgb(h):
    """0xRRGGBB as picked by eye. Byte colour layers store sRGB, so no conversion."""
    return [((h >> s) & 255) / 255 for s in (16, 8, 0)] + [1.0]


class Prop:
    """Collects bevelled boxes and cylinders into one mesh with vertex colours."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new('Color')

    def _paint(self, faces, color):
        c = srgb(color)
        for f in faces:
            for loop in f.loops:
                loop[self.col] = c

    def box(self, size, centre, color, bevel=0.0, rot_z=0.0):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=Vector(size), verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges, offset=min(bevel, min(size) * 0.45), segments=1, affect='EDGES', profile=0.5)
        if rot_z:
            bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=__import__('mathutils').Matrix.Rotation(rot_z, 3, 'Z'))
        bmesh.ops.translate(tmp, vec=Vector(centre), verts=tmp.verts)
        self._merge(tmp, color)

    def cyl(self, r, depth, centre, color, axis='Z', segs=12):
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=depth)
        from mathutils import Matrix
        if axis == 'X':
            bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
        elif axis == 'Y':
            bmesh.ops.rotate(tmp, verts=tmp.verts, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
        bmesh.ops.translate(tmp, vec=Vector(centre), verts=tmp.verts)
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
        self.bm.to_mesh(me)
        self.bm.free()
        for p in me.polygons:
            p.use_smooth = False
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
        return obj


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


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = [rack(), door_frame(), platform(), crate(), plank(), deck(), rail(), gate(), partition()]
    for i, o in enumerate(objs):
        o.location.x = i * 6   # spread out in the file; the game re-centres each one
    os.makedirs(OUT, exist_ok=True)
    path = os.path.abspath(os.path.join(OUT, 'props.glb'))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_texcoords=False,
                              export_vertex_color='ACTIVE', export_normals=True)
    print('wrote', path, os.path.getsize(path), 'bytes')
