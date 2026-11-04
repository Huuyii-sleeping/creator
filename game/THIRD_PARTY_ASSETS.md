# 第三方视觉资产

场景资源使用原创、CC0 或 CC-BY 公开视觉资产；当前主角是用户直接提供并授权在本项目使用的 GLB，其上游许可未另行声明。下列素材可能以原文件、缩放/减面后的衍生物、格式转换文件或嵌入 GLB 的形式存在。Poly Haven 官方许可页明确说明其 HDRI、纹理和 3D 模型均为 CC0：<https://polyhaven.com/license>。

## Poly Haven HDRI

- 资产：Kloofendal 48d Partly Cloudy (Pure Sky)
- 作者：Greg Zaal（原始 HDRI）、Jarod Guest（纯天空编辑）
- 来源：<https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky>
- 许可：CC0 1.0 Universal
- 用途：晴朗、多云间隙的上午天空盒和 IBL 环境反射
- 工程文件：`assets/resources/environment/RustigKoppieMorning.hdr`
- 规格：1K HDR，1,435,119 bytes
- SHA-256：`fd94c84997b8a3c353b62c2125a9b44e19509956986a126e472684432a02d798`
- 上游 MD5：`c69498687e876bf68d2a8b8a62234eb9`

工程文件仍保留旧的 `RustigKoppieMorning.hdr` 名称，是为了复用 Cocos Creator 已生成的 `erp-texture-cube` 导入配置；文件内容和本节校验值均已是 Kloofendal 48d。

## Poly Haven 3D 模型（历史缓存，当前场景不加载）

以下模型均来自 Poly Haven，并按 CC0 1.0 Universal 使用。作者字段来自下载时保存的 Poly Haven API `asset-info.json`。2026-10-22 按用户要求对齐 v4 布局图后，这些模型均已移出运行场景，表格用途仅记录历史版本；当前围网和门由参考几何生成。缓存和原始许可记录仍保留。

| 资产 | 作者 | 来源 | 场景用途 |
| --- | --- | --- | --- |
| Modular Chainlink Fence | James Ray Cock；Amal Kumar（Fence Wire Material） | <https://polyhaven.com/a/modular_chainlink_fence> | 四侧围挡、入口和东北双开门 |
| Painted Wooden Bench | Kirill Sannikov | <https://polyhaven.com/a/painted_wooden_bench> | 南北步道长椅 |
| Street Lamp 01 | Josh Dean | <https://polyhaven.com/a/street_lamp_01> | 南北步道灯杆 |
| Metal Trash Can | GurJas Studios | <https://polyhaven.com/a/metal_trash_can> | 南北垃圾桶 |
| Modular Urban Apartments Facade | James Ray Cock | <https://polyhaven.com/a/modular_urban_apartments_facade> | 东侧校园建筑窗墙立面 |
| Fire Hydrant | Gonçalo Felício | <https://polyhaven.com/a/fire_hydrant> | 西侧步道消防栓 |
| Water Manhole Cover | Raunox | <https://polyhaven.com/a/water_manhole_cover> | 东西步道井盖 |
| Planter Box 01 | James Ray Cock | <https://polyhaven.com/a/planter_box_01> | 东西步道花箱 |
| Shrub 02 | Rico Cilliers | <https://polyhaven.com/a/shrub_02> | 花箱灌木的 4 个变化体 |
| Covered Car | MP | <https://polyhaven.com/a/covered_car> | 东侧服务道路停放车辆 |
| Concrete Road Barrier | Amal Kumar | <https://polyhaven.com/a/concrete_road_barrier> | 东侧服务道路施工路障 |
| Modular Metal Gutter | Maxim Domnin | <https://polyhaven.com/a/modular_metal_gutter> | 东侧建筑排水立管和出水口 |
| Trashbag | Benny Weimer | <https://polyhaven.com/a/trashbag> | 东侧道路边缘杂物 |
| Shrub 03 | Rico Cilliers | <https://polyhaven.com/a/shrub_03> | 东侧建筑基础灌木 |
| Grass Bermuda 01 | Rico Cilliers | <https://polyhaven.com/a/grass_bermuda_01> | 东侧路缘野草簇 |

`tools/download_polyhaven_models.mjs` 从 Poly Haven API 获取 1K glTF 及依赖文件，以 API 提供的 MD5 校验下载内容，并把作者、来源和许可写入各缓存目录的 `asset-info.json`。历史东侧场景曾使用车辆、路障、排水、垃圾和植被资产，现均不进入运行时 GLB；`Modular Street Seating` 仍保留为尚未嵌入运行时 GLB 的候选素材。

