"""
Everything in the Data Science Lab, drawn with the robot's kit. Units are game metres.
x is right, +y is forward, z is up, and every piece stands on the ground at its origin
unless it says otherwise.
"""
from kit import *


def rack():
    """a server rack, its lights toward +y"""
    box(T(0, 0, 1.25), (1.2, 0.95, 2.5), 'trim', 0.04)
    box(T(0, 0.44, 1.27), (1.02, 0.1, 2.26), 'dark', 0.015)
    for k in range(8):
        z = 0.32 + k * 0.27
        box(T(0, 0.495, z), (0.94, 0.04, 0.21), 'steel' if k % 3 == 1 else 'panel', 0.012)
        for i in range(5):
            if (i * 7 + k * 5) % 4:
                box(T(-0.36 + i * 0.09, 0.52, z), (0.05, 0.02, 0.05), 'glow', 0)
        box(T(0.26, 0.52, z), (0.3, 0.02, 0.1), 'dark', 0)
    box(T(0, 0, 2.54), (1.24, 0.99, 0.1), 'main', 0.025)
    for x in (-0.46, 0.46):
        box(T(x, 0, 0.04), (0.2, 0.9, 0.08), 'dark', 0)
        cyl(T(x * 0.6, -0.1, 2.66) @ R('Y', 90), 0.08, 0.2, 'rubber', 0, 12)


def screen():
    """a big screen on two legs, 5 m wide. The game draws what it shows, at y 0.12"""
    box(T(0, 0, 2.35), (5.2, 0.18, 2.7), 'dark', 0.05)
    for z in (1.02, 3.68):
        box(T(0, 0.02, z), (5.3, 0.26, 0.14), 'main', 0.03)
    for x in (-2.6, 2.6):
        box(T(x, 0.02, 2.35), (0.14, 0.26, 2.8), 'main', 0.03)
    for x in (-1.7, 1.7):
        box(T(x, -0.12, 1.0), (0.2, 0.16, 2.0), 'trim', 0.03)
        box(T(x, 0, 0.08), (0.42, 1.3, 0.16), 'trim', 0.03)


def bench():
    """a lab bench, the seat side toward +y"""
    box(T(0, 0, 0.98), (3.2, 1.15, 0.12), 'main', 0.03)
    box(T(0, -0.42, 0.55), (2.9, 0.1, 0.7), 'trim', 0.02)
    for x in (-1.42, 1.42):
        box(T(x, 0, 0.48), (0.12, 0.95, 0.96), 'steel', 0.025)
    for x, turn in ((-0.78, 8), (0.62, -8)):
        W = T(x, -0.18, 1.04) @ R('Z', turn)
        box(W @ T(0, 0, 0.03), (0.42, 0.3, 0.05), 'dark', 0.012)
        box(W @ T(0, -0.04, 0.25), (0.08, 0.08, 0.42), 'steel', 0)
        box(W @ T(0, 0, 0.62), (1.06, 0.08, 0.64), 'dark', 0.025)
        for i in range(5):
            h = 0.1 + (i * 37 % 11) * 0.032
            box(W @ T(-0.36 + i * 0.18, 0.05, 0.36 + h / 2), (0.11, 0.02, h), 'glow' if i % 2 else 'panel', 0)
    box(T(-0.72, 0.3, 1.06), (0.7, 0.22, 0.04), 'dark', 0.012)
    box(T(1.25, 0.2, 1.16), (0.3, 0.42, 0.24), 'panel', 0.02)


def scanner():
    """an arch over the belt, which runs along x"""
    for s in (-1, 1):
        box(T(0, s * 1.05, 0.3), (1.5, 0.5, 0.6), 'dark', 0.05)
        box(T(0, s * 1.05, 1.75), (1.1, 0.42, 2.5), 'main', 0.06)
        box(T(0, s * 0.83, 1.8), (0.5, 0.04, 2.1), 'glow', 0)
        for k in range(3):
            box(T(0, s * 1.28, 1.1 + k * 0.6), (0.7, 0.04, 0.3), 'trim', 0.015)
    box(T(0, 0, 3.2), (1.3, 2.7, 0.55), 'main', 0.07)
    box(T(0, 0, 2.9), (0.5, 1.6, 0.06), 'glow', 0)
    box(T(0, 0, 3.53), (0.8, 1.6, 0.14), 'trim', 0.03)
    for s in (-1, 1):
        box(T(s * 0.67, 0, 3.2), (0.04, 1.7, 0.34), 'dark', 0)
        box(T(s * 0.69, 0, 3.2), (0.03, 1.4, 0.08), 'glow', 0)


def person():
    """a game piece, 1.35 m tall, front toward +y"""
    cyl(T(0, 0, 0.06) @ R('Y', 90), 0.36, 0.12, 'trim', 0.03, 20)
    prism(T(0, 0, 0.5), [(-0.22, -0.4), (0.22, -0.4), (0.27, 0.12), (0.17, 0.36), (-0.17, 0.36), (-0.27, 0.12)], 0.56, 'main', 0.07)
    box(T(0, 0.235, 0.62), (0.3, 0.04, 0.2), 'trim', 0.012)
    ball(T(0, 0, 1.12), 0.25, 'panel', 2, True)
    box(T(0, 0.2, 1.15), (0.3, 0.12, 0.08), 'dark', 0.02)


def target():
    """a plate to shoot at, low enough to see over, toward +y"""
    box(T(0, 0, 0.09), (0.6, 0.56, 0.18), 'dark', 0.03)
    W = T(0, -0.02, 0.5) @ R('X', 24)
    box(W, (0.58, 0.14, 0.72), 'main', 0.04)
    box(W @ T(0, 0.07, 0), (0.42, 0.03, 0.54), 'trim', 0.012)
    box(W @ T(0, 0.09, 0), (0.12, 0.03, 0.4), 'glow', 0)


