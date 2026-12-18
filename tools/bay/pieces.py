"""
Everything in the Robotics Bay, drawn with the robot's kit. Units are game metres.
x is right, +y is forward, z is up, and every piece stands on the ground at its origin
unless it says otherwise.
"""
from kit import *


def crate(W, s=0.9, paint='main', band='trim'):
    box(W @ T(0, 0, s / 2), (s, s, s), paint, 0.03)
    for f in (-1, 1):
        box(W @ T(f * s * 0.3, 0, s / 2), (s * 0.1, s * 1.03, s * 1.03), band, 0.012)
    box(W @ T(0, s * 0.51, s * 0.62), (s * 0.34, 0.02, s * 0.22), 'lamp', 0)


def shelf():
    w, d, h = 4.0, 1.1, 2.7
    for x in (-w / 2, 0, w / 2):
        for y in (-d / 2 + 0.06, d / 2 - 0.06):
            box(T(x, y, h / 2), (0.1, 0.1, h), 'trim', 0.015)
        for z in (0.55, 1.45, 2.3):
            box(T(x, 0, z) @ R('X', 38), (0.05, 0.05, 1.05), 'steel', 0)
    for i, z in enumerate((0.16, 1.02, 1.9)):
        box(T(0, 0, z), (w + 0.1, d, 0.09), 'steel', 0.015)
        for y in (-1, 1):
            box(T(0, y * d / 2, z), (w + 0.12, 0.05, 0.15), 'main', 0.015)
    rows = [
        [(-1.45, 0.72, 'main', 'trim'), (-0.55, 0.66, 'panel', 'main'), (0.6, 0.74, 'main', 'steel'), (1.5, 0.6, 'dark', 'main')],
        [(-1.5, 0.6, 'panel', 'trim'), (-0.7, 0.7, 'main', 'steel'), (0.45, 0.56, 'dark', 'main'), (1.35, 0.72, 'main', 'trim')],
        [(-1.2, 0.66, 'main', 'trim'), (0.55, 0.62, 'panel', 'trim'), (1.45, 0.5, 'main', 'steel')],
    ]
    for z, row in zip((0.205, 1.065, 1.945), rows):
        for x, s, paint, band in row:
            crate(T(x, 0.02, z) @ R('Z', (x * 37) % 9 - 4), s, paint, band)


def barrier():
    """a road barrier, 3 m along x"""
    prism(T(), [(-0.38, 0), (0.38, 0), (0.38, 0.12), (0.2, 0.42), (0.14, 1.0), (-0.14, 1.0), (-0.2, 0.42), (-0.38, 0.12)], 3.0, 'steel', 0.03)
    for i in range(6):
        for f in (-1, 1):
            box(T(-1.25 + i * 0.5, f * 0.168, 0.72) @ R('X', f * -6) @ R('Y', 30), (0.16, 0.03, 0.5), 'main', 0)
    for x in (-1.2, 1.2):
        box(T(x, 0, 1.03), (0.18, 0.18, 0.08), 'dark', 0.015)
        box(T(x, 0, 1.09), (0.12, 0.12, 0.06), 'glow', 0.015)


def ramp():
    """3 m wide, 4 m long, rising toward +y to 1.1 m"""
    prism(T(), [(-2.0, 0.0), (2.0, 0.0), (2.0, 1.1), (1.9, 1.1), (-2.0, 0.04)], 3.0, 'trim', 0.03)
    slope = 15.4
    for i in range(4):
        for f in (-1, 1):
            y = -1.2 + i * 0.8
            box(T(f * 0.36, y, (y + 2.0) * 0.274 + 0.045) @ R('X', slope) @ R('Z', f * 38), (0.95, 0.2, 0.03), 'main', 0)
    for f in (-1, 1):
        box(T(f * 1.46, 0, 0.6) @ R('X', slope), (0.08, 4.0, 0.06), 'glow', 0)


def conveyor():
    """6 m along x, the belt top at 0.86"""
    for y in (-0.55, 0.55):
        box(T(0, y, 0.78), (6.0, 0.12, 0.26), 'trim', 0.025)
        box(T(0, y * 1.12, 0.84), (5.9, 0.03, 0.05), 'glow', 0)
        for x in (-2.6, 0, 2.6):
            box(T(x, y, 0.33), (0.14, 0.14, 0.66), 'steel', 0.015)
            box(T(x, y, 0.03), (0.32, 0.26, 0.06), 'dark', 0.012)
    box(T(0, 0, 0.80), (6.0, 0.98, 0.1), 'rubber', 0.015)
    for x in (-2.98, 2.98):
        cyl(T(x, 0, 0.79) @ R('Z', 90), 0.09, 1.0, 'steel', 0.012, 14)
    box(T(1.7, -0.78, 0.7), (0.5, 0.36, 0.6), 'main', 0.03)
    box(T(1.7, -0.97, 0.8), (0.3, 0.02, 0.2), 'glow', 0)


