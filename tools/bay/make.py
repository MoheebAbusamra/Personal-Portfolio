"""
Builds public/models/bay.glb: the Robotics Bay's scenery, its three problems and the rival.

    python tools/bay/make.py                  write the models
    python tools/bay/make.py preview out.png  a picture of all of them
"""
import importlib.util
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROBOT = HERE.parent / 'robot'
sys.path.insert(0, str(ROBOT))
from kit import *  # noqa: E402,F403
import build as shared  # noqa: E402


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


DRAW = load('bay_pieces', HERE / 'pieces.py').DRAW


def meshes():
    out = {}
    for name, draw in DRAW.items():
        draw()
        out[name] = finish(name)
    return out


def write():
    tris = 0
    for o in meshes().values():
        shared.collapse(o)
        shared.occlusion(o.data, rays=32, reach=0.7)
        o.data.transform(R('Z', 180))
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    shared.export(shared.ROOT / 'public/models/bay.glb')
    print('triangles', tris)


def preview(path):
    import preview as studio
    studio.paint()
    made = meshes()
    at = {
        'gateBeam': (0, -9, 0), 'gatePost': (4.4, -9, 0), 'gateDoor': (-2, -9, 0), 'wall': (8, -8, 0), 'lamp': (-7, -7, 0),
        'shelf': (6.6, -4, 0), 'conveyor': (-5.5, -4, 0), 'barrier': (0.5, -4.4, 0), 'crate': (2.8, -2.6, 0), 'ramp': (-1.5, -5.6, 0),
        'armBase': (10.5, -2.5, 0), 'armLower': (10.5, -2.5, 1.2), 'armUpper': (10.5, -2.5, 2.9), 'armGrip': (10.5, -1.0, 2.9),
        'collision': (4.6, 0.6, 0), 'nanCore': (0.8, 0.8, 1.4), 'nanShield': (-9.6, 0.4, 1.4), 'nanShard': (-0.8, 0.8, 1.4),
        'overfit': (-3.2, 0.8, 0), 'rival': (-6.2, 0.8, 0), 'rivalWheel': (-7.4, 1.6, 0.3),
    }
    for name, o in made.items():
        o.matrix_world = T(*at[name]) @ R('Z', -24)
    studio.shot(path, (2, 17, 10.5), (0.6, -2.4, 1.2), 38, 1500, 900, 12)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if sys.argv[1:2] == ['preview']:
        preview(sys.argv[2])
    else:
        write()
