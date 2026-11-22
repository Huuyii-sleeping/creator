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
- 食堂东侧简化锅炉房、宽道路和三入口小花园；沿边植物约1.5～1.6米，内部约0.5～0.8米。
- 食堂东墙外侧南北两段绿色花池，绿植顶部约1.8米；中间东门与12米宽道路贯通，花池端头各退让0.5米。

- 教学 A 楼已接入主校园：四层圆环、39间教室、露天内院、前后楼梯与80处门交互；各层内院侧走廊以通高墙体和玻璃采光窗完整封闭，地图可按楼层定位。按用户确认移至长方形小公园东侧，中心为 `(11, -155.1931)`，外墙最近处间距约2米，西南入口外沿最南端与公园南边界齐平；详见 [接入说明](../docs/campus-teaching-a-integration.md)。

- 教学 B 楼已接入 A 楼东侧：四层八边形、56间占位教室、西南庭院通口、围合内楼梯、南侧通往二层的外展大楼梯，以及80个可交互门叶。中心暂定 `(77.7, -168.3737)`，与加宽后的校门、扩大后的圆台共用南北中轴，B 楼保持原址，A 楼随北区北移12米后，两楼最近外墙处留约6.7米通道，地图新增12处定位；详见 [接入说明](../docs/campus-teaching-b-integration.md)。

- 教学 C 楼已接入 A/B 东侧：四层长圆形围合楼、104间带桌椅的双门教室、露天庭院和三组折返楼梯。长轴南北，正门朝西，保持已确认原址，南端约到圆台圆心，与 B 楼最近外墙留约8.7米通道；右上空地保留。首层高出室外0.3米，7处室外及庭院入口均有两级短台阶；地图追加17处定位，门可用E键开关；详见 [接入说明](../docs/campus-teaching-c-integration.md)。

教学楼的尺寸、部分材料和未确认的房间数量为模型估值。

## 使用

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
