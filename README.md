# 方寸 RoomPlan 家具工作室

**[打开家具工作室](https://ttan18244-lab.github.io/fangcun-roomplan/)**　[查看图文说明](https://ttan18244-lab.github.io/fangcun-roomplan/功能说明册.html)　[下载项目](https://github.com/ttan18244-lab/fangcun-roomplan/archive/refs/heads/main.zip)

一间 2.40 × 2.50 米的儿童房，摆下床和书桌后，收纳抽屉还能拉到底吗？方寸按实际尺寸在浏览器中试摆家具，让你在下单前检查开门、拉椅子和取物的空间。

![儿童房全景，原木小床靠墙，书桌靠窗](cycles/child.jpg)

## 试一间 6 ㎡ 儿童房

1. 进入「布局」，在家具库里选「其他」和「绿植」。系统会寻找空位，检查开门范围，再把绿植放进房间。按撤销后试着再添一张收纳床，观察空间不足时的提示。
2. 滚轮或双指缩放，双击家具看细节。切到平面图调整位置、朝向和可选宽度。点家具库标题旁的小木椅，可以看到装配动画。
3. 进入「三维空间」，点「拉开抽屉」「拉出椅子」「试开房门」。点「漫游」，用 WASD 行走、拖动转头，按 Esc 退出。触屏可用摇杆。
4. 选「导出」。用 PNG 或 PDF 分享方案，用 JSON 留存可编辑布局，用 GLB 或 OBJ 继续建模。

![同一房间的三只抽屉，分别收纳积木、绘本和衣物](cycles/open.jpg)

床离墙 4 厘米，床宽 90 厘米，抽屉再伸出 40 厘米。书桌从 135 厘米处开始，模型中的平面间隙只有 **1 厘米**。实物选购前还要复核踢脚线、把手和安装误差。

## 离线使用

下载仓库 ZIP，解压后双击根目录的 `index.html`。网页已经包含脚本、贴图和渲染样片。建议用支持 WebGL 2 且开启硬件加速的 Chrome 或 Edge。首次在线加载需传输约 24.5 MB 的页面，等待三维模型出现即可。

- 在「建房」里可修改尺寸和门窗，也可以切换卧室、客厅、书房或餐厅。更换房型前先保存方案。
- 浏览器本地保存按访问来源隔离。在线版和离线版之间用 JSON 转移方案。可在「我的方案」导入 [示例布局](examples/儿童房.json)。
- 默认室内日光样片使用同一模型在 Blender Cycles 中渲染。移动镜头、换材质或改变布局后使用实时画面。导出 4K PNG 在浏览器里完成，另选光追渲染包后运行其中的脚本才需要 Windows 和 Blender 5.x。
- 开启系统的减少动态效果选项时，落地回弹和装配动画会关闭。

## 源码与复现

使用 Node.js 22 或 24 和 npm。在仓库根目录依次运行下列命令。

```sh
npm ci
npm test
npm run verify
```

`npm run verify` 在内存重新构建并逐字节比较 `index.html`。修改源码后运行 `npm run build` 更新网页，再运行校验。直接使用网页无需安装 Node.js。

| 内容 | 位置 |
| --- | --- |
| 布局、家具库与空间检查 | [布局生成](src/kids-layout.js)、[单件摆放](src/placement.js)、[工作台](src/atelier.js) |
| 场景、模型、镜头和动作 | [三维引擎](src/engine.js)、[床具](src/kids-bed.js)、[学习区](src/kids-study.js)、[开合逻辑](src/kids-actions.js) |
| 模型与图像输出 | [导出入口](src/app.js)、[OBJ](src/obj.js)、[光追包](src/export-render.js)、[Blender 脚本](cycles/studio.py) |
| 构建输入 | `original.html` 为原平面编辑器底稿，根目录构建脚本将它与 `src/`、`assets/`、`maps/` 和 `cycles/` 合并。当前入口始终是 `index.html` |
| 课程材料 | [项目说明](项目说明.md)、[设计说明](设计说明.md)、[测试与验收](docs/evidence/验收记录.md)、[优化日志](优化日志.md)、[家具建模](家具建模/) |

## 验证范围

在五档房间尺寸、五种门窗配置和三个候选序号下运行 75 次。51 次放齐四件家具，24 次仅保留床和窄柜。候选可能重复，这些结果针对设定的矩形房间。另有 52 次边界检查、84 次通用布局检查，以及两间样板房的 48 次单件试放。

## 素材与依赖

项目使用 Three.js、fflate 和 esbuild，版本由 `package-lock.json` 锁定。网页内保留 Three.js 和 fflate 的许可文本。木纹、地面、织物和环境光素材来自 [Poly Haven](https://polyhaven.com/license)，采用 CC0。旧版风格参考图和组员的家具建模脚本随仓库保留。
