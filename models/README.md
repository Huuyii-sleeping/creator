# 教学楼独立模型

A、B、C 教学楼已有基础模型，均采用米制坐标和 Y 向上。当前保持独立资源，尚未统一接入主校园地图。

| 模型 | 当前内容 | 入口文件 |
| --- | --- | --- |
| A | 四层圆环楼、39间带桌椅教室、两组楼梯、内院与80处门交互；支持 Cocos 人物行走 | `teaching-a/package/INTEGRATION.md` |
| B | 四层八边形楼、56间占位教室、庭院、围合内楼梯及外展大楼梯 | `teaching-b/README.md` |
| C | 四层长方形与半圆端围合楼、136间占位教室、中央楼梯及两处后门楼梯 | `teaching-c/README.md` |

房间数量、尺寸和未记清的外观为当前模型估值。B、C 的门铰链已保存在 GLB 中，人物碰撞、E键交互及校园朝向仍需后续接入。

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
