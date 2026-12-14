"""Procedural FX for Afterdark. Timing is in beats at 144 BPM.

Impacts were composed alongside the previous trailer arrangement using one
seeded generator. Keep those draws in order to reproduce the original noises.
Only the four effects buses are exported and used by Afterdark.
"""

from pathlib import Path

import numpy as np
import scipy.signal as sig
import soundfile as sf
from pedalboard import Reverb

HERE = Path(__file__).resolve().parent
S = 48000
B = 60 / 144
N = round(72 * B * S)
pi = np.pi
rng = np.random.default_rng(6380)
rand = rng.uniform


def bus():
    return np.zeros((2, N), dtype=np.float32)


def db(v):
    return 10 ** (v / 20)


def hz(k):
    return 440 * 2 ** ((k - 69) / 12)


def tvec(dur):
    return np.arange(round(dur * S)) / S


def filt(x, low=0, high=0, n=2):
    b = (low, high) if low and high else low or high
    typ = "bandpass" if low and high else ("highpass" if low else "lowpass")
    return sig.sosfilt(sig.butter(n, b, typ, fs=S, output="sos"), x)


def norm(x):
    return x / (1e-6 + np.sqrt(np.mean(x * x)))


def noise(t, low=0, high=0):
    return norm(filt(rng.normal(size=len(t)), low, high))


def mod(t, scale):
    return np.interp(
        t, np.arange(int(t[-1] * scale) + 2) / scale, rng.normal(size=int(t[-1] * scale) + 2)
    )


def env(t, a, d):
    return (1 - np.exp(-t / a)) * np.exp(-t / d) * np.minimum(1, 100 * (t[-1] - t))


def cv(t, *xy):
    return np.interp(t, xy[::2], xy[1::2])


def phase(f):
    return (2 * pi / S) * np.cumsum(f)


def put(track, b, x, g=0, p=0):
    start = round(b * B * S)
    a = max(-start, 0)
    z = min(N - start, x.shape[-1])
    sl = slice(start + a, start + z)
    if z <= a:
        return
    x = x[..., a:z] * db(g)
    if x.ndim == 2:
        track[:, sl] += x
    else:
        if isinstance(p, np.ndarray):
            p = p[a:z]
        track[0, sl] += x * np.sqrt(1 - p)
        track[1, sl] += x * np.sqrt(1 + p)


def room(x, amount=0.21, size=0.62):
    return x + Reverb(room_size=size, damping=0.58, wet_level=amount, dry_level=0, width=1)(x, S)


def power(x, ref=1):
    return 20 * np.log10(np.sqrt(np.mean(x * x)) / ref + 0.00000001)


def duck(x, drive=1):
    return np.tanh(x * drive) / drive


def layer(x, b, d, g):
    t = tvec(d)
    y = (np.sin(2 * pi * (41 * t + 3.9 * (1 - np.exp(-31 * t)))) + 0.39 * noise(t, 43, 106)) * env(
        t, 0.003, d / 5
    )
    put(x, b, y, g)


def boom(dest, b, g=0, tone=47, decay=0.2):
    t = tvec(decay * 6)
    y = np.sin(pi * 2 * (tone * t + 2.6 * (1 - np.exp(-32 * t)) + 0.26 * (1 - np.exp(-185 * t))))
    z = np.sin(pi * 2 * (tone * 1.52 * t + 1.4 * (1 - np.exp(-65 * t)))) * np.exp(-t / 0.15)
    hit = y + 0.66 * z + 0.22 * noise(t, 80, 240) + noise(t, 850, 8300) * np.exp(-t / 0.014) * 0.7
    put(dest, b, np.tanh(hit * 1.7) * env(t, 0.0009, decay), g)


def smack(dest, b, g=0):
    t = tvec(0.45)
    y = (
        noise(t, 600, 8200) * 0.44
        + noise(t, 220, 700) * 0.56
        + np.sin(2 * pi * (192 * t + 0.96 * (1 - np.exp(-98 * t)))) * 0.83
    )
    put(dest, b, np.tanh(y * 1.18) * env(t, 0.0006, 0.103), g)
    for p in [-0.33, 0.35]:
        put(dest, b + rand(0.017, 0.04), noise(t, 1800, 6700) * env(t, 0.004, 0.095), g - 11, p)


def crash(dest, b, g=0):
    t = tvec(1.9)
    for p in [-0.82, 0.82]:
        put(dest, b, noise(t, 5000, 14300) * env(t, 0.004, 0.4), g, p)


