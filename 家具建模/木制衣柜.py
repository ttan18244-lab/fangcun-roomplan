"""Wooden wardrobe in the classic panelled style of the reference photo.

Three columns: two door leaves over a stack of three drawers, and one full-height
door. Each leaf carries a pill-shaped raised moulding and a small square panel at
the top; the carcass, plinth and cornice are dark walnut, the fronts warm oak.

Everything is orthogonal except the two moulding shapes, which are extruded
pill profiles — the signature of the reference.
"""

import build123d as bd
from cad import model

W, D, H = 1500.0, 600.0, 2300.0
PLINTH_H = 80.0
SIDE_T = 25.0
BACK_T = 20.0
TOP_T = 25.0
DOOR_T = 25.0

CARCASS = "#3a2b21"
LEAF = "#8f6339"
RING = "#a2713f"
KNOB = "#2b1f18"

REVEAL = 6.0                 # gap between leaf edges
EDGE = 3.0                   # gap from leaf to carcass edge


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


def _pill(w, h, t):
    """A stadium outline (rounded top and bottom) extruded to t."""
    sk = bd.Rectangle(w, h - w)
    sk = sk + bd.Pos(0, (h - w) / 2) * bd.Circle(w / 2)
    sk = sk + bd.Pos(0, -(h - w) / 2) * bd.Circle(w / 2)
    return bd.extrude(sk, amount=t)


def _place_front(shape, cx, face_y, zc, label, color):
    """Stand the shape up in the XZ plane against a door face, proud towards -Y."""
    part = bd.Pos(cx, face_y, zc) * (bd.Rot(90, 0, 0) * shape)
    part.label = label
    part.color = color
    return part


def _pill_ring(cx, face_y, zc, w, h, band, t, label):
    ring = _pill(w, h, t) - _pill(w - 2 * band, h - 2 * band, t)
    return _place_front(ring, cx, face_y, zc, label, RING)


def _rect_ring(cx, face_y, zc, w, h, band, t, label):
    ring = bd.extrude(bd.Rectangle(w, h), amount=t) - bd.extrude(
        bd.Rectangle(w - 2 * band, h - 2 * band), amount=t)
    return _place_front(ring, cx, face_y, zc, label, RING)


@model
def wardrobe_wood():
    parts = []
    half_w, half_d = W / 2, D / 2
    face = -half_d                       # front plane of the carcass, -300

    # ---------------- carcass ----------------
    parts.append(_box(W, D, PLINTH_H, 0, 0, 0, "plinth", CARCASS))
    for name, sx in (("side_left", -1), ("side_right", 1)):
        parts.append(_box(SIDE_T, D, H - PLINTH_H - TOP_T,
                          sx * (half_w - SIDE_T / 2), 0, PLINTH_H, name, CARCASS))
    parts.append(_box(W - 2 * SIDE_T, BACK_T, H - PLINTH_H - TOP_T,
                      0, half_d - BACK_T / 2, PLINTH_H, "back", CARCASS))
    parts.append(_box(W, D, TOP_T, 0, 0, H - TOP_T, "top", CARCASS))

    # stepped cornice
    parts.append(_box(W + 60, D + 60, 30, 0, 0, H, "cornice_lower", CARCASS))
    parts.append(_box(W + 30, D + 30, 30, 0, 0, H + 30, "cornice_upper", CARCASS))

    # ---------------- three door leaves ----------------
    leaf_w = (W - 2 * EDGE - 2 * REVEAL) / 3        # 494
    leaf_h = H - PLINTH_H                            # 2220
    left_edge = -half_w + EDGE + leaf_w / 2
    centres = [left_edge + i * (leaf_w + REVEAL) for i in range(3)]
    # -747 .. -253, -247 .. 247, 253 .. 747

    door_y = face - DOOR_T / 2
    bottoms = [700.0, 700.0, PLINTH_H]
    for i, (cx, z0) in enumerate(zip(centres, bottoms)):
        h = H - z0
        parts.append(_box(leaf_w, DOOR_T, h, cx, door_y, z0, f"leaf_{i + 1}", LEAF))

    # panelled mouldings on each leaf
    faces = face - DOOR_T                            # -325
    _pill_cfg = [(-500.0, 1375.0, 340, 1250), (0.0, 1375.0, 340, 1250),
                 (500.0, 1120.0, 340, 1740)]
    for i, (cx, zc, w, h) in enumerate(_pill_cfg):
        parts.append(_pill_ring(cx, faces, zc, w, h, 45.0, 12.0, f"panel_{i + 1}"))

    for i, cx in enumerate((-500.0, 0.0, 500.0)):
        parts.append(_rect_ring(cx, faces, 2155.0, 340.0, 190.0, 40.0, 12.0,
                                f"panel_top_{i + 1}"))

    # ---------------- three drawers under the left pair ----------------
    dw = 994.0
    for i, z0 in enumerate((80.0, 285.0, 490.0)):
        parts.append(_box(dw, DOOR_T, 190.0, -250.0, door_y, z0, f"drawer_{i + 1}", LEAF))
        parts.append(_rect_ring(-250.0, faces, z0 + 95.0, dw - 150.0, 145.0, 30.0, 8.0,
                                f"drawer_panel_{i + 1}"))

    # ---------------- knobs ----------------
    knobs = [(-273.0, 1400.0, "knob_l1"), (-227.0, 1400.0, "knob_l2"),
             (273.0, 1120.0, "knob_l3")]
    for kx, kz, name in knobs:
        parts.append(_box(28.0, 20.0, 28.0, kx, faces - 10.0, kz - 14.0, name, KNOB))
    for i, zc in enumerate((175.0, 380.0, 585.0)):
        parts.append(_box(28.0, 20.0, 28.0, -250.0, faces - 10.0, zc - 14.0,
                          f"knob_drawer_{i + 1}", KNOB))

    body = bd.Compound(children=parts)
    body.label = "wardrobe_wood"
    body.color = LEAF
    return body


if __name__ == "__main__":
    wardrobe_wood()
