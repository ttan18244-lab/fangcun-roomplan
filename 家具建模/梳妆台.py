"""梳妆台 + 凳子：1000×420×750 台面，背立一面 620×430 的框式镜子，配一只矮凳。

台面 1000×420×25（平面 r18、上沿 r8），两侧各一个 300 宽的三斗柜（抽屉面 18 厚、缝 5），
中间留 340 宽的膝位；四根 ⌀50 圆柱腿落在斗柜下方，后侧一道 340 宽的背枋撑住两个斗柜。
镜子为 620×430 的木框（边 25）+ 内嵌镜面；台面左前角摆一只香薰罐与一瓶香水。
凳子 400×320×450：软包坐面（全边 r22）+ 四根 ⌀42 圆柱腿，半推进台面下方。
"""

import build123d as bd
from cad import model

TOP_W, TOP_D, TOP_T = 1000.0, 420.0, 25.0
TOP_R_PLAN, TOP_R_EDGE = 18.0, 8.0
H = 750.0                                # 台面高度

BLK_W, BLK_D = 300.0, 380.0              # 侧斗柜
BLK_H = 480.0                            # z 245..725
KNEE_W = 340.0                           # 中间膝位
LEG_R = 25.0                             # ⌀50 圆柱腿，z 0..245

PANEL_T = 18.0
PANEL_GAP = 5.0

MIR_W, MIR_H, MIR_T = 760.0, 520.0, 22.0
MIR_BORDER = 25.0
MIR_R_OUT = 70.0                         # 镜子外轮廓圆角，不再是尖角
MIR_R_EDGE = 4.0                         # 框的棱边再倒一道小圆
MIR_Y = 160.0

STOOL_W, STOOL_D, STOOL_H = 360.0, 300.0, 450.0
STOOL_R = 42.0                           # 凳腿 ⌀42
STOOL_Y = -370.0

WOOD = "#8a6746"
WOOD_L = "#a37a55"
WOOD_D = "#6d5138"
MIRROR = "#cfd8dc"
FABRIC = "#cdc4b6"
JAR = "#d8cfc2"
BOTTLE = "#9fb0b6"


def _box(sx, sy, sz, cx, cy, z0, label, color):
    part = bd.Pos(cx, cy, z0 + sz / 2) * bd.Box(sx, sy, sz)
    part.label = label
    part.color = color
    return part


@model
def dressing_table():
    parts = []

    # ---------------- 台面 ----------------
    top = bd.extrude(bd.RectangleRounded(TOP_W, TOP_D, TOP_R_PLAN), amount=TOP_T)
    top = bd.Pos(0, 0, H - TOP_T) * top
    top = top.fillet(TOP_R_EDGE, top.edges().group_by(bd.Axis.Z)[-1])
    top.label = "top"
    top.color = WOOD
    parts.append(top)

    # ---------------- 两侧三斗柜 + 抽屉面 ----------------
    front_y = -BLK_D / 2
    panel_h = (BLK_H - 4 * PANEL_GAP) / 3
    for sx in (-1, 1):
        cx = sx * (KNEE_W / 2 + BLK_W / 2)                  # ±320
        parts.append(_box(BLK_W, BLK_D, BLK_H, cx, 0, H - TOP_T - BLK_H, "drawer_box", WOOD_L))
        for i in range(3):
            z0 = H - TOP_T - BLK_H + PANEL_GAP + i * (panel_h + PANEL_GAP)
            parts.append(_box(BLK_W - 10, PANEL_T, panel_h, cx, front_y - PANEL_T / 2, z0,
                              f"drawer_{i + 1}", WOOD))

    # ---------------- 四根圆柱腿（落在斗柜下方） ----------------
    for sx in (-1, 1):
        for sy in (-1, 1):
            leg = bd.Cylinder(LEG_R, H - TOP_T - BLK_H,
                              align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
            leg = bd.Pos(sx * 440, sy * 150, 0) * leg
            leg.label = f"leg_{'l' if sx < 0 else 'r'}{'h' if sy > 0 else 'f'}"
            leg.color = WOOD_D
            parts.append(leg)

    # ---------------- 背枋（撑住两个斗柜） ----------------
    parts.append(_box(KNEE_W, 60, 80, 0, MIR_Y, H - TOP_T - 80, "back_rail", WOOD_D))

    # ---------------- 镜子：圆角木框 + 内嵌镜面 ----------------
    r_in = MIR_R_OUT - MIR_BORDER
    outer_sk = bd.RectangleRounded(MIR_W, MIR_H, MIR_R_OUT)
    inner_sk = bd.RectangleRounded(MIR_W - 2 * MIR_BORDER, MIR_H - 2 * MIR_BORDER, r_in)
    frame = bd.extrude(outer_sk, amount=MIR_T) - bd.Pos(0, 0, -10) * bd.extrude(inner_sk, amount=MIR_T + 20)
    frame = frame.fillet(MIR_R_EDGE, frame.edges())
    frame = bd.Pos(0, MIR_Y, H + MIR_H / 2) * bd.Rot(90, 0, 0) * frame
    frame.label = "mirror_frame"
    frame.color = WOOD
    parts.append(frame)

    glass = bd.Pos(0, MIR_Y + 5, H + MIR_H / 2) * bd.Rot(90, 0, 0) * bd.extrude(inner_sk, amount=10)
    glass.label = "mirror_glass"
    glass.color = MIRROR
    parts.append(glass)

    # ---------------- 台面小件：香薰罐 + 香水瓶 ----------------
    jar = bd.Pos(-350, -60, H + 35) * bd.Cylinder(36, 70)
    jar.label = "jar"
    jar.color = JAR
    parts.append(jar)

    bot = bd.Pos(-260, -100, H + 65) * bd.Cylinder(20, 130)
    bot.label = "bottle"
    bot.color = BOTTLE
    parts.append(bot)

    # ---------------- 凳子：软包坐面 + 四腿 ----------------
    seat_h = 70.0
    seat = bd.extrude(bd.RectangleRounded(STOOL_W, STOOL_D, 60), amount=seat_h)
    seat = bd.Pos(0, STOOL_Y, STOOL_H - seat_h) * seat
    seat = seat.fillet(22, seat.edges())
    seat.label = "stool_seat"
    seat.color = FABRIC
    parts.append(seat)

    for sx in (-1, 1):
        for sy in (-1, 1):
            sleg = bd.Cylinder(STOOL_R / 2, STOOL_H - seat_h,
                               align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
            sleg = bd.Pos(sx * 135, STOOL_Y + sy * 110, 0) * sleg
            sleg.label = f"stool_leg_{'l' if sx < 0 else 'r'}{'h' if sy > 0 else 'f'}"
            sleg.color = WOOD_D
            parts.append(sleg)

    body = bd.Compound(children=parts)
    body.label = "dressing_table"
    body.color = WOOD
    return body


if __name__ == "__main__":
    dressing_table()