def sweep(dest, b1, b2, g=0, pan=0, rev=False):
    t = tvec((b2 - b1) * B)
    x = t / t[-1]
    amp = (x**2) * np.minimum(1, (t[-1] - t) * 16)
    wave = (
        noise(t, 90, 460) * (1 - x)
        + 0.62 * noise(t, 650, 5700) * x
        + noise(t, 2600, 9700) * x * x * 0.28
    )
    y = wave * amp
    put(dest, b1, y[::-1] if rev else y, g, pan)


def voice(note, beats, detune=0, style=0):
    t = tvec(B * beats + 0.125)
    f = hz(note + detune)
    u = phase(
        f
        * (1 + 0.0015 * mod(t, 27) + 0.002 * np.sin(t * 36 + rand(0, 3)) - 0.019 * np.exp(-36 * t))
    ) + rand(0, 6)
    saw = u / pi - 2 * np.floor(u / (2 * pi)) - 1
    if style == 0:
        y = filt(saw + 0.65 * np.sin(u - 0.91), 30, 2400)
        shape = (1 - np.exp(-t / 0.011)) * (0.59 + 0.48 * np.exp(-t * 15))
        y += noise(t, 1900, 4500) * np.exp(-t * 20) * 0.057
    else:
        raw = np.tanh(1.4 * (np.sin(u) + 0.68 * saw + 0.19 * np.sin(u * 2)))
        y = filt(raw, 30, 1300) + filt(raw, 290, 680) * 0.47 + filt(raw, 680, 1230) * 0.35
        shape = (1 - np.exp(-t / 0.026)) * (0.8 + 0.27 * np.sin(t * 0.54))
    shape *= np.exp(-np.maximum(0, t - B * beats) / 0.043)
    return y * shape * np.minimum(1, (t[-1] - t) * 120)


def section(dest, b, k, beats, g, style=0):
    for p in [-0.67, 0, 0.67]:
        put(dest, b + rand(0, 0.012), voice(k, beats, rand(-0.10, 0.10), style), g - 6, p)


def horns(dest, b, root, beats, g):
    for add, d in [(0, 0), (7, -5), (12, -4), (19, -10)]:
        section(dest, b, root + add, beats, g + d, 1)


def pluck(dest, b, n, g):
    t = tvec(0.88)
    u = 2 * pi * t * hz(n)
    y = (
        0.86 * np.sin(u)
        + 0.43 * np.sin(u * 2.003)
        + 0.29 * np.sin(u * 3.01)
        + 0.13 * np.sin(u * 6.21) * np.exp(-24 * t)
    )
    y *= env(t, 0.0015, 0.191)
    put(dest, b, y, g)
    put(dest, b + 0.68, y, g - 12, -0.75)
    put(dest, b + 1.1, y, g - 15, 0.77)


