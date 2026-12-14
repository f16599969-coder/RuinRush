"""AFTERDARK / 逆火. 144 BPM, drop D. One riff, two arrangements."""

from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

ROOT = Path(__file__).resolve().parent
S = 48000
B = 60 / 144
N = 20000
PI = np.pi
TAU = PI * 2
sine = np.sin


def db(a):
    return 10 ** (a / 20)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def time(sec):
    return np.arange(round(sec * S)) / S


def phase(fr):
    return TAU * np.cumsum(fr, axis=-1) / S


def cv(x, *v):
    return np.interp(x, v[::2], v[1::2])


def hp(x, f, n=2):
    return sosfilt(butter(n, f, "highpass", output="sos", fs=S), x)


def lp(x, f, n=2):
    return sosfilt(butter(n, f, "lowpass", output="sos", fs=S), x)


def bp(x, low, high, n=2):
    return hp(lp(x, high, n), low, n)


def eq(x, f, dbs, q=1):
    a = 10 ** (dbs / 40)
    w = TAU * f / S
    al = np.sin(w) / (2 * q)
    v = -2 * np.cos(w)
    return lfilter([1 + al * a, v, 1 - al * a], [1 + al / a, v, 1 - al / a], x)


def power(x):
    return 10 * np.log10(1e-12 + np.mean(x * x))


def pan(x, p):
    return np.array([np.sqrt(1 - p) * x, np.sqrt(1 + p) * x])


def place(bus, b, x, gain=0, side=0):
    i = round(b * N)
    j = max(i, 0)
    n = min(bus.shape[-1] - j, x.shape[-1] - (j - i))
    if n <= 0:
        return
    if x.ndim == 1 and bus.ndim == 2:
        x = pan(x, side)
    bus[..., j : j + n] += x[..., j - i : j - i + n] * db(gain)


def write(n, x):
    sf.write(ROOT / "stems" / (n + ".wav"), x.T, S, subtype="FLOAT")


def read(n):
    x, s = sf.read(ROOT / n, always_2d=True, dtype="float32")
    assert s == S
    return x.T


def delay(x, sec):
    n = round(sec * S)
    return np.pad(x, [(0, 0)] * (x.ndim - 1) + [(n, 0)])[..., : x.shape[-1]]


def hall(x, rt=2.4, seed=830, predelay=0.037):
    # Decorrelated diffuse returns with separate early wall arrivals, bass traps,
    # shortening HF decay and stereo cross-feed. No reverb in the subwoofer band.
    rng = np.random.default_rng(seed)
    t = time(rt * 1.1)
    out = []
    for i in range(2):
        noise = rng.standard_normal(len(t))
        early = np.zeros_like(t)
        for q, lev in zip(
            [0.002, 0.011, 0.029, 0.048, 0.063, 0.085, 0.127, 0.221],
            [0.28, -0.17, 0.19, 0.14, -0.11, 0.08, -0.083, 0.039],
        ):
            early[round((q + rng.uniform(0, 0.006)) * S)] = lev
        ir = (
            lp(noise, 3700) * np.exp(-6.91 * t / rt)
            + bp(noise, 3600, 9000) * np.exp(-11.8 * t / rt)
        ) * np.minimum(1.0, t / 0.062)
        ir = ir / np.linalg.norm(ir) + early
        inp = bp(0.81 * x[i] + 0.19 * x[1 - i], 185, 8200)
        y = fftconvolve(inp, ir)[: len(inp)]
        y = delay(y, predelay)
        out.append(y)
    wet = np.stack(out)
    return wet * db(power(hp(x, 145)) - power(wet))


def limiter(x, ceiling=0.76):
    peak = maximum_filter1d(np.max(abs(x), axis=0), size=1249)
    return x * np.minimum(1, ceiling / (uniform_filter1d(peak, 1041) + 1e-9))


def setlength(clip):
    return 72 if clip else 128


def section(b, tr):
    if tr:
        if b < 8:
            return "start"
        if b < 24:
            return "drive"
        if b < 40:
            return "riff"
        if b < 48:
            return "peak"
        if b < 54:
            return "build"
        if b < 60:
            return "air"
        if b < 64:
            return "strike"
        return "tag"
    if b < 8:
        return "strike"
    if b < 32:
        return "drive"
    if b < 48:
        return "riff"
    if b < 64:
        return "break"
    if b < 80:
        return "riff"
    if b < 100:
        return "peak"
    if b < 112:
        return "build"
    return "drive"