def lamp():
    """a tall work lamp leaning over +y"""
    box(T(0, 0, 0.15), (0.6, 0.6, 0.3), 'dark', 0.04)
    box(T(0, 0, 2.2), (0.16, 0.16, 3.9), 'trim', 0.03)
    box(T(0, 0.42, 4.15) @ R('X', 18), (0.12, 1.1, 0.12), 'trim', 0.02)
    prism(T(0, 1.05, 4.26), [(-0.4, 0.12), (0.4, 0.12), (0.5, -0.08), (-0.5, -0.08)], 0.7, 'main', 0.03)
    box(T(0, 1.05, 4.16), (0.56, 0.84, 0.05), 'glow', 0)


def wall():
    """4 m of the hall's wall along x, its inside toward +y"""
    prism(T(), [(-0.24, 0), (0.24, 0), (0.24, 0.3), (0.13, 0.42), (0.13, 1.5), (0.18, 1.56), (0.18, 1.7), (-0.18, 1.7), (-0.18, 1.56), (-0.13, 1.5), (-0.13, 0.42), (-0.24, 0.3)], 3.98, 'trim', 0.025)
    for x in (-1.0, 1.0):
        for f in (-1, 1):
            box(T(x, f * 0.14, 0.95), (1.7, 0.05, 0.84), 'panel', 0.025)
            for k in range(3):
                box(T(x + 0.45, f * 0.17, 0.78 + k * 0.14), (0.5, 0.03, 0.05), 'dark', 0)
    for x in (-1.98, 1.98):
        box(T(x, 0, 0.9), (0.14, 0.42, 1.8), 'steel', 0.025)
    for f in (-1, 1):
        box(T(0, f * 0.185, 1.63), (3.7, 0.02, 0.05), 'glow', 0)


def gate_post():
    """one side of the gate, facing +y"""
    box(T(0, 0, 0.25), (1.3, 1.3, 0.5), 'dark', 0.05)
    box(T(0, 0, 2.1), (0.95, 0.95, 3.4), 'main', 0.06)
    for f in (-1, 1):
        box(T(0, f * 0.485, 2.1), (0.55, 0.05, 2.7), 'trim', 0.02)
        for k in range(5):
            box(T(0, f * 0.52, 1.1 + k * 0.5), (0.34, 0.03, 0.12), 'glow', 0)
    box(T(0, 0, 3.9), (1.15, 1.15, 0.3), 'trim', 0.05)


def gate_beam():
    """9 m across, joins the two posts"""
    box(T(0, 0, 4.35), (9.4, 0.8, 0.8), 'main', 0.06)
    box(T(0, 0, 4.82), (8.6, 0.5, 0.16), 'trim', 0.03)
    for f in (-1, 1):
        box(T(0, f * 0.41, 4.35), (7.0, 0.05, 0.6), 'dark', 0.02)
    for i in range(7):
        box(T(-3.9 + i * 1.3, 0, 3.93), (0.6, 0.5, 0.05), 'glow', 0)


def gate_door():
    """half of the sliding door, 3.9 m wide"""
    box(T(0, 0, 1.45), (3.9, 0.32, 2.9), 'steel', 0.05)
    for f in (-1, 1):
        for i in range(5):
            box(T(-1.5 + i * 0.75, f * 0.17, 0.42) @ R('Y', 32), (0.3, 0.03, 0.62), 'main', 0)
        for x in (-0.95, 0.95):
            box(T(x, f * 0.17, 1.85), (1.6, 0.05, 1.5), 'dark', 0.03)
            box(T(x, f * 0.2, 1.85), (1.1, 0.03, 0.09), 'glow', 0)


def arm_base():
    cyl(T(0, 0, 0.2) @ R('Y', 90), 0.75, 0.4, 'dark', 0.04, 24)
    cyl(T(0, 0, 0.62) @ R('Y', 90), 0.5, 0.5, 'main', 0.04, 24)
    for s in (-1, 1):
        box(T(s * 0.32, 0, 1.05), (0.18, 0.6, 0.7), 'main', 0.04)
        cyl(T(s * 0.43, 0, 1.2), 0.2, 0.08, 'trim', 0.02, 18)


def arm_lower():
    """pivot at the origin, 1.7 m up"""
    cyl(T(), 0.26, 0.44, 'steel', 0.02, 18)
    prism(T(), [(-0.22, 0), (0.22, 0), (0.15, 1.7), (-0.15, 1.7)], 0.34, 'main', 0.04)
    box(T(0.19, 0, 0.85), (0.05, 0.16, 1.2), 'trim', 0.015)
    cyl(T(0, 0, 1.7), 0.24, 0.5, 'dark', 0.02, 18)


