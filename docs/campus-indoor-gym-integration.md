# 室内篮球馆接入

按2026-11-21确认方案接入主校园：位于操场西侧、宿舍D南侧，东西与宿舍D齐平，原南端与操场南侧扩展区齐平，2026-11-22 随 D 宿舍整体北移12米。占地19.6×70米（含北侧楼梯），与宿舍D相隔约6.54米。尺寸为场景估值。

## 已实现布局

- 两个26×12米的非标准全场南北串联，四个篮筐均在球场南北端；木地板、黑色移动篮球架。
- 浅色墙、钢结构双坡高顶，东侧大窗可看操场；六张长凳沿东窗南北摆放。
- 球场中心向东偏移，西侧留约1.98米通道；三间器材室设器材架、篮球和叠垫，可实际进入。
- 北侧中央卷帘门默认升起，可在附近用E键升降；门口左右两侧楼梯连接同一平台。角色站在门洞内时不能关门，关闭过程中进入门洞会自动回升。
- 南墙最东侧设关闭的门模型，暂不提供交互，实体碰撞阻止穿过；东窗同样有碰撞。

## 地图与游玩

按M打开地图，在“室内篮球馆”分组选择302～310号：北门外、北门平台、北场、南场、三间器材室、东窗长凳、南门。原有301处定位编号保持不变。

主入口从北侧楼梯进入。正常页面使用原有移动、镜头和位置保存功能；诊断页面与普通位置保存隔离。

## 资源与重建

- `game/assets/scripts/world/CampusIndoorGymLayout.ts`：布局、地图、碰撞同源参数。
- `CampusIndoorGymBuilder.ts`：运行模型、卷帘门、室内灯光和结构回退。
- `CampusIndoorGymDiagnostics.ts`：实际角色控制器检查。
- `game/tools/blender/build_indoor_gym.py`：原创程序化建模，16个材质批次，无外部贴图或第三方模型。

在`game/`中依次执行：

```sh
node --experimental-strip-types tools/export_indoor_gym_layout.mts
blender --background --python tools/blender/build_indoor_gym.py
npm test
node "$CREATOR_TSC" --noEmit -p tsconfig.json
env -u NODE_OPTIONS "$CREATOR_CLI" --project "$PWD" --build "configPath=$PWD/build-configs/web-desktop-cinematic.json"
```

## 验证

布局测试覆盖占地与间距、球场和长凳方向、双侧楼梯连续性、通道净空、器材室进出、南门封闭、地图编号及GLB指纹。全工程228项测试通过，TypeScript检查通过，Creator网页构建完成。

`?qa=indoor-gym`使用实际胶囊角色检查九个定位点、六张长凳、双侧楼梯进出、东西通道往返、三间器材室进出，以及南门、玻璃和关闭卷帘门的阻挡。结果保存在`meta[name="campus-indoor-gym-diagnostics"]`。`view=entrance`或`view=overview`切换检查画面。

真实浏览器验证已完成：40/40项物理与资源检查通过，地图平台跳转成功；E键完整关闭、再次升起及角色站在门洞内禁止关闭均通过。页面未出现JavaScript运行异常。已检查实际室内、校园鸟瞰及地图画面。

2026-11-22 布局调整：室内篮球馆与 D 宿舍同向北移12米，局部模型及台阶尺寸不变。`?qa=indoor-gym&subset=west-relocation` 检查木廊—D 宿舍—篮球馆的双向步行及入口台阶。
