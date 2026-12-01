# 可漫游校园场景

主工程使用 Cocos Creator 3.8.8。场景单位为米，X 向东、Z 向南、Y 向上。

## 当前内容

- 六个篮球全场、运动场及配套器材。
- 操场西侧室内篮球馆：两个南北串联全场、木地板、黑色篮球架、东窗与南北长凳、西侧三间器材室，北侧双向楼梯与可升降卷帘门；南门暂时关闭。详见 [接入说明](../docs/campus-indoor-gym-integration.md)。
- 校门、伸缩车门、双向刷脸通道、保安室和校名墙。
- 半径约34米的圆台景观，竹林、小鱼池与自然石块。
- 圆水池、环绕木凳、柳树、木花架和铁板走廊。
- 双向水泥主干道、减速带、花池、松树和带大理石座面的木廊。北区及西侧 D 宿舍、室内篮球馆同向北移12米，主干道拓宽至23.2米，北侧小路保留2.4米通行宽度，围墙不动；详见 [调整说明](../docs/campus-north-block-relocation.md)。
- A/B/C/D四栋六层宿舍，房间、双层床、柜子、水房、厕所和折返楼梯。
- 两层学生食堂、独立小食堂、老师食堂、连续档口、热水点与水壶架。
- 食堂一层高出室外约0.45米，9个对外入口均有三级台阶和门前平台；南、北、东门及小食堂、老师食堂门为三面可上的环绕式台阶，四个后勤门保留直台阶。
- 教学 A 楼北侧一层热水房，南门可进入，东墙有5个热水龙头、接水槽和雨棚；地图追加311～312号定位，详见 [接入说明](../docs/campus-hot-water-house.md)。
- 食堂东侧简化锅炉房、宽道路和三入口小花园；沿边植物约1.5～1.6米，内部约0.5～0.8米。
- 食堂东墙外侧南北两段绿色花池，绿植顶部约1.8米；中间东门与12米宽道路贯通，花池端头各退让0.5米。

- 教学 A 楼已接入主校园：四层圆环、39间教室、露天内院、前后楼梯与80处门交互；各层内院侧走廊以通高墙体和玻璃采光窗完整封闭，地图可按楼层定位。按用户确认移至长方形小公园东侧，中心为 `(11, -155.1931)`，外墙最近处间距约2米，西南入口外沿最南端与公园南边界齐平；详见 [接入说明](../docs/campus-teaching-a-integration.md)。

- 教学 B 楼已接入 A 楼东侧：四层八边形、56间占位教室、西侧庭院通口、围合内楼梯、南侧通往二层的外展大楼梯，以及80个可交互门叶。中心为 `(82.71, -155.1931)`，与 A 楼圆心、C 楼北半圆圆心共用东西对齐线，B/C 及东侧区域同步东移以保留 B/C 间距；A/B 外墙间约11.71米，扣除环绕花池后净宽约8.51米，地图新增12处定位；详见 [接入说明](../docs/campus-teaching-b-integration.md)。

- 教学 C 楼已接入 A/B 东侧：四层长圆形围合楼、104间带桌椅的双门教室、露天庭院和三组折返楼梯。长轴南北，正门朝西，北侧半圆圆心与 A/B 中心对齐；整楼北移8米、累计东移8.01米，B/C 外墙间约11.7米，扣除花池后净宽约8.51米；北侧方砖空地适当收短并保留最北道路。首层高出室外0.3米，7处室外及庭院入口均有两级短台阶；地图追加17处定位，门可用E键开关；详见 [接入说明](../docs/campus-teaching-c-integration.md)。

教学楼的尺寸、部分材料和未确认的房间数量为模型估值。

## 使用

本机已有 Web 构建时，可双击项目根目录的 `启动校园预览.command`，或运行 `python3 tools/serve_campus_preview.py --background --open`。预览服务独立于聊天命令运行；重复启动会复用同一服务。电脑重启后需再次启动。该入口直接进入 C 楼 1S08 样板教室，当前写实接入范围与离线效果图差距见下面的教室样板说明。

C 楼西侧入口已接入第一轮写实材质、叶片植物与上午光影。调试构建可用 `?qa=teaching-c-art&view=detail` 从 C 楼门前开始漫游；追加 `&mode=still` 固定观察、`&art=baseline` 对比原效果；主图、关门与室内机位见 [样板说明](../docs/campus-teaching-c-realism-sample.md)。

