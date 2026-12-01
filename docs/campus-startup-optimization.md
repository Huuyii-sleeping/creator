# 校园启动资源优化

2026-12-01 后续：默认加载已改为最多三项资源并发，保留 `load=serial` 同构建对照和原资源 fallback。四次关闭缓存样本总启动约改善 4%，仍未实现全校园分区加载；详见 [后续测量](campus-teaching-c-daylight-loading.md)。

2026-11-24。此轮先减少下载与人物绘制负担，保持建筑、碰撞、门窗和原始人物资源。

## 人物运行版本

- 原始 `game/assets/resources/models/UserCharacter.glb` 保留，来源 SHA256 为 `0785a20557d5b45f93112b3a20fac8ee2713d0cb0e664a1019cdc1bb778ea6e6`。
- 新增 `UserCharacterRuntime.glb`：1,499,754 → 97,484 个三角面，861,425 → 90,713 个顶点；93,403,144 → 17,916,668 字节。三张贴图限制在 2048 像素以内，仍为标准 PNG，不依赖 Draco 或其他运行时模型解码扩展。
- 使用 GLTF Transform 4.5.1 与 meshoptimizer 1.3.0 保留 UV 接缝和蒙皮属性进行减面，误差限制为模型半径的 0.001。原始模型未被覆盖。
- 22 根骨骼、逆绑定矩阵、Idle/Walk/Run 的每条动画轨道保持；工具对接近单位值的骨骼缩放进行规范化，检查允许小于两百万分之一的浮点差异。蒙皮权重、关节索引、纹理尺寸和几何预算由自动测试验证。
- `GameBootstrap` 默认预下载和加载精简版，加载失败回退原人物。导入设置保留三段动画的循环与时长。
- 重建方法见 `game/tools/optimize_avatar.mjs` 顶部的固定版本依赖与命令；依赖安装在忽略目录 `.asset-cache/runtime-optimization`。

## 碰撞存储

`TeachingBPhysicsPacked.json`、`TeachingCPhysicsPacked.json`、`OfficeDPhysicsPacked.json` 保存原始 JSON 的 gzip/base64 档案。分别由约 5.67 / 63.03 / 16.18 MB 缩至 0.75 / 8.92 / 2.22 MB（十进制，源文件口径）。

导出工具逐字节核对压缩前后内容；测试另外核对源 SHA256、解压后的所有几何和元数据，包括负零。未删减家具碰撞、门扇或楼层数据。修改原始导出文件后运行：

```sh
cd game
node --experimental-strip-types tools/pack_building_physics.mts
```

浏览器通过原生 `DecompressionStream` 解码。缺少原生支持、档案无效或加载失败时，回退原始 JSON。早期 JS 数组解码实验因启动额外开销已撤除。

## 实机验证入口

- 正常运行：`/?qa=teaching-c-art&view=detail`，人物从 C 楼入口外出现，可移动和开门。
- 同构建原始启动对照：追加 `&startup=baseline`，使用原始人物与原始碰撞 JSON，美术保持相同。
- 固定效果图：追加 `&mode=still`，页面按钮可返回漫游。
- `campus-bootstrap-start`、`campus-assets-ready`、`campus-world-ready`、`campus-avatar-ready` 用于区分资源加载与场景初始化。

浏览器数据、检查脚本和截图保存在 `output/campus-loading-optimization/`。网络测量需要将 Resource Timing 缓冲调至足够大，本工程请求超过 3,900 次，默认 250 项会漏掉后续的大文件；早期 `baseline-*` / `runtime-*` 的字节合计不能当作全量流量。

## 后续阶段

资源减负不代表整座校园初始化已经解决。仍需针对初始化开销和分区加载继续优化；不能根据本机缓存、源码文件大小或个别样本宣称所有设备已达到相同启动速度。门厅、走廊、教室的新美术区域继续先出图、确认后接入，方案图保存在 `output/campus-realism-interior/`。

## 本轮最终结果

- 258 项自动测试、项目类型检查及 Web 构建通过。浏览器两次正常启动均无页面错误，人物显示正常，可切换 Idle/Walk/Run 并移动约 3.2 米。
- 同设备关闭缓存、完整记录超过 3,900 个请求：原始路径约 433.2 MB，优化路径约 276.7 MB，减少约 36%。两次原始启动约 24.1 / 19.7 秒，两次优化启动约 22.6 / 22.4 秒，波动范围重叠，不能据此宣称整体启动已显著加速。
- 运行人物在校园加载期间完成贴图解码，避免将该步骤全部留到校园准备后。整座校园仍在启动时构建，最终样本中场景初始化约 9.2 秒，这是分区加载的下一步重点。
- 关闭原生 gzip 解码、故意让精简人物网格返回 404 的故障测试，均成功回退至原始碰撞与人物，仍能行走/跑步。故障测试中的 404 报错为主动注入。
- 471 项 C 楼入口检查中 469 项通过；7 项入口动态通行检查全部通过。既有二层 `Classroom_2_L01_Front`、`Classroom_2_S01_Front` 关闭门探测仍失败，与此前基线一致，本轮没有将其报为已修复。

统计摘要：`output/campus-loading-optimization/verification-summary.json`。浏览器 CPU 采样保留为 `startup.cpuprofile`，可继续定位 C 楼碰撞构建、其他校园区域构建与天空准备开销。
