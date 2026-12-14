"""Ruin Rush. 48 kHz, 144 BPM, deterministic. No samples or VSTs."""

from pathlib import Path

import numpy as np
import pyloudnorm as loud
import scipy.signal as sig
import soundfile as sf

HERE = Path(__file__).resolve().parent
SR = 48000
B = 20000
PI2 = np.pi * 2
rng = np.random.default_rng(1963)
sin = np.sin
exp = np.exp


def tbase(sec):
    return np.arange(round(SR * sec), dtype=float) / SR


def f(x, hz, kind="bandpass", order=2):
    return sig.sosfilt(sig.butter(order, hz, btype=kind, fs=SR, output="sos"), x)


def rms(x):
    return np.mean(x * x) ** 0.5 + 1e-9


def pk(x):
    return x / (np.max(np.abs(x)) + 1e-9)


def noise(t, lo, hi):
    x = f(rng.normal(size=len(t)), [lo, hi])
    return x / rms(x)


def env(t, a, d):
    return -np.expm1(-t / a) * exp(-t / d)


def wave(t, hz, sweep=0, d=0.016, p=0):
    return sin(PI2 * (hz * t + sweep * d * (1 - exp(-t / d))) + p)


def sat(x, drive):
    return np.tanh(x * drive)


def strike(t, s=1):
    return 0.27 * noise(t, 370 * s, 1260 * s) * env(t, 0.00005, 0.0041) + 0.27 * noise(
        t, 1620 * s, 5670 * s
    ) * env(t, 0.00007, 0.0028)


def shell(t, hz, sweep, dc):
    body = wave(t, hz, sweep, 0.029) * env(t, 0.00029, dc)
    modes = [
        (1.526, 0.34, 0.72),
        (1.715, 0.08, 0.95),
        (2.037, 0.19, 0.58),
        (2.318, 0.16, 0.38),
        (2.696, 0.12, 0.41),
        (2.996, 0.07, 0.33),
        (3.54, 0.065, 0.29),
        (4.26, 0.062, 0.22),
        (5.12, 0.052, 0.17),
        (6.2, 0.053, 0.125),
        (8.39, 0.044, 0.118),
    ]
    for r, v, dec in modes:
        body += (
            wave(
                t,
                hz * r * rng.uniform(0.986, 1.014),
                sweep * rng.uniform(0.9, 1.5),
                0.014,
                rng.uniform(-0.6, 0.6),
            )
            * v
            * env(t, 0.00038, dc * dec)
        )
    return body


def drum(t, y, drive):
    return pk(f(sat(y, drive), 31, "highpass") * np.minimum(1.0, (t[-1] - t) * 125))


def kick():
    t = tbase(0.46)
    tune = rng.uniform(0.996, 1.004)
    phase = PI2 * (
        54.3 * t * tune
        + 0.86 * (1 - exp(-t / 0.024))
        + 0.28 * (1 - exp(-t / 0.0052))
        + 0.12 * (1 - exp(-t / 0.0009))
    )
    x = sin(phase) * env(t, 0.00024, 0.087)
    x += 0.32 * sin(2 * phase + 0.23) * env(t, 0.0003, 0.057) + 0.137 * sin(3 * phase - 0.7) * env(
        t, 0.00037, 0.029
    )
    x += 0.18 * wave(t, 105, 126, 0.013) * env(t, 0.00013, 0.037)
    x += noise(t, 116, 540) * env(t, 0.00015, 0.019) * 0.096
    click = 0.255 * noise(t, 1950, 3900) * env(t, 0.00009, 0.014) + strike(t) * 0.84
    click += 0.135 * wave(t, 905, 1743, 0.002) * env(t, 0.0001, 0.005)
    y = sat(x * 1.95, 1.0) + 0.915 * sat(click, 2.85)
    y += 0.133 * noise(t, 3250, 6650) * env(t, 0.00011, 0.013)
    return drum(t, y, 0.95)