C 楼一层 1S08 已接入第四版弯曲靠背椅、课桌与空白黑板，以及桌椅接触遮蔽、门厅/连接走廊的旧墙裙和水磨石地面。`?qa=teaching-c-art&view=classroom` 可从教室直接漫游，`view=lobby` / `view=corridor` 可从门厅/走廊开始；实现与验证见 [教室样板说明](../docs/campus-teaching-c-classroom-sample.md)。

用户认可风格后，C 楼已扩展到四层建筑表面及 104 间教室：近处使用共享套件的弯曲靠背桌椅和空白黑板，远处保留统一配色的简化家具，按当前楼层与距离切换、缓存。`?qa=teaching-c-art&room=4R03` 可直接漫游四层弧形教室；`view=building&mode=still` 看整栋外观。范围、资源预算与边界见 [整栋接入说明](../docs/campus-teaching-c-whole-building-realism.md)。

默认人物已改用保留原骨骼与动作的精简运行版本，三栋楼碰撞采用可回退的无损压缩存储。生成方式、同构建对照与性能边界见 [启动优化说明](../docs/campus-startup-optimization.md)。

从 Creator Dashboard 导入本目录，等待资产导入后打开 `assets/scenes/Boot.scene`。

WASD移动，Shift跑步，鼠标环视，E开关附近门，M打开地图，P标注当前问题，R返回入口。地图先选择地点，再点击“跳转并继续”。普通页面保存当前位置、楼层及镜头方向，刷新后恢复；带 `qa` 的检查页面与正常位置记录隔离。

## 构建和验证

Node 24用于布局导出和测试。设置 `CREATOR_CLI` 指向本机 Creator 可执行文件，`CREATOR_TSC` 指向其附带的 TypeScript CLI：

```sh
npm test
node "$CREATOR_TSC" --noEmit -p tsconfig.json
env -u NODE_OPTIONS "$CREATOR_CLI" --project "$PWD" --build "configPath=$PWD/build-configs/web-desktop-cinematic.json"
python3 -m http.server 7456 --bind 127.0.0.1 --directory build/web-desktop
```

以构建日志出现 `build Task (web-desktop) Finished` 为成功依据；当前 Creator CLI 的成功退出码为36。该SDK的外部声明包含类型问题，项目保持 `strict: true`，现有 `skipLibCheck` 仅跳过外部声明检查，项目 TypeScript 源码仍进行类型检查。

本工程尚未配置独立 ESLint/StyleLint。提交前运行类型检查、测试、必要构建和真实浏览器验证，并检查新增调试输出、类型逃逸及格式错误。

## 模型重建

布局参数、地图和简化碰撞来自 `assets/scripts/world/`；`tools/export_*.mts` 以JSON导出同源布局，`tools/blender/build_*.py` 生成相应GLB。使用本机 Blender 后台模式运行所需区域的生成器，例如：

```sh
blender --background --python tools/blender/build_canteen_east.py
blender --background --python tools/blender/build_dormitory.py
```

部分旧区域重建需已缓存的公开贴图、篮球网格或字体，下载来源与许可证见 `THIRD_PARTY_ASSETS.md`。中文标签需准备 Noto Sans SC；用户提供的主角和动作源文件留在本地缓存，不作为公开素材重新声明。

生成的预览、渲染图、历史验证报告、编辑器缓存和`.blend`不进入Git；现有运行GLB、生成器、布局、测试、许可证和当前参考图保留。`tools/*-reference-manifest.json`记录模型指纹、来源与生成信息。

## 诊断页面

调试构建可使用 `qa=playground`、`entrance`、`round-planter`、`pool-garden`、`avenue`、`dormitory`、`canteen` 、`canteen-east`、`teaching-a`、`teaching-b` 、`teaching-c` 或 `indoor-gym` 执行对应区域的实际物理通行检查。结果写入页面元数据，正常游玩不自动执行这些检查。

C楼周边已接入齐平的北侧大方砖空地、外围草坪与环绕C楼外墙的绿叶花池（三处对外入口留空）；地图285、286号可直接查看。`?qa=teaching-c&subset=landscape` 检查地面高度、入口、花池及门前通路，布局说明见 [C楼接入文档](../docs/campus-teaching-c-integration.md)。

