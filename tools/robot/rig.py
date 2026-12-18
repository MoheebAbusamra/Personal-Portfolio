"""
How the pieces hang together: one rigid part per moving piece, a joint for each
in the standing robot, and the place each part takes in the car.

Units are model metres, twice the size of the game's. x right, +y forward, z up.
"""
from kit import *
import pieces as P

L, RT = -1, 1


def draw_torso():
    box(T(0, -0.10, 0.02), (1.70, 0.80, 0.84), 'dark', 0.05)
    P.prism(T(0, -0.02, 0.45), [(-0.45, -0.10), (0.42, -0.12), (0.30, 0.10), (-0.40, 0.16)], 1.25, 'panel', 0.04)


def draw_waist():
    box(T(), (1.12, 0.66, 0.60), 'dark', 0.05)
    for k in range(3):
        box(T(0, 0.33, -0.14 + k * 0.15), (0.86, 0.07, 0.10), 'steel', 0.02)
    for s in (L, RT):
        P.piston(T(s * 0.50, 0.22, 0.05), 0.62)


def draw_pelvis():
    box(T(), (1.10, 0.66, 0.46), 'dark', 0.05)
    P.prism(T(0, 0.30, -0.24), [(-0.12, 0.2), (0.14, 0.2), (0.10, -0.22), (-0.02, -0.30)], 0.36, 'trim', 0.03)


def draw_thigh(s):
    """from the hip at the origin down to the knee"""
    cyl(T(0, 0, 0), 0.30, 0.50, 'steel', 0.03, 24)
    cyl(T(0, 0, -0.45) @ R('Y', 90), 0.2, 0.7, 'dark', 0.02, 16)
    box(T(0, 0.02, -0.42), (0.70, 0.70, 0.50), 'main', 0.05)
    box(T(0, 0.375, -0.42), (0.40, 0.05, 0.34), 'panel', 0.02)
    cyl(T(0, 0, -0.84), 0.24, 0.66, 'steel', 0.025, 24)


def draw_upper_arm(s):
    box(T(0, 0, 0.02), (0.52, 0.72, 0.56), 'dark', 0.05)
    cyl(T(-s * 0.36, 0, -0.04), 0.27, 0.5, 'steel', 0.03, 20)
    cyl(T(0, 0, -0.40) @ R('Y', 90), 0.19, 0.8, 'dark', 0.02, 16)
    box(T(0, 0, -0.46), (0.44, 0.50, 0.42), 'panel', 0.045)
    cyl(T(0, 0, -0.82), 0.23, 0.56, 'steel', 0.025, 24)


def draw_roof_cannon():
    P.cannon(T(0, -0.52, 0))


DRAW = {
    'torso': draw_torso,
    'chest': lambda: P.front(T()),
    'cabin': lambda: (
        P.cabin(T()),
        box(T(0.87, 0.66, 0.03) @ R('X', 28), (0.09, 0.09, 0.9), 'dark', 0.02),
        box(T(0.87, 0.43, 0.48), (0.13, 0.22, 0.16), 'dark', 0.03),
    ),
    'head': lambda: P.head(T()),
    'waist': draw_waist,
    'pelvis': draw_pelvis,
    'bullbar': lambda: P.bullbar(T()),
    'cannon': draw_roof_cannon,
    'wheel': lambda: P.wheel(T(), 1),
}
for s, k in ((L, 'L'), (RT, 'R')):
    DRAW['fenderF' + k] = lambda s=s: P.fender(T(), s)
    DRAW['fenderB' + k] = lambda s=s: P.fender(T(), s)
    DRAW['upperArm' + k] = lambda s=s: draw_upper_arm(s)
    DRAW['forearm' + k] = lambda s=s: P.forearm(T(), s)
    DRAW['fist' + k] = lambda s=s: P.fist(T(), s)
    DRAW['thigh' + k] = lambda s=s: draw_thigh(s)
    DRAW['shin' + k] = lambda s=s: P.shin(T(), s)
    DRAW['foot' + k] = lambda s=s: P.foot(T(), s)

# ---------- the standing robot: joint -> (parent joint, rest transform) ----------
HIP, THIGH, SHIN_TOP = 2.48, 0.84, 0.72
JOINTS = {
    'hips': (None, T(0, 0.02, 2.52)),
    'spine': ('hips', T(0, 0.03, 0.42)),
    'chest': ('spine', T(0, 0.02, 0.50) @ R('X', -3)),
    'neck': ('chest', T(0, 0.12, 0.74)),
}
for s, k in ((L, 'L'), (RT, 'R')):
    JOINTS |= {
        'shoulder' + k: ('chest', T(s * 1.30, 0, 0.18) @ R('Y', -s * 11)),
        'elbow' + k: ('shoulder' + k, T(s * 0.04, 0, -0.82) @ R('X', 34) @ R('Y', s * 9)),
        'hip' + k: ('hips', T(s * 0.52, -0.02, 0.02) @ R('Y', -s * 17) @ R('X', 9)),
        'knee' + k: ('hip' + k, T(0, 0, -THIGH) @ R('X', -13) @ R('Y', s * 15)),
        'ankle' + k: ('knee' + k, T(0, 0.02, -1.62) @ R('X', 4) @ R('Y', s * 2) @ R('Z', -s * 12)),
    }