def snare():
    t = tbase(0.89)
    hz = rng.uniform(180, 186)
    skin = shell(t, hz, 40, 0.109) + 0.26 * wave(t, 222, 20, 0.013, 0.9) * env(t, 0.002, 0.089)
    skin += 0.135 * wave(t, hz * 4.44, 42, 0.031) * env(t, 0.0006, 0.148)
    wires = 0.46 * noise(t, 1570, 9240) + 0.22 * noise(t, 900, 3220) + 0.19 * noise(t, 440, 1260)
    wires *= env(t, 0.0019, 0.105) * (
        0.77 + 0.18 * sin(PI2 * hz * t) + 0.12 * sin(PI2 * hz * 1.56 * t)
    )
    for delay in [0.0021, 0.0041, 0.0084, 0.0118, 0.0167, 0.0245]:
        v = np.maximum(0, t - delay * rng.uniform(0.92, 1.08))
        wires += noise(t, 690, 4212) * env(v, 0.00023, 0.0077) * 0.237
    skin += 0.35 * noise(t, 130, 718) * env(t, 0.0004, 0.061)
    return drum(t, 0.833 * sat(skin, 1.69) + 0.712 * sat(wires, 2.03) + strike(t, 0.87) * 1.2, 1.31)


def tom(hz, dec):
    t = tbase(1.8)
    skin = shell(t, hz * rng.uniform(0.98, 1.02), hz * 0.34, dec)
    skin += 0.163 * wave(t, 2.15 * hz, 42, 0.026) * env(t, 0.002, 0.07)
    x = skin + 0.143 * noise(t, 95, 604) * env(t, 0.0004, 0.111)
    x += 0.135 * noise(t, 1131, 5139) * env(t, 0.00028, 0.045)
    x += 0.082 * noise(t, 200, 1420) * env(t, 0.00035, 0.14) + 0.87 * strike(t, 0.75)
    return drum(t, x, 1.45)


def gran():
    t = tbase(2.38)
    x = 0.86 * shell(t, 41, 54, 0.31) + 0.35 * shell(t, 82, 50, 0.162)
    x += noise(t, 35, 153) * env(t, 0.005, 0.278) * 0.39
    x += noise(t, 201, 1240) * env(t, 0.001, 0.136) * 0.158
    x += 0.62 * strike(t, 0.71)
    return drum(t, x, 1.63)


def steel():
    t = tbase(0.71)
    x = np.zeros_like(t)
    for freq in [308, 559, 665, 924, 1023, 1191, 1442, 2014, 2301, 2920, 3990, 4924, 5700]:
        x += (
            wave(t, freq * rng.uniform(0.98, 1.02), freq * 0.024, 0.006, p=rng.uniform(-1, 3))
            * env(t, 0.00016, rng.uniform(0.041, 0.103))
            * 0.152
        )
    x += 0.41 * noise(t, 990, 4400) * env(t, 0.00062, 0.053)
    return drum(t, x + strike(t), 1.7)