brass = bus()
strings = bus()
bass = bus()
drums = bus()
impacts = bus()
fx = bus()
vehicle = bus()
air = bus()
time = tvec(30)
ticks = time / B
for b, k, triad in [
    (8, 38, [62, 65, 69]),
    (12, 34, [58, 62, 65]),
    (16, 41, [60, 65, 69]),
    (20, 36, [60, 64, 67]),
    (24, 38, [62, 65, 69]),
    (28, 34, [58, 62, 65]),
    (32, 31, [55, 58, 62]),
    (36, 33, [57, 61, 64]),
    (40, 34, [58, 62, 65]),
    (44, 36, [60, 64, 67]),
    (48, 38, [62, 65, 69]),
    (52, 33, [57, 61, 64]),
    (60, 38, [62, 65, 69]),
]:
    intense = b >= 24
    count = 2 if b == 52 else 4
    t = tvec(count * B)
    f = hz(k - 12 if k >= 34 else k)
    y = np.tanh(1.43 * np.sin(2 * pi * f * t)) + 0.37 * np.sin(4 * pi * f * t)
    y += 0.43 * filt(sig.sawtooth(t * f * 2 * pi), 55, 560)
    gate = 0.66 + 0.34 * np.minimum(1, (t / B * 2 % 1) * 8)
    put(
        bass,
        b,
        y * gate * np.minimum(1, t * 60) * np.minimum(1, (t[-1] - t) * 43),
        -13.3 if intense else -14.4,
    )
    for off in [0, 1.5, 2.5, 3.25]:
        if off >= count:
            break
        section(strings, b + off, k + 0.0, 0.37, -17, 1)
    if b in [8, 16, 24, 32, 40, 48, 60]:
        horns(
            brass,
            b,
            k + 12 if k < 38 else k,
            2.27 if b not in [32, 60] else 1.59,
            -12 if b not in [8, 48, 60] else -10,
        )
    elif b in [12, 20, 28, 36, 44, 52]:
        horns(brass, b, k + 12, 1.17, -14.6)
    if b in [24, 28, 40, 44, 48, 52, 60]:
        for j, n in enumerate(triad):
            section(strings, b, n, 1.78 if b == 52 else 3.72, -23 if j != 2 else -21)
    for i in range(count * 2):
        pattern = [0, 1, 2, 1, 0, 1, 0, 2]
        gain = -16.2 if i % 4 in [0, 3] else -19.5
        section(strings, b + i * 0.5, triad[pattern[i]], 0.315, gain)
        section(strings, b + i * 0.5, triad[(pattern[i] + 1) % 3] - 12, 0.28, gain - 0.8, 1)
        if b in [16, 20, 24, 28, 40, 44, 48, 60] and i in [0, 2, 3, 5, 6]:
            n = ([74, 76, 77, 81, 79] if b in [16, 24, 40, 48, 60] else [77, 74, 72, 69, 74])[
                [0, 2, 3, 5, 6].index(i)
            ]
            section(strings, b + i * 0.5, n, 0.44, -18.3)
            pluck(strings, b + i * 0.5, n, -16.9)
    for off in [0, 1.5, 2, 2.75, 3.5] if intense else [0, 1.5, 2.5]:
        if off < count:
            boom(drums, b + off, -6 if off == 0 else -9.8, 50, 0.145)
    for off in [1, 3]:
        if off < count:
            smack(drums, b + off, -11)
    for i in range(count * 4):
        if not intense and i % 2:
            continue
        t = tvec(0.095)
        put(
            drums,
            b + 0.25 * i,
            noise(t, 5900, 13800) * env(t, 0.0004, 0.024),
            -26 - (i % 2) * 5,
            0.54 * (-1) ** i,
        )
    if b % 8 == 0:
        crash(drums, b, -20)
    if b in [20, 28, 36, 44]:
        for j in range(4):
            boom(drums, b + 3 + j * 0.25, -17 + j, 126 - j * 11, 0.081)
        sweep(impacts, b + 1, b + 4, -17, 0.24)
horns(brass, 0, 38, 1.67, -16)
horns(brass, 4, 34, 1.56, -13)
for b in [0, 2, 3, 4, 6]:
    boom(drums, b, -8, 48, 0.216)
for b, g in [
    (0, -3),
    (4, -3),
    (8, -2),
    (24, -5),
    (35, -6),
    (40, -4),
    (48, -1),
    (50, -5),
    (60, 0),
    (64, 1),
]:
    boom(impacts, b, g, 43, 0.291)
    layer(impacts, b, 1.75, g - 3)
    smack(impacts, b, g - 7)
    crash(impacts, b, g - 17)
sweep(impacts, 2.2, 4, -11)
sweep(impacts, 5, 6.98, -14)
sweep(impacts, 46, 48, -13)
sweep(impacts, 51, 53.95, -12)
for i in range(12):
    boom(drums, 50 + i / 3, -18 + i * 0.64, 91 + 4 * i, 0.078)
horns(brass, 64, 38, 3.85, -8.7)
for k in [62, 65, 69, 74]:
    section(strings, 64, k, 3.98, -18)
for off, n in [(0, 74), (0.75, 76), (1.5, 77), (2.5, 81), (3.5, 86)]:
    pluck(strings, 64 + off, n, -16.5)
boom(drums, 66.5, -8, 45, 0.29)
accent = room(impacts, 0.21, 0.723)
accent *= cv(
    ticks,
    0,
    1,
    6.78,
    1,
    7.1,
    0.06,
    7.88,
    0,
    8,
    1,
    53.73,
    1,
    54,
    0.018,
    59.92,
    0.012,
    60,
    1,
    68,
    1,
    71.95,
    0,
)
del strings, brass, drums, bass, impacts