## Poly Haven 蓝花楹模型（历史缓存，当前场景不加载）

- 资产：Jacaranda Tree
- 作者：Rico Cilliers（资产制作）、Rob Tuytel（指导）
- 来源：<https://polyhaven.com/a/jacaranda_tree>
- 许可：CC0 1.0 Universal
- 用途：历史场景的 8 棵背景树；2026-10-22 已移出运行场景
- 源缓存：`.asset-cache/cc0/polyhaven/jacaranda_tree/`，1K glTF、208,307,808 bytes 几何 bin 和 9 张 1K JPG PBR 贴图
- 源几何 bin MD5：`ae25eacd5e67ea2e9bbbaa2854b6ed99`
- 优化缓存：`JacarandaTreeOptimized.glb`，29,424,336 bytes
- 优化缓存 SHA-256：`e9ab4da43d6e0f64f58feda4385a37489a3d3b514c8e6bfa9414e1c039dce139`

处理方式：`tools/blender/build_jacaranda_tree.py` 按树枝、树干、树叶三种材质分别减面。Blender 实际导入的几何从 3,863,832 个三角形减少到 91,343 个三角形，再由完整场景脚本以共享 mesh data 的方式实例化。

## ambientCG PBR 材质

ambientCG 的公开许可说明：<https://docs.ambientcg.com/license/>。以下资产均按 CC0 1.0 Universal 提供，可修改和用于商业项目。

| 资产 | 来源 | 使用贴图 | 场景用途 |
| --- | --- | --- | --- |
| Asphalt 033 | <https://ambientcg.com/view?id=Asphalt033> | NormalGL、Roughness | 历史蓝色地面及红色禁区，当前已替换为项目原创细颗粒涂层 |
| Grass 004 | <https://ambientcg.com/view?id=Grass004> | Color、NormalGL、Roughness | 历史外围草地，当前不加载 |
| Concrete 034 | <https://ambientcg.com/view?id=Concrete034> | Color、NormalGL、Roughness | 历史铺装和建筑，当前不加载 |

以上 ambientCG 贴图当前均为历史缓存，不进入球场运行资源。

## 原创运动场与铺装材质（2026-10-23）

2026-10-25 新增的 `CampusPlaygroundVisual.glb` 为按用户确认 v30 草图在本机生成的原创几何，使用上述原创涂层贴图，未下载外部操场模型。布局来源和临时构造尺寸记录在 `tools/playground-reference-layout.json`、`tools/playground-reference-manifest.json`，生成代码为 `tools/blender/build_playground_scene.py`。

`tools/blender/generate_surface_maps.py` 使用 Blender 自带 NumPy 在本机生成两套无缝 1K 贴图（基础色、OpenGL 法线、粗糙度），不调用外部图片生成服务。固定种子 20261023 / 20261024；运动场涂层每 2 m 重复，铺装每 4 m 重复，微观高度标准差分别 0.18 / 0.32 mm，仅用于法线，不改变几何或碰撞。基础色只作窄幅中性变化，维持蓝色地面、红色禁区、白色场线和灰色间隙；不添加磨损、裂纹、污渍。

这些贴图为项目原创程序化资产，缓存于 `.asset-cache/original/surfaces/` 并嵌入场景 GLB。种子、物理纹理尺度和各图 SHA-256 同步写入 `tools/court-reference-manifest.json` 与 GLB 来源记录。导出三角形和切线，供 Cocos PBR 正常采样法线。

粉末涂层按非金属表面处理；裸露暗色金属独立设置金属度。运行时修正 Cocos 3.8 glTF 导入器丢失的篮板基础色 alpha，恢复约 18% 不透明度。渲染使用 Cocos 官方 FXAA / HBAO / 低强度 HDR Bloom；FXAA 通过已注册的 `cc.FXAA` 类安装，因为 3.8 没有公开导出该组件。

## 用户提供的主角 GLB（2026-10-22）

