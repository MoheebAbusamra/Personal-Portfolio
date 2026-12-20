"""Small modelling kit on top of Blender's Python module: bevelled boxes, profiles and cylinders."""
import math

import bpy  # first: it provides bmesh and mathutils
import bmesh
from mathutils import Matrix, Vector

V = Vector


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def R(axis, degrees):
    return Matrix.Rotation(math.radians(degrees), 4, axis)


def S(k):
    return Matrix.Scale(k, 4)


# Paint slots. The game draws them all with one material and a 16 texel palette
# (src/world/robot/material.ts), in this order. "_e" is the worn edge of a paint.
SLOTS = [
    'main', 'main_e', 'panel', 'panel_e', 'trim', 'trim_e', 'dark', 'dark_e',
    'steel', 'steel_e', 'rubber', 'lamp', 'glow', 'glass', 'tail', 'chrome',
]

_current = []


def _slot(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def _add(me, mat, W, bevel):
    o = bpy.data.objects.new('p', me)
    bpy.context.collection.objects.link(o)
    o.matrix_world = W
    me.materials.append(_slot(mat))
    me.materials.append(_slot(mat + '_e' if mat + '_e' in SLOTS else mat))
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 1
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(28)
        b.harden_normals = True
        b.material = 1
        for p in me.polygons:
            p.use_smooth = True
    _current.append(o)
    return o


def box(W, size, mat, bevel=0.025, taper=None):
    """taper=(tx, ty) scales the +z face"""
    x, y, z = [a / 2 for a in size]
    tx, ty = taper or (1, 1)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z)]
    v += [(-x * tx, -y * ty, z), (x * tx, -y * ty, z), (x * tx, y * ty, z), (-x * tx, y * ty, z)]
    f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me = bpy.data.meshes.new('box')
    me.from_pydata(v, [], f)
    # bevels thinner than a pixel at game size are left out
    return _add(me, mat, W, bevel if bevel >= 0.012 else 0)


def prism(W, pts, width, mat, bevel=0.025):
    """a profile in (y, z), extruded along x"""
    area = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    if area < 0:
        pts = pts[::-1]
    n = len(pts)
    v = [(-width / 2, y, z) for y, z in pts] + [(width / 2, y, z) for y, z in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    f += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    me = bpy.data.meshes.new('prism')
    me.from_pydata(v, [], f)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return _add(me, mat, W, bevel)


def cyl(W, r, length, mat, bevel=0.015, n=20):
    """axis along x"""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=min(n, 28), radius1=r, radius2=r, depth=length)
    me = bpy.data.meshes.new('cyl')
    bm.to_mesh(me)
    bm.free()
    if not bevel:
        for p in me.polygons:
            p.use_smooth = len(p.vertices) == 4
    return _add(me, mat, W @ R('Y', 90), bevel if bevel >= 0.012 else 0)


def ball(W, r, mat, detail=2, smooth=False):
    """a sphere, with flat faces unless it is smooth"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
    me = bpy.data.meshes.new('ball')
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    return _add(me, mat, W, 0)


def lathe(W, pts, mat, n=18):
    """a profile in (radius, height), turned around the z axis. It may name a paint per point."""
    v, f = [], []
    for r, z, *_ in pts:
        v += [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
    for k in range(len(pts) - 1):
        f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(pts) - 1) * n, len(pts) * n))]
    me = bpy.data.meshes.new('lathe')
    me.from_pydata(v, [], f)
    o = _add(me, mat, W, 0)
    names = [p[2] if len(p) > 2 else mat for p in pts]
    for name in dict.fromkeys(names):
        if name not in [m.name for m in me.materials]:
            me.materials.append(_slot(name))
    index = {m.name: i for i, m in enumerate(me.materials)}
    for i, p in enumerate(me.polygons):
        p.use_smooth = i < (len(pts) - 1) * n
        p.material_index = index[names[min(i // n, len(pts) - 1)]]
    me.set_sharp_from_angle(angle=math.radians(38))
    return o


def ring(W, r, thick, width, mat, n=28):
    """a hoop around the x axis"""
    step = 360 / n
    long = 2 * (r + thick / 2) * math.tan(math.radians(step / 2))
    for i in range(n):
        box(W @ R('X', i * step) @ T(0, 0, r), (width, long, thick), mat, 0)


def bolt(W, r=0.028, mat='steel'):
    cyl(W @ R('Z', 90), r, 0.03, mat, 0, 6)


def finish(name):
    """Join everything drawn since the last call into one object at the origin."""
    global _current
    bpy.ops.object.select_all(action='DESELECT')
    for o in _current:
        o.select_set(True)
    bpy.context.view_layer.objects.active = _current[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    _current = []
    return o
