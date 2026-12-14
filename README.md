<div align="center">

[简体中文](README.md)　·　[English](README.en.md)

# 遗迹狂飙 · RUIN RUSH

**[立即开跑](https://ruin-rush-63.deed.page/)　 /　 [练习断桥](https://ruin-rush-63.deed.page/bridge/)　 /　 [30 秒预告](docs/media/ruin-rush.mp4)　 /　 [下载游戏与原声](https://github.com/f16599969-coder/RuinRush/releases/tag/v1.0.0)**

[![橙色 63 号拉力赛车停在瀑布和黄金巨像前，挑战成绩 40.54 秒](docs/images/ruin-rush.jpg)](https://ruin-rush-63.deed.page/)

**1,200 米　 ·　 8 个场景　 ·　 4 次漂移　 ·　 4 道石栏　 ·　 2 条终局路线**

</div>

身后的石板正在坍塌。开着 63 号赛车冲出雨后的神殿，穿过瀑布，在断桥前决定最后一搏。沿右侧驶入谷底，或向左打方向、起跳，从峡谷上方飞过。

这是一个用 AI 辅助开发的 Three.js 赛车游戏。仓库包含可编辑的 [Blender 赛车](model/R63.blend)、[完整赛道](src/race.js)、[原创配乐工程](darkscore/README.md)和[预告片的 38 个镜头](trailer/cuts.js)。想自己做一款？从随附的 [**赛车开发 Skill**](.agents/skills/threejs-racing-game/SKILL.md) 开始。

## 在 940 米前做决定

![预告片实机引擎镜头，63 号车冲上跳台、飞越峡谷并着陆](docs/images/leap.webp)

从 [840 米练习入口](https://ruin-rush-63.deed.page/bridge/) 出发，等金色箭头出现。电脑按 **← + 空格**，手机**左滑再上滑**。空槽也能飞。漂移积累的能量会延长冲刺时间。直接保持当前方向即可走下层。

| 左线 · 飞跃 | 右线 · 绕行 |
| :---: | :---: |
| ![高空镜头](docs/images/air.jpg) | ![下层路线](docs/images/road.jpg) |
| 40.54 秒 · 22,600 分 | 41.84 秒 · 19,600 分 |

上表是[两次固定输入回放](tools/drive.mjs)的成绩。左线还在 46 米使用了氮气，两次时间差包含这次加速。

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 变道、入弯漂移、空中修正 | ← / → 或 A / D | 左右滑动 |
| 跳过石栏 | 空格、↑ 或 W | 上滑 |
| 喷射起步氮气 | Shift | 点氮气表 |
| 刹车 | ↓ 或 S | 下滑 |
| 暂停、静音、重来 | Esc、M、R | 点控制按钮或结算页重试 |

查看[完整路书与漂移时机](docs/gameplay.md)。游戏界面为简体中文，首次按下开始按钮后播放声音。

## 在自己的电脑上跑

从 [Releases](https://github.com/f16599969-coder/RuinRush/releases/tag/v1.0.0) 下载离线包，解压并双击 `index.html`。从源码构建需要 Node.js 22+ 和支持 WebGL 2 的浏览器。已包含车型、反射贴图和音乐，首次运行无需安装 Blender 和音频工具。

```sh
npm ci
npm run build
npm start
```

打开 [本地起点](http://127.0.0.1:6367/) 或 [断桥练习](http://127.0.0.1:6367/?practice=bridge)。在同一可信 Wi-Fi 下运行 `npm run phone`，按终端提示访问。Windows PowerShell 如限制脚本，可用 `npm.cmd` 代替 `npm`。

## 用 Skill 制作自己的赛车游戏

[下载独立 Skill](https://github.com/f16599969-coder/RuinRush/releases/download/v1.0.0/threejs-racing-game.zip) · [查看工作流](.agents/skills/threejs-racing-game/SKILL.md) · [更多提示词](.agents/skills/threejs-racing-game/references/prompts.md)

用 Codex 打开仓库根目录，调用 `$threejs-racing-game`。也可以把独立包中的同名文件夹放进新项目的 `.agents/skills/`。试试这句话：

> 用 $threejs-racing-game 做一款夜间滨海赛车游戏。先做 300 米，用灯塔提示入弯方向。让我能在手机上滑动换道，再用固定输入验证两条路线都能跑完。

Skill 自带可玩的 540 米《盐湾冲刺》模板和赛道校验器。无需 AI 也能在仓库根目录试用下面的命令，生成器会创建一个新目录。

```sh
node .agents/skills/threejs-racing-game/scripts/new-game.mjs salt-bay
node .agents/skills/threejs-racing-game/scripts/check-track.mjs salt-bay/track.json
cd salt-bay
npm install
npm start
```

## 拆开来看

| 63 号赛车 | 湿路与车身反射 |
| :---: | :---: |
| ![R63 三维模型](model/car-rr.jpg) | ![第一处漂移](docs/images/drift266.jpg) |

| 我想做什么 | 从哪里开始 |
| --- | --- |
| 看从试玩样段到成片的过程 | [开发手记](docs/development.md) |
| 调整赛车、路面和光照 | [渲染笔记](docs/rendering.md) · [建模脚本](model/build.py) |
| 修改操作与车辆判定 | [输入](src/ui.js) · [比赛模拟](src/race.js) · [回归测试](tools/test.mjs) |
| 合成引擎和《逆火》 | [Web Audio](src/sound.js) · [音乐源码](darkscore/README.md) |
| 拍一支新宣传片 | [镜头与导出](docs/trailer.md) · [分镜表](trailer/cuts.js) |
| 跑测试、录制回放、导出静态站点 | [开发命令](docs/development.md#commands) |

## 授权

原创代码、教程与 Skill 使用 [MIT](LICENSE)。原创模型、配乐、截图和影片使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[素材出处及署名方式](CREDITS.md)列出第三方资源和各自许可。