def arm_upper():
    """pivot at the origin, 1.5 m forward"""
    prism(T(), [(-0.35, -0.2), (0.2, -0.2), (1.5, -0.1), (1.5, 0.1), (0.2, 0.2), (-0.35, 0.2)], 0.28, 'main', 0.04)
    box(T(0, 0.75, 0.16) @ R('X', -4), (0.12, 0.9, 0.06), 'trim', 0.012)
    cyl(T(0, 1.5, 0), 0.17, 0.36, 'steel', 0.02, 16)


def arm_grip():
    """hangs from the origin"""
    cyl(T(0, 0, -0.2) @ R('Y', 90), 0.12, 0.4, 'dark', 0.015, 14)
    box(T(0, 0, -0.42), (0.7, 0.3, 0.12), 'trim', 0.025)
    for s in (-1, 1):
        box(T(s * 0.32, 0, -0.62), (0.08, 0.26, 0.36), 'steel', 0.02)
    box(T(0, 0.16, -0.42), (0.3, 0.03, 0.05), 'glow', 0)


def rival():
    """the delivery robot, front toward +y"""
    prism(T(0, 0, 0.42), [(-0.95, -0.16), (0.85, -0.16), (1.0, 0.0), (0.85, 0.2), (-0.9, 0.2), (-1.0, 0.05)], 1.2, 'main', 0.045)
    box(T(0, 0, 0.3), (1.0, 1.7, 0.16), 'dark', 0.03)
    for s in (-1, 1):
        box(T(s * 0.61, 0, 0.44), (0.05, 1.2, 0.18), 'trim', 0.015)
        box(T(s * 0.32, 0.955, 0.44), (0.28, 0.05, 0.08), 'glow', 0)
        box(T(s * 0.32, -0.965, 0.46), (0.24, 0.05, 0.07), 'tail', 0)
        for y in (-0.2, 0.2):
            box(T(s * 0.62, y, 0.66), (0.06, 0.06, 0.3), 'steel', 0)
    crate(T(0, -0.25, 0.62), 0.78, 'panel', 'trim')
    cyl(T(0, 0.62, 0.7) @ R('Y', 90), 0.2, 0.16, 'dark', 0.02, 20)
    cyl(T(0, 0.62, 0.82) @ R('Y', 90), 0.17, 0.08, 'glow', 0, 20)
    cyl(T(0, 0.62, 0.9) @ R('Y', 90), 0.2, 0.08, 'dark', 0.015, 20)


def rival_wheel():
    """axis along x, centred on the origin"""
    cyl(T(), 0.3, 0.24, 'rubber', 0.03, 20)
    for f in (-1, 1):
        cyl(T(f * 0.115, 0, 0), 0.19, 0.05, 'steel', 0.012, 16)
        for i in range(3):
            box(T(f * 0.145, 0, 0) @ R('X', i * 60), (0.03, 0.06, 0.34), 'trim', 0)


# ---------- the three problems ----------

def collision():
    """a battering ram on tracks, front toward +y"""
    prism(T(0, -0.15, 0.62), [(-1.0, -0.3), (0.7, -0.3), (0.95, -0.05), (0.6, 0.38), (-0.55, 0.52), (-1.05, 0.2)], 1.25, 'main', 0.06)
    for s in (-1, 1):
        prism(T(s * 0.82, -0.15, 0.38), [(-1.0, -0.2), (-0.8, -0.38), (0.75, -0.38), (1.0, -0.16), (0.85, 0.2), (-0.85, 0.22)], 0.42, 'rubber', 0.05)
        for y in (-0.65, -0.1, 0.45):
            cyl(T(s * 1.02, y - 0.1, 0.32), 0.2, 0.08, 'steel', 0.015, 16)
        box(T(s * 0.82, -0.1, 0.66), (0.5, 1.5, 0.1), 'trim', 0.03)
        cyl(T(s * 0.36, -1.18, 0.78) @ R('Z', 90), 0.2, 0.34, 'dark', 0.02, 18)
        cyl(T(s * 0.36, -1.36, 0.78) @ R('Z', 90), 0.15, 0.04, 'glow', 0, 18)
        box(T(s * 0.3, 0.56, 0.93) @ R('X', -48), (0.34, 0.14, 0.05), 'glow', 0)
    # the ram
    prism(T(0, 1.0, 0.55), [(-0.12, -0.45), (0.12, -0.42), (0.36, -0.1), (0.36, 0.14), (0.1, 0.44), (-0.12, 0.42)], 2.1, 'steel', 0.05)
    for i in range(5):
        prism(T(-0.8 + i * 0.4, 1.36, 0.57), [(-0.06, -0.14), (0.26, 0), (-0.06, 0.14)], 0.2, 'trim', 0.02)
    for s in (-1, 1):
        box(T(s * 0.5, 0.75, 0.5), (0.18, 0.5, 0.18), 'dark', 0.025)
    for k in range(3):
        box(T(0, -0.42 + k * 0.22, 1.08) @ R('X', -7), (0.7, 0.09, 0.05), 'dark', 0)