- 来源：用户提供的 `db8eb8f130850f79c286f458d4af6d44.glb`。
- 运行资源：`assets/resources/models/UserCharacter.glb`，由用户静态源文件绑定骨骼后导出；源文件以原始 SHA-256 保存在 `.asset-cache/user-character/UserCharacter-original.glb`。
- 内容：保留源网格 1,499,754 个三角形及每个三角形的 UV；源网格 860,770 个顶点，导出时法线接缝拆分为 861,425 个顶点。3 张嵌入 PNG（基础色、法线、金属度/粗糙度）与原文件逐字节一致。新增 22 根骨骼；通过 Blender 自动骨骼热权重与表面转移生成归一化蒙皮，Idle / Walk / Run 来源于下述真人动捕素材。
- 放置：源模型导入高度约 1.15766 米；绑定资源原始身高为 1.85 米，按用户于 2026-10-22 确认的 1.80 米在运行时整体等比例缩放（1.80/1.85），胶囊总高同步 1.80 米；Y 轴旋转 180°，脚底对齐胶囊底部。行走/跑步采用原地动作，位移由控制器驱动。
- 兼容：导出版本移除 Cocos 3.8 不支持的 `KHR_materials_specular` 扩展，保留基础色、法线、金属度与粗糙度；原始源 GLB 不被改写。
- 使用授权：用户明确要求将其用作本项目主角；未另行提供上游许可，未将此文件声明为 CC0 或 CC-BY。
- 之前生成的 HaoJian 主角已移至 `../output/hao-jian-20261022/`，不进入运行资源包。

## 真人动捕与重定向工具（2026-10-22）

