# GitHub Pages 分享校园

源码仓库：<https://github.com/Huuyii-sleeping/creator>。

网页入口：<https://huuyii-sleeping.github.io/creator/>。

直接进入 C 楼：<https://huuyii-sleeping.github.io/creator/?qa=teaching-c-art&room=3L01>。

流畅画质：<https://huuyii-sleeping.github.io/creator/?qa=teaching-c-art&room=3L01&quality=balanced>。

用户于 2026-12-02 明确选择公开整个源码仓库并发布游戏。`main` 保存源码和运行素材，`gh-pages` 独立分支保存 Cocos 网页构建；无需把编辑器缓存、Blender 工程或测试截图提交到源码分支。

## 更新网页

先在 Cocos Creator 3.8.8 按 `game/build-configs/web-desktop-cinematic.json` 构建 Web Desktop，确认本地游戏正常，再从仓库根目录运行：

```sh
python3 game/tools/publish_github_pages.py
python3 game/tools/publish_github_pages.py --publish
```

默认只检查构建，`--publish` 才提交和推送。需要已登录的 GitHub CLI、Git 推送权限和公开仓库。脚本复制 `game/build/web-desktop` 到临时检出，保留 `gh-pages` 历史，普通快进推送，不强制覆盖远端；多人同时发布产生冲突时会停止。脚本不会调用 Creator 自动构建，因此务必先构建最新源码。

GitHub 仓库 Settings → Pages 选择从分支部署，分支 `gh-pages`、目录 `/ (root)`。发布后可在 Actions 中查看 `pages build and deployment`。`release.json` 标记构建所用源码提交；`.nojekyll` 保留 Cocos 的下划线目录。

## 使用与限制

- 目前适合电脑 Chrome/Edge，WASD 移动、Shift 跑步、鼠标环视、E 开关门、M 地图，Esc 释放鼠标。尚无完整手机触控移动，不承诺手机直接可玩。
- 网页为静态 WebGL 游戏，无服务器、登录或多人联机要求；角色位置保存在访问者自己的浏览器。
- 当前构建约 459 MiB，首次进入运行路径约下载 277 MiB，依设备/网络可能等待较长；GitHub Pages 的访问速度也会影响体验。可切换“流畅”降低渲染负担，但不会减少模型下载。
- 已有 runtime/原资源回退均保留，因此发布包包含部分非默认资源；当前最大单文件约 76.3 MiB，在 GitHub 的 100 MiB 限制内，整个站点在 Pages 的 1 GiB 限制内。后续增长需重新检查。
- 公开源码包含既有 Git 提交历史；本地被忽略的文件不会自动上传。网页构建仍基于现有 debug 预览配置，以保留当前已验证的 C 楼定位入口。

## 首次发布验收（2026-12-02）

已将仓库设为公开，网页分支部署成功，GitHub Pages 启用 HTTPS。首次部署 Actions：<https://github.com/Huuyii-sleeping/creator/actions/runs/46871572230>。

首页、发布信息、导入配置、WASM 与抽查的模型数据通过公网 HTTP 200 检查，WASM MIME 为 `application/wasm`。本地模拟 `/creator/` 子目录实机加载无页面错误，人物显示、W 前进约 1.21 米。公网完整试玩在本次电脑测试中因 Chrome 请求报 `ERR_NETWORK_IO_SUSPENDED` 中断，未完成进入校园的全量公网验收；不能仅凭部署成功宣称所有网络环境可顺畅游玩。首次下载量与请求数较大，后续应继续分区加载和资源请求合并。
