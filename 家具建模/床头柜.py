"""Simple boxy nightstand with a bedside lamp on top.

Same language as sofa / chair / table: plain cuboids only, no curves.
Cabinet 450 x 400 x 550 mm, two drawers, lamp adds another ~340 mm.
"""

import build123d as bd
from cad import model

W, D, H = 450.0, 400.0, 550.0        # cabinet envelope, feet included

LEG = 40.0
LEG_H = 120.0                        # feet 0 .. 120
TOP_T = 25.0                         # top panel, 10 mm proud all round
TOP_W, TOP_D = W + 20, D + 20
BODY_TOP = H - TOP_T                 # carcass 120 .. 525

FRONT_T = 15.0                       # drawer fronts, proud of the carcass
HANDLE = (120.0, 18.0, 18.0)

DRAWER_GAP = 10.0
D_UP_TOP = BODY_TOP - 10.0           # 515
D_UP_BOT = 355.0
D_LO_TOP = D_UP_BOT - DRAWER_GAP     # 345
D_LO_BOT = LEG_H + 10.0              # 130

# lamp standing on the top panel
LAMP_BASE = (140.0, 140.0, 12.0)
STEM = (40.0, 40.0, 170.0)
GLOW_BOX = (250.0, 250.0, 10.0)
SHADE_W = 220.0
SHADE_T = 12.0
SHADE_H = 140.0
SHADE_TOP_T = 10.0

WOOD = "#6b533f"
WOOD_LIGHT = "#8a6f56"
METAL = "#3f3a35"
GLOW_C = "#ffd97a"
SHADE = "#f2ece2"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def nightstand():
    parts = []
    half_w, half_d = W / 2, D / 2

    # four short feet
    for i, sx in enumerate((-1, 1)):
        for j, sy in enumerate((-1, 1)):
            parts.append(_box(LEG, LEG, LEG_H,
                              sx * (half_w - LEG / 2 - 15),
                              sy * (half_d - LEG / 2 - 15), 0,
                              f"foot_{i}{j}", WOOD))

    # carcass + overhanging top panel
    parts.append(_box(W, D, BODY_TOP - LEG_H, 0, 0, LEG_H, "carcase", WOOD))
    parts.append(_box(TOP_W, TOP_D, TOP_T, 0, 0, BODY_TOP, "top", WOOD_LIGHT))

    # two drawer fronts, sitting proud of the front face
    front_y = -half_d - FRONT_T / 2
    parts.append(_box(W - 20, FRONT_T, D_LO_TOP - D_LO_BOT,
                      0, front_y, D_LO_BOT, "drawer_lower", WOOD_LIGHT))
    parts.append(_box(W - 20, FRONT_T, D_UP_TOP - D_UP_BOT,
                      0, front_y, D_UP_BOT, "drawer_upper", WOOD_LIGHT))

    # bar handles
    hx, hy, hz = HANDLE
    handle_y = -half_d - FRONT_T - hy / 2
    for name, zc in (("handle_lower", (D_LO_BOT + D_LO_TOP) / 2),
                     ("handle_upper", (D_UP_BOT + D_UP_TOP) / 2)):
        parts.append(_box(hx, hy, hz, 0, handle_y, zc - hz / 2, name, METAL))

    # ---------------- lamp ----------------
    bx, by, bz = LAMP_BASE
    parts.append(_box(bx, by, bz, 0, 0, H, "lamp_base", METAL))

    sx_, sy_, sz_ = STEM
    parts.append(_box(sx_, sy_, sz_, 0, 0, H + bz, "lamp_stem", METAL))

    stem_top = H + bz + sz_          # 732
    gx, gy, gz = GLOW_BOX
    parts.append(_box(gx, gy, gz, 0, 0, stem_top, "lamp_glow", GLOW_C))

    # shade: four panels + top cap, open underneath so the light shows
    shade_z = stem_top + gz          # 742
    half_s = SHADE_W / 2
    for name, sy in (("shade_front", -1), ("shade_back", 1)):
        parts.append(_box(SHADE_W, SHADE_T, SHADE_H,
                          0, sy * (half_s - SHADE_T / 2), shade_z,
                          name, SHADE))
    for name, sxx in (("shade_left", -1), ("shade_right", 1)):
        parts.append(_box(SHADE_T, SHADE_W - 2 * SHADE_T, SHADE_H,
                          sxx * (half_s - SHADE_T / 2), 0, shade_z,
                          name, SHADE))
    parts.append(_box(SHADE_W, SHADE_W, SHADE_TOP_T,
                      0, 0, shade_z + SHADE_H, "shade_top", SHADE))

    body = bd.Compound(children=parts)
    body.label = "nightstand"
    body.color = WOOD
    return body


if __name__ == "__main__":
    nightstand()
