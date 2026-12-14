<div align="center">

[简体中文](README.md)　·　[English](README.en.md)

# RUIN RUSH · 遗迹狂飙

**[Play now](https://ruin-rush-63.deed.page/)　 /　 [Practice the jump](https://ruin-rush-63.deed.page/bridge/)　 /　 [30-second trailer](docs/media/ruin-rush.mp4)　 /　 [Downloads](https://github.com/f16599969-coder/RuinRush/releases/tag/v1.0.0)**

[![Rally car 63 beneath the golden colossus](docs/images/ruin-rush.jpg)](https://ruin-rush-63.deed.page/)

**1,200 m　 ·　 8 sectors　 ·　 4 drifts　 ·　 4 hurdles　 ·　 2 ways home**

</div>

The temple floor is collapsing behind you. Take car 63 through the waterfall and into the canyon. At the broken bridge, follow the right road down or take the left ramp and put 88 metres of air under the tires.

This AI-assisted Three.js game comes with an editable [Blender car](model/R63.blend), [race simulation](src/race.js), [original music project](darkscore/README.md), and [38 trailer shots](trailer/cuts.js). The included [racing game Skill](.agents/skills/threejs-racing-game/SKILL.md) helps you build a different game from scratch.

## Decide before the 940 m mark

![Engine footage of the ramp, flight and landing](docs/images/leap.webp)

Start [bridge practice](https://ruin-rush-63.deed.page/bridge/) at 840 m. At the gold arrows, press **Left + Space**, or **swipe left then up**. An empty meter is fine. Drift charge extends the launch boost. Skip the combo for the lower road.

| Left ramp | Right road |
| :---: | :---: |
| ![Sky route](docs/images/air.jpg) | ![Valley route](docs/images/road.jpg) |
| 40.54 s · 22,600 points | 41.84 s · 19,600 points |

These [reference runs](tools/drive.mjs) also differ in their use of starting nitro. Only the upper run uses it at 46 m.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Change lanes, drift, steer in flight | ← / → or A / D | Swipe sideways |
| Jump a hurdle | Space, ↑ or W | Swipe up |
| Fire starting nitro | Shift | Tap the gauge |
| Brake | ↓ or S | Swipe down |
| Pause, mute, restart | Esc, M, R | Tap the corresponding control |

The game UI is in Simplified Chinese. Press Enter or tap **开始挑战** to start and unlock audio. See the [roadbook](docs/gameplay.md) for timing and a complete input sequence.

## Run locally

Download the [offline bundle](https://github.com/f16599969-coder/RuinRush/releases/tag/v1.0.0), unzip it and open `index.html`. To build from source, use Node.js 22+ and a WebGL 2 browser. The assets and soundtrack are included. Blender and Python are optional.

```sh
npm ci
npm run build
npm start
```

Open the [local start line](http://127.0.0.1:6367/) or [bridge practice](http://127.0.0.1:6367/?practice=bridge). For a phone on the same trusted Wi-Fi, run `npm run phone` and follow the terminal URL. On Windows, use `npm.cmd` if PowerShell blocks `npm`.

## Make your own racing game

[Download the Skill](https://github.com/f16599969-coder/RuinRush/releases/download/v1.0.0/threejs-racing-game.zip) · [Instructions](.agents/skills/threejs-racing-game/SKILL.md) · [Example prompts](.agents/skills/threejs-racing-game/references/prompts.md)

Open this repository in Codex and invoke `$threejs-racing-game`. For a separate project, unpack the Skill folder into its `.agents/skills/` directory. Try this prompt.

> Use $threejs-racing-game to build a coastal night sprint. Start with 300 metres. Make a lighthouse signal the direction of the next turn, add swipe controls, and replay both routes to verify they can be finished.

The Skill includes a playable 540 m coastal sprint and a track validator. Run them without AI from the repository root. The generator requires a new directory.

```sh
node .agents/skills/threejs-racing-game/scripts/new-game.mjs salt-bay
node .agents/skills/threejs-racing-game/scripts/check-track.mjs salt-bay/track.json
cd salt-bay
npm install
npm start
```

## Under the hood

| Rally car 63 | Wet road and reflections |
| :---: | :---: |
| ![R63 model](model/car-rr.jpg) | ![First drift](docs/images/drift266.jpg) |

| Goal | Start here |
| --- | --- |
| Follow the design from prototype to trailer | [Development notes](docs/development.md) |
| Change the car, lighting or surface | [Rendering notes](docs/rendering.md) · [Blender generator](model/build.py) |
| Edit rules and handling | [Input](src/ui.js) · [Simulation](src/race.js) · [Tests](tools/test.mjs) |
| Rebuild the engine sound and Afterdark | [Web Audio](src/sound.js) · [Score](darkscore/README.md) |
| Direct a new trailer | [Production guide](docs/trailer.md) · [Edit list](trailer/cuts.js) |
| Test, record or export a static site | [Developer commands](docs/development.md#commands) |

## License

Original code, guides and Skill use [MIT](LICENSE). Original models, audio, stills and film use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [credits and third-party terms](CREDITS.md).
