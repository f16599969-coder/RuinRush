# 重做《遗迹狂飙》30 秒预告片

预告片从游戏源码重放一局 1,200 米挑战，用 38 个镜头剪成 30 秒。画面从第 0 帧一直渲染到第 1,799 帧，片尾保留赛车、成绩和挑战邀请。全程使用本地模型、贴图和反射探针，无需旧版视频、线上游戏或二维码。

## 快速开始

在仓库根目录运行命令。准备 Node.js 22 或更高版本、支持 WebGL 2 的 Chromium、Chrome 或 Edge，以及带 `libx264`、`aac`、`lavfi`、`ebur128` 的 FFmpeg 和配套的 FFprobe。请安装中文字体，以免片尾出现方框。可用微软雅黑、苹方或 Noto Sans CJK SC。

1. 运行 `npm ci` 安装依赖。如果本机没有可用浏览器，运行 `npx playwright-core install chromium`。
2. 按[原声重建说明](../darkscore/README.md)生成 `darkscore/output/Trailer-Master.wav`。已有这份母带时可直接放到该路径。它包含音乐、引擎、路噪、冲击和风声，长 30 秒，48 kHz 双声道。
3. 运行 `npm run trailer`。两条底层命令也可以分开执行，方便单独调整配乐。

```sh
node trailer/shoot.mjs movie
node trailer/finish.mjs
```

第一步从 2560 × 1440 画面缩采样，得到无声的 `trailer/work/picture.mp4`。第二步合成音频，输出到 `trailer/output/`。如需换用其他混音，可直接执行 `node trailer/finish.mjs "./my-mix.wav"`。相对路径从当前工作目录算起。重复运行会覆盖同名生成文件。

| 文件 | 内容 |
| --- | --- |
| `RuinRush-Afterdark.mp4` | 1920 × 1080，60 fps，1,800 帧，AAC 256 kb/s |
| `RuinRush-Afterdark-WeChat.mp4` | 1280 × 720，30 fps，900 帧，AAC 160 kb/s |
| `cover.jpg` | 28.5 秒处的片尾画面 |
| `QC.json` | 时长、帧数、编码格式、响度、真峰值及完整解码结果 |

两版成片都用 H.264、BT.709 和 48 kHz 立体声。脚本会完整解码成片，检查时长、帧数和音轨。如果 AAC 编码后真峰值高于 −1 dBTP，脚本会降低音量并重试。显卡、浏览器、系统字体及编码器版本都会影响画面或文件大小。

## 先看镜头

下列命令可以在准备母带前运行。前两种只需要 Node 依赖和浏览器。

| 命令 | 结果 |
| --- | --- |
| `node trailer/shoot.mjs boards` | 每个镜头抽一帧，写入 `trailer/stills/` |
| `node trailer/shoot.mjs frames 12 600 1372 1710` | 以 60 fps 时间线指定帧号，范围为 0 到 1,799 |
| `node trailer/shoot.mjs preview` | 30 秒无声预览，720p、30 fps，写入 `trailer/work/preview.mp4` |

单帧预览会先回放附近几帧，让反射和粒子效果进入状态。判断连续运动效果时请看整段视频。

## 环境与排错

- 浏览器由 [tools/browser.mjs](../tools/browser.mjs) 查找，也可用 `CHROME` 指向可执行文件。FFmpeg 和 FFprobe 默认从 `PATH` 查找，可分别用 `FFMPEG` 和 `FFPROBE` 指定完整路径。
- 画面编码前会试编码一帧。默认优先使用 NVIDIA 的 `h264_nvenc`，不可用时回退到 `libx264`。用环境变量 `TRAILER_ENCODER=libx264` 可强制 CPU 编码。移动版始终使用 `libx264`。WebGL 2 仍是绘制游戏场景的必要条件。
- 如果提示 `Update the trailer hook`，检查 [build-stage.mjs](../trailer/build-stage.mjs) 中的匹配文本是否和 `src/view.js`、`src/wet.js` 同步。拍摄时的摄影机、阴影与反射参数只应用到临时构建。

## 修改节奏与画面

[stage.js](../trailer/stage.js) 使用[驾驶脚本](../tools/drive.mjs)按每秒 120 次模拟输入，验证零碰撞完赛、得分 22,600，再按赛道距离取样。[cuts.js](../trailer/cuts.js) 以 144 BPM 编排镜头，每拍 25 帧。第 1,350 帧腾空，第 1,500 帧落地，第 1,600 帧进入片尾。

在 [camera.js](../trailer/camera.js) 调整运镜，在 [finish-look.js](../trailer/finish-look.js) 调整多次采样、运动模糊和调色。[graphics.js](../trailer/graphics.js) 绘制字幕与仪表，[challenge.js](../trailer/challenge.js) 绘制片尾挑战。修改驾驶逻辑后，请核对终端的 `finishTime` 与片尾成绩。

## English quick start

Use Node.js 22+, a WebGL 2 Chromium browser, Chinese fonts, and FFmpeg with FFprobe, libx264, AAC, lavfi and ebur128. Run `npm ci` at the repository root. If needed, install Chromium with `npx playwright-core install chromium`. [Build the soundtrack](../darkscore/README.md) or supply a 30-second, 48 kHz stereo WAV at `darkscore/output/Trailer-Master.wav`.

Run `npm run trailer` for 1080p60 and 720p30 MP4s, a cover and decode checks in `trailer/output/`. To preview without audio, use `node trailer/shoot.mjs preview`. To remix a completed render, use `node trailer/finish.mjs "./my-mix.wav"`. Set `CHROME`, `FFMPEG` and `FFPROBE` to override executable paths. The video pass tries NVENC first and falls back to libx264.
