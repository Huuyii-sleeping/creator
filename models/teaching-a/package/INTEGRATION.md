# 教学A楼接入说明

本包在独立的 Cocos Creator 3.8.8 预览工程中开发，区域 ID 为 `TeachingA`，与宿舍 A 栋区分。所有新增文件位于 `assets/scripts/world/CampusTeachingA*`、`TeachingAIntegration.ts` 和 `assets/resources/models/CampusTeachingAVisual.glb`。

## 接入现有校园

将本包 `assets/` 下的新文件复制到主工程对应目录，保留 `.meta`。接入前重新读取主工程的最新源码；不要用本轮独立预览工程整体覆盖主工程。

在人物控制器已初始化的位置导入并调用：

```ts
import {loadCampusTeachingA} from "../world/TeachingAIntegration";

const teachingAReady = loadCampusTeachingA(scene, playerNode, playerController);
```

等待该 Promise 完成后再初始化 `PlayerLocationPersistence`。这样刷新恢复教学楼内的位置时，模型和碰撞已可用：

```ts
teachingAReady.then(builder => {
  if (!builder || !this.isValid) return;
  this.node.addComponent(PlayerLocationPersistence)
    .initialize(playerController, cameraController, CAMPUS_WORLD_BOUNDS);
});
```

如果主工程已经统一预加载各区域 GLB，可将教学楼 GLB 纳入原加载链，随后用 `CampusTeachingABuilder.build(prefab)`、`bindPlayer(...)` 创建该区域；同样必须在初始化位置恢复之前完成。保留现有加载错误处理。本模块在 GLB 缺失时使用与碰撞同源的程序化视觉备用模型。

在 `CampusGroundLayout.ts` 导入 `TEACHING_A_GROUND_BOUNDS` 并加入原地面排除列表。模块自带完整地面，排除该范围可避免共面闪烁：

```ts
import {TEACHING_A_GROUND_BOUNDS} from "./CampusTeachingALayout";
// 原 exclusions 数组中追加 TEACHING_A_GROUND_BOUNDS。
```

该范围为世界坐标 X=-25～56、Z=-189～-113 米，中心为 X=18、Z=-151；处于当前校园世界边界内。地面、构造尺寸为确认图稿的估值。

该独立落位早于主校园新增的锅炉房和小花园。正式接入时还需检查地面范围与食堂东侧区域的重叠，裁剪重复铺装或校准最终落位；独立预览先隐藏这部分后加的校园背景。

## 地图

`CampusTeachingAMapDrawing.ts` 的 `createTeachingAMapElements()` 返回与模型同源的地图元素，将它加入原地图 `shapes` 数组。地图分组追加 `教学A楼`；将 `TEACHING_A_DESTINATIONS` 转为查看点并追加在旧地点后面，保留原编号：

```ts
for (const p of TEACHING_A_DESTINATIONS) {
  const w = teachingWorld([p.x, p.y, p.z]);
  add(`teaching-a-${p.id}`, p.label, "教学A楼", w[0], w[2], w[1], p.yaw);
}
```

## 使用与验证

- WASD、鼠标和镜头使用现有校园控制器；E 打开或关闭就近教室门及前后门。
- 正门楼梯按用户正门走廊视角修正为径向折返，第一段入口面向走廊。三组楼层连接、半层平台及洞口均有护栏。
- 正门楼梯各层起步口朝正门走廊，第一段向内上行，转角平台位于内院侧，第二段折返接回上层走廊；楼梯地图落点朝向同步更新。
- 正门楼梯间朝走廊开口净宽6.2米，两侧补通高墙，四层同步收口。
- 四层内院侧环廊由通高墙体和玻璃窗完整围合，窗台0.85米、窗顶2.85米，墙窗均有碰撞；中央内院露天。
- 内院有五处入楼门口和三级小台阶。西南直达通道为平路，两侧为从地面至楼板的实墙，不设侧向开口或台阶；一层走廊从相邻内院入口进出，上层环廊连续。
- 正常游玩只加载模型、碰撞和门交互。仅调试验收时启用 `CampusTeachingADiagnostics`；`?qa=teaching-a` 全项、`subset=access` 入口与一层环廊定向复测。
- 源布局、视觉和碰撞共用几何，静态批次控制在48,000顶点以下。家具按人物距离与楼层显示，物理仍保留。

纯布局验证：`node --experimental-strip-types --test tests/TeachingA.test.mts`（在本包运行）。模型导出工具为 `tools/export_teaching_a.mts`；Blender源工程和生成器随本轮模型目录单独提供。中文字为 Noto Sans SC 的 OFL 字形转网格，许可证见 `tools/licenses/NotoSansSC-OFL.txt`。

主工程接入后仍需运行类型检查、Web构建和 `qa=teaching-a`，检查主工程新增区域是否产生布局冲突。独立预览中的其他校园区域只用于连接验证。
