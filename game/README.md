# 可漫游校园场景

主工程使用 Cocos Creator 3.8.8。场景单位为米，X 向东、Z 向南、Y 向上。

## 当前内容

- 六个篮球全场、运动场及配套器材。
- 校门、伸缩车门、双向刷脸通道、保安室和校名墙。
- 半径约20米的圆台景观，竹林、小鱼池与自然石块。
- 圆水池、环绕木凳、柳树、木花架和铁板走廊。
- 双向水泥主干道、减速带、花池、松树和带大理石座面的木廊。
- A/B/C/D四栋六层宿舍，房间、双层床、柜子、水房、厕所和折返楼梯。
- 两层学生食堂、独立小食堂、老师食堂、连续档口、热水点与水壶架。
- 食堂东侧简化锅炉房、宽道路和三入口小花园；沿边植物约1.5～1.6米，内部约0.5～0.8米。

教学A/B/C楼的基本模型保存在仓库 `models/`，目前独立预览，未统一接入主校园。尺寸、部分材料和未确认的房间数量为模型估值。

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

调试构建可使用 `qa=playground`、`entrance`、`round-planter`、`pool-garden`、`avenue`、`dormitory`、`canteen` 或 `canteen-east` 执行对应区域的实际物理通行检查。结果写入页面元数据，正常游玩不自动执行这些检查。
