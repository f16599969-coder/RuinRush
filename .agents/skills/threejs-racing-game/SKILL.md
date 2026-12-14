---
name: threejs-racing-game
description: "Build, tune, test or film original Three.js arcade racing games. 制作原创网页 3D 赛车、调整赛道与车辆手感、湿地反射、引擎和配乐、移动端性能及游戏实录预告片，或改进 Ruin Rush 遗迹狂飙。"
---

# Three.js 街机赛车

先分清用户要新游戏、已有工程改动，还是从游戏生成视频。保留指定车型、世界观、操作方式和交付格式。按用户语言回复。没有指定题材时，选择一套鲜明的地标、车型轮廓和路线抉择，让玩家第一次过弯就能认出这条路。

## 从空目录开始

独立模板是 540 米单人计时赛《盐湾冲刺》。道路、车、灯塔、天空、引擎和节奏都由代码生成。只需 Node.js、npm 和支持 WebGL 2 的浏览器，无需获取 Ruin Rush。先在**项目的父目录**执行下列命令，把 `SKILL_DIR` 换成本文件所在目录的实际路径。

```sh
node "SKILL_DIR/scripts/new-game.mjs" salt-bay
node "SKILL_DIR/scripts/check-track.mjs" salt-bay/track.json
cd salt-bay
npm install
npm start
```

生成器只创建尚不存在的单层子目录。校验器也可不传参，直接验证内置赛道。服务默认在本机 `http://127.0.0.1:6341/`，可用环境变量 `PORT` 改端口。Enter 发车，方向键换道或按提示漂移，空格跳跃，Shift 喷射，Esc 暂停，R 回到起点。触屏用下方按钮。

把生成结果当作起点。交付原创游戏时，按用户要求实际替换场景、车身比例、赛道节奏和交互。模板采用自动前进、三车道、定长跳跃和漂移补氮。若需求是自由驾驶或圈赛，先替换运动模型和进度计算。已有项目直接沿用其框架。

## 按需查阅

| 工作 | 参考和可复用文件 |
| --- | --- |
| 循环、赛道布局、漂移、跳跃和氮气 | [规则与路书](references/race.md) · [独立模拟](assets/starter/race.mjs) · [参数和输入](assets/starter/track.json) |
| 车辆建模、湿地光照、性能与移动画面 | [场景与车辆](references/render.md) · [可运行场景](assets/starter/main.mjs) |
| 引擎、配乐、电影镜头与导出 | [音画制作](references/film.md) · [程序音频](assets/starter/audio.mjs) |
| 修改《遗迹狂飙》原工程 | [Ruin Rush 贡献指南](references/ruin-rush.md) |
| 需要示例提示词 | [中英文示例](references/prompts.md) |

## 验收

对玩法改动，用真实输入跑完目标路线，重试一次错误输入并核对处罚、恢复与结算。对画面改动，检查起点、最急弯和落点的实际帧，尤其是横竖屏下提示是否遮挡路线。声音从用户手势启动后实听，视频查时长、音轨、切点与完整解码。交付可运行位置、操作和已跑过的检查，标明实机与模拟的区别。