# Crank model. Firing impulses alternate in an uneven V8 bank order, so the sound
# develops a low growl and a higher intake whine as the throttle opens.
rpm = cv(
    ticks,
    0,
    1530,
    0.6,
    2260,
    1.52,
    5430,
    2.28,
    4220,
    2.67,
    6330,
    3.2,
    4950,
    4,
    6440,
    6.1,
    8030,
    7,
    7200,
    7.7,
    2800,
    8,
    3200,
    9.7,
    6090,
    11.2,
    7430,
    11.48,
    4810,
    13.85,
    6500,
    14.55,
    8070,
    16,
    8520,
    17.74,
    7940,
    18.3,
    5700,
    20.8,
    7550,
    21.3,
    5330,
    23.8,
    7230,
    24.5,
    8030,
    25.1,
    6830,
    26.9,
    7890,
    27.3,
    5760,
    28.2,
    7140,
    29,
    8040,
    30,
    7280,
    31.5,
    8290,
    32,
    7080,
    34,
    7890,
    35,
    4240,
    37.5,
    7020,
    38.1,
    5200,
    39.85,
    6870,
    41,
    7840,
    42,
    6660,
    43.2,
    7620,
    43.9,
    5450,
    44.4,
    6950,
    45,
    7870,
    46,
    6870,
    47.4,
    7950,
    48.5,
    4750,
    49.65,
    5300,
    50.2,
    6650,
    51.5,
    7510,
    51.75,
    5910,
    52.3,
    6710,
    54,
    8620,
    56,
    4900,
    60,
    5850,
    61.9,
    7930,
    62.25,
    5450,
    63.7,
    7510,
    64,
    6010,
    65,
    3250,
    66.5,
    7120,
    67,
    6900,
    68,
    4800,
    69.7,
    2320,
    72,
    1470,
)
rpm = rpm * 0.921 * (1 + 0.0045 * mod(time, 50) + 0.014 * mod(time, 9) + 0.002 * np.sin(time * 66))
a = np.cumsum(rpm / (120 * S))
firings = np.flatnonzero(np.diff(np.floor(a * 8))) + 1
idx = np.arange(len(firings)) % 8
excitation = np.take([1.24, 0.96, 0.73, 0.92, 1.1, 0.84, 0.68, 0.83], idx) * (
    1 + rand(-0.17, 0.17, len(firings))
)
order = np.take([1, -1, -1, 1, -1, 1, 1, -1], idx)
# impulses through unequal exhaust runners, resonating intake and exhaust pipes
exhaust = []
for k in [0, 1]:
    pulse = np.zeros(N)
    pulse[firings] = excitation * np.where(order == 1 - 2 * k, 1, 0.12)
    u = tvec(0.12)
    ir = sum(
        np.sin(2 * pi * u * freq) * np.exp(-u / dec) * amp
        for amp, freq, dec in [
            (1, 104 + 4 * k, 0.009),
            (0.9, 223 - 15 * k, 0.008),
            (0.57, 421 + 31 * k, 0.006),
            (0.31, 674 + 41 * k, 0.0045),
            (0.17, 1370 + 131 * k, 0.003),
        ]
    )
    bank = sig.fftconvolve(pulse, ir)[:N]
    bank *= np.sqrt(5400 / rpm)
    bank += 0.22 * noise(time, 68, 590) + noise(time, 720, 2400) * np.tanh(bank) * 0.241
    exhaust.append(np.tanh(bank * 0.95))
combustion = (exhaust[0] + exhaust[1]) * 0.56
intake = (
    np.sin(2 * pi * a * 8 + 0.2 * np.sin(2 * pi * a * 2)) * 0.27
    + np.sin(2 * pi * a * 4) * 0.33
    + 0.095 * np.sin(2 * pi * a * 16)
)
intake *= 0.53 + 0.16 * mod(time, 38)
throttle = cv(
    ticks,
    0,
    0.64,
    0.5,
    1,
    1.41,
    1.26,
    2.25,
    0.66,
    3,
    1.15,
    4,
    1.16,
    5,
    0.84,
    6,
    0.76,
    6.96,
    0.61,
    7.1,
    0,
    7.81,
    0,
    8,
    0.74,
    10,
    0.74,
    12,
    1.07,
    14,
    1.1,
    15.8,
    0.79,
    16.33,
    0.5,
    18.22,
    0.68,
    20,
    1,
    23,
    0.72,
    24,
    0.96,
    26.8,
    0.81,
    27.43,
    0.57,
    28,
    0.84,
    30,
    0.81,
    32,
    0.95,
    33.62,
    0.5,
    34,
    0.12,
    34.9,
    0.15,
    35.5,
    0.86,
    36.6,
    0.69,
    37.1,
    0.54,
    40,
    0.96,
    43.8,
    0.77,
    45.6,
    0.93,
    47.2,
    0.89,
    48,
    0.49,
    49,
    0.36,
    50,
    0.9,
    52,
    1,
    53.85,
    1.32,
    54,
    0.034,
    54.22,
    0,
    59.86,
    0,
    60,
    0.8,
    61,
    0.98,
    63,
    0.74,
    63.9,
    0.53,
    64,
    0.17,
    65,
    0.28,
    66.47,
    1.06,
    67,
    0.97,
    68,
    0.50,
    69.85,
    0.08,
    70.55,
    0,
)
for b in [11.35, 18, 21.16, 27.1, 37.8, 43.7, 51.6, 62.1]:
    throttle *= 1 - 0.88 * np.exp(-(((ticks - b) / 0.158) ** 2))
    boom(fx, b, -9.9, 74, 0.091)
    smack(fx, b + 0.02, -16)
