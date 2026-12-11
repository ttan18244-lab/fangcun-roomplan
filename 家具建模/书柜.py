"""Boxy bookcase: three open shelves of books above, two doors below.

Same language as sofa / chair / table / nightstand: plain cuboids, no curves.
Overall 800 x 320 x 1800 mm.
"""

import random

import build123d as bd
from cad import model

W, D, H = 800.0, 320.0, 1800.0

FOOT = 40.0
FOOT_H = 80.0             # feet 0 .. 80
LOWER_TOP = 780.0         # cabinet carcass 80 .. 780
TOP_T = 25.0              # crown 1775 .. 1800
SIDE_T = 25.0
BACK_T = 20.0
SHELF_T = 25.0

DOOR_T = 15.0
HANDLE = (110.0, 18.0, 18.0)

WOOD = "#6b533f"
WOOD_LIGHT = "#8a6f56"
METAL = "#3f3a35"

BOOK_COLORS = [
    "#a8433a", "#2f5d50", "#3a4d7a", "#c08a3e", "#7a4b6d",
    "#4a4a4a", "#d9c8a9", "#5a7a45", "#8c3b52", "#2e6b7a",
]


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def bookcase():
    parts = []
    half_w, half_d = W / 2, D / 2
    inner_w = W - 2 * SIDE_T          # 750
    inner_x = half_w - SIDE_T         # 375
    back_y = half_d - BACK_T          # 140
    shelf_d = D - BACK_T              # 300, from -160 to 140

    # feet
    for i, sx in enumerate((-1, 1)):
        for j, sy in enumerate((-1, 1)):
            parts.append(_box(FOOT, FOOT, FOOT_H,
                              sx * (half_w - FOOT / 2 - 15),
                              sy * (half_d - FOOT / 2 - 15), 0,
                              f"foot_{i}{j}", WOOD))

    # lower cabinet carcass
    parts.append(_box(W, D, LOWER_TOP - FOOT_H, 0, 0, FOOT_H, "carcase", WOOD))

    # two doors, proud of the front face
    door_w = (W - 15.0) / 2          # 392.5, leaves a 15 mm gap
    door_z0, door_h = 120.0, 620.0
    door_y = -half_d - DOOR_T / 2
    for name, sx in (("door_left", -1), ("door_right", 1)):
        parts.append(_box(door_w, DOOR_T, door_h,
                          sx * (door_w / 2 + 7.5), door_y, door_z0,
                          name, WOOD_LIGHT))

    # door handles, near the centre gap
    hx, hy, hz = HANDLE
    handle_y = -half_d - DOOR_T - hy / 2
    for name, sx in (("handle_left", -1), ("handle_right", 1)):
        parts.append(_box(hx, hy, hz, sx * 65, handle_y, 690, name, METAL))

    # upper carcass: two side panels, a back panel and the crown
    side_h = 1775.0 - LOWER_TOP
    for name, sx in (("side_left", -1), ("side_right", 1)):
        parts.append(_box(SIDE_T, D, side_h,
                          sx * (half_w - SIDE_T / 2), 0, LOWER_TOP,
                          name, WOOD))
    parts.append(_box(inner_w, BACK_T, side_h,
                      0, back_y + BACK_T / 2, LOWER_TOP, "back", WOOD))

    # crown, 10 mm proud all round
    parts.append(_box(W + 20, D + 20, TOP_T, 0, 0, 1775.0, "crown", WOOD_LIGHT))

    # shelf levels: base shelf, two internal shelves
    SHELF_Z = [780.0, 1100.0, 1415.0]        # tops of each shelf deck
    for k, z in enumerate(SHELF_Z):
        parts.append(_box(inner_w, shelf_d, SHELF_T, 0, -half_d + shelf_d / 2, z,
                          f"shelf_{k}", WOOD_LIGHT))

    # ---------------- books ----------------
    TIERS = [
        (780.0 + SHELF_T, 1100.0 - 780.0 - SHELF_T, "t0"),   # 805 .. 1100
        (1100.0 + SHELF_T, 1415.0 - 1100.0 - SHELF_T, "t1"),  # 1125 .. 1415
        (1415.0 + SHELF_T, 1775.0 - 1415.0 - SHELF_T, "t2"),  # 1440 .. 1775
    ]

    rng = random.Random(7)
    for z0, tier_h, tag in TIERS:
        max_h = tier_h - 15.0
        x = -inner_x
        idx = 0
        while True:
            w = rng.uniform(22.0, 48.0)
            if x + w > inner_x - 2.0:
                break
            h = rng.uniform(0.60, 0.94) * max_h
            d = rng.uniform(190.0, 240.0)
            color = BOOK_COLORS[rng.randrange(len(BOOK_COLORS))]
            parts.append(_box(w, d, h, x + w / 2, back_y - d / 2, z0,
                              f"book_{tag}_{idx}", color))
            x += w + rng.uniform(2.0, 7.0)
            idx += 1

    body = bd.Compound(children=parts)
    body.label = "bookcase"
    body.color = WOOD
    return body


if __name__ == "__main__":
    bookcase()
