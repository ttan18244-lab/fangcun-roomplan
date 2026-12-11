"""Boxy office chair — same language as the rest of the set: plain cuboids only.

Five-spoke cast base with block casters, a square gas column, a seat frame wider
than the cushion (the armrests bolt onto that ledge), a leaning back and a head pad.
Overall about 590 x 700 x 1190 mm, seat height 510.
"""

import math

import build123d as bd
from cad import model

SEAT_TOP = 510.0
BACK_LEAN = 8.0             # degrees, the back leans backwards
BACK_Y = 245.0              # backrest pivot, just behind the cushion
BACK_W, BACK_T, BACK_H = 460.0, 35.0, 560.0

COLUMN = 80.0               # square column, 90 .. 400
HUB_W, HUB_H = 230.0, 50.0
SPOKE_R = 300.0
SPOKE_W, SPOKE_T = 55.0, 28.0
CASTER = 56.0

FRAME = "#33363b"
FABRIC = "#4b5159"
PAD = "#2f3236"
RUBBER = "#24262a"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


def _lean(local, label, color):
    """Rotate a shape defined in the backrest's own frame (origin = pivot) and place it."""
    part = bd.Pos(0, BACK_Y, SEAT_TOP) * (bd.Rot(-BACK_LEAN, 0, 0) * local)
    part.label = label
    part.color = color
    return part


@model
def office_chair():
    parts = []

    # ---------------- five-star base, fused into one casting ----------------
    base = bd.Box(HUB_W, HUB_W, HUB_H)
    r_in = HUB_W / 2.0                       # spokes run from the hub face out to 300
    for k in range(5):
        spoke = bd.Pos(0, (r_in + SPOKE_R) / 2, 0) * bd.Box(SPOKE_W, SPOKE_R - r_in, SPOKE_T)
        base = base + bd.Rot(0, 0, 72.0 * k) * spoke
    base = bd.Pos(0, 0, 65.0) * base         # 40 .. 90
    base.label = "base"
    base.color = FRAME
    parts.append(base)

    # casters under the spoke ends
    for k in range(5):
        a = math.radians(90.0 + 72.0 * k)   # spokes point along +y at k = 0
        caster = bd.Pos(0, 0, 25.5) * bd.Box(CASTER, CASTER, 51.0)     # 0 .. 51
        caster = bd.Pos((SPOKE_R - 12.0) * math.cos(a),
                        (SPOKE_R - 12.0) * math.sin(a), 0) * (bd.Rot(0, 0, 72.0 * k) * caster)
        caster.label = f"caster_{k}"
        caster.color = RUBBER
        parts.append(caster)

    # column
    parts.append(_box(COLUMN, COLUMN, 400.0 - 90.0, 0, 0, 90.0, "column", FRAME))

    # seat frame (wider than the cushion: the armrest ledge) + cushion
    parts.append(_box(560.0, 470.0, 40.0, 0, 0, 400.0, "seat_frame", FRAME))
    parts.append(_box(460.0, 480.0, 70.0, 0, 0, 440.0, "seat_cushion", FABRIC))

    # ---------------- backrest, leaning backward ----------------
    parts.append(_lean(bd.Pos(0, 0, BACK_H / 2) * bd.Box(BACK_W, BACK_T, BACK_H),
                       "back", FABRIC))

    # lumbar pad, proud of the back's front face
    parts.append(_lean(bd.Pos(0, -BACK_T / 2 - 10.0, 220.0) * bd.Box(BACK_W - 60, 20, 200),
                       "lumbar_pad", PAD))

    # head pad above the back
    parts.append(_lean(bd.Pos(0, 0, BACK_H + 65.0) * bd.Box(300, 60, 130),
                       "head_pad", PAD))

    # ---------------- armrests on the seat frame ledge ----------------
    for name, sx in (("l", -1), ("r", 1)):
        parts.append(_box(40.0, 40.0, 200.0, sx * 260.0, 0, 440.0,
                          f"arm_post_{name}", FRAME))
        parts.append(_box(70.0, 300.0, 40.0, sx * 260.0, 10.0, 640.0,
                          f"arm_pad_{name}", PAD))

    body = bd.Compound(children=parts)
    body.label = "office_chair"
    body.color = FRAME
    return body


if __name__ == "__main__":
    office_chair()
