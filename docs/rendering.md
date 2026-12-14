# 雨后的赛道 · Rendering notes

[首页](../README.md) · [English](../README.en.md)

![峡谷中的迎面镜头](images/canyon.jpg)

## 车身如何映出沿途的树

打开 [模型](../model/R63.blend)，从后侧看轮拱和车顶。金属橙漆的变化来自曲面法线、环境和镜头位置。树影随里程移动，要同时检查直道、转弯和跨桥三处。

[采集程序](../tools/probes.mjs)在常规路线采样 89 次，另为高空路线采样 11 次。文件名中的数字是里程，后缀 h 指向高空路线。[车身反射](../src/reflection.js)在相邻采样间混合，避免镜面突然跳变。修改树冠或巨像后，从仓库根目录运行 `npm run probes` 重新拍摄并构建。这会更新仓库中的 WebP，需要 Chromium 和 WebGL 2。

## 石板和水幕

[湿路着色器](../src/wet.js)使用颜色、法线、ARM 和高度图，让路面保留漫反射纹理。观察镜面时先看远方天空的亮度，再看近处车尾和水膜。手机侧重点是让路线和跳跃提示始终清楚。帧率连续低于目标时，[主循环](../src/main.js)分步降低渲染比例，赛道仍使用同一套判断。

## 修改车身

| 侧视 | 车顶 |
| --- | --- |
| ![侧面](../model/car-side.jpg) | ![顶部](../model/car-top.jpg) |

可直接在 Blender 内编辑并导出 `assets/R63.glb`，或用下面的生成器重建。**参数脚本会覆盖同名 .blend 和 GLB**，手工改造后的模型请另存。验证环境为 Blender 5.3.1。可用 `R63_FONT` 设置本机字形文件。字样转换为几何，未打包系统字体。

```sh
blender --background --factory-startup --python-exit-code 1 --python model/build.py
npm run car
npm run build
```

保留 Chassis、FL、FR、RL、RR 和对应 Spin 节点。[压缩脚本](../tools/pack-car.mjs)会合并同材质的静态网格，保留动画轴。用 `node model/studio.mjs` 查看原始 GLB，再用 `node tools/orbit.mjs` 检查游戏中压缩后的车。后者需要先构建网页。

## English

The body blends 89 normal-route and 11 high-route reflection captures. Run `npm run probes` after changing the environment. This regenerates the maps and rebuilds the page. The road uses a separate wet-surface shader. If you edit the car by hand, preserve the wheel pivots, export to `assets/R63.glb`, then run the two npm commands above. The optional Blender generator overwrites both the editable model and the exported GLB. Set `R63_FONT` to choose a local font for geometric decals.
