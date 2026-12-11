"""双人床：1500×2000 床垫的木质床架 + 厚木床头，铺好床品（床垫、床单、被子、两只枕头）。

床架为圆角矩形平板（平面四角 r40、上沿 r20），四条圆柱腿（⌀130）落在床架边角内；
被子做成"顶面鼓包 + 两侧与床尾三面垂边"的一体；枕头为全边倒 r55 的软包块。
"""

import build123d as bd
from cad import model

MAT_W, MAT_L = 1500.0, 2000.0      # 床垫
BASE_H = 250.0                     # 床架底面高度
BASE_T = 90.0                      # 床板厚
FRAME_W = 1600.0                   # 床架外宽
HEAD_T = 60.0                      # 床头板厚
HEAD_H = 1100.0                    # 床头板高（另加压顶）

BASE_R_PLAN = 40.0                 # 床板平面圆角
BASE_R_EDGE = 20.0                 # 床板上沿圆角
LEG_R = 65.0                       # 床腿半径（圆柱，⌀130）
PIL_R = 55.0                       # 枕头倒角

WOOD = "#8a6746"
WOOD_D = "#6d5138"
MATT = "#e9e6df"
SHEET = "#f7f5f0"
DUVET = "#b3c1c6"
PILLOW = "#fbfaf6"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def double_bed():
    parts = []

    # ---------------- 床架：圆角平板 ----------------
    frame_len = MAT_L + 60.0                       # 2060，y −1030..1030
    sk = bd.RectangleRounded(FRAME_W, frame_len, BASE_R_PLAN)
    base = bd.extrude(sk, amount=BASE_T)
    base = bd.Pos(0, 0, BASE_H) * base
    base = base.fillet(BASE_R_EDGE, base.edges().group_by(bd.Axis.Z)[-1])
    base.label = "base"
    base.color = WOOD
    parts.append(base)

    # ---------------- 四条圆柱腿 ----------------
    for sx in (-1, 1):
        for sy in (-1, 1):
            leg = bd.Cylinder(LEG_R, BASE_H, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
            leg = bd.Pos(sx * (FRAME_W / 2 - 75), sy * (frame_len / 2 - 100), 0) * leg
            leg.label = f"leg_{'l' if sx < 0 else 'r'}{'h' if sy > 0 else 'f'}"
            leg.color = WOOD_D
            parts.append(leg)

    # ---------------- 床头 ----------------
    head_y = frame_len / 2 + HEAD_T / 2
    parts.append(_box(FRAME_W, HEAD_T, HEAD_H, 0, head_y, 0, "headboard", WOOD))
    parts.append(_box(FRAME_W + 40, HEAD_T + 40, 60, 0, head_y, HEAD_H, "head_cap", WOOD_D))

    # ---------------- 床垫 + 床单 ----------------
    mat_z = BASE_H + BASE_T                        # 340
    parts.append(_box(MAT_W, MAT_L, 220, 0, 0, mat_z, "mattress", MATT))
    sheet_z = mat_z + 220                          # 560
    parts.append(_box(MAT_W, MAT_L + 20, 25, 0, 0, sheet_z, "sheet", SHEET))

    # ---------------- 被子：软包顶面 + 两条软垂边 ----------------
    duv_z = sheet_z + 25                           # 585，被子底面
    duv_top = 70.0
    duv_y0, duv_y1 = -1050.0, 450.0
    duv_cy = (duv_y0 + duv_y1) / 2
    duv_len = duv_y1 - duv_y0

    slab = bd.Box(1560, duv_len, duv_top)
    slab = slab.fillet(45, slab.edges().group_by(bd.Axis.Z)[-1])   # 上沿像被子鼓起来
    slab = bd.Pos(0, duv_cy, duv_z + duv_top / 2) * slab

    # 垂边：两侧通长 + 床尾一道，三面连成一圈下摆
    def _flap(sx_len, sy_len):
        f = bd.Box(sx_len, sy_len, 135)
        f = f.fillet(12, f.edges().filter_by(bd.Axis.Z))            # 四条竖棱
        f = f.fillet(12, f.edges().group_by(bd.Axis.Z)[0])          # 下摆圆成布边
        return f

    duvet = slab
    for sx in (-1, 1):
        duvet = duvet + bd.Pos(sx * 765, duv_cy, duv_z - 67.5) * _flap(30, duv_len)
    # 床尾垂边：两端各伸进侧垂边 10，接缝藏进去
    duvet = duvet + bd.Pos(0, duv_y0 + 15, duv_z - 67.5) * _flap(1520, 30)
    duvet.label = "duvet"
    duvet.color = DUVET
    parts.append(duvet)

    # ---------------- 翻折的床单边 ----------------
    fold = bd.Box(1560, 190, 40)
    fold = fold.fillet(15, fold.edges().group_by(bd.Axis.Z)[-1])
    fold = bd.Pos(0, 555, duv_z + 20) * fold
    fold.label = "sheet_fold"
    fold.color = SHEET
    parts.append(fold)

    # ---------------- 两只圆角枕头 ----------------
    for i, cx in enumerate((-360.0, 360.0)):
        pil = bd.Box(700, 370, 150)
        pil = pil.fillet(PIL_R, pil.edges())
        pil = bd.Pos(cx, 840, duv_z + 75) * pil
        pil.label = f"pillow_{i + 1}"
        pil.color = PILLOW
        parts.append(pil)

    body = bd.Compound(children=parts)
    body.label = "double_bed"
    body.color = WOOD
    return body


if __name__ == "__main__":
    double_bed()
