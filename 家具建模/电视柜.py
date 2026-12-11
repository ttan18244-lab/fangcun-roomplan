"""电视柜：1800×400×448 的矮柜 + 柜面一台 65 吋平板电视。

柜体为方块风：深色踢脚内收 30、柜体 384 深、顶面 1840×420 压顶（平面 r18、上沿 r10）；
正面分三仓，左右两仓各上下两块门板（缝 6mm），中间留敞开龛口放机顶盒，龛内一道隔板；
电视为圆角矩形轮廓（r28）+ 黑屏（r22），骑在 460×200 底座 + 立柱上，屏面朝 −y。
柜面左侧摆两本书、右侧一只陶瓶做点缀。
"""

import build123d as bd
from cad import model

CAB_W = 1800.0                     # 柜体宽
CAB_D = 384.0                      # 柜体深（y −192..192）
CAB_H = 350.0                      # 柜体高（z 70..420）
PLINTH_H = 70.0                    # 踢脚高
PLINTH_INSET = 30.0                # 踢脚内收
CAP_T = 28.0                       # 压顶厚（z 420..448）
CAP_W, CAP_D = 1840.0, 420.0
CAP_R_PLAN, CAP_R_EDGE = 18.0, 10.0

PANEL_T = 18.0                     # 门板厚，前脸与压顶前沿齐平（y −210）
PANEL_GAP = 6.0                    # 门缝

TV_W, TV_H, TV_T = 1452.0, 822.0, 42.0   # 65 吋 16:9，含窄边框
TV_R, SCR_R = 28.0, 22.0
TV_Z0 = 556.0                            # 屏底（底座 14 + 立柱 94 之上）
TV_Y = 50.0                              # 屏体略靠墙

WOOD = "#8a6746"
WOOD_L = "#a37a55"
WOOD_D = "#6d5138"
DARK = "#2a2d33"
SCREEN = "#0b0d10"
CLAY = "#c9bfae"
BOOK_A = "#7d8a94"
BOOK_B = "#d8cfc2"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def tv_cabinet():
    parts = []

    # ---------------- 踢脚 + 柜体 ----------------
    plinth_w = CAB_W - 2 * PLINTH_INSET
    plinth_d = CAB_D - 2 * PLINTH_INSET
    parts.append(_box(plinth_w, plinth_d, PLINTH_H, 0, 0, 0, "plinth", WOOD_D))

    carc = bd.Pos(0, 0, PLINTH_H + CAB_H / 2) * bd.Box(CAB_W, CAB_D, CAB_H)
    # 中间仓敞开：从前脸往里掏 568 宽、152 深的龛口
    pocket = bd.Pos(0, -CAB_D / 2 - 0.1 + 76, 88 + 157) * bd.Box(568, 152, 314)
    carc = carc.cut(pocket)
    carc.label = "carcass"
    carc.color = WOOD
    parts.append(carc)

    # ---------------- 压顶 ----------------
    cap = bd.extrude(bd.RectangleRounded(CAP_W, CAP_D, CAP_R_PLAN), amount=CAP_T)
    cap = bd.Pos(0, 0, PLINTH_H + CAB_H) * cap
    cap = cap.fillet(CAP_R_EDGE, cap.edges().group_by(bd.Axis.Z)[-1])
    cap.label = "cap"
    cap.color = WOOD_D
    parts.append(cap)

    # ---------------- 左右两仓门板（各上下两块） ----------------
    panel_w = (CAB_W - 4 * PANEL_GAP) / 3
    for sx in (-1, 1):
        cx = sx * (CAB_W / 3 + PANEL_GAP / 3)
        for i, (z0, h) in enumerate(((78.0, 168.0), (252.0, 160.0))):
            parts.append(_box(panel_w, PANEL_T, h, cx, -CAB_D / 2 - PANEL_T / 2,
                              z0, f"door_{'l' if sx < 0 else 'r'}_{i + 1}", WOOD_L))

    # ---------------- 龛内隔板 + 机顶盒 ----------------
    parts.append(_box(568, 150, 20, 0, -CAB_D / 2 + 75, 240, "niche_shelf", WOOD_L))
    parts.append(_box(280, 148, 42, 0, -CAB_D / 2 + 75, 260, "set_top_box", DARK))

    # ---------------- 电视底座 + 立柱 ----------------
    stand = bd.extrude(bd.RectangleRounded(460, 200, 50), amount=14)
    stand = bd.Pos(0, TV_Y, PLINTH_H + CAB_H + CAP_T) * stand
    stand.label = "tv_stand"
    stand.color = DARK
    parts.append(stand)
    parts.append(_box(120, 46, 94, 0, TV_Y, PLINTH_H + CAB_H + CAP_T + 14, "tv_neck", DARK))

    # ---------------- 电视本体 ----------------
    body = bd.Pos(0, TV_Y, TV_Z0 + TV_H / 2) * bd.Box(TV_W, TV_T, TV_H)
    body = body.fillet(TV_R, body.edges().filter_by(bd.Axis.Y))
    body.label = "tv_body"
    body.color = DARK
    parts.append(body)

    scr = bd.Pos(0, TV_Y - TV_T / 2 - 3, TV_Z0 + TV_H / 2) * bd.Box(TV_W - 36, 6, TV_H - 36)
    scr = scr.fillet(SCR_R, scr.edges().filter_by(bd.Axis.Y))
    scr.label = "tv_screen"
    scr.color = SCREEN
    parts.append(scr)

    # ---------------- 柜面点缀：两本书 + 陶瓶 ----------------
    parts.append(_box(220, 160, 26, -760, 0, 448, "book_1", BOOK_A))
    parts.append(_box(200, 145, 22, -752, 4, 474, "book_2", BOOK_B))

    # 陶瓶：下宽上窄的单体锥形，简洁不抢戏
    vase_body = bd.Pos(780, 20, 448 + 95) * bd.Cone(70, 34, 190)
    vase_body.label = "vase"
    vase_body.color = CLAY
    parts.append(vase_body)

    body_out = bd.Compound(children=parts)
    body_out.label = "tv_cabinet"
    body_out.color = WOOD
    return body_out


if __name__ == "__main__":
    tv_cabinet()
