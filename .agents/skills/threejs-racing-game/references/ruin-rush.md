# 修改 Ruin Rush《遗迹狂飙》

仅在目标仓库存在 `src/race.js`、`tools/drive.mjs` 和相应 npm 脚本时采用本页。以下为开源版基线。以当前源码、测试和用户指定改动为准。独立模板的氮气规则和数据格式另见 [路书](race.md)。

## 运行与检查

在仓库根目录按锁文件安装依赖，全新检出可用 `npm ci`。执行 `npm run build` 生成离线页，再用 `npm start` 启动。改源码后重新构建。运行 `npm test` 检查规则和浏览器行为。快速验证可用 `npm run test:physics`，断桥单测用 `npm run test:bridge`。查看 `tools/browser.mjs` 确认 Chromium 或 Edge 的发现方式。

- `src/race.js` 维护里程、分支、碰撞和计分。`src/main.js` 负责动画、质量和调试入口。`#qa` 手动推进，`#test` 实时运行。`src/ui.js` 与 `tools/drive.mjs` 分别是玩家输入和基于距离的自动输入。先改共享规则，再同步提示、回放和测试。
- `src/car.js` 读取压缩 GLB。保留 `Chassis`、`FL/FR/RL/RR` 和对应 `SpinFL/SpinFR/SpinRL/SpinRR`，轮半径 0.438 米。材质按名称匹配 Paint、Glass、BrakeLED 等。换车后检查 `npm run car` 及构建结果。`model/build.py` 会重写模型，已有手工编辑时先另存版本。
- `src/view.js` 控制追车、太阳和雾。`src/wet.js` 的近场反射与 `src/reflection.js` 的车漆环境图分别更新。场景或灯光大改后按仓库说明重烘探针。`src/sound.js` 用 4800 RPM 的循环与 144 BPM 音乐，配乐源工程在 `darkscore/`。

## 路线与回归

1. 共 1200 米，车道间距 3.6 米。石栏在 92、423、646、1174 米。短跳横跨 28 米，最高 2.9 米，车头车尾各留 2.65 米。完美输入在石栏前 14 米附近，判定还要满足净空。
2. 漂移中心在 266 左、341 右、726 右、814 左。提前 37 米提示，实际窗口为中心前 18 米到后 18 米之前。误差不超过 6 米为最高档，三档给断桥加 20、35、50 个百分点，上限 100。起步罐独立，持续 1.5 秒，目标速度增加 5 m/s，撞击或制动打断。漂移不能吞掉已点燃的起步罐。
3. `?practice=bridge` 从 840 米零能量开始，旧事件跳过，练习成绩单列。861 米后可预选左侧，881 米至 940 米前按左再跳跃可确认。跳跃先到时有 0.2 秒缓冲。右键取消预选，未确认默认下层。930 米是道路开始分离处，940 米才是确认截止。晚确认需补偿两条路的横向偏差。
4. 上层从 959 飞至 1047 米，速度 38.5 m/s，按独立慢动作倍率推进。横向偏移绝对值超过 2.94 米会失败，落稳加 3000 分，1100 米合流。零蓄力也可飞，蓄力使起飞前冲刺从 1.35 秒延长到 2.35 秒。
5. 原回放高线 46 米喷射、890 米左、905 米跳，得 22600 分。下线保留氮气，得 19600 分。比较路线耗时时先统一氮气策略。改分数时检查 `trailer/stage.js` 中的完赛断言与画面计分。补测单键、取消、反序输入、空槽、偏离落点和练习重开。

## 宣传片

查阅仓库 `docs/trailer.md` 和 `darkscore/README.md` 准备 FFmpeg、ffprobe、浏览器及 30 秒、48 kHz 立体声母带。`trailer/cuts.js` 定义拍点里程，`camera.js` 定义相机，`stage.js` 取样，`graphics.js` 绘制片名与成绩。先运行 `node trailer/shoot.mjs boards` 看分镜。完整渲染使用以下命令。

```sh
node trailer/shoot.mjs movie
node trailer/finish.mjs
```

第二条命令默认读取 `darkscore/output/Trailer-Master.wav`，也可附母带路径。检查 `trailer/output/` 的 MP4、封面和 `QC.json`。修改节拍或时长时同步帧范围、图形特效、母带与验证条件。
