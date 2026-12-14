# 从一段试玩到一支预告片 · Development notes

[中文首页](../README.md) · [English](../README.en.md) · [赛车开发 Skill](../.agents/skills/threejs-racing-game/SKILL.md)

![车头冲出神殿](images/dust.jpg)

## 先让玩家看清下一次操作

最初的设想是自动加速、漂移蓄能、越过断桥。打磨画面时把注意力收回到开场与前 250 米。这个小样能同时检验环车镜头、湿路、树影和三车道的可读性。给新手一罐氮气后，第一处弯道前就能体验尾焰。起步氮气和断桥蓄力从此各用一个变量。

## 从路书反推手感

[规则模块](../src/race.js)把里程作为共同坐标。短跳高度用 4 × 2.9 × t × (1 − t) 米，其中 t 是这次 28 米跳跃已经走完的比例。石栏前后各检查 2.65 米，避免车头跳过、车尾穿过。提示条和实际判定使用同一个净空函数。尝试只改最后一栏的高度，再跑物理测试，看边界是否仍然合理。

弯道正负 6 米内为完美漂移。四次弯道独立计分，连续命中增加连击。断桥改成左键加跳跃后，输入顺序也要测试。先按左会记住选择，几乎同时按下时还接受 0.2 秒内的反向顺序。940 米之后不再接受新选择。把这一边界写进 [测试](../tools/test.mjs)，可以避免设备帧率改变玩法。

## 同一场比赛，两种镜头

![断桥上空](images/flight.jpg)

[输入带](../tools/drive.mjs)只记录里程与操作。实机回放使用正常追尾镜头。宣传片沿相同的比赛轨迹按里程取样，重排镜位并在落地时恢复重拍。想改变起跳效果，先修改比赛规则再重做回放。只想换一个镜头，直接调整[摄影机](../trailer/camera.js)。

音乐源码见 [Afterdark](../darkscore/README.md)。144 BPM 对应 60 fps 下每拍 25 帧。腾空在第 54 拍，落地在第 60 拍。游戏中的声音根据飞跃状态动态收放，预告片则把声音固定在时间线上。

## Commands

Run from the repository root after `npm ci`. Node.js 22+ is recommended. Use a WebGL 2 browser for visual tests. If needed, set `CHROME` to a local executable or run `npx playwright-core install chromium`. On Windows PowerShell use `npm.cmd` if needed.

| Command | Result |
| --- | --- |
| `npm run build` | Build the playable, standalone `play/index.html`. |
| `npm start` · `npm run phone` | Serve the build on loopback or a trusted LAN. |
| `npm run test:physics` | Check timing, routes and failure cases without launching a browser. |
| `npm test` · `npm run test:bridge` | Exercise keyboard, emulated touch, both routes, practice and retry. |
| `node tools/check-viewport.mjs` | Check 12 viewports and 10 interface states. |
| `node tools/live.mjs phone` | Run a real-time simulated touch race and measure frame times and sound. |
| `node darkscore/engine/check.mjs` | Render six offline audio scenarios. Writes 48 kHz stereo signed 16-bit PCM for full, dry and practice mixes. |
| `node tools/record.mjs` · `node tools/record.mjs low` | Record both in-game routes with FFmpeg. Set `FFMPEG` if necessary. |
| `node tools/routes.mjs` | Stack the two recordings. Set `FONT` to a CJK font without spaces in its filename. |
| `npm run site` | Build a local static site in `dist/`, including the bridge shortcut. No upload. |
| `npm run trailer` | Render and mux after preparing the [score master](../docs/trailer.md). |

For a new track, start with a short playable segment. Use the same distance coordinate for input, obstacle clearance, camera positions and replay. Keep launch nitro separate from drift charge. Test a zero-charge bridge jump, an early or late jump and a missed landing. The checks above use desktop Chromium-based browsers with emulated touch, not a physical phone.