for i in [0, 1]:
    base = combustion + exhaust[i] * 0.74 + intake
    engine = duck(filt(base, 56, 1950), 1.12) + filt(base, 340, 1800) * 0.27
    vehicle[i] = engine * throttle
    vehicle[i] += noise(time, 62, 526) * (0.016 + 0.055 * mod(time, 3)) * throttle
vehicle = room(vehicle, 0.127, 0.488)
vehicle *= cv(
    ticks,
    0,
    1,
    4,
    1,
    7,
    0.86,
    8,
    0.63,
    11.2,
    0.62,
    12,
    0.88,
    15,
    0.83,
    16,
    0.55,
    23.4,
    0.56,
    24,
    0.32,
    31,
    0.38,
    33,
    0.55,
    35,
    0.65,
    40,
    0.34,
    46,
    0.45,
    48,
    0.4,
    51,
    0.71,
    54,
    0.91,
    60,
    0.61,
    64,
    0.31,
    66,
    0.68,
    68,
    0.74,
    72,
    0.8,
)


# Kinetic detail: transmission transients, spinning tires, relief valve, Doppler pans.
def jet(b, d, g):
    t = tvec(d * B)
    v = t / t[-1]
    for i, p in [(0, -0.64), (1, 0.64)]:
        boom(fx, b + i * 0.102, g - 1, 89, 0.086)
        put(fx, b + 0.103 * i, noise(t, 572, 4300) * env(t, 0.001, 0.04), g - 8, p)
        y = noise(t, 160, 639) * 0.92 + 0.47 * noise(t, 1200, 6230) + 0.24 * noise(t, 4800, 9000)
        whine = np.sin(phase(481 + 700 * v**0.46 + 131 * mod(t, 16)))
        y += whine * 0.19
        put(fx, b + 0.043 * i, y * env(t, 0.052, d * B * 0.61), g - 13, p)
    sweep(fx, b - 0.48, b, -19)


def dodge(b, g, side):
    t = tvec(0.82)
    u = t - 0.408
    f = 147 - u / np.sqrt(u * u + 0.012) * 74
    z = (0.56 * noise(t, 86, 520) + 0.27 * noise(t, 550, 2780) + np.sin(phase(f)) * 0.65) * np.exp(
        -np.abs(u) * 9
    )
    put(fx, b - 0.408 / B, z, g, side * np.tanh(u * 8) * 0.917)


def tires(b, side):
    t = tvec(1.16)
    v = t / t[-1]
    glide = cv(v, 0, 749, 0.34, 1140, 0.7, 1023, 1, 905)
    glide += mod(t, 23) * 47 + 0.6 * mod(t, 300) * 57 + np.sin(t * 20) * 52
    z = (
        np.sin(phase(glide)) * 0.31
        + np.sin(phase(glide * 1.072)) * 0.20
        + np.sin(phase(glide * 0.69)) * 0.18
    )
    z += noise(t, 862, 2760) * 0.30 + noise(t, 435, 1178) * 0.25 + noise(t, 4000, 6500) * 0.135
    z *= np.clip(0.74 + 0.24 * mod(t, 23), 0.27, 1.15) * np.sin(pi * v) ** 0.78
    put(fx, b, z, -10.8, side * (v - 0.55) * 1.31)
    jet(b, 0.85, -7)
    dodge(b + 0.62, -12, -side)


