"""
Builds public/models/robot.glb and src/world/robot/rig.json from pieces.py and rig.py.

    pip install bpy
    python tools/robot/build.py                 write the model and the rig
    python tools/robot/build.py preview out.png render the fold in five steps
"""
import json
import pathlib
import random
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit import *  # noqa: E402,F403
from mathutils.bvhtree import BVHTree  # noqa: E402
from rig import AIM, DRAW, JOINTS, PARTS, joint_matrices, part_matrix  # noqa: E402

ROOT = HERE.parent.parent
SCALE = 0.5
# Blender (x right, y forward, z up) to the game (robot faces +z, y up).
TO_GAME = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def build_meshes():
    out = {}
    for name, draw in DRAW.items():
        draw()
        out[name] = finish(name)
    return out


def occlusion(me, rays=40, reach=0.45):
    """Darken creases: how much of the sky each vertex of a part sees, as a vertex colour."""
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    rng = random.Random(7)
    dirs = [V((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized() for _ in range(rays)]
    attr = me.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER')
    seen = {}
    for loop in me.loops:
        n = me.corner_normals[loop.index].vector
        key = (loop.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key not in seen:
            at = me.vertices[loop.vertex_index].co + n * 0.012
            hit = weight = 0
            for d in dirs:
                c = d.dot(n)
                d, c = (d, c) if c > 0 else (-d, -c)
                weight += c
                found = tree.ray_cast(at, d, reach)
                if found[0] is not None:
                    hit += c * (1 - found[3] / reach)
            seen[key] = max(0.25, 1 - 1.15 * hit / weight) if weight else 1
        attr.data[loop.index].color = (seen[key],) * 3 + (1,)
    me.color_attributes.active_color = attr


def collapse(o):
    """One material, one texel of the palette per paint slot."""
    me = o.data
    names = [m.name for m in me.materials]
    uv = me.uv_layers.new(name='palette')
    for p in me.polygons:
        u = (SLOTS.index(names[p.material_index]) + 0.5) / len(SLOTS)
        for i in p.loop_indices:
            uv.data[i].uv = (u, 0.5)
        p.material_index = 0
    me.materials.clear()
    me.materials.append(_paint())


def _paint():
    m = bpy.data.materials.get('robot')
    if m:
        return m
    m = bpy.data.materials.new('robot')
    m.use_nodes = True
    n = m.node_tree
    b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED')
    c = n.nodes.new('ShaderNodeVertexColor')
    c.layer_name = 'ao'
    n.links.new(c.outputs['Color'], b.inputs['Base Color'])
    return m


def pose_json(m):
    g = TO_GAME @ m @ TO_GAME.inverted()
    at, turn, size = g.decompose()
    r = lambda xs: [round(x, 5) for x in xs]
    return {'p': r(at * SCALE), 'q': r((turn.x, turn.y, turn.z, turn.w)), 's': r(size)}


def export(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_yup=True, export_materials='PLACEHOLDER',
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_apply=False,
    )


def write():
    meshes = build_meshes()
    tris = 0
    for o in meshes.values():
        collapse(o)
        occlusion(o.data)
        o.data.transform(Matrix.Scale(SCALE, 4) @ R('Z', 180))
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    export(ROOT / 'public/models/robot.glb')
    rig = {
        'joints': [{'name': n, 'parent': p, 'rest': pose_json(m)} for n, (p, m) in JOINTS.items()],
        'aim': {n: pose_json(m) for n, m in AIM.items()},
        'parts': [
            {
                'name': n, 'mesh': mesh, 'joint': joint, 'offset': pose_json(offset), 'car': pose_json(car),
                'from': start, 'to': end,
                'lift': [round(-lift[0] * SCALE, 4), round(lift[2] * SCALE, 4), round(lift[1] * SCALE, 4)],
            }
            for n, (mesh, joint, offset, car, start, end, lift) in PARTS.items()
        ],
    }
    path = ROOT / 'src/world/robot/rig.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(rig, indent=2) + '\n')
    aim = joint_matrices(AIM)['elbowR'] @ PARTS['cannon'][2] @ T(0, 0, -0.9)
    print('triangles', tris, 'muzzle', [round(x, 3) for x in (TO_GAME @ aim.translation) * SCALE])


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if sys.argv[1:2] == ['preview']:
        import preview
        preview.fold(build_meshes(), sys.argv[2])
    else:
        write()
