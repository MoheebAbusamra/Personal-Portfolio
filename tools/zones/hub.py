"""
What appears in the middle of the world once it is finished: chess pieces for the
hub floor, and goals, a keeper and a ball for the pitch. Units are game metres.
x is right, +y is forward, z is up, and every piece stands on the ground at its origin.
"""
from kit import *

LIGHT = ('main', 'main_e', 'trim')
DARK = ('trim', 'trim_e', 'steel')


def foot(paint, r=0.5):
    """the turned base that every chessman shares"""
    main, edge, band = paint
    return [
        (r, 0, main), (r, 0.1, edge), (r * 0.94, 0.15, band), (r * 0.94, 0.22, edge),
        (r * 0.8, 0.27, main), (r * 0.62, 0.36, main),
    ]


def pawn(paint):
    main, edge, band = paint
    lathe(T(), foot(paint, 0.42) + [(0.17, 0.72, edge), (0.3, 0.76, main), (0.3, 0.82, edge), (0.15, 0.87, main)], main)
    ball(T(0, 0, 1.03), 0.24, main, 3, True)


def rook(paint):
    main, edge, band = paint
    lathe(T(), foot(paint) + [
        (0.29, 1.0, edge), (0.42, 1.06, main), (0.42, 1.4, edge), (0.3, 1.4, 'dark'), (0.3, 1.24, 'dark'),
    ], main)
    for i in range(6):
        box(R('Z', i * 60) @ T(0, 0.35, 1.44), (0.2, 0.15, 0.2), edge, 0)


def bishop(paint):
    main, edge, band = paint
    lathe(T(), foot(paint) + [
        (0.18, 1.02, edge), (0.34, 1.07, main), (0.34, 1.13, edge), (0.17, 1.18, main), (0.29, 1.36, main),
        (0.25, 1.56, main), (0.05, 1.8, main),
    ], main)
    ball(T(0, 0, 1.84), 0.08, edge, 2, True)
    box(T(0.12, 0.18, 1.52) @ R('Y', -38) @ R('X', 0), (0.06, 0.34, 0.3), 'dark', 0)


def knight(paint):
    main, edge, band = paint
    lathe(T(), foot(paint) + [(0.4, 0.42, edge), (0.4, 0.48, main)], main)
    # the head in profile, looking toward +y
    head = [
        (-0.3, 0.46), (0.26, 0.46), (0.2, 0.78), (0.1, 0.96), (0.42, 0.92), (0.54, 1.04), (0.5, 1.18),
        (0.2, 1.48), (0.1, 1.66), (0.0, 1.5), (-0.2, 1.36), (-0.36, 1.06), (-0.38, 0.72),
    ]
    prism(T(), head, 0.34, main, 0.05)
    mane = [(-0.42, 0.62), (-0.3, 0.6), (-0.26, 1.1), (-0.06, 1.44), (-0.12, 1.56), (-0.34, 1.34), (-0.46, 1.02)]
    prism(T(), mane, 0.14, band, 0.02)
    for s in (-1, 1):
        cyl(T(s * 0.17, 0.18, 1.24), 0.045, 0.04, 'dark', 0, 10)


def queen(paint):
    main, edge, band = paint
    lathe(T(), foot(paint, 0.54) + [
        (0.2, 1.24, edge), (0.38, 1.3, main), (0.38, 1.37, edge), (0.2, 1.43, main), (0.38, 1.78, edge),
        (0.28, 1.76, 'dark'), (0.12, 1.88, main),
    ], main)
    for i in range(8):
        ball(R('Z', i * 45) @ T(0, 0.36, 1.83), 0.075, edge, 1)
    ball(T(0, 0, 1.94), 0.11, band, 2, True)


def king(paint):
    main, edge, band = paint
    lathe(T(), foot(paint, 0.56) + [
        (0.22, 1.3, edge), (0.4, 1.37, main), (0.4, 1.45, edge), (0.23, 1.51, main), (0.37, 1.9, edge),
        (0.3, 1.97, main), (0.1, 2.06, main),
    ], main)
    box(T(0, 0, 2.24), (0.11, 0.11, 0.42), band, 0.02)
    box(T(0, 0, 2.29), (0.34, 0.11, 0.11), band, 0.02)


W, H, DEEP = 7.4, 2.7, 1.7