def nan_core():
    """a number that broke apart, centred on the origin"""
    box(T(), (0.62, 0.62, 0.62), 'glow', 0.04)
    for x, y, z, s in ((-0.34, 0.3, 0.32, 0.5), (0.36, 0.28, -0.3, 0.52), (0.32, -0.34, 0.3, 0.46), (-0.32, -0.3, -0.34, 0.54), (-0.42, 0.34, -0.26, 0.34), (0.4, 0.36, 0.36, 0.3)):
        box(T(x, y, z), (s, s, s), 'main', 0.03)
        box(T(x * 1.12, y * 1.12, z * 1.12), (s * 0.7, s * 0.7, s * 0.7), 'trim', 0.02)


def nan_shard():
    box(T() @ R('X', 20) @ R('Z', 30), (0.3, 0.3, 0.3), 'main', 0.02)
    box(T() @ R('X', 20) @ R('Z', 30), (0.2, 0.32, 0.2), 'glow', 0)


def nan_shield():
    """a cage around the core"""
    for i in range(3):
        for a in range(0, 360, 60):
            W = R('XYZ'[i], a) @ (T(0, 0, 1.12) if i < 2 else T(0, 1.12, 0))
            box(W, (0.42, 0.42, 0.06) if i < 2 else (0.42, 0.06, 0.42), 'steel', 0.02)
            box(W @ (T(0, 0, 0.035) if i < 2 else T(0, 0.035, 0)), (0.22, 0.22, 0.03) if i < 2 else (0.22, 0.03, 0.22), 'glow', 0)


def overfit():
    """a thin copy of the player that studies them, front toward +y"""
    prism(T(0, 0, 1.55), [(-0.2, -0.42), (0.2, -0.42), (0.34, 0.12), (0.26, 0.4), (-0.24, 0.42), (-0.34, 0.1)], 0.78, 'main', 0.05)
    box(T(0, 0.32, 1.62), (0.5, 0.06, 0.34), 'dark', 0.02)
    for k in range(3):
        box(T(0, 0.36, 1.52 + k * 0.1), (0.4, 0.04, 0.04), 'glow', 0)
    box(T(0, 0, 1.0), (0.34, 0.3, 0.34), 'dark', 0.04)
    # hover skirt
    prism(T(0, 0, 0.62), [(-0.26, 0.24), (0.26, 0.24), (0.5, -0.12), (0.3, -0.26), (-0.3, -0.26), (-0.5, -0.12)], 0.8, 'main', 0.05)
    box(T(0, 0, 0.35), (0.5, 0.5, 0.06), 'glow', 0)
    # head with one wide eye
    prism(T(0, 0.02, 2.2), [(-0.26, -0.14), (0.2, -0.16), (0.3, 0), (0.18, 0.22), (-0.2, 0.22), (-0.3, 0.04)], 0.44, 'trim', 0.035)
    cyl(T(0, 0.28, 2.22) @ R('Z', 90), 0.13, 0.06, 'dark', 0.012, 20)
    cyl(T(0, 0.32, 2.22) @ R('Z', 90), 0.085, 0.04, 'glow', 0, 20)
    for s in (-1, 1):
        prism(T(s * 0.62, 0, 1.92), [(-0.34, -0.14), (0.34, -0.14), (0.24, 0.16), (-0.24, 0.16)], 0.34, 'trim', 0.035)
        box(T(s * 0.64, 0, 1.55), (0.16, 0.2, 0.5), 'dark', 0.025)
        prism(T(s * 0.66, 0.12, 1.12), [(-0.16, 0.3), (0.14, 0.3), (0.2, -0.1), (0.05, -0.72), (-0.12, -0.2)], 0.12, 'steel', 0.02)
        box(T(s * 0.16, -0.38, 2.3) @ R('X', 24), (0.05, 0.05, 0.7), 'steel', 0)


DRAW = {
    'crate': lambda: crate(T()),
    'shelf': shelf,
    'barrier': barrier,
    'ramp': ramp,
    'conveyor': conveyor,
    'lamp': lamp,
    'wall': wall,
    'gatePost': gate_post,
    'gateBeam': gate_beam,
    'gateDoor': gate_door,
    'armBase': arm_base,
    'armLower': arm_lower,
    'armUpper': arm_upper,
    'armGrip': arm_grip,
    'rival': rival,
    'rivalWheel': rival_wheel,
    'collision': collision,
    'nanCore': nan_core,
    'nanShard': nan_shard,
    'nanShield': nan_shield,
    'overfit': overfit,
}
