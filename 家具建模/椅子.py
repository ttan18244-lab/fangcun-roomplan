"""Simple boxy chair — same construction as sofa.py: plain cuboids, no curves.

Overall 500 x 520 x 850 mm, seat height 450, back reaches 850.
"""

import build123d as bd
from cad import model

WIDTH, DEPTH, HEIGHT = 500.0, 520.0, 850.0

LEG = 40.0
LEG_H = 380.0             # legs run 0 .. 380
SEAT_BOX_H = 40.0         # seat box: 380 .. 420
CUSHION_H = 30.0          # cushion: 420 .. 450  (seat height)
SEAT_TOP = LEG_H + SEAT_BOX_H + CUSHION_H
BACK_T = 40.0
BACK_H = HEIGHT - (LEG_H + SEAT_BOX_H)   # 430, from the seat box up to 850
GAP = 10.0

FABRIC = "#8f9aa8"
CUSHION = "#a8b2bd"
WOOD = "#6b533f"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def chair():
    parts = []
    half_w, half_d = WIDTH / 2, DEPTH / 2

    # four legs, set close to the corners
    for i, sx in enumerate((-1, 1)):
        for j, sy in enumerate((-1, 1)):
            parts.append(_box(LEG, LEG, LEG_H,
                              sx * (half_w - LEG / 2 - 20),
                              sy * (half_d - LEG / 2 - 20), 0,
                              f"leg_{i}{j}", WOOD))

    # seat box, full width and depth
    parts.append(_box(WIDTH, DEPTH, SEAT_BOX_H, 0, 0, LEG_H, "seat_box", FABRIC))

    # back panel, standing on the seat box at the rear
    parts.append(_box(WIDTH, BACK_T, BACK_H,
                      0, half_d - BACK_T / 2, LEG_H + SEAT_BOX_H, "back", FABRIC))

    # seat cushion, stopping short of the back panel
    cush_d = DEPTH - BACK_T - GAP
    parts.append(_box(WIDTH - 30, cush_d, CUSHION_H,
                      0, -half_d + cush_d / 2, LEG_H + SEAT_BOX_H,
                      "seat_cushion", CUSHION))

    body = bd.Compound(children=parts)
    body.label = "chair"
    body.color = FABRIC
    return body


if __name__ == "__main__":
    chair()