def pedal(b, tr):
    sec = section(b, tr)
    # Heavy roots D, Bb, F, Eb, C; use D1 below the tonic.
    if sec in ("drive", "riff"):
        return [38, 38, 41, 39, 38, 38, 34, 36][(b // 4) % 8]
    if sec == "break":
        return [34, 36, 38, 38][(b // 4) % 4]
    if sec == "peak":
        return [38, 41, 34, 36][(b // 4) % 4]
    if sec == "build":
        return 38 if b < (52 if tr else 108) else 39
    return 38


def pattern(b, tr):
    # offsets, pitch in MIDI, length in beats, palm mute
    m = pedal(b, tr)
    sec = section(b, tr)
    odd = (b // 4) % 2
    if sec == "start":
        return (
            [(0, 38, 2.25, False), (3, 39, 0.36, True), (3.5, 38, 0.34, True)]
            if b == 0
            else [
                (0, 38, 1.25, False),
                (1.5, 44, 0.45, False),
                (2, 43, 0.32, False),
                (2.5, 39, 0.34, False),
            ]
        )
    if sec == "air":
        return []
    if sec == "tag":
        return [(0, 38, 0.67, False), (0.75, 38, 5.8, False)] if b == 64 else []
    if sec == "strike":
        return [
            (0, 38, 1.36, False),
            (1.5, 38, 0.28, True),
            (2, 41, 0.43, False),
            (2.75, 39, 0.39, False),
            (3.5, 38, 0.38, True),
        ]
    if sec == "break":
        return (
            [(0, m, 2.75, False), (3.5, 38, 0.27, True)]
            if not odd
            else [
                (0, m, 1.25, False),
                (2, 38, 0.4, True),
                (2.75, 38, 0.43, True),
                (3.5, 39, 0.34, False),
            ]
        )
    if sec == "build":
        count = 4 if tr and b == 52 else 8
        return [(i / 2, m if i != 5 else 44, 0.19 if i < 5 else 0.32, i < 5) for i in range(count)]
    if sec == "peak" and not odd:
        return [
            (0, m, 1.28, False),
            (1.5, 38, 0.29, True),
            (2, m + 7, 1.14, False),
            (3.5, 38, 0.39, True),
        ]
    if sec == "drive" and not odd:
        return [
            (0, m, 0.68, False),
            (0.75, 38, 0.21, True),
            (1, 38, 0.32, True),
            (1.5, m + 0.0, 0.75, False),
            (2.5, 38, 0.27, True),
            (3, m + 3, 0.38, False),
            (3.5, 39, 0.3, True),
        ]
    if odd:
        return [
            (0, m, 0.38, False),
            (0.5, 38, 0.15, True),
            (0.75, 38, 0.29, True),
            (1.5, 41, 0.42, False),
            (2, 38, 0.55, True),
            (2.75, 39, 0.56, False),
            (3.5, 38, 0.38, True),
        ]
    return [
        (0, m, 0.64, False),
        (0.75, 38, 0.19, True),
        (1, 38, 0.29, True),
        (1.5, m, 0.68, False),
        (2.5, 38, 0.26, True),
        (3, 43, 0.39, False),
        (3.5, 44, 0.36, False),
    ]


def choke(x, tr):
    b = np.arange(x.shape[-1]) / N
    if tr:
        return x * cv(
            b,
            0,
            0,
            0.003,
            1,
            6.78,
            1,
            7.05,
            0,
            7.85,
            0,
            8,
            1,
            53.62,
            1,
            53.99,
            0,
            59.99,
            0,
            60,
            1,
            68.2,
            1,
            71.92,
            0,
        )
    cut = 128 * N
    # fold the hall returns around the loop head, taper just the outer sample edges.
    if x.shape[-1] > cut:
        x[..., : x.shape[-1] - cut] += x[..., cut:]
    return x[..., :cut] * cv(b[:cut], 0, 0, 0.004, 1, 127.955, 1, 128, 0)
