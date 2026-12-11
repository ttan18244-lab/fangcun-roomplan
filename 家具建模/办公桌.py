"""办公桌：平板台面 + 两侧板 + 背板 + 单侧双抽屉柜，台面上摆 iMac、键盘、鼠标和一杯咖啡。

全部为方箱 + 圆柱的简单体块，圆柱只用在咖啡杯、杯垫和圆头键线，不追求曲面细节。
"""

import build123d as bd
from cad import model

# ------------------------- 桌子 -------------------------
W, D, H = 1600.0, 700.0, 750.0
TOP_T = 30.0
SIDE_T = 40.0

FRAME = "#33363b"      # 深灰框架
TOP = "#8a6746"        # 木色台面
HANDLE = "#b9bcc2"     # 拉手 / 银件

# ------------------------- 桌面器物 -------------------------
AL = "#c8ccd2"         # 铝合金机壳
SCR = "#15161a"        # 屏幕黑
KEY = "#f2f2f4"        # 键帽白
POR = "#f4f1ec"        # 瓷白
COF = "#4a2c1b"        # 咖啡


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


def _cyl(dia, h, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + h / 2) * bd.Cylinder(dia / 2, h)
    part.label = label
    part.color = color
    return part


def _rounded_panel(w, h, t, r, cx, y_back, zc, label, color):
    """圆角矩形轮廓沿厚度方向拉伸，立在 XZ 前脸（后表面落在 y_back）。"""
    sk = bd.RectangleRounded(w, h, r)
    solid = bd.extrude(sk, amount=t)
    part = bd.Pos(cx, y_back, zc) * (bd.Rot(90, 0, 0) * solid)
    part.label = label
    part.color = color
    return part


def _pill(w, d, t, cx, cy, z0, label, color):
    """圆头长方柱（药丸形平面轮廓），沿 Z 拉伸 t。"""
    sk = bd.Rectangle(w, d - w)
    sk = sk + bd.Pos(0, (d - w) / 2) * bd.Circle(w / 2)
    sk = sk + bd.Pos(0, -(d - w) / 2) * bd.Circle(w / 2)
    part = bd.Pos(cx, cy, z0) * bd.extrude(sk, amount=t)
    part.label = label
    part.color = color
    return part