- 动捕来源：[CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/)。官方页面允许使用该数据；项目保留来源与 NSF EIA-0196217 资助归属。
- 当前运行使用片段：`111_28` Standing still。数据为真人采集，原始采样率 120 Hz。`16_15` Walk 和 `16_35` Run/jog 保留为历史重建参考，运行时 Walk / Run 已替换为下述用户提供的 FBX 动作。
- BVH 转换：Bruce Hahne / cgspeed；通过 [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) 的固定版本获取。版本和各文件 SHA-256 记录于 `tools/mocap-sources.json`。
- 重定向：[Rokoko Studio Live for Blender](https://github.com/Rokoko/rokoko-studio-live-blender) 1.4.3，固定提交 `b031e5a001b3d87e62359d18159c4e4ab479c732`，LGPL-3.0；原始工具及许可缓存在 `.asset-cache/mocap/tools/`。仅在本地构建时调用官方重定向算子，游戏不加载该插件，也没有上传用户模型。
- 适配：校准原始 A 姿势，映射骨骼；去掉原始位移与固定朝向；按相同步态阶段裁剪，修整循环边界和接地高度；转为 Cocos 原地动作。游戏通过控制器驱动世界位移。
- 此版取代之前手工编排的运动曲线。完整处理报告、可编辑 Blender 文件和预览位于 `../output/player-animation-20261022/`。

## 用户提供的 Walking.fbx（2026-10-22，历史步行动作）

- 来源：用户上传的 `Walking.fbx`，内部动作名为 `mixamo.com`，采用 65 骨骼 Mixamo 骨架。
- 原文件缓存：`.asset-cache/mocap/user/Walking.fbx`，1,893,024 bytes，SHA-256 `897e42a5de0d07b1ce52486a3b11da10efb6e199b9ea39304440c57bced5f1a4`。旧来源与运动指纹已备份到 `../output/player-second-walk-20261023/before/`；当前来源配置已选择下述第二个 FBX。
- 使用：用户明确要求将此动作适配到其主角模型。未额外提供上游许可，未将文件声明为 CC0 或 CC-BY；FBX 内的参考人物网格不进入运行资源。
- 适配：使用 Rokoko 官方重定向算子，在临时骨架副本上匹配 T/A 参考姿势和腿长，将 1–43 帧完整循环转为 30 FPS、1.4 秒的原地 Walk。保留录制的迈步、摆臂及躯干运动；移除前进位移、对齐脚底，并补偿主角原模型鞋头的外撇。现有 Run / Idle 及绑定骨架没有改变。
- 报告、原始文件检查和实机预览：`../output/player-fbx-walk-20261022/`。

## 用户提供的 Walking (1).fbx（2026-10-23，当前步行动作）

- 来源：用户明确要求使用第二个 `Walking (1).fbx` 替换 Walk。文件内为同一 Mixamo 参考模型，动作与第一个 FBX 不同。
- 缓存：`.asset-cache/mocap/user/Walking-second.fbx`，1,839,568 bytes；SHA-256 `8ef8378a7ee6ff477207a31bea4a7321369f38a58a9556855afdae22607ede43`。配置及方向参考分别在 `tools/user-walk-source.json` 和 `tools/user-walk-reference.json`。
- 动作：30 FPS、1–32 帧、1.033333 秒，使用已有 Rokoko 算子适配当前骨架；去掉整体前进位移、对齐脚底并保留既有鞋型参考补偿。1.80 m 运行人物的步幅参考速度约 1.52821 m/s；安装当时 Walk 的 76% 对应旧 Run 起始相位，当前新 Run 的相位见下文。
- 安装：`tools/install_walk_clip.py` 只向现有 GLB 追加第二个 Walk 的动画数据并替换 Walk 引用。原有网格、UV、三张贴图、材料、节点、骨架、蒙皮以及 Idle / Run 动画均保持原数据，FBX 自带人物不加入游戏。
- 来源许可：用户授权在此项目适配此文件，上游许可未额外声明，不标为 CC0 或 CC-BY。
- 报告、备份、可编辑文件与游戏预览：`../output/player-second-walk-20261023/`。

## 用户提供的 Running.fbx（2026-10-23，当前跑步动作）

- 来源：用户明确要求将 Running.fbx 适配到既有主角。文件内为 Mixamo 骨架及完整跑步循环；FBX 中的参考人物不加入游戏。
- 缓存：`.asset-cache/mocap/user/Running.fbx`，1,806,096 bytes；SHA-256 `927e015849b333fc5a3678e5b9dd2f587759f1ce7b957510d2dde50f2c744da1`。配置与方向参考在 `tools/user-run-source.json`、`tools/user-run-reference.json`。
- 动作：30 FPS、1–22 帧、0.7 秒。复用 Rokoko 官方算子及现有骨架的临时副本，校准参考姿势和鞋型，移除整体前进位移。保留录制的关节旋转，并以源人物的脚底高度校准接地及腾空阶段。
- 运行身高仍为 1.80 m；新动作步幅参考速度为 4.06438 m/s，游戏跑速保持 3.2 m/s，播放速度按两者比值调节。Walk 的 2% 对齐新 Run 起始相位。
- 安装：`tools/install_walk_clip.py --clip Run` 只替换 Run 引用并追加 8,416 动画字节。原有全部二进制字节、节点、网格、UV、贴图、材料、骨架、蒙皮及 Idle / Walk 动画保持原数据。
- 来源许可：用户授权在此项目适配此文件，上游许可未额外声明，不标为 CC0 或 CC-BY。
- 报告、备份与可编辑文件：`../output/player-fbx-run-20261023/`。

## OpenGameArt CC-BY 篮球

- 资产：Basketball
- 页面提交者：Ouren
- Copyright / Attribution Notice：Wolfgang Wozniak
- 来源：<https://lpc.opengameart.org/content/basketball>
- 许可：CC-BY 3.0，<https://creativecommons.org/licenses/by/3.0/>
- 用途：北侧篮球柜中的 8 个展示球；没有使用该包中的低面数篮架
- 源网格：`basketball.blend`，523,912 bytes；SHA-256 `63d57af9fee91ee3e8c52b82a6c206cd79d8550fc5705dadb30e5392c957282b`
- 源贴图：`t.basketball.png`，643,489 bytes；SHA-256 `8719ae0839d00023a3b570a71ff15085893a399c9da3e8627e99ea6c7d6c98e8`

Blender 导出时对源 `Sphere` 报过 mesh validity 警告；最终 Cocos Web 构建已对 8 个展示球做近距离运行时检查，球体和贴图均完整。若后续编辑源网格，应重新进行该专项检查。

## 待机站姿矫正（2026-10-23）

- 仍使用既有 CMU 111_28 待机循环；将 Spine / Chest / Neck / Head 的固定参考旋转校准到现有模型绑定姿势，保留原循环的小幅关节变化、时长和手臂/下肢数据。
- 工具：`tools/blender/correct_user_idle.py`。只向当前 GLB 追加 3,904 动画字节并替换四个 Idle 旋转采样引用；原有二进制字节、节点、骨架、蒙皮、网格、UV、材质、贴图及 Walk / Run 均保留。
- 全部 61 帧躯干最大倾斜由约 9.54° 降为 0.96°；检查 38,377 个鞋底顶点，最大接地高度变化为 0 m。备份、对比图与报告位于 `../output/player-idle-upright-20261023/`。

## 最终运行时二进制

| 文件 | 大小 | SHA-256 | 内容 |
| --- | ---: | --- | --- |
| `assets/resources/models/CampusCourtVisual.glb` | 12,513,808 bytes | `c434f6d6cc9a0a44440ca3b336477c0d841c9fe338e6259d953955ddb8a1f96e` | 用户修正的四周围网、箱式配重底座与6.6米列间距/2米中央净通道及排间隙；FIBA参考尺寸篮架、篮球、两处入口和北侧球柜 |
| `assets/resources/models/UserCharacter.glb` | 93,403,144 bytes | `0785a20557d5b45f93112b3a20fac8ee2713d0cb0e664a1019cdc1bb778ea6e6` | 用户完整主角网格、内嵌 PBR 贴图、既有蒙皮与用户提供的 Walk / Run |
| `assets/resources/environment/RustigKoppieMorning.hdr` | 1,435,119 bytes | `fd94c84997b8a3c353b62c2125a9b44e19509956986a126e472684432a02d798` | 上午天空与环境光照 |

2026-10-28 圆台景观新增 `CampusRoundPlanterVisual.glb`。白瓷砖圆台、自然石块、石砌鱼池、草叶、竹杆和竹叶均由 `tools/blender/build_round_planter.py` 根据用户批准布局生成，没有导入新的第三方网格、图片或刻字内容。既有中性铺装的原创颜色／法线贴图用于水泥地和石材；水面微波纹法线由该程序用 NumPy 生成，缓存于 `.asset-cache/original/round-planter/`。尺寸和鱼池构造是游戏中的估值，原篮球场、操场、校门及人物资源无需重建。

## 发布与提交检查

2026-10-28 校名墙的四个文字来自用户指定的“第二中学”，字形使用 [Google Fonts 的 Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc)，依据 [SIL Open Font License 1.1](https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/OFL.txt)。许可证全文保存在 `tools/licenses/NotoSansSC-OFL.txt`。原字体 SHA-256 为 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`；FontTools 4.68.0 将它实例化到650字重并保留四个字，缓存字体使用独立族名 `Campus Entrance Labels`。Blender将文字转成网格，仅字形网格进入GLB，字体文件及Python工具环境位于被忽略的 `.asset-cache/`。瓷砖墙和铁围栏几何仍为本项目按用户说明生成的原创内容。

首次准备字体需要 Python 3.11+、`fonttools==4.68.0` 与 `skia-pathops==0.9.2`，运行 `tools/prepare_campus_label_font.py`；字体和来源缓存在 `.asset-cache/third-party/noto-sans-sc/`。准备时合并字形重叠轮廓，避免 Blender 将相交笔画填成缺口。已准备缓存时可直接重建模型。

校门与花池资产 `CampusEntranceVisual.glb`（2026-10-27）为根据本会话中用户提供的草图、位置、颜色和构造说明生成的原创几何，未使用额外下载的模型或照片。灰色水泥面和漆面复用本项目原创 `NeutralPaving` 表面贴图；照片夹框留空，宣传大屏不含视频。构建器为 `tools/blender/build_campus_entrance.py`，最终大小和内容哈希见 `tools/campus-entrance-reference-manifest.json`。

- `.asset-cache/` 是重建缓存，不应提交或发布；真正运行时资产位于 `assets/resources/`。
- CC-BY 3.0 篮球的作者和来源归属必须随发布保留，不能删掉本文件对应章节。
- HDR 和 GLB 都是二进制资产。提交或发布前需重新计算最终文件哈希、核对大小，并确认上游页面和许可仍与本文件一致。
- 资产提交范围与来源校验见仓库根目录的 `ASSETS.md`；构建产物、原始缓存和历史截图不进入 Git。

## 大型配重箱式篮架的尺寸参考（2026-10-23）

用户确认实际为大配重底座式，授权公开搜索近似尺寸并适配全场间隙。尺寸来源：[2019-KJYJ-4193 采购公告中的篮架技术参数](https://m.bidcenter.com.cn/newsrili-1-83639718.html) 第 1、2、5 项，配重箱长 2000 / 宽 1000 / 高 430 mm，伸臂 1800 mm，主梁 150 × 150 mm、后拉撑 40 × 80 mm。只采用规格数据作为原创几何建模参考，不下载或嵌入上游模型/照片，亦未将其宣传为学校原设施的精确型号。

安装偏移按原型：立柱离箱体前端 0.3 m，板面延续距底线内 1.2 m 的布局锚点，配重箱后端从底线外伸 2.3 m。两列全场间距自动采用 2.3 × 2 + 2 = 6.6 m，中央保留 2 m 净通道；三排间距仍约 2 m。外侧底座落在外围铺装顶面 0 m，中央底座落在间隙顶面 0.05 m；视觉和简化碰撞一致。上方篮圈及篮板保持 FIBA 参考尺寸。


2026-10-28 相机阻尼源自 [yomotsu/camera-controls](https://github.com/yomotsu/camera-controls) 的 `src/utils/math-utils.ts`，固定提交 `c51601107e266097edf6a9caa57bfa9eaa77427c`，Copyright (c) 2017 @yomotsu，MIT许可全文位于 `tools/licenses/CameraControls-MIT.txt`。`CameraSpring.ts`保留署名，增加类型及零时间步保护；源码指纹与坐标、球形扫掠等Cocos适配记录在 `tools/camera-reference-manifest.json`。没有复制Unity专用包源码，也未获得或使用原神专有相机源码。校园模型和主角、动作资源没有因此重建。
