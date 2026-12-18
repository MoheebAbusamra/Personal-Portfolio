"""Quick renders of the rig, to check a pose or the fold without starting the game."""
import sys

from kit import *
from rig import AIM, PARTS, joint_matrices, part_matrix

PAINT = {
    'main': ('#d3bb88', 0, 0.45), 'main_e': ('#efe2c0', 0, 0.5), 'panel': ('#e0cc9c', 0, 0.45), 'panel_e': ('#f4ead0', 0, 0.5),
    'trim': ('#142859', 0.1, 0.4), 'trim_e': ('#35549c', 0.1, 0.4), 'dark': ('#262c36', 0.6, 0.5), 'dark_e': ('#454e5c', 0.6, 0.45),
    'steel': ('#6d7887', 0.8, 0.38), 'steel_e': ('#98a4b4', 0.8, 0.35), 'rubber': ('#16181c', 0, 0.8), 'lamp': ('#efe3c4', 0, 0.4),
    'glow': ('#6fd0ff', 0, 0.4), 'glass': ('#0a1424', 0, 0.06), 'tail': ('#ff3b30', 0, 0.4), 'chrome': ('#c4ccd6', 1, 0.18),
}


def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def paint():
    for name, (col, metal, rough) in PAINT.items():
        m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        m.use_nodes = True
        b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = rgb(col)
        b.inputs['Metallic'].default_value = metal
        b.inputs['Roughness'].default_value = rough
        if name in ('glow', 'tail'):
            b.inputs['Emission Color'].default_value = rgb(col)
            b.inputs['Emission Strength'].default_value = 3


def look(loc, to):
    return Matrix.Translation(loc) @ (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()


def place(meshes, at, morph, pose=None):
    joints = joint_matrices(pose)
    for name, (mesh, *_rest) in PARTS.items():
        o = bpy.data.objects.new(name, meshes[mesh].data)
        bpy.context.collection.objects.link(o)
        o.matrix_world = at @ part_matrix(name, joints, morph)


def shot(path, eye, to, lens, w, h, samples=14):
    sc = bpy.context.scene
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = rgb('#8fb0d0')
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    sc.world = world
    for loc, power, size in (((6, 8, 9), 1800, 5), ((-8, 3, 5), 700, 5), ((0, -8, 9), 1500, 6)):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size = power * 2.5, size * 2
        o = bpy.data.objects.new('l', l)
        o.matrix_world = look(V(loc) * 1.6, to)
        bpy.context.collection.objects.link(o)
    box(T(0, 0, -0.05), (60, 60, 0.1), 'floor', 0)
    f = bpy.data.materials['floor']
    f.use_nodes = True
    next(x for x in f.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = rgb('#1b3463')
    c = bpy.data.cameras.new('c')
    c.lens = lens
    co = bpy.data.objects.new('c', c)
    co.matrix_world = look(eye, to)
    bpy.context.collection.objects.link(co)
    sc.camera = co
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = samples, True, 3
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def fold(meshes, path):
    paint()
    for o in meshes.values():
        o.hide_render = True
    steps = [(0, None), (0, AIM), (0.3, None), (0.5, None), (0.7, None), (1, None)]
    for i, (m, pose) in enumerate(steps):
        x = (i % 3 - 1) * -5.4
        place(meshes, T(x, 6.5 * (i // 3) - 6.5, 0) @ R('Z', -32), m, pose)
    shot(path, (0, 24, 17), (0, -2.6, 1.1), 50, 1400, 900)