教师两轮车棚与放大后的保安室已接入；地图299/300号为北侧西、东入口，301号为中央通道。`?qa=staff-parking` 检查车棚入口、墙体阻挡和保安室通行，详见 [教师停车区接入文档](../docs/campus-staff-parking.md)。

教师车棚绿化已沿边界延伸：保安室旁与车棚东侧设置草地和松树，藤蔓连续覆盖栅栏至东端；北侧入口与通路保持开放。`?qa=staff-parking&view=planting` 完成检查后展示西段绿化，`view=east-planting` 展示东段。

东侧新增普通水泥围墙，现有建筑地坪外预留15米宽齐平空地，车棚栅栏接到围墙。`?qa=east-boundary` 验证阻挡、空地通行和栏杆接缝，详见 [东侧围墙说明](../docs/campus-east-boundary.md)。

A、B、D楼已增加与C楼同风格的外墙环绕花池；入口、门廊、台阶和西南通口留空，A楼西侧收窄保留小公园旁通路，D楼西侧保留石子路。详见 [环绕花池说明](../docs/campus-building-perimeter-planters.md)。

B楼南侧大楼梯靠楼体的高段下方可东西穿行：通道宽约6.05米，净高约2.25～2.5米，顶部随楼梯倾斜，与室外地面齐平，侧花台下方同步开口。

B楼大楼梯与两侧花台下沿现按“斜坡—水平平台—斜坡”整体架空，低段随楼梯降低，靠楼高段可东西穿行。

室内篮球馆地图定位为302～310号。`?qa=indoor-gym`验证真实角色通行与门窗阻挡；北门附近按E升降卷帘门，南门保留为关闭模型。

B楼大楼梯左右新增对称的9.75×4.5米绿叶花池，植物到胸部，距楼梯最近约1.8米；大小地图与碰撞同步，楼梯下通道和两侧通路留空。

校园最北外沿补充与东侧相同的水泥围墙，保留北侧既有小路及竹林连接路；调试入口 `?qa=north-boundary` 检查围墙阻挡和原路通行。

校园西侧水泥墙从北墙延伸到西南角，南端向东接齐操场南侧栅栏，保留宿舍和篮球馆西侧约2.9米通路。调试入口 `?qa=west-boundary`。

A—B、B—C 二层已接入实墙嵌独立窗的带顶连廊，两端直通楼内环廊，楼下道路保留。地图313、314号可查看；`?qa=teaching-bridges`验证双向角色通行、侧墙与道路净空，详见[二层连廊说明](../docs/campus-teaching-bridges.md)。

B楼北侧偏西新增约6.4×3.2米、长宽比2:1的圆润椭圆假山水潭，含浮萍、外围绿植和齐平的池边步道；左下、右下各有独立入口。地图315～317号可查看，`?qa=rockery-pond`检查双向进出和环池通行，详见[假山水潭说明](../docs/campus-rockery-pond.md)。

假山水潭向东已接入连续低绿植池，与北围墙、东围墙及 C 楼北侧小空地接齐，配置三棵约 17 米的高松树和 12 厘米矮台沿。详见 [北侧绿植池说明](../docs/campus-north-east-planting.md)。

C 楼东侧已接入三张蓝色乒乓球桌：保留已确认方案的南侧三张，沿东墙南北排列，金属桌腿与球网，楼旁保留通道，沿用原地面。打开地图，在“C楼周边”选择“C楼东侧 · 乒乓球区”跳转。详见 [乒乓球区说明](../docs/campus-table-tennis.md)。

C 楼后续精修已调整人物身体通行宽度，修复 4R03 前门卡住；玻璃反射与顶面补光细化，远处家具关闭自身投影以降低绘制开销。`?qa=teaching-c-art&room=4R03` 可直接检查该教室，`?qa=teaching-c&subset=oblique-doors` 运行门口专项诊断。该轮范围与性能对照见整栋接入说明。

2026-12-01：C 楼增加基于实际窗洞的一次天空反弹传输场，以及墙地颜色/法线构成的局部近似反射；默认采用最多三项并发资源加载。左上角“画质”按钮可在标准/流畅间切换（会重载，鼠标锁定时先按 Esc）。同链接 `quality=balanced` 直达流畅画质，`load=serial` 对照旧顺序加载。测量、资源重建与局限见 [采光及加载说明](../docs/campus-teaching-c-daylight-loading.md)。
