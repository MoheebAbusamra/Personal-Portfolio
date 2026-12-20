"""
Everything in the Product Studio, drawn with the robot's kit. Units are game metres.
x is right, +y is forward, z is up, and every piece stands on the ground at its origin
unless it says otherwise.
"""
from kit import *


def screen_on(W, w, h, rows=3):
    """a page on a screen: a bar on top, a picture and lines"""
    box(W @ T(0, 0, h * 0.42), (w * 0.9, 0.02, h * 0.07), 'glow', 0)
    box(W @ T(-w * 0.22, 0, h * 0.12), (w * 0.44, 0.02, h * 0.36), 'panel', 0)
    for k in range(rows):
        box(W @ T(w * 0.24, 0, h * (0.24 - k * 0.12)), (w * 0.36, 0.02, h * 0.05), 'glow' if k == 0 else 'steel', 0)
    for i in range(3):
        box(W @ T(w * (-0.3 + i * 0.3), 0, -h * 0.28), (w * 0.25, 0.02, h * 0.22), 'trim', 0)


def desk():
    """a desk with a wide monitor, the seat side toward +y"""
    box(T(0, 0, 0.94), (2.7, 1.2, 0.1), 'main', 0.03)
    for x in (-1.18, 1.18):
        box(T(x, 0, 0.45), (0.1, 0.9, 0.9), 'trim', 0.025)
        box(T(x, 0, 0.04), (0.2, 1.15, 0.08), 'trim', 0.02)
    box(T(0, -0.3, 1.02), (0.6, 0.3, 0.04), 'dark', 0.012)
    box(T(0, -0.36, 1.25), (0.1, 0.08, 0.5), 'steel', 0)
    box(T(0, -0.3, 1.72), (1.7, 0.09, 0.86), 'dark', 0.03)
    screen_on(T(0, -0.245, 1.72), 1.56, 0.74)
    box(T(-0.05, 0.22, 1.0), (0.72, 0.24, 0.035), 'dark', 0.012)
    box(T(0.55, 0.24, 1.0), (0.12, 0.18, 0.04), 'dark', 0)
    cyl(T(-0.95, 0.15, 1.1) @ R('Y', 90), 0.09, 0.2, 'panel', 0.012, 14)


def chair():
    """an office chair, front toward +y"""
    for i in range(5):
        box(R('Z', i * 72) @ T(0, 0.24, 0.1), (0.08, 0.46, 0.06), 'dark', 0)
        ball(R('Z', i * 72) @ T(0, 0.46, 0.06), 0.06, 'rubber', 1)
    cyl(T(0, 0, 0.3) @ R('Y', 90), 0.05, 0.4, 'steel', 0, 10)
    box(T(0, 0, 0.54), (0.68, 0.66, 0.12), 'main', 0.04)
    box(T(0, -0.32, 1.02) @ R('X', 8), (0.62, 0.1, 0.72), 'main', 0.04)
    box(T(0, -0.27, 1.02) @ R('X', 8), (0.44, 0.04, 0.52), 'trim', 0.02)
    for s in (-1, 1):
        box(T(s * 0.38, 0, 0.78), (0.07, 0.42, 0.06), 'dark', 0.012)


def phone():
    """an app on a phone as tall as a door, its screen toward +y"""
    box(T(0, 0, 0.1), (1.7, 0.9, 0.2), 'trim', 0.04)
    box(T(0, 0, 1.75), (1.5, 0.2, 3.0), 'main', 0.08)
    box(T(0, 0.09, 1.75), (1.34, 0.04, 2.8), 'dark', 0.03)
    box(T(0, 0.12, 3.02), (0.4, 0.02, 0.07), 'steel', 0)
    box(T(0, 0.12, 2.68), (1.16, 0.02, 0.26), 'glow', 0)
    for k in range(4):
        box(T(0, 0.12, 2.24 - k * 0.42), (1.16, 0.02, 0.32), 'panel' if k != 1 else 'steel', 0)
        box(T(-0.42, 0.135, 2.24 - k * 0.42), (0.2, 0.02, 0.2), 'trim', 0)
    box(T(0, 0.12, 0.5), (0.7, 0.02, 0.24), 'glow', 0)


def board():
    """a whiteboard with notes, on wheels, toward +y"""
    for x in (-1.35, 1.35):
        box(T(x, 0, 1.1), (0.08, 0.08, 2.1), 'steel', 0.015)
        box(T(x, 0, 0.12), (0.1, 0.9, 0.08), 'steel', 0.015)
        for y in (-0.4, 0.4):
            cyl(T(x, y, 0.06), 0.06, 0.06, 'rubber', 0, 10)
    box(T(0, 0, 1.62), (2.9, 0.1, 1.5), 'main', 0.03)
    box(T(0, 0.055, 1.62), (2.72, 0.02, 1.32), 'lamp', 0)
    for i in range(3):
        box(T(-0.88 + i * 0.88, 0.07, 2.16), (0.7, 0.02, 0.07), 'trim', 0)
        for k in range(3 - (i == 1) - (i == 2) * 2 + 0):
            box(T(-0.88 + i * 0.88, 0.075, 1.86 - k * 0.38), (0.62, 0.03, 0.3), ('glow', 'trim', 'steel')[(i + k) % 3], 0)
    for a in ((-0.44, 1.5), (0.44, 1.86)):
        prism(T(a[0], 0.075, a[1]) @ R('Z', 90) @ R('Y', 0), [(-0.05, -0.06), (0.06, 0), (-0.05, 0.06)], 0.02, 'dark', 0)


