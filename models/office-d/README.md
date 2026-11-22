# 办公楼 D

按用户确认的方案原创建模：位于教学 C 楼南侧，三层，西侧中间正门。四边布置办公室，内侧环廊和栏杆围绕三层通高中庭，顶部覆透明玻璃。东西两侧为较紧凑的双跑折返楼梯；中庭正中央为彩色花、绿色植物与鱼共存的低矮花池，四周放木桌凳并保留绕行空间。

当前外轮廓 44 × 42 米，层高 3.6 米，中庭净空 22 × 20 米，走廊宽 2.5 米。办公室暂划分 53 间，未按实际学校的人员职务分配；外观、门窗分格和家具数量是首版估值。场地地面保持校园标高，首层门槛 8 厘米，不另加高平台。

`build_office_d.py` 为完整模型源代码，生成 `CampusOfficeDVisual.glb`、本地可编辑 Blender 文件、尺寸和清单。`game/tools/export_office_d.py` 从同一 GLB 导出运行碰撞、门铰链和装饰网格；水平碰撞三角形细分为边长不超过 8 米。花、绿叶和鱼保留视觉网格，池沿、墙体、楼板、栏杆、家具及楼梯参与碰撞。鱼目前为静态模型。

```sh
/Users/huayi/Applications/Blender.app/Contents/MacOS/Blender -b --python models/office-d/build_office_d.py
python3 game/tools/export_office_d.py
npm --prefix game test
```

`CampusOfficeDLayout.ts` 管理校园位置和地图定位点，`CampusOfficeDBuilder.ts` 复用已有楼宇的 E 键开关门逻辑。地图新增“办公D楼”分组，原地点编号保留。

运行检查：`/?qa=office-d&subset=stairs` 检查两侧楼梯逐层上下行；`/?qa=office-d&subset=access` 检查环廊、入口、花池绕行、代表办公室门及楼外通路。检查结果写入 DOM 中的 `meta[name="campus-office-d-diagnostics"]`，不影响正常游玩页面。

模型、花朵、绿叶、鱼和程序化材质均为本项目原创几何，不包含外部图片或第三方模型。用户确认图在本地 `output/office-d-concept/v2/`，仅供审阅。
