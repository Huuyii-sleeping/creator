# 教学 A 楼

四层圆环楼、露天中央内院、两组上下楼梯。正门楼梯起步口朝正门走廊，先向内院方向上行，再向走廊折返，楼梯间凸入内院；后门楼梯贴外圆墙。二至四层环廊保持连续，内院一侧由通高墙体和玻璃采光窗完整封闭，中央内院仍然露天；西南平路直接通内院，两侧为从地面接至楼板的实墙，一层走廊通过相邻内院入口进出。

当前暂排39间扇形教室，每间36套黄色木桌面、金属桌架及带靠背椅。黑板在内侧，中间智慧黑板、两侧普通黑板；教室黄木门带玻璃。模型有80处门交互、五个内院入口和高花池。房间数量、尺寸与未记清的外观为当前图稿估值。

- `package/assets/resources/models/CampusTeachingAVisual.glb`：可导入 Cocos 的独立模型。
- `package/assets/scripts/world/`：布局、视觉/碰撞几何、门交互、地图和诊断。
- `package/INTEGRATION.md`：主工程接入说明。
- `build_model.py`：Blender生成器；`model-manifest.json`记录来源、数量及模型指纹。
- `prepare_preview.py`：复制主工程建立被忽略的独立预览工程。

```sh
node --experimental-strip-types --test package/tests/TeachingA.test.mts
python3 prepare_preview.py
```

独立预览支持人物行走、E键开门、地图跳转与刷新位置恢复。已接入主校园，位置和场地裁剪见 `../../docs/campus-teaching-a-integration.md`。Noto Sans SC字形遵循OFL，许可证保存在 `package/tools/licenses/`。

可编辑`.blend`与历史实机截图保留为本地资料，仓库以生成器、参数和运行GLB为准。
