"""Simple boxy sofa — all flat faces, no curved surfaces.

Overall 2100 x 900 x 800 mm: four legs, a base frame, two arms, a back panel,
three seat cushions and three back cushions. Every part is a plain cuboid.
"""

import build123d as bd
from cad import model

# ---- overall size (mm) ---------------------------------------------------
WIDTH, DEPTH, HEIGHT = 2100.0, 900.0, 800.0

LEG_H = 120.0
BASE_H = 200.0            # base frame: z 120 .. 320
SEAT_H = 130.0            # seat cushion: z 320 .. 450  (seat height 450)
ARM_W, ARM_H = 160.0, 300.0    # arms rise to 620
BACK_D, BACK_TOP = 160.0, 800.0

FABRIC = "#8f9aa8"
CUSHION = "#a8b2bd"
WOOD = "#6b533f"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    """A cuboid of size sx*sy*sz whose bottom sits at z0 and centre at (cx, cy)."""
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def sofa():
    parts = []
    half_w, half_d = WIDTH / 2, DEPTH / 2

    # four legs, close to the corners
    for i, sx in enumerate((-1, 1)):
        for j, sy in enumerate((-1, 1)):
            parts.append(_box(60, 60, LEG_H,
                              sx * (half_w - 70), sy * (half_d - 70), 0,
                              f"leg_{i}{j}", WOOD))

    # base frame under the cushions
    base_top = LEG_H + BASE_H
    parts.append(_box(WIDTH, DEPTH, BASE_H, 0, 0, LEG_H, "base", FABRIC))

    # arms, left and right, running the full depth
    for sign, name in ((-1, "arm_left"), (1, "arm_right")):
        parts.append(_box(ARM_W, DEPTH, ARM_H,
                          sign * (half_w - ARM_W / 2), 0, base_top,
                          name, FABRIC))

    # three seat cushions, running the full depth so they pass under the back panel
    inner_w = WIDTH - 2 * ARM_W
    gap = 5.0
    seat_w = (inner_w - 2 * gap) / 3
    seat_top = base_top + SEAT_H
    for k in range(3):
        cx = -inner_w / 2 + seat_w / 2 + k * (seat_w + gap)
        parts.append(_box(seat_w, DEPTH, SEAT_H,
                          cx, 0, base_top,
                          f"seat_cushion_{k + 1}", CUSHION))

    # back panel between the arms, standing on the seat cushions
    parts.append(_box(inner_w, BACK_D, BACK_TOP - seat_top,
                      0, half_d - BACK_D / 2, seat_top, "back", FABRIC))

    # three back cushions, on the seat cushions, against the back panel
    back_front = half_d - BACK_D
    for k in range(3):
        cx = -inner_w / 2 + seat_w / 2 + k * (seat_w + gap)
        parts.append(_box(seat_w, 140.0, 340.0,
                          cx, back_front - 70.0, seat_top,
                          f"back_cushion_{k + 1}", CUSHION))

    body = bd.Compound(children=parts)
    body.label = "sofa"
    body.color = FABRIC
    return body


if __name__ == "__main__":
    sofa()