def alloy(kind):
    sec, dec, lo, top, spread = {
        "hat": (0.192, 0.029, 4300, 13440, 78),
        "open": (0.79, 0.115, 3910, 11240, 71),
        "crash": (3.67, 0.612, 980, 11100, 54),
        "ride": (1.37, 0.244, 1750, 9600, 29),
        "china": (1.58, 0.245, 1270, 8030, 37),
    }[kind]
    t = tbase(sec)
    modes = np.zeros(len(t) // 2 + 1)
    freq = np.fft.rfftfreq(len(t), 1 / SR)
    centers = rng.choice(np.arange(int(lo * 0.81), int(top * 1.19)), size=165, replace=False)
    for center in centers:
        bw = rng.uniform(0.3, 1.7) * spread
        a = max(0, int((center - 4 * bw) * sec))
        b = int((center + 4 * bw) * sec)
        modes[a:b] += exp(-0.5 * ((freq[a:b] - center) / bw) ** 2) * rng.uniform(0.17, 1.16)
    y = np.fft.irfft(np.sqrt(modes + 0.038) * np.exp(1j * rng.uniform(0, PI2, len(freq))), len(t))
    y = f(y, [lo, top])
    y /= rms(y)
    if kind in ("crash", "china"):
        y += noise(t, 430, 2120) * 0.39
        y *= 1 + 0.1 * sin(PI2 * (7 * t - 1.9 * t * t)) + 0.093 * sin(PI2 * 12.1 * t)
    y *= env(t, 0.00028 if kind == "hat" else 0.002, dec)
    y += 0.48 * noise(t, 4900, 14900) * env(t, 0.0012, dec * 0.47) + 0.66 * strike(t, 1.7)
    if kind == "ride":
        for freq in (2487, 3231, 3955, 6104, 7232):
            y += wave(t, freq, 135, 0.003) * env(t, 0.0003, 0.052) * 0.52
    return pk(sat(y, 0.522) * np.minimum(1, (t[-1] - t) * 100))


kit = {}
for name, cb, count in [
    ("k", kick, 5),
    ("s", snare, 6),
    ("boom", gran, 3),
    ("steel", steel, 3),
    ("ta", lambda: tom(152, 0.135), 3),
    ("tb", lambda: tom(125, 0.177), 3),
    ("tc", lambda: tom(94, 0.195), 4),
    ("td", lambda: tom(72, 0.217), 4),
]:
    kit[name] = [cb() for _ in range(count)]
for name in ["hat", "open", "crash", "ride", "china"]:
    kit[name] = [alloy(name) for _ in range(5 if name == "hat" else 3)]


# Stereo live space, with short room reflections in front of a dark hall.
def chamber(delay, rt, lr):
    t = tbase(rt * 1.27)
    env0 = 10 ** (-3 * t / rt) * np.minimum(1, t / 0.042)
    impulse = env0 * (noise(t, 157, 6170) * exp(-t * 3.1) + noise(t, 138, 1640) * 0.83)
    impulse *= 0.738 / np.linalg.norm(impulse)
    for i, ms in enumerate([0, 3, 9, 15, 20, 27, 32, 38, 45, 54, 62, 76, 92]):
        idx = int(SR * 0.001 * (ms + rng.random() * 3))
        impulse[idx] += rng.choice([-1.0, 1.0]) * rng.uniform(0.22, 0.44) * exp(-ms * 0.011)
    return np.pad(f(impulse, 6420, "lowpass"), (round((delay + lr * 0.001) * SR), 0))


def render(game):
    count = 128 if game else 72
    n = B * count
    length = n + 6 * SR
    stems = {
        k: np.zeros((2, length), dtype=np.float32)
        for k in ["kick", "snare", "shells", "plates", "steel"]
    }
    groups = {
        "k": "kick",
        "s": "snare",
        "steel": "steel",
        "hat": "plates",
        "open": "plates",
        "ride": "plates",
        "china": "plates",
        "crash": "plates",
    }
    levels = {
        "k": 1.22,
        "s": 0.922,
        "boom": 0.73,
        "ta": 0.66,
        "tb": 0.69,
        "tc": 0.7,
        "td": 0.68,
        "steel": 0.395,
        "hat": 0.239,
        "ride": 0.292,
        "crash": 0.351,
        "open": 0.258,
        "china": 0.359,
    }
    pos = {
        "k": 0,
        "s": -0.031,
        "boom": 0,
        "ta": -0.456,
        "tb": -0.185,
        "tc": 0.224,
        "td": 0.438,
        "steel": 0.45,
        "hat": -0.339,
        "open": -0.307,
        "ride": 0.39,
        "crash": -0.52,
        "china": 0.59,
    }

    def hit(name, beat, vol=1.0, pan=None, off=None, reverse=False):
        level = vol * levels[name]
        x = kit[name][rng.integers(len(kit[name]))]
        if name not in ("k", "s", "boom"):
            level *= rng.uniform(0.91, 1.045)
        pan = pos[name] if pan is None else pan
        left = (1.0 - pan) ** 0.5
        right = (1.0 + pan) ** 0.5
        offset = 0 if beat % 4 == 0 or name == "k" else rng.normal(0, 0.0017)
        if name == "s":
            offset += 0.0033
        if off is not None:
            offset = off
        i = max(0, int(beat * B + offset * SR))
        if reverse:
            x = x[:i][::-1]
            i -= len(x)
        group = stems[groups.get(name, "shells")]
        group[0, i : i + len(x)] += x * left * level
        group[1, i : i + len(x)] += x * right * level

    def monumental(a, gain=1):
        hit("boom", a, 0.86 * gain)
        hit("tc", a, 0.89 * gain, -0.39, 0.012)
        hit("td", a, 0.71 * gain, 0.46, 0.026)
        hit("steel", a, 0.62 * gain, 0.28, 0.009)
        hit("crash", a, gain, -0.475)
        hit("china", a, 0.81 * gain, 0.6, 0.026)

    def fill(a, length, intensity):
        seq = [
            "s",
            "ta",
            "ta",
            "tb",
            "s",
            "tc",
            "td",
            "tc",
            "s",
            "td",
            "s",
            "s",
            "tc",
            "tc",
            "td",
            "td",
        ]
        total = int(length * 4)
        start = int(rng.integers(3))
        for i in range(total):
            d = seq[(i + start) % len(seq)] if i < total - 1 else "td"
            v = (0.86 if not i % 2 else 0.61) + 0.08 * (not i % 4) + 0.12 * i / total
            hit(d, a + i * 0.25, v * intensity)

    def double(name, a, vl=1):
        hit(name, a, vl)
        hit(name, a + 0.25, 0.762 * vl)

    def half(a, i):
        if i % 2 == 0:
            pattern = [0, 0.75, 1.5, 2.5, 3.0, 3.5]
        else:
            pattern = [0, 0.5, 0.75, 1.5, 2.75, 3.5]
        if i % 4 == 3:
            pattern = [0, 0.5, 1.5, 1.75, 2.75, 3.0]
        for t in pattern:
            hit("k", a + t, 1.06 if t == 0 else 0.81 + 0.12 * (t % 0.5 == 0))
        hit("s", a + 2, 1.08)
        hit("steel", a + 2, 0.69, 0.23, 0.016)
        hit("tb", a + 2, 0.55, -0.155, 0.012)
        if i % 4 == 1:
            hit("s", a + 1.75, 0.27)
        if i % 4 == 2:
            hit("s", a + 3.25, 0.31)
        if i % 4 == 3:
            fill(a + 3, 1, 0.97)
        else:
            if i % 2:
                double("tc", a + 3, 0.52)
            hit("td", a + 1.5, 0.545)
            hit("ta", a + 0.75, 0.416)
        for j in range(8):
            if j == 0 and i % 2 == 0:
                continue
            if j % 4 == 3:
                hit("open", a + j / 2, 0.75)
            elif j % 2 == 0:
                hit("hat", a + j / 2, 1.09)
            else:
                hit("hat", a + j / 2, 0.67)
            if j % 4 == 1:
                hit("hat", a + j / 2 + 0.25, 0.55)
        if i % 2 == 0:
            hit("crash", a, 0.92, -0.41)
        if i % 4 == 1:
            hit("china", a + 1.5, 0.67)

    def speed(a, i, h):
        A = [0, 0.75, 1, 1.5, 2.5, 3, 3.5]
        B2 = [0, 0.5, 0.75, 1.5, 2, 2.75, 3.5]
        ks = B2.copy() if i % 2 else A.copy()
        if h:
            ks += [0.25, 1.75, 2.25, 3.75] if not i % 2 else [0.25, 1.75, 2.5, 3.25]
        if i % 4 == 3:
            ks = [0, 0.25, 0.75, 1.5, 1.75, 2, 2.25, 2.75, 3.5]
        for t in ks:
            hit("k", a + t, 1.06 if t == 0 else (0.95 if t % 1 == 0 else 0.81 if t % 0.5 else 0.89))
        for j in range(2):
            if i % 4 == 3 and j == 1:
                continue
            hit("s", a + 1 + 2 * j, 0.98 + 0.06 * j)
            if j or h:
                hit("steel", a + 1 + 2 * j, 0.482, -0.32, 0.017)
        if i % 4 == 3:
            fill(a + 2.5, 1.5, 1.01)
        else:
            if h:
                hit("s", a + 2.75, 0.37)
            if i % 2:
                hit("tc", a + 2.5, 0.53)
            if not i % 2:
                hit("td", a + 3.5, 0.59)
        for j in range(8):
            if not j and i % 2 == 0:
                continue
            if h:
                if j % 2 == 0:
                    hit("ride", a + j * 0.5, 0.794)
                else:
                    hit("open", a + j * 0.5, 0.66, 0.27)
            else:
                hit("open" if j % 2 == 0 else "hat", a + j * 0.5, 0.91 if j % 2 == 0 else 0.74)
        if i % 2 == 0:
            hit("crash", a, 0.95, -0.47)
        elif i % 4 == 3:
            hit("china", a, 0.795, 0.52)
        if i % 4 == 2:
            hit("china", a + 1.5, 0.828)

    def run(start, bars, mode):
        for i in range(bars):
            a = start + 4 * i
            if i % 4 == 0:
                monumental(a, 0.89)
            if mode == "half":
                half(a, i)
            else:
                speed(a, i, mode == "hot")
            if i % 4 == 3:
                hit("crash", a + 4, 0.628, 0.51, 0, True)

    def climb(a):
        for j in range(16):
            if j % 4 == 0 or j % 8 == 3:
                hit("k", a + 0.5 * j, 0.86 + 0.01 * j)
                hit("td", a + 0.5 * j, 0.71)
                hit("steel", a + 0.5 * j, 0.66)
            if j % 4 == 2 or j > 10:
                hit("s", a + 0.5 * j, 0.62 + 0.018 * j)
            if j > 5:
                hit("tb", a + 0.5 * j + 0.25, 0.47 + 0.012 * j)
            hit("ride", a + 0.5 * j, 0.409 + j * 0.02)
        hit("crash", a + 8, 0.91, -0.6, 0, True)

    monumental(0, 1.11)
    hit("k", 0, 1.06)
    if game:
        for a in [0, 4]:
            for b0 in [0.75, 1.5, 2.75, 3, 3.5]:
                hit("k", a + b0, 0.95)
                hit("td", a + b0, 0.59)
            hit("s", a + 2, 1.07)
            hit("china", a + 2, 0.81)
            for i in range(7):
                hit("open", a + 0.5 * (i + 1), 0.68)
        fill(6.5, 1.5, 0.84)
        hit("crash", 8, 0.86, 0.53, 0, True)
        run(8, 6, "half")
        run(32, 4, "speed")
        monumental(48, 1)
        for j in [0, 2, 3.5, 4, 6, 7.5]:
            hit("k", 48 + j, 0.93)
            hit("td", 48 + j, 0.74)
            if j in (2, 6):
                hit("s", 48 + j, 1.0)
            else:
                hit("ta", 48 + j + 0.5, 0.55)
        climb(56)
        run(64, 4, "speed")
        run(80, 5, "hot")
        run(100, 3, "hot")
        run(112, 4, "half")
    else:
        hit("tb", 2, 0.73)
        hit("td", 2, 1.0)
        hit("steel", 2, 0.577)
        hit("tc", 3, 0.76)
        hit("ta", 3.5, 0.61)
        monumental(4, 0.82)
        for b in [4, 4.75, 5.5, 6.25, 6.5]:
            hit("k", b, 1 if b == 4 else 0.88)
            hit("td", b, 0.72)
        hit("s", 6, 1.06)
        hit("s", 6.5, 0.8)
        hit("crash", 6.88, 0.71, -0.65, 0, True)
        run(8, 4, "half")
        run(24, 4, "speed")
        run(40, 2, "hot")
        monumental(48, 1.06)
        for b in [48, 48.5, 49.5, 49.75, 50, 50.75, 51, 51.5, 52, 52.25, 52.75, 53, 53.5]:
            hit("k", b, 0.93)
        for j in range(12):
            hit("td" if not j % 2 else "tc", 48 + j * 0.5, 0.56 + j * 0.033)
            if j > 2:
                hit("s", 48 + j * 0.5, 0.48 + 0.036 * j)
            if 6 < j < 11:
                hit("tb" if j == 7 else "s", 48 + j * 0.5 + 0.25, 0.525 + 0.025 * j)
        hit("crash", 53.65, 1, -0.38, 0, True)
        monumental(60, 1.24)
        for b in [60, 60.75, 61, 61.5, 62, 62.5, 63.5]:
            hit("k", b, 1.0)
        for b in [61, 63]:
            hit("s", b, 1.01)
        for b in [61, 62, 62.5, 63]:
            hit("china", b, 0.77, -0.36)
        fill(63, 1, 0.84)
        monumental(64, 1.26)
        hit("k", 64, 1.08)
        monumental(64.75, 1.06)
        hit("k", 64.75, 1.1)
        hit("s", 64.75, 1.04)

    K, S, T, P, M = (stems[name] for name in ["kick", "snare", "shells", "plates", "steel"])
    src = K * 0.24 + S * 0.82 + T * 0.85 + P * 0.65 + M * 0.89
    room = np.zeros_like(src)
    for j in range(2):
        for delay, rt, gain in [(0.008, 0.77, 0.48), (0.041, 2.36, 0.378)]:
            impulse = chamber(delay, rt, j * 1.35)
            impulse = f(impulse, 143, "highpass")
            wet = sig.fftconvolve(src[j] * 0.73 + src[1 - j] * 0.27, impulse, mode="full")[:length]
            room[j] += sat(wet, 1.2) * gain
    dry = K + S + T * 0.91 + P + M
    # Short, slightly overdriven parallel room brings out snare and tom sustain.
    main = sat((dry + room) * 0.924, 1.07) + 0.164 * sat(
        f(S + T * 0.87 + K * 0.38 + room * 0.62, [85, 5000]), 2.8
    )
    main = f(main, 27, "highpass")
    if game:
        x = main[:, :n].copy()
        x[:, : length - n] += main[:, n:]
    else:
        x = main[:, :n].copy()
        for stop, next0 in [(7, 8), (53.72, 60)]:
            i = int(stop * B)
            v = int((0.32 if stop > 8 else 0.42) * B)
            x[:, i - v : i] *= np.cos(np.linspace(0, np.pi / 2, v)) ** 2
            x[:, i : next0 * B] = 0
        x[:, -int(1.1 * SR) :] *= np.cos(np.linspace(0, np.pi / 2, int(1.1 * SR))) ** 2
    x *= 0.671 / np.max(abs(x))
    output = "game_drums.wav" if game else "trailer_drums.wav"
    sf.write(str(HERE / output), x.T.astype(np.float32), SR, subtype="FLOAT")
    meter = loud.Meter(SR)
    print(
        output,
        x.shape,
        "LUFS",
        round(meter.integrated_loudness(x.T), 2),
        "RMS",
        round(20 * np.log10(rms(x)), 2),
        "crest",
        round(20 * np.log10(np.max(abs(x)) / rms(x)), 2),
        flush=True,
    )
    print(
        "Bar energy: ",
        np.round(
            20 * np.log10(np.mean(x.reshape(2, -1, 4 * B) ** 2, axis=(0, 2)) ** 0.5 + 1e-8)
        ).astype(int),
    )
    if not game:
        assert np.max(abs(x[:, 54 * B : 60 * B])) == 0
    else:
        print("Wrap abs delta", max(abs(x[:, 0] - x[:, -1])))


if __name__ == "__main__":
    render(False)
    render(True)