def sofa():
    """a place to talk, front toward +y"""
    box(T(0, 0, 0.34), (2.6, 1.0, 0.36), 'trim', 0.06)
    for x in (-0.62, 0.62):
        box(T(x, 0.06, 0.58), (1.14, 0.84, 0.18), 'main', 0.05)
        box(T(x, -0.4, 0.92) @ R('X', 10), (1.14, 0.2, 0.62), 'main', 0.06)
    for x in (-1.36, 1.36):
        box(T(x, 0, 0.5), (0.24, 1.02, 0.62), 'trim', 0.05)
    for x in (-1.2, 1.2):
        for y in (-0.38, 0.38):
            box(T(x, y, 0.08), (0.1, 0.1, 0.16), 'dark', 0)


def plant():
    """leaves cut from sheet metal, in a box"""
    box(T(0, 0, 0.32), (0.8, 0.8, 0.64), 'main', 0.05, (1.12, 1.12))
    box(T(0, 0, 0.62), (0.76, 0.76, 0.06), 'dark', 0)
    for i in range(9):
        W = T(0, 0, 0.6) @ R('Z', i * 137) @ R('X', -(14 + i * 4.6))
        prism(W @ R('Z', 90) @ T(0, 0, 0.1), [(-0.05, 0), (0.05, 0), (0.15, 0.62), (0, 1.35 - i * 0.05), (-0.15, 0.62)], 0.035, 'trim' if i % 3 else 'steel', 0)


def slot():
    """one time slot on the booking wall, 2.3 m wide, toward +y. The game writes on it, at y 0.2"""
    box(T(0, -0.05, 0.14), (2.3, 1.1, 0.28), 'dark', 0.04)
    W = T(0, 0, 1.62) @ R('X', 14)
    box(W, (2.2, 0.22, 2.5), 'main', 0.06)
    box(W @ T(0, 0.1, -0.28), (1.96, 0.06, 1.72), 'trim', 0.03)
    box(W @ T(0, 0.1, 0.94), (1.96, 0.06, 0.42), 'dark', 0.02)
    for s in (-1, 1):
        box(T(s * 0.8, -0.4, 0.9) @ R('X', 22), (0.12, 0.12, 1.6), 'steel', 0.02)


def kiosk():
    """where requests come from: a small mast with an antenna"""
    box(T(0, 0, 0.12), (0.7, 0.7, 0.24), 'dark', 0.04)
    box(T(0, 0, 0.75), (0.5, 0.42, 1.1), 'main', 0.05)
    box(T(0, 0.22, 0.86), (0.36, 0.03, 0.56), 'glow', 0)
    cyl(T(0, 0, 1.6) @ R('Y', 90), 0.04, 0.7, 'steel', 0, 8)
    ball(T(0, 0, 2.0), 0.12, 'glow', 2)
    for r in (0.24, 0.36):
        ring(T(0, 0, 2.0) @ R('Z', 90), r, 0.03, 0.03, 'trim', 20)


# ---------- the three problems ----------

def bug():
    """a beetle, front toward +y"""
    for s in (-1, 1):
        prism(T(s * 0.3, -0.14, 0.62), [(-0.86, -0.12), (0.42, -0.16), (0.5, 0.12), (0.2, 0.42), (-0.4, 0.4), (-0.82, 0.12)], 0.56, 'main', 0.09)
        for k in range(3):
            box(T(s * 0.34, -0.52 + k * 0.34, 1.035 - abs(k - 1) * 0.03), (0.28, 0.18, 0.05), 'trim', 0.02)
        box(T(s * 0.21, 0.82, 0.66) @ R('Z', s * -14), (0.16, 0.1, 0.16), 'glow', 0.012)
        prism(T(s * 0.17, 1.0, 0.44) @ R('Y', 90 * s) @ R('X', 0), [(-0.12, -0.06), (0.12, -0.06), (0.34, 0.08), (0.06, 0.1), (-0.12, 0.08)], 0.09, 'steel', 0.015)
        box(T(s * 0.2, 0.92, 1.0) @ R('X', -38) @ R('Y', s * 18), (0.04, 0.04, 0.62), 'dark', 0)
        ball(T(s * 0.32, 1.12, 1.26), 0.07, 'glow', 1)
    box(T(0, -0.14, 0.5), (0.9, 1.1, 0.18), 'dark', 0.03)
    box(T(0, -0.16, 0.98), (0.05, 1.05, 0.1), 'dark', 0)
    prism(T(0, 0.6, 0.62), [(-0.22, -0.16), (0.2, -0.16), (0.3, 0.02), (0.14, 0.26), (-0.2, 0.28)], 0.72, 'trim', 0.06)


