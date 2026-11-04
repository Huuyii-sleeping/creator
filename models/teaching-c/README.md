# 教学 C 楼

四层，连续楼体由两端半圆与中间长方形组成，中央是一处露天庭院。教室靠外侧，走廊靠庭院侧，中间直段也布置教室。图中未擦除的内部圆弧不作为楼体边界。

正门位于图下方中央，从地面进入一楼大厅。中央楼梯中间上半层，左右折返到上一层；上方两端后门各连接折返楼梯。三组楼梯连接一至四层，不增加到屋顶的楼梯。大厅两侧及后门大厅均可通入庭院。

当前外轮廓约144×48米，直段96米，端部半径24米，层高3.6米，走廊宽3米。每层暂排34间、共136间教室，实际数量及尺寸待确认。半圆端为扇形教室，直段为长方形教室；当前只制作空间、墙面、门窗，没有新增桌椅或庭院植被。

- `CampusTeachingCVisual.glb`：米制独立模型，原点在庭院中心地面，Y向上；校园朝向待确认。
- `build_teaching_c.py`与`spec.json`：原创参数生成器及用户确认信息。
- `manifest.json`：模型指纹、房间、门、楼梯、门洞和材质批次。
- `verify_geometry.py`：通过源模型射线检查踏步、净空、环廊、门洞和庭院。
- `verify_glb.py`：检查GLB容器、有限坐标、索引与导入容量。
- `preview.template.html`与`package_preview.py`：生成离线查看页。

```sh
blender --background --python build_teaching_c.py
blender --background --python verify_geometry.py
python3 verify_glb.py
python3 package_preview.py
```

可编辑`.blend`与历史报告保留为本地资料，亦可运行生成器重新创建。`preservation-baseline.json`保留已有A/B模型的指纹，路径已调整到仓库新目录。

预览支持旋转缩放、分层、中央楼梯剖视及鼠标开关门。尚未接入游戏碰撞、角色移动、E键开门和地图跳转。模型是本项目原创几何，C字使用Blender内置字体；预览three.js固定版本及MIT许可见上级`models/`说明。
