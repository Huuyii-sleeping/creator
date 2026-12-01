# C 楼 1S08 写实教室样板

2026-11-27 首次接入，2026-11-30 完成第二轮材质与接触明暗细化。用户已确认第四版家具造型、材质可以开发；目标为 `output/campus-realism-interior/v4/` 中带弯曲木靠背椅、空白深绿黑板的版本。

本文记录样板阶段；用户随后确认全栋推广，最新四层/104 间教室的实现与距离切换以 [整栋接入说明](campus-teaching-c-whole-building-realism.md) 为准。

## 实现范围

- 仅替换 C 楼一层 1S08 的 30 套课桌、靠背椅、讲桌和黑板。源 C 楼 GLB、原始碰撞 JSON 与其他教室不改写。
- 使用独立资源 `game/assets/resources/art/TeachingCClassroom/ClassroomFurniture.glb`，按材质合为 13 个绘制批次，121,366 个三角形。GLB 在接触遮蔽前为 8,749,396 字节，加入顶点颜色后为 10,137,708 字节。木纹、黑板贴图为已确认工程中的原创无光照颜色，最大 2048 像素；不把上午阴影烘进颜色贴图。
- 创建 125 个游戏用盒碰撞，包含桌面、书斗、椅面、弯曲靠背、黑板背板、讲桌；细腿和螺钉不逐件新增物理体。盒碰撞为物件外包范围近似，不是逐三角形弯曲表面。
- 新模型与清单均加载成功、清单验证通过后，才同步关闭七组旧家具外观和同名旧碰撞。资源失败或清单无效时保留原教室。不会提前留下空房或隐形旧椅子。
- C 楼现有 PBR effect 在首层门厅、连接走廊和样板房间范围内加入褪色旧白墙、灰绿墙裙、局部补漆与磨损、细颗粒水磨石地面和分格线。其他楼层/教室沿用已有逻辑；连接走廊的 1S06/07/08 门窗材质统一，门轴和开合交互保持原机制。楼梯及部分独立围墙仍沿用原材质。
- 新增原创 `InteriorSurfaceMasks.png`（1024² RGBA），四通道分别记录抹灰细高度、漆面斑驳、水磨石颗粒和磨损；世界米制贴图，不修改原 UV。木面加入轻微法线与粗糙度变化。
- 家具增加无太阳方向的顶点接触遮蔽：86,650 个导出顶点，12 条半球采样射线、0.55 米半径，包含桌椅自身和邻近墙地。RGB 存线性遮蔽，alpha 恒为 1；原始位置、法线、UV、索引不变，清单记录几何指纹。
- 家具采用标准 PBR 光照钩子，室内环境漫反射按窗边距离、表面朝向、接触遮蔽变化；墙地按门厅/走廊/教室位置与墙脚/墙角轻微压暗。该近似随当前天空亮度变化，不使用自发光家具，也未照搬离线面灯。它仍非完整 GI、实际光照探针或真实太阳反弹模拟，尚未验证完整昼夜效果。

## 查看

运行 Web 构建本地服务后：

- `http://127.0.0.1:7457/?qa=teaching-c-art&view=classroom`：人物进入样板教室中央通道，WASD 移动、Shift 跑步、E 开关门、M 地图。
- 同链接加 `&mode=still`：固定对照镜头，页面有“进入校园漫游”按钮。
- `view=chair&mode=still`：弯曲靠背近景；`view=board&mode=still`：空白黑板。
- `view=lobby`、`view=corridor`：从门厅或连接走廊开始漫游，也可加 `&mode=still` 固定观察。
- 加 `&furniture=baseline`：同构建恢复旧家具和原碰撞，关闭样板教室区域材质调整；门厅/走廊的独立材质逻辑仍生效。
- 加 `&interior=baseline`：保留第四版家具，关闭第二轮室内墙地、顶点遮蔽与空间补光，供同机位比较。走廊门漆仍采用当前统一材质，此开关不是完整历史构建。

生成脚本：`game/tools/blender/export_teaching_c_classroom.py`。清单记录参考工程、源建筑与导出模型 SHA256；重新导出需要本地已批准 v4 Blender 工程。重新导出后必须再执行接触遮蔽脚本，否则新 GLB 不包含 `COLOR_0`。在仓库根目录运行：

```sh
/Users/huayi/Applications/Blender.app/Contents/MacOS/Blender --background --python game/tools/blender/export_teaching_c_classroom.py
/Users/huayi/Applications/Blender.app/Contents/MacOS/Blender --background --python game/tools/blender/bake_classroom_contact.py
python3 game/tools/blender/generate_interior_surface.py
```

遮蔽脚本可重复执行，不重复追加顶点流；纹理脚本需要 NumPy 与 Pillow。新增遮蔽数据约 1.39 MB，贴图 PNG 约 1.9 MB，贴图解码后约 4 MiB，均未增加几何数量与物理体。

## 验证

- 272 项自动测试、严格项目类型检查、Web 构建通过（Creator 成功标志 `build Task (web-desktop) Finished`，退出码 36）。测试覆盖导出来源、索引/UV/顶点范围、几何预算、30 个椅面和弯曲靠背、走道尺寸与清单非法数据，以及接触遮蔽范围、亮暗分布和原几何指纹。
- 真实浏览器页面无错误、无家具加载警告；七组旧外观与七组旧 MeshCollider 节点均已关闭，13 个新 MeshRenderer、125 个新 BoxCollider 生效。
- 七项实际 CapsuleCharacterController 通行检查通过：中央走道、后排横向走道、前门打开进出、后门打开进出、后门关闭阻挡、课桌阻挡、弯曲靠背阻挡。
- 默认可玩链接人物显示、未暂停，W 前进一秒约 1.3 米；固定预览仅显式 `mode=still` 时关闭人物。
- 主动注入错误清单后回退原家具、原碰撞，人物仍能移动。该故障测试警告为预期结果。
- 同设备/浏览器/相机顺序对照：旧版 3,084 次绘制、约 333 万绘制三角形；新版 3,108 次绘制、约 380 万绘制三角形（含阴影重复绘制）。两个版本 120 次帧间隔中位数/P95 均约 16.7ms；垂直同步数据不能证明低配设备帧率或 GPU 开销相同。
- 第二轮与关闭第二轮效果的同构建对照，四处机位的绘制次数/三角形均相同：教室 3,108 / 3,799,039，门厅 1,748 / 2,791,299，走廊 2,565 / 4,255,786，椅子近景 1,535 / 2,325,328。新材质有额外纹理采样、顶点带宽与微表面计算成本，尚未进行低配设备 GPU 性能验证。

第一轮证据保存在 `output/campus-realism-interior/runtime/`；第二轮图片与同构建对照在 `output/campus-realism-interior/phase2/`：`current-*.png`、`baseline-*.png`、`current.json`、`baseline.json`、`tests.log`、`typecheck.log`、`build.log`。第二轮碰撞报告为 `runtime/phase2.json`，可玩检查为 `runtime/playable.json`。本地预览服务增加连接队列容量以应对 Cocos 并发资源请求，最终浏览器检查无资源连接重置。

## 当前边界

这是局部实时样板，不等于 Blender 参考图的完整光照还原。柔和室内间接光、地面物件接触阴影、玻璃环境反射仍有差距；新家具只用于一间教室，未批量铺满楼栋。门厅和连接走廊已接入墙地材质，独立楼梯仍待细化。全校园初始化仍需后续分区加载优化，不以本轮美术接入宣称启动已加速。