def marker():
    """the arrow that stands on the chosen plate, hangs from the origin"""
    prism(T(0, 0, 0.45) @ R('Z', 90), [(-0.42, 0.25), (0.42, 0.25), (0.42, 0.02), (0, -0.42), (-0.42, 0.02)], 0.3, 'panel', 0.05)
    box(T(0, 0.17, 0.52), (0.5, 0.03, 0.12), 'glow', 0)


def drum():
    """data in a barrel"""
    cyl(T(0, 0, 0.55) @ R('Y', 90), 0.42, 1.1, 'main', 0.04, 22)
    for z in (0.12, 0.55, 0.98):
        cyl(T(0, 0, z) @ R('Y', 90), 0.45, 0.09, 'trim', 0.015, 22)
    cyl(T(0, 0, 1.11) @ R('Y', 90), 0.3, 0.04, 'glow', 0, 22)


# ---------- the three problems ----------

def outlier():
    """the point that does not fit, centred on the origin"""
    ball(T(), 0.62, 'main', 2)
    ring(R('Y', 24), 0.86, 0.1, 0.2, 'trim', 26)
    ring(R('Y', 24), 0.93, 0.04, 0.08, 'glow', 26)
    for i in range(6):
        W = R('Y', 24) @ R('X', i * 60 + 30) @ T(0, 0, 0.56)
        prism(W, [(-0.16, 0), (0.16, 0), (0.03, 0.62), (-0.03, 0.62)], 0.2, 'steel', 0.03)
    for s in (-1, 1):
        box(T(s * 0.22, 0.56, 0.12), (0.18, 0.14, 0.26), 'dark', 0.03)
        box(T(s * 0.22, 0.64, 0.12), (0.09, 0.03, 0.16), 'glow', 0)


def point():
    """a well behaved data point, centred on the origin"""
    ball(T(), 0.27, 'panel', 2)
    ring(T(), 0.29, 0.04, 0.1, 'trim', 18)


def null_box():
    """a frame with nothing in it, centred on the origin, front toward +y"""
    s = 0.72
    for a in (-1, 1):
        for b in (-1, 1):
            for lo, hi in ((-1, -0.16), (0.16, 1)):
                mid, long = (lo + hi) / 2 * s, (hi - lo) * s
                box(T(mid, a * s, b * s), (long, 0.17, 0.17), 'main', 0.03)
                box(T(a * s, mid, b * s), (0.17, long, 0.17), 'main', 0.03)
                box(T(a * s, b * s, mid), (0.17, 0.17, long), 'main', 0.03)
    for a in (-1, 1):
        for b in (-1, 1):
            for c in (-1, 1):
                box(T(a * s, b * s, c * s), (0.3, 0.3, 0.3), 'trim', 0.04)
    # a zero with a line through it, where the value should be
    ring(R('Z', 90), 0.34, 0.09, 0.09, 'glow', 22)
    box(R('Y', 38), (0.08, 0.09, 1.02), 'glow', 0)


def leak():
    """a tank of data with a pipe that does not hold, its mouth toward +y"""
    cyl(T(0, -0.35, 1.35), 0.85, 2.3, 'main', 0.08, 26)
    for x in (-1.0, -0.35, 0.35, 1.0):
        cyl(T(x, -0.35, 1.35), 0.89, 0.12, 'trim', 0.02, 26)
    for x in (-0.8, 0.8):
        box(T(x, -0.35, 0.3), (0.3, 1.3, 0.6), 'dark', 0.04)
    cyl(T(0, 0.62, 0.95) @ R('Z', 90), 0.3, 0.7, 'steel', 0.03, 18)
    cyl(T(0, 0.98, 0.95) @ R('Z', 90), 0.4, 0.16, 'trim', 0.03, 18)
    cyl(T(0, 1.07, 0.95) @ R('Z', 90), 0.27, 0.05, 'glow', 0, 18)
    box(T(0, 0.62, 1.4), (0.1, 0.1, 0.5), 'steel', 0.012)
    ring(T(0, 0.62, 1.66) @ R('Y', 90), 0.3, 0.09, 0.09, 'tail', 16)
    for a in (0, 90):
        box(T(0, 0.62, 1.66) @ R('Z', a), (0.56, 0.07, 0.06), 'tail', 0)
    for s in (-1, 1):
        box(T(s * 0.42, 0.47, 1.62) @ R('X', 20), (0.26, 0.06, 0.2), 'dark', 0.02)
        box(T(s * 0.42, 0.505, 1.63) @ R('X', 20), (0.16, 0.03, 0.09), 'glow', 0)


def drip():
    """a small copy that got out, front toward +y"""
    ball(T(0, 0, 0.34), 0.32, 'panel', 2)
    prism(T(0, 0, 0.34), [(-0.14, 0.24), (0.14, 0.24), (0, 0.66)], 0.2, 'panel', 0.03)
    for s in (-1, 1):
        box(T(s * 0.12, 0.28, 0.4), (0.09, 0.08, 0.13), 'dark', 0)
        box(T(s * 0.18, 0, 0.05), (0.18, 0.4, 0.1), 'trim', 0.02)


DRAW = {
    'rack': rack,
    'screen': screen,
    'bench': bench,
    'scanner': scanner,
    'person': person,
    'target': target,
    'marker': marker,
    'drum': drum,
    'outlier': outlier,
    'point': point,
    'nullBox': null_box,
    'leak': leak,
    'drip': drip,
}
