# 教学楼独立模型

A、B、C 教学楼已有基础模型，均采用米制坐标和 Y 向上。A 楼已作为第一栋接入主校园，主工程中心为 `(11, -143.1931)`，外墙紧挨既有长方形小公园东侧，最近处留约2米通道，西南入口外沿最南端与公园南边界齐平，保留原有朝向和造型；[接入记录](../docs/campus-teaching-a-integration.md)。B 楼已接入 A 楼东侧，中心为 `(77.7, -168.3737)`，与校门及圆台共用南北中轴，南侧楼梯底部标记与 A 楼正门外标记齐平，两楼最近处留约8.7米通道；[B楼接入记录](../docs/campus-teaching-b-integration.md)。C 楼已接入 A/B 东侧，正门朝西，北端与 A 楼北墙对齐，南端到圆台圆心，楼间留约8.7米通道；[C楼接入记录](../docs/campus-teaching-c-integration.md)。

| 模型 | 当前内容 | 入口文件 |
| --- | --- | --- |
| A | 四层圆环楼、39间带桌椅教室、两组楼梯、内院与80处门交互；支持 Cocos 人物行走 | `teaching-a/package/INTEGRATION.md` |
| B | 四层八边形楼、56间占位教室、庭院、围合内楼梯及外展大楼梯 | `teaching-b/README.md` |
| C | 四层长方形与半圆端围合楼、104间双门教室与2832套桌椅、中央楼梯及两处后门楼梯 | `teaching-c/README.md` |

房间数量、尺寸和未记清的外观为当前模型估值。B、C 的门铰链保存在 GLB 中，主工程已接入同源人物碰撞、E键交互及按楼层地图定位。

## 重建与预览

`teaching-*/build*.py` 是模型生成源代码，尺寸和造型参数由对应布局或 `spec.json` 驱动。运行时 GLB 作为可直接打开的资源保留；生成的 `.blend` 和重复的离线 HTML 预览不进入 Git。

```sh
npm ci
python3 teaching-b/package_preview.py
python3 teaching-c/package_preview.py
python3 -m http.server 7468 --bind 127.0.0.1
```

打开 `/teaching-b/preview.html` 或 `/teaching-c/preview.html` 查看模型。预览使用固定版本 three.js 0.180.0，许可和来源记录在 `licenses/`。

A楼使用 `teaching-a/prepare_preview.py` 创建被忽略的 Cocos 预览工程；中文模型字形需先准备主工程的 Noto Sans SC 字体缓存，具体步骤见主工程工具说明。既有预览服务及历史验收文件作为本地资料保留，不作为仓库源代码。

## 办公楼 D

`office-d/` 是用户确认的三层办公楼：西侧中门、四边办公室与环廊、玻璃顶通高中庭、东西折返楼梯和中央花鱼池。已接入主校园，说明见 `office-d/README.md`。
