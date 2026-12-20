"""
Builds the models of the three zones: scenery, problems and what their challenges need.

    python tools/zones/make.py lab                  writes public/models/lab.glb
    python tools/zones/make.py lab preview out.png  a picture of every piece

The zones are bay (Robotics Bay), lab (Data Science Lab) and studio (Product Studio).
The fourth file, hub, holds the chessmen and the football for the finished world.
"""
import importlib.util
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'robot'))
from kit import *  # noqa: E402,F403
import build as shared  # noqa: E402


def load(name):
    spec = importlib.util.spec_from_file_location(f'{name}_pieces', HERE / f'{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.DRAW


def meshes(name):
    out = {}
    for piece, draw in load(name).items():
        draw()
        out[piece] = finish(piece)
    return out


def write(name):
    tris = 0
    for o in meshes(name).values():
        shared.collapse(o)
        shared.occlusion(o.data, rays=32, reach=0.7)
        o.data.transform(R('Z', 180))
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    shared.export(shared.ROOT / f'public/models/{name}.glb')
    print('triangles', tris)


def preview(name, path):
    """Every piece in rows, the tall ones at the back."""
    import preview as studio
    studio.paint()
    made = sorted(meshes(name).values(), key=lambda o: -o.dimensions.z)
    x, y, deep, rows = 0, 0, 0, []
    for o in made:
        w, d = o.dimensions.x + 0.9, o.dimensions.y + 0.9
        if x + w > 17:
            x, y, deep = 0, y + deep, 0
            rows.append(y)
        low = min(v.co.z for v in o.data.vertices)
        mid = (min(v.co.x for v in o.data.vertices) + max(v.co.x for v in o.data.vertices)) / 2
        o.matrix_world = T(8.5 - x - w / 2, y + d / 2, max(0, -low)) @ R('Z', -20) @ T(-mid, 0, 0)
        x += w
        deep = max(deep, d)
    y += deep
    studio.shot(path, (0, y + 11, 13), (0, y / 2 + 0.6, 0.6), 34, 1500, 1000, 12)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    zone = sys.argv[1] if len(sys.argv) > 1 else 'bay'
    if sys.argv[2:3] == ['preview']:
        preview(zone, sys.argv[3])
    else:
        write(zone)
