> 前期记录。家具工作室课程修订版的[架构与数据流](../../设计说明.md)和[验收记录](../evidence/验收记录.md)已更新。

# 技术方案：方寸 RoomPlan

版本：v1.0　更新：2026-12-08　状态：基于线上 v36 与优化日志反推，接口契约已冻结待评审

---

## 一页架构

单文件自包含 HTML（无外部依赖），hash 路由四个页面：

```
建房页 → [房间参数对象] → 布局页 → [家具摆放 + 实时校验] → 方案页 → [4页A4方案书] → 打印/PDF
                                                              ↓
                                                         我的方案页（存储）
```

- **几何生成**：`isoFurn` + `mkUV`（家具局部坐标）+ `bUV`（体块）+ `faceRect/faceLine`（贴面细节），按家具类型各自拼装。
- **渲染**：等轴测投影（体块图）+ 插画图视图；深度排序四道闸 + POST 队列锁定层次。
- **AI 边界**：只做风格定调与设计说明文案；不生成几何、不决定布局坐标。

## 模块与边界

| 模块 | 角色 | 职责 | 目录边界 | 明确不做 |
|---|---|---|---|---|
| 设计内核 | P1 | 家具几何生成、深度排序、越界/重叠校验 | `src/core/`（待建，当前在 `index.html` 内） | 不碰界面、不改 schema |
| 交互前端 | P2 | 四页面路由、拖拽/旋转/删除、参数面板、实时校验提示 | `src/ui/`（待建，当前在 `index.html` 内） | 不算几何、不自创字段 |
| 平台与数据 | P3 | 发布部署、release 管理、方案存储、日志归档 | `src/platform/`（待建） | 不改设计规则 |
| 独立评审 | P4 | 里程碑评审、问题清单 | `docs/review/` | 只审不改 |

> 当前为单文件实现，上述目录是仓库化后的目标边界；拆分时不得改变本节接口的字段与语义。

## 接口契约（本文件最关键的一节）

### 契约 1：房间参数对象（建房页 → 布局页）

```json
{
  "roomName": "主卧",
  "spaceType": "bedroom",
  "unit": "m",
  "dimensions": { "width": 4.2, "depth": 3.6, "height": 2.8 },
  "openings": [
    { "type": "door", "wall": "west", "position": 1.2, "width": 0.9 },
    { "type": "window", "wall": "north", "position": 1.4, "width": 1.4 }
  ]
}
```

| 字段 | 类型 | 单位 | 必填 | 取值范围 | 说明 |
|---|---|---|---|---|---|
| roomName | string | — | 是 | 非空 | 房间名称 |
| spaceType | string | — | 是 | bedroom/living/study/kids/dining | 空间类型，决定预设布局库 |
| unit | string | — | 是 | m | 全局单位 |
| dimensions.width | number | m | 是 | 见 rules.md 五档 | 开间 X |
| dimensions.depth | number | m | 是 | 见 rules.md 五档 | 进深 Y |
| dimensions.height | number | m | 是 | 见 rules.md 五档 | 层高 |
| openings[].type | string | — | 是 | door / window | 门窗 |
| openings[].wall | string | — | 是 | north/east/south/west | 所在墙 |
| openings[].position | number | m | 是 | 0–所属墙长度 | 沿墙中心距 |
| openings[].width | number | m | 是 | 见 rules.md | 洞口宽 |

### 契约 2：家具实例（布局页 → 内核）

```json
{
  "id": "F-07",
  "catalog": "office_chair",
  "category": "桌椅",
  "size": { "w": 0.62, "d": 0.64, "h": 1.15 },
  "placement": { "x": 1.85, "y": 1.20, "rot": 90, "anchor": "n" }
}
```

| 字段 | 类型 | 单位 | 必填 | 说明 |
|---|---|---|---|---|
| id | string | — | 是 | 实例编号，方案书里显示为圈号 |
| catalog | string | — | 是 | 家具库键，见 rules.md |
| category | string | — | 是 | 床具/柜类/桌椅/沙发/其他 |
| size.w/d/h | number | m | 是 | 家具尺寸，来自家具库 |
| placement.x/y | number | m | 是 | 中心点坐标 |
| placement.rot | int | 度 | 是 | 0/90/180/270 |
| placement.anchor | string | — | 是 | n/e/s/w，四朝向渲染用 |

### 契约 3：生成结果（内核 → 布局页/方案页）

```json
{
  "status": "ok",
  "layout": [ { "id": "F-07", "valid": true, "warnings": [] } ],
  "validation": { "outOfBounds": [], "overlaps": [], "stuck": 0 },
  "render": { "mode": "iso", "view": "solid", "depthOrder": ["F-07", "F-03"] },
  "style": { "name": "现代简约", "aiText": "……" }
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| status | string | 是 | ok / partial / failed |
| layout[].valid | bool | 是 | 该件是否在界内且不重叠 |
| validation.outOfBounds | string[] | 是 | 越界件编号，无则空数组 |
| validation.overlaps | array | 是 | 重叠对，无则空数组 |
| validation.stuck | int | 是 | 排序撞环硬切次数，必须为 0 |
| render.mode | string | 是 | iso（首版固定） |
| render.view | string | 是 | solid / illustration |
| render.depthOrder | string[] | 是 | 最终绘制顺序 |
| style.aiText | string | 是 | AI 生成的风格文案，不参与几何 |

## 契约变更流程

任何字段/单位/取值修改 → 在飞书发「接口变更审批」（写明改什么、影响谁、谁签字）→ P0 批准 → 更新本文件 → 通知所有受影响方。**未走流程的改动，合并时打回。**

## 状态与数据

- 项目文件：单文件 `index.html`（待从发布平台取回归档）。
- 「我的方案」存储：浏览器本地存储（待确认是否需跨设备）。
- 账号体系：无（待确认）。
- 发布：Doubao 平台，`app_id app_17kf07m932d`，release id 逐次记录于优化日志。

## 待定项

| 待定内容 | 需要什么实测 | 谁负责 |
|---|---|---|
| 单文件是否要拆成多模块仓库 | 是否多人并行编辑同一文件产生冲突 | P0 |
| 房间尺寸手动输入的上下限 | 越界实测 + 家具最小摆放空间 | P1 |
| 「我的方案」持久化方案 | 是否需要跨设备 | P3 |
