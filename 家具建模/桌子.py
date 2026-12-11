"""Simple boxy table — plain cuboids, no curves, same style as the sofa and chair.

Overall 1400 x 800 x 750 mm: a 40 mm top, four square legs and four apron rails
set in the plane of the legs, so the frame reads clearly from any angle.
"""

import build123d as bd
from cad import model

LENGTH, DEPTH, HEIGHT = 1400.0, 800.0, 750.0

TOP_T = 40.0              # top: 710 .. 750
LEG = 60.0
APRON_T = 80.0            # apron rails: 630 .. 710
INSET = 60.0              # leg centre in from the table edge

WOOD = "#6b533f"
WOOD_LIGHT = "#8a6f56"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def table():
    parts = []
    half_l, half_d = LENGTH / 2, DEPTH / 2
    leg_top = HEIGHT - TOP_T          # 710
    apron_z = leg_top - APRON_T       # 630

    leg_x = half_l - INSET            # 640
    leg_y = half_d - INSET            # 340
    leg_in_x = leg_x - LEG / 2        # 610
    leg_in_y = leg_y - LEG / 2        # 310

    # four legs
    for i, sx in enumerate((-1, 1)):
        for j, sy in enumerate((-1, 1)):
            parts.append(_box(LEG, LEG, leg_top, sx * leg_x, sy * leg_y, 0,
                              f"leg_{i}{j}", WOOD))

    # aprons, in the plane of the legs: long rails between the short ones
    for name, sy in (("apron_front", -1), ("apron_back", 1)):
        parts.append(_box(2 * leg_in_x, LEG, APRON_T,
                          0, sy * leg_y, apron_z, name, WOOD))
    for name, sx in (("apron_left", -1), ("apron_right", 1)):
        parts.append(_box(LEG, 2 * leg_in_y, APRON_T,
                          sx * leg_x, 0, apron_z, name, WOOD))

    # top
    parts.append(_box(LENGTH, DEPTH, TOP_T, 0, 0, leg_top, "top", WOOD_LIGHT))

    body = bd.Compound(children=parts)
    body.label = "table"
    body.color = WOOD
    return body


if __name__ == "__main__":
    table()