@model
def office_desk():
    parts = []

    # ---------------- 桌体 ----------------
    parts.append(_box(W, D, TOP_T, 0, 0, H - TOP_T, "top", TOP))

    for name, sx in (("side_left", -1), ("side_right", 1)):
        parts.append(_box(SIDE_T, D - 40, H - TOP_T,
                          sx * (W / 2 - SIDE_T / 2), 0, 0, name, FRAME))

    parts.append(_box(W - 2 * SIDE_T, 18, 340, 0, 315, 380, "back_panel", FRAME))

    # 右侧抽屉柜
    px, py = 540.0, 10.0
    parts.append(_box(400, 580, 30, px, py, 0, "pedestal_base", FRAME))
    parts.append(_box(400, 580, 690, px, py, 30, "pedestal", FRAME))
    for i, z0 in enumerate((120.0, 340.0)):
        parts.append(_box(360, 24, 180, px, -292, z0, f"drawer_{i + 1}", TOP))
        parts.append(_box(120, 14, 18, px, -318, z0 + 81, f"handle_{i + 1}", HANDLE))

    # ---------------- iMac：正对膝位中心 ----------------
    mx, my = -210.0, 290.0          # 膝位空间 -760..340，中心在 -210
    parts.append(_box(240, 170, 10, mx, 255, H, "stand_base", AL))
    parts.append(_box(150, 30, 100, mx, my, H + 10, "stand_neck", AL))
    dz = H + 280.0                              # 屏心：颈托顶 110 + 半屏高 170
    parts.append(_rounded_panel(560, 340, 22, 30.0, mx, my + 11, dz, "display", AL))
    parts.append(_rounded_panel(540, 300, 6, 24.0, mx, my - 11, dz, "screen", SCR))

    # ---------------- 键盘：前移到靠近坐人处 ----------------
    kx, ky = mx, -80.0
    parts.append(_box(420, 120, 10, kx, ky, H, "keyboard", AL))
    keys = _box(404, 104, 3, kx, ky, H + 10, "keys", KEY)

    cuts = []
    kh, kw = 104.0, 404.0
    for k in range(1, 6):                       # 行间槽
        y = ky - kh / 2 + k * kh / 6
        cuts.append(bd.Pos(kx, y, H + 11.5) * bd.Box(kw, 2.0, 3.0))
    for k in range(1, 15):                      # 列间槽
        x = kx - kw / 2 + k * kw / 15
        cuts.append(bd.Pos(x, ky, H + 11.5) * bd.Box(2.0, kh, 3.0))
    for c in cuts:                              # 逐条铣出键缝，只吃 2mm 深
        keys = keys - c
    keys.color = KEY
    keys.label = "keys"
    parts.append(keys)

    # ---------------- 鼠标：键盘右侧 ----------------
    parts.append(_pill(60, 110, 20, 60, -80, H, "mouse", KEY))
    parts.append(_box(14, 66, 2.5, 60, -80, H + 20, "mouse_scroll", HANDLE))

    # ---------------- 咖啡杯：右手侧空区 ----------------
    cx, cy = 420.0, -200.0
    parts.append(_cyl(150, 8, cx, cy, H, "saucer", POR))
    inner = _cyl(78, 103, cx, cy, H + 13, "cup_void", POR)
    handle = bd.Pos(cx + 50, cy, H + 60) * (bd.Rot(90, 0, 0) * bd.Torus(24, 6))
    outer = _cyl(88, 103, cx, cy, H + 8, "cup_shell", POR) + handle
    cup = outer - inner
    cup.label = "cup"
    cup.color = POR
    parts.append(cup)
    parts.append(_cyl(76, 70, cx, cy, H + 14, "coffee", COF))

    # ---------------- 右侧三层文件盘 ----------------
    fx, fy = 600.0, 145.0
    TRAY, PAPER = "#8d9198", "#efe9dc"
    for dx in (-154.0, 154.0):
        for dy in (-119.0, 119.0):
            parts.append(_box(12, 12, 128, fx + dx, fy + dy, H, "rack_post", TRAY))
    for k in range(3):
        parts.append(_box(296, 226, 8, fx, fy, H + 60 * k, f"rack_tray_{k + 1}", TRAY))
    parts.append(_box(240, 160, 40, fx, fy, H + 8, "paper_1", PAPER))
    parts.append(_box(240, 160, 40, fx, fy, H + 68, "paper_2", PAPER))

    # ---------------- 左上角盆栽 ----------------
    sx, sy = -680.0, 250.0
    POT, SOIL, LEAF = "#d8d2c8", "#3b2a20", "#4a7a3c"
    parts.append(_cyl(96, 90, sx, sy, H, "pot", POT))
    rim = (_cyl(104, 12, sx, sy, H + 78, "pot_rim", POT)
           - _cyl(96, 12, sx, sy, H + 78, "rim_void", POT))
    rim.label = "pot_rim"
    rim.color = POT
    parts.append(rim)
    parts.append(_cyl(92, 4, sx, sy, H + 90, "soil", SOIL))
    foliage = bd.Pos(sx, sy, H + 156) * bd.Sphere(62)
    foliage = foliage + bd.Pos(sx - 32, sy - 18, H + 212) * bd.Sphere(46)
    foliage = foliage + bd.Pos(sx + 32, sy + 18, H + 225) * bd.Sphere(40)
    foliage.label = "foliage"
    foliage.color = LEAF
    parts.append(foliage)

    body = bd.Compound(children=parts)
    body.label = "office_desk"
    body.color = TOP
    return body


if __name__ == "__main__":
    office_desk()
