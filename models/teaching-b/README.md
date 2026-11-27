# 教学 B 楼

四层八边形围合楼体、露天庭院、正西侧唯一通口、中央可坐低花池。教室沿各边布置，庭院上一阶台阶后经玻璃门进入环廊。教室暂按每层14间、共56间占位，具体内装和真实数量待确认。

庭院南侧内楼梯由中间上半层，再向左右折返到上一层；三面不透明围墙从地面包至屋顶，各层通往环廊处敞开。南侧楼外大楼梯下端向两侧外展，两跑中间设平台，两侧为实心高花台及绿植。当前估值：下端18米、中间14米、上端10米，两跑各13级，踏步高约14.4厘米，平台深2.8米。

- `CampusTeachingBVisual.glb`：米制独立模型，根节点在庭院中心地面。
- `build_teaching_b.py`与`spec.json`：原创参数模型生成器及确认信息。
- `manifest.json`：模型指纹、房间、门、楼梯与材质批次。
- `preview.template.html`与`package_preview.py`：生成被忽略的离线查看页。

```sh
blender --background --python build_teaching_b.py
python3 package_preview.py
```

预览支持旋转缩放、分层、屋顶显隐及鼠标开关门。门铰链参数保存在GLB extras中。该模型已接入主校园人物碰撞、E键交互和地图，位置在A楼东侧，中心与A楼圆心及C楼北半圆圆心对齐；A/B与B/C间道路净宽均约8.51米，西侧直边的4.6米通口平地直通内院；详见 [主校园接入说明](../../docs/campus-teaching-b-integration.md)。

楼体、花池、植物、门窗和栏杆为本项目原创参数几何，B字采用Blender内置字体。预览依赖固定版本three.js 0.180.0；在上级`models/`运行`npm ci`准备，MIT许可与来源记录见`../licenses/`。

南侧大楼梯高段下方现有东西贯通的平地通道，尺寸与位置由 `spec.json` 的 `grandStairUnderpass` 定义，花台侧墙同步开口，上方踏步保持连续。

楼梯和两侧花台下沿由 `grandStairUnderpass.undersideProfile` 定义为连续的斜线、水平平台、斜线轮廓，替代局部挖洞造型。