def goal():
    """seven metres wide, open toward +y"""
    for s in (-1, 1):
        cyl(T(s * W / 2, 0, H / 2) @ R('Y', 90), 0.1, H, 'lamp', 0, 12)
        cyl(T(s * W / 2, -DEEP, H * 0.35) @ R('Y', 90), 0.05, H * 0.7, 'steel', 0, 8)
        cyl(T(s * W / 2, -DEEP / 2, 0.06) @ R('Z', 90), 0.05, DEEP, 'steel', 0, 8)
        cyl(T(s * W / 2, -DEEP / 2, H * 0.85) @ R('X', 25.5) @ R('Z', 90), 0.05, DEEP * 1.12, 'steel', 0, 8)
    cyl(T(0, 0, H), 0.1, W + 0.2, 'lamp', 0, 12)
    cyl(T(0, -DEEP, 0.06), 0.05, W, 'steel', 0, 8)
    cyl(T(0, -DEEP, H * 0.7), 0.05, W, 'steel', 0, 8)
    cord = 0.022
    for i in range(1, 15):
        x = -W / 2 + i * W / 15
        box(T(x, -DEEP, H * 0.35), (cord, cord, H * 0.7), 'panel', 0)
        box(T(x, -DEEP / 2, H * 0.85) @ R('X', 25.5), (cord, DEEP * 1.1, cord), 'panel', 0)
    for k in range(1, 5):
        box(T(0, -DEEP, H * 0.7 * k / 5), (W, cord, cord), 'panel', 0)
        for s in (-1, 1):
            box(T(s * W / 2, -DEEP / 2, H * 0.7 * k / 5), (cord, DEEP, cord), 'panel', 0)
    for k in range(1, 4):
        box(T(0, -DEEP * k / 4, H * (1 - 0.3 * k / 4)), (W, cord, cord), 'panel', 0)


def keeper():
    """a machine on a rail with two big gloves, looking toward +y"""
    box(T(0, 0, 0.2), (1.1, 0.8, 0.28), 'dark', 0.05)
    for x in (-0.36, 0.36):
        for y in (-0.38, 0.38):
            cyl(T(x, y, 0.14), 0.14, 0.12, 'rubber', 0, 12)
    box(T(0, 0, 0.84), (0.9, 0.62, 0.96), 'trim', 0.08, (1.18, 1.05))
    box(T(0, 0.33, 0.98), (0.6, 0.06, 0.4), 'main', 0.03)
    # number one
    box(T(0.02, 0.37, 0.98), (0.08, 0.02, 0.28), 'trim', 0)
    box(T(-0.04, 0.37, 1.07), (0.08, 0.02, 0.06), 'trim', 0)
    box(T(0, 0.02, 1.52), (0.56, 0.5, 0.36), 'main', 0.07)
    box(T(0, 0.27, 1.54), (0.42, 0.04, 0.12), 'glow', 0)
    for s in (-1, 1):
        box(T(s * 0.68, 0.02, 1.16) @ R('Y', s * -14), (0.5, 0.24, 0.24), 'steel', 0.04)
        box(T(s * 1.06, 0.1, 1.22), (0.5, 0.26, 0.56), 'main', 0.07)
        for k in range(3):
            box(T(s * 1.06 + (k - 1) * 0.15, 0.1, 1.58), (0.12, 0.22, 0.24), 'panel', 0.03)


def football():
    """white with dark patches, around its middle"""
    ball(T(), 0.55, 'lamp', 3, True)
    golden = (1 + 5 ** 0.5) / 2
    for a in (-1, 1):
        for b in (-golden, golden):
            for p in ((0, a, b), (a, b, 0), (b, 0, a)):
                n = V(p).normalized()
                turn = V((1, 0, 0)).rotation_difference(n).to_matrix().to_4x4()
                cyl(turn @ T(0.515, 0, 0), 0.185, 0.08, 'trim', 0, 5)


MEN = {'Pawn': pawn, 'Rook': rook, 'Knight': knight, 'Bishop': bishop, 'Queen': queen, 'King': king}

DRAW = {
    **{f'light{name}': (lambda draw=draw: draw(LIGHT)) for name, draw in MEN.items()},
    **{f'dark{name}': (lambda draw=draw: draw(DARK)) for name, draw in MEN.items()},
    'goal': goal,
    'keeper': keeper,
    'football': football,
}
