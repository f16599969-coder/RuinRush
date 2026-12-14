# Afterdark · 逆火

《遗迹狂飙》的游戏循环曲和预告片混音共用一组 144 BPM 的吉他乐句。直接玩游戏可使用仓库里的 [Afterdark.mp3](../assets/Afterdark.mp3)。只有需要改编配乐、导出分轨或重做预告片声音时才需要安装音频工具。

## 重建

使用 64 位 Python 3.12 和带 `loudnorm`、`libmp3lame` 的 FFmpeg。把 `ffmpeg` 与 `ffprobe` 加入 `PATH`，或分别用环境变量 `FFMPEG`、`FFPROBE` 指定可执行文件的完整路径。[requirements.txt](requirements.txt) 固定了 NumPy、SciPy、SoundFile、pyloudnorm 和 pedalboard 的版本。安装依赖后可离线生成。

在仓库根目录执行下面一组命令。重建会生成约 330 MB 的音频，覆盖现有的分轨、母带和 `assets/Afterdark.mp3`。请先保存自己修改过的音频。

**Windows · PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r darkscore/requirements.txt
.\.venv\Scripts\python.exe darkscore/build.py
```

**macOS / Linux**

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r darkscore/requirements.txt
.venv/bin/python darkscore/build.py
```

如果已经激活 Python 3.12 虚拟环境，直接运行 `python -m pip install -r darkscore/requirements.txt` 和 `python darkscore/build.py` 即可。

| 输出路径（相对仓库根目录） | 内容 | 格式 |
| --- | --- | --- |
| `darkscore/output/Afterdark.wav` | 游戏循环，128 拍，约 53.33 秒 | 48 kHz 立体声，24 位 PCM，2,560,000 帧 |
| `darkscore/output/Trailer-Master.wav` | 预告片完整混音，72 拍，30 秒 | 48 kHz 立体声，24 位 PCM，1,440,000 帧 |
| `assets/Afterdark.mp3` | 游戏加载的配乐 | 48 kHz 立体声，160 kb/s |

脚本先测量响度，再按测量结果做归一化。它会核对编码格式、采样率、声道数和 WAV 帧数，再解码检查响度与真峰值。游戏和预告片的目标响度分别为 −14.5 LUFS、−14 LUFS。真峰值超过 −1 dBTP 时构建会失败。游戏 MP3 通过检查后才替换现有文件。参考构建使用 Windows、Python 3.12.10、FFmpeg 9.1。系统或编码器版本不同可能导致文件哈希变化。

## 修改声音

- [arrange.py](arrange.py) 设定段落、和声与节奏。[guitar.py](guitar.py) 根据单音采样生成双轨节奏吉他、主音和音箱效果。
- [drums/engine_room.py](drums/engine_room.py) 合成鼓组，[synth.py](synth.py) 生成低音、脉冲和铜管声部。[mix.py](mix.py) 控制增益、侧链、混响和限幅。
- [overture.py](../trailer/audio/overture.py) 生成预告片的 `V8.wav`、`road.wav`、`punctuation.wav` 和 `freefall.wav`。它保留了早期编曲中共用随机数的调用顺序，确保噪声和撞击声与原版一致。预告片在 22.5 秒腾空，25 秒落地。母带已包含四条音效，直接对齐画面第 0 帧即可。
- 可编辑的 32 位浮点 WAV 保存在 `darkscore/stems/`、`darkscore/drums/` 和 `trailer/audio/`。`play-` 代表游戏，`spot-` 代表预告片。游戏内的实时音效由 [src/sound.js](../src/sound.js) 控制。

## 采样来源

吉他使用 [FreePats Electric Guitar FSBS (clean), bridge small](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html) 的 2026-08-07 版，包含 13 个 FLAC 单音、原版 SFZ 映射、[音色说明](guitar/fsbs/README.txt) 和 [CC0 1.0 全文](guitar/fsbs/LICENSE.txt)。构建直接读取 FLAC。预告片音效使用单独安装的 pedalboard 提供的混响。

## English

The game ships with its soundtrack. To rebuild the loop and 30-second trailer mix, install 64-bit Python 3.12 and FFmpeg with `loudnorm` and `libmp3lame`. Put both `ffmpeg` and `ffprobe` on `PATH` or set `FFMPEG` and `FFPROBE` to their executable paths. Run the commands above from the repository root.

The build overwrites the generated stems, the two 48 kHz stereo WAV masters in `darkscore/output/`, and the game track at `assets/Afterdark.mp3`. The trailer master includes all four effects. The [FreePats guitar bank](guitar/fsbs/README.txt) includes the original [CC0 dedication](guitar/fsbs/LICENSE.txt). The reference build used Python 3.12.10 and FFmpeg 9.1 on Windows. Different systems or encoders may produce different file hashes.