def leg(side, y, out):
    W = T(side * 0.52, y, 0.52) @ R('Z', side * out)
    box(W @ T(side * 0.24, 0, 0.12) @ R('Y', side * -26), (0.56, 0.12, 0.12), 'dark', 0.02)
    box(W @ T(side * 0.58, 0, -0.1) @ R('Y', side * 62), (0.76, 0.1, 0.1), 'steel', 0.015)


def bug_legs_a():
    """three of the six legs, pivot at the origin"""
    leg(1, 0.42, 24)
    leg(-1, -0.12, 0)
    leg(1, -0.66, -26)


def bug_legs_b():
    leg(-1, 0.42, 24)
    leg(1, -0.12, 0)
    leg(-1, -0.66, -26)


def runner():
    """one of two that want the same thing, on one wheel, front toward +y"""
    cyl(T(0, 0, 0.42), 0.42, 0.28, 'rubber', 0.04, 26)
    for s in (-1, 1):
        cyl(T(s * 0.13, 0, 0.42), 0.27, 0.06, 'steel', 0.015, 20)
        cyl(T(s * 0.17, 0, 0.42), 0.1, 0.05, 'glow', 0, 14)
        box(T(s * 0.24, 0, 0.72), (0.1, 0.22, 0.7), 'trim', 0.03)
        prism(T(s * 0.46, 0.05, 1.42), [(-0.24, -0.1), (0.26, -0.16), (0.2, 0.14), (-0.2, 0.16)], 0.2, 'trim', 0.03)
        box(T(s * 0.46, 0.36, 1.26) @ R('X', 12), (0.13, 0.62, 0.13), 'steel', 0.02)
        box(T(s * 0.36, 0.66, 1.33) @ R('Z', s * 38), (0.1, 0.24, 0.16), 'dark', 0.02)
    prism(T(0, 0.02, 1.28), [(-0.3, -0.3), (0.24, -0.34), (0.38, 0.05), (0.2, 0.36), (-0.24, 0.34), (-0.36, 0.0)], 0.7, 'main', 0.06)
    box(T(0, 0.33, 1.3), (0.44, 0.05, 0.3), 'dark', 0.015)
    prism(T(0, 0.1, 1.86), [(-0.28, -0.16), (0.22, -0.18), (0.34, 0.0), (0.12, 0.22), (-0.24, 0.18)], 0.46, 'main', 0.05)
    box(T(0, 0.36, 1.87), (0.38, 0.06, 0.09), 'glow', 0)
    prism(T(0, -0.22, 2.06), [(-0.34, 0.12), (0.2, -0.02), (0.2, 0.06), (-0.3, 0.26)], 0.1, 'trim', 0.02)


def no_show():
    """a booked seat with a clock instead of a face, front toward +y"""
    prism(T(0, 0, 0.36), [(-0.2, 0.12), (0.2, 0.12), (0.42, -0.06), (0.24, -0.2), (-0.24, -0.2), (-0.42, -0.06)], 0.7, 'trim', 0.05)
    box(T(0, 0, 0.12), (0.4, 0.4, 0.05), 'glow', 0)
    box(T(0, 0.04, 0.6), (0.94, 0.86, 0.2), 'main', 0.06)
    box(T(0, -0.42, 1.12) @ R('X', 9), (0.9, 0.2, 1.1), 'main', 0.07)
    for s in (-1, 1):
        box(T(s * 0.52, 0, 0.84), (0.14, 0.72, 0.36), 'trim', 0.04)
    W = T(0, -0.02, 1.96) @ R('Z', 90)
    cyl(W, 0.56, 0.24, 'main', 0.05, 28)
    ring(W, 0.53, 0.1, 0.3, 'trim', 28)
    cyl(W @ T(0.125, 0, 0), 0.45, 0.03, 'lamp', 0, 28)
    for i in range(12):
        box(W @ T(0.15, 0, 0) @ R('X', i * 30) @ T(0, 0, 0.36), (0.02, 0.05, 0.1 if i % 3 == 0 else 0.05), 'dark', 0)
    box(T(0, -0.36, 1.5), (0.16, 0.16, 0.5), 'steel', 0.02)


def clock_hand():
    """turns around the origin, points up"""
    prism(T(0, 0.02, 0) @ R('Z', 0), [(-0.012, -0.08), (0.012, -0.08), (0.012, 0.32), (-0.012, 0.32)], 0.07, 'dark', 0)
    cyl(T(0, 0.02, 0) @ R('Z', 90), 0.06, 0.05, 'tail', 0, 12)


DRAW = {
    'desk': desk,
    'chair': chair,
    'phone': phone,
    'board': board,
    'sofa': sofa,
    'plant': plant,
    'slot': slot,
    'kiosk': kiosk,
    'bug': bug,
    'bugLegsA': bug_legs_a,
    'bugLegsB': bug_legs_b,
    'runner': runner,
    'noShow': no_show,
    'clockHand': clock_hand,
}