for b in [4, 14, 50]:
    jet(b, 2.42 if b == 50 else 1.81, -0.6)
for b, s in [(24, -1), (28, 1), (40, 1), (44, -1)]:
    tires(b, s)
for b, g, s in [
    (2, -9, 1),
    (3, -10, -1),
    (5.9, -7, -1),
    (12, -8, 1),
    (16, -9, -1),
    (20.83, -7, 1),
    (22.5, -10, -1),
    (29.7, -9, 1),
    (32, -8, 1),
    (37.3, -7, -1),
    (39.27, -7, 1),
    (46.6, -10, 1),
    (52, -7, -1),
    (62, -9, -1),
    (63.65, -5, 1),
    (67.41, -5, -1),
]:
    dodge(b, g, s)


# Crumbling stones: differently sized impacts and decaying grit scattered in stereo.
def crumble(b, beats, g):
    for j in range(76):
        delay = beats * rand() ** 1.25
        hz = rand(320, 3100)
        t = tvec(0.196)
        y = noise(t, 0.46 * hz, hz * 2) * 0.53 + np.sin(phase(hz * np.exp(-12 * t))) * 0.85
        put(
            fx,
            b + delay,
            y * env(t, 0.0003, rand(0.009, 0.046)),
            g + rand(-24, -12) - delay * 1.15,
            rand(-0.95, 0.95),
        )
    t = tvec(beats * B)
    put(fx, b, (noise(t, 38, 185) + 0.5 * noise(t, 151, 442)) * env(t, 0.05, 0.9), g - 8)


for b, d, g in [(8, 3.4, -5), (18.45, 0.8, -10), (36.7, 3, -7), (48, 3.1, 0), (60, 1.14, -6)]:
    crumble(b, d, g)
for b in [18.42, 34.35, 60, 63.29]:
    boom(fx, b, -3.5, 44, 0.175)
    boom(fx, b + 0.19, -9.5, 79, 0.09)
    for p in [-0.67, 0.67]:
        t = tvec(0.55)
        put(fx, b + 0.026, noise(t, 1220, 5640) * env(t, 0.012, 0.136), -20, p)
# Water spray, forest cut and a large free-air pocket with a deep rushing edge.
for p in [-0.76, 0.76]:
    t = tvec(1.87)
    put(
        fx,
        32,
        (noise(t, 193, 1080) + 0.79 * noise(t, 1813, 7532) + 0.19 * noise(t, 5400, 13500))
        * np.exp(-np.abs(t - B * 2.31) * 3.4),
        -15,
        p,
    )
    t = tvec(B * 6.5)
    v = t / B
    swell = cv(v, 0, 0.07, 0.29, 1, 1, 0.65, 2.8, 0.38, 4.7, 0.59, 5.72, 0.86, 5.99, 0.10, 6.5, 0)
    w = noise(t, 73, 326) * 0.9 + 0.39 * noise(t, 390, 1400) + 0.077 * noise(t, 2200, 5900)
    put(air, 54, w * swell * (1 + 0.15 * mod(t, 6)), -12, p)
    t = tvec(B * 46)
    put(
        fx,
        8,
        (noise(t, 69, 311) + 0.26 * noise(t, 780, 4200))
        * (0.82 + 0.29 * mod(t, 3))
        * np.minimum(1, 4 * t),
        -27,
        p,
    )
for b in [4, 8, 14, 16, 20, 24, 28, 32, 35, 40, 44, 48, 50, 52, 62, 64]:
    sweep(fx, b - 0.46, b, -16.5, rand(-0.8, 0.8))
sweep(air, 58.36, 59.88, -21)
layer(air, 54, 1.42, -10)
dodge(54.02, -6, 1)
fx = room(fx, 0.135, 0.59)
fx *= cv(
    ticks, 0, 1, 6.8, 1, 7.06, 0, 7.76, 0, 8, 1, 53.89, 1, 54.07, 0, 59.9, 0, 60, 1, 68, 1, 71, 0
)
print("V8", power(vehicle), "fx", power(fx), "air", power(air))


def stem(name, track, g):
    x = filt(track, 30, 18000) * db(g)
    x *= cv(time, 0, 0, 0.005, 1, 29.81, 1, 29.99, 0)
    sf.write(HERE / (name + ".wav"), x.T, S, subtype="FLOAT")
    return x


stem("punctuation", accent, -8)
stem("V8", vehicle, -12.8)
stem("road", fx, -8.5)
stem("freefall", air, -8)