# Firing: the right forearm comes up level, so the cannon points straight ahead.
_sh = T(1.30, 0, 0.18) @ R('Y', -5) @ R('X', 38)
AIM = {'shoulderR': _sh, 'elbowR': T(0.04, 0, -0.82) @ _sh.to_3x3().to_4x4().inverted() @ R('X', 93)}

# ---------- parts: (mesh, joint, robot offset, car place, start, end, lift) ----------
# start and end are the part's share of the fold, 0 to 1. lift is a detour it
# takes on the way, so armour goes round instead of through.
PARTS = {
    'torso': ('torso', 'chest', T(), T(0, 0.15, 1.12), 0.15, 0.75, (0, 0, 0)),
    'chest': ('chest', 'chest', T(0, 0.12, 0), T(0, 1.62, 1.16), 0.10, 0.75, (0, 0.2, 0.1)),
    'cabin': ('cabin', 'chest', T(0, -0.62, 0.10) @ R('X', 90) @ R('Z', 180) @ T(0, 0, -0.10), T(0, 0.20, 1.72), 0.25, 0.95, (0, -0.5, 0.5)),
    'head': ('head', 'neck', T(), T(0, 0.05, 1.62) @ S(0.85), 0.0, 0.4, (0, 0, 0)),
    'waist': ('waist', 'spine', T(), T(0, -0.55, 0.92), 0.15, 0.7, (0, 0, 0)),
    'pelvis': ('pelvis', 'hips', T(), T(0, 1.35, 0.72) @ R('Z', 180), 0.15, 0.75, (0, 0, 0)),
    'bullbar': ('bullbar', 'hips', T(0, 0.30, 0.10) @ Matrix.Scale(0.62, 4, (1, 0, 0)), T(0, 2.24, 0.68), 0.25, 0.85, (0, 0.2, 0)),
    'cannon': ('cannon', 'elbowR', T(0, 0.52, -0.62) @ S(1.14), T(0, -0.05, 2.36) @ R('X', 90), 0.05, 0.9, (0.5, 0.2, 0.9)),
}
for s, k in ((L, 'L'), (RT, 'R')):
    face = T() if s == RT else R('Z', 180)
    PARTS |= {
        'fenderF' + k: ('fenderF' + k, 'chest', T(s * 1.30, 0.02, 0.20) @ R('Y', s * 8), T(s * 0.94, 1.52, 0.54), 0.3, 0.9, (s * 0.25, 0.1, 0)),
        'wheelF' + k: ('wheel', 'chest', T(s * 1.35, -0.66, 0.28) @ face, T(s, 1.52, 0.52) @ face, 0.35, 0.95, (s * 0.35, 0, 0)),
        'upperArm' + k: ('upperArm' + k, 'shoulder' + k, T(), T(s * 0.52, 1.05, 0.80) @ R('X', 90) @ S(0.85), 0.1, 0.65, (0, 0, 0)),
        'forearm' + k: ('forearm' + k, 'elbow' + k, T(0, 0, -0.62) @ S(1.14), T(s * 0.93, 0.05, 0.80) @ R('X', -90), 0.1, 0.8, (s * 0.35, 0, 0)),
        'fist' + k: ('fist' + k, 'elbow' + k, T(0, 0, -1.28) @ S(1.14), T(s * 0.90, -0.05, 0.80) @ R('X', -90) @ S(0.8), 0.0, 0.6, (s * 0.3, 0, 0)),
        'thigh' + k: ('thigh' + k, 'hip' + k, T(), T(s * 0.42, -0.35, 0.95) @ R('X', -90) @ S(0.8), 0.15, 0.7, (0, 0, 0)),
        'shin' + k: ('shin' + k, 'knee' + k, T(0, 0, -0.72) @ S(1.06), T(s * 0.42, -1.42, 1.02) @ R('X', -90) @ R('Z', 180), 0.2, 0.8, (0, -0.2, 0)),
        'foot' + k: ('foot' + k, 'ankle' + k, S(1.12), T(s * 0.42, -1.38, 0.74) @ R('Z', 180) @ S(0.84), 0.25, 0.85, (0, -0.2, 0.1)),
        'fenderB' + k: ('fenderB' + k, 'knee' + k, T(s * 0.34, -0.42, -0.74) @ R('X', 90), T(s * 0.94, -1.42, 0.54), 0.3, 0.9, (s * 0.25, 0, 0)),
        'wheelB' + k: ('wheel', 'knee' + k, T(s * 0.36, -0.56, -0.74) @ face, T(s, -1.42, 0.52) @ face, 0.35, 0.95, (s * 0.35, 0, 0)),
    }


def joint_matrices(pose=None):
    out = {}
    for name, (parent, rest) in JOINTS.items():
        local = (pose or {}).get(name, rest)
        out[name] = (out[parent] if parent else T()) @ local
    return out


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def part_matrix(name, joints, morph):
    """Same blend as src/world/robot/RobotModel.tsx, for previews."""
    _, joint, offset, car, start, end, lift = PARTS[name]
    k = smooth((morph - start) / (end - start))
    a, b = (joints[joint] @ offset).decompose(), car.decompose()
    arc = math.sin(k * math.pi)
    at = a[0].lerp(b[0], k) + V(lift) * arc
    return Matrix.LocRotScale(at, a[1].slerp(b[1], k), a[2].lerp(b[2], k))
