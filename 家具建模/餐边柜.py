"""Boxy sideboard with a coffee machine, bottles, jars and mugs on top.

Same language as the rest of the set: plain cuboids only, no curves.
Cabinet 1400 x 420 x 800 mm, two doors below and three drawers above.
"""

import build123d as bd
from cad import model

W, D, H = 1400.0, 420.0, 800.0
TOP_T = 30.0
TOP_PROUD = 25.0

FOOT = 50.0
FOOT_H = 80.0
CARCASS_TOP = 770.0

PANEL_T = 15.0               # door / drawer fronts, proud of the carcass
TOP_Z = 800.0                # the surface the props stand on

WOOD = "#6b533f"
WOOD_LIGHT = "#8a6f56"
METAL = "#3f3a35"

GLASS_GREEN = "#3f6b52"
GLASS_AMBER = "#a86a2e"
GLASS_BLUE = "#3d6c86"
CERAMIC = "#e2dbcd"
CLAY = "#a85c43"
CAP = "#25272a"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


def _bottle(parts, tag, cx, cy, bw, bh, nw, nh, cap_h, glass):
    parts.append(_box(bw, bw, bh, cx, cy, TOP_Z, f"{tag}_body", glass))
    parts.append(_box(nw, nw, nh, cx, cy, TOP_Z + bh, f"{tag}_neck", glass))
    parts.append(_box(nw + 6, nw + 6, cap_h, cx, cy, TOP_Z + bh + nh, f"{tag}_cap", CAP))


def _jar(parts, tag, cx, cy, jw, jh, lid_h, body_c, lid_c):
    parts.append(_box(jw, jw, jh, cx, cy, TOP_Z, f"{tag}_body", body_c))
    parts.append(_box(jw + 8, jw + 8, lid_h, cx, cy, TOP_Z + jh, f"{tag}_lid", lid_c))


@model
def sideboard():
    parts = []
    half_w, half_d = W / 2, D / 2

    # feet
    for i, sx in enumerate((-1, 1)):
        for j, sy in enumerate((-1, 1)):
            parts.append(_box(FOOT, FOOT, FOOT_H,
                              sx * (half_w - 45.0), sy * (half_d - 45.0), 0,
                              f"foot_{i}{j}", WOOD))

    # carcass + top
    parts.append(_box(W, D, CARCASS_TOP - FOOT_H, 0, 0, FOOT_H, "carcase", WOOD))
    parts.append(_box(W + 2 * TOP_PROUD, D + 2 * TOP_PROUD, TOP_T,
                      0, 0, CARCASS_TOP, "top", WOOD_LIGHT))

    # ---------------- two doors ----------------
    door_w = (W - 15.0) / 2
    door_z0, door_h = 110.0, 350.0
    door_y = -half_d - PANEL_T / 2
    for name, sx in (("door_left", -1), ("door_right", 1)):
        parts.append(_box(door_w, PANEL_T, door_h,
                          sx * (door_w / 2 + 7.5), door_y, door_z0,
                          name, WOOD_LIGHT))
    for name, sx in (("door_handle_left", -1), ("door_handle_right", 1)):
        parts.append(_box(100.0, 18.0, 18.0, sx * 70.0,
                          -half_d - PANEL_T - 9.0, 300.0, name, METAL))

    # ---------------- three drawers ----------------
    draw_w, draw_h = 440.0, 270.0
    for k, cx in enumerate((-450.0, 0.0, 450.0)):
        parts.append(_box(draw_w, PANEL_T, draw_h, cx, door_y, 485.0,
                          f"drawer_{k}", WOOD_LIGHT))
        parts.append(_box(120.0, 18.0, 18.0, cx,
                          -half_d - PANEL_T - 9.0, 730.0, f"drawer_handle_{k}", METAL))

    # ---------------- coffee machine, left ----------------
    m = -480.0
    parts.append(_box(300, 260, 35, m, 55.0, TOP_Z, "cm_base", METAL))
    parts.append(_box(300, 230, 300, m, 55.0, TOP_Z + 35, "cm_body", METAL))
    parts.append(_box(260, 120, 20, m, -135.0, TOP_Z, "cm_drip_tray", METAL))
    parts.append(_box(85, 85, 75, m, -120.0, TOP_Z + 20, "cm_cup", CERAMIC))
    parts.append(_box(160, 120, 70, m, -120.0, TOP_Z + 170, "cm_group", METAL))
    parts.append(_box(60, 60, 40, m, -120.0, TOP_Z + 130, "cm_spout", METAL))
    parts.append(_box(160, 140, 90, m, 50.0, TOP_Z + 335, "cm_tank", METAL))

    # ---------------- bottles ----------------
    _bottle(parts, "bottle_amber", -90.0, 130.0, 85, 350, 42, 65, 20, GLASS_AMBER)
    _bottle(parts, "bottle_green", 20.0, 120.0, 95, 220, 46, 60, 18, GLASS_GREEN)
    _bottle(parts, "bottle_blue", 115.0, 135.0, 70, 320, 34, 60, 16, GLASS_BLUE)

    # ---------------- jars ----------------
    _jar(parts, "jar_cream", 235.0, 60.0, 110, 130, 22, CERAMIC, WOOD_LIGHT)
    _jar(parts, "jar_clay", 355.0, 60.0, 100, 80, 20, CLAY, CERAMIC)

    # ---------------- mugs ----------------
    for k, cx in enumerate((470.0, 565.0, 660.0)):
        parts.append(_box(85, 85, 90, cx, 80.0, TOP_Z, f"mug_{k}", CERAMIC))
        parts.append(_box(30, 20, 50, cx, 27.5, TOP_Z + 25, f"mug_handle_{k}", CERAMIC))

    body = bd.Compound(children=parts)
    body.label = "sideboard"
    body.color = WOOD
    return body


if __name__ == "__main__":
    sideboard()
