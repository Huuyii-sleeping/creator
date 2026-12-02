# 校园三维场景

以 Cocos Creator 3.8.8 开发的可漫游校园场景。已有室内篮球馆、运动场、校门、圆台、水池、主干道、宿舍区、食堂及教学 A、B、C 楼。

[在线漫游](https://huuyii-sleeping.github.io/creator/) · [直接进入 C 楼](https://huuyii-sleeping.github.io/creator/?qa=teaching-c-art&room=3L01) · [流畅画质](https://huuyii-sleeping.github.io/creator/?qa=teaching-c-art&room=3L01&quality=balanced)

建议使用电脑 Chrome/Edge，首次进入需要下载较多资源。WASD 移动、鼠标环视、E 开关门、M 地图。发布和更新方式见 [GitHub Pages 部署说明](docs/github-pages-deployment.md)。

- `game/`：主校园运行时、资源、布局、建模生成器及测试。
- `models/`：独立教学楼模型和预览源代码。
- `docs/`：用户确认的布局与设计说明。

从 Creator Dashboard 导入 `game/`，等待资源导入后打开 `assets/scenes/Boot.scene`。主工程测试在 `game/` 运行 `npm test`。教学楼状态与独立预览步骤见 `models/README.md`。

生成的预览工程、渲染截图、编辑器缓存和历史验收资料不进入 Git。模型及第三方素材来源见 `game/THIRD_PARTY_ASSETS.md` 和 `models/licenses/`；用户提供的主角模型与动作保留原有授权说明，不声明为开源素材。
