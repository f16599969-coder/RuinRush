"""Dual DI performance and reamp. FSBS/Fender clean bridge recordings, CC0 1.0.
https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html
The amp, power-chord articulations and lead lines below are local to Afterdark."""

import numpy as np
import soundfile as sf
from arrange import (
    ROOT,
    TAU,
    B,
    N,
    S,
    bp,
    choke,
    delay,
    eq,
    hall,
    hp,
    hz,
    lp,
    pattern,
    place,
    power,
    section,
    setlength,
    sine,
    time,
    write,
)
from scipy.signal import resample_poly

bank = {}
# Preserve the original filename order when two recorded notes are equally close.
for file in sorted((ROOT / "guitar/fsbs/samples/bridge/small").glob("*.flac")):
    note = file.stem.split("_")[0]
    key = 12 * (int(note[-1]) + 1) + [
        "C",
        "C#",
        "D",
        "D#",
        "E",
        "F",
        "F#",
        "G",
        "G#",
        "A",
        "A#",
        "B",
    ].index(note[:-1])
    wav, rate = sf.read(file)
    start = max(0, np.argmax(abs(wav) > 0.036) - 61)
    bank[key] = (wav[start:], rate)
if len(bank) != 13:
    raise RuntimeError("Expected 13 FreePats FLACs in guitar/fsbs/samples/bridge/small")


def pluck(note, dur, rng, hand, muted=False, lead=0, bend=0):
    key = min(bank, key=lambda n: abs(n - note))
    if hand == 1 and not lead and note in (38, 39, 41, 45, 50):
        key = {38: 41, 39: 36, 41: 45, 45: 48, 50: 48}[note]
    x, rate = bank[key]
    t = time(dur)
    # Tension at the plectrum, hand vibrato, initial string slide.
    pitch = note - key + (0.033 if hand == 1 else -0.033) + rng.uniform(-0.021, 0.021)
    pitch = pitch + (0.7 if muted else 0.25) * np.exp(-t * 52)
    if lead:
        pitch += np.minimum(1, t * 3) * (
            0.125 * sine(TAU * (5.15 + hand * 0.21) * t) + bend * (1 - np.exp(-11 * t)) - bend
        )
    elif not muted:
        pitch += 0.045 * sine(TAU * 4 * t) * np.minimum(1, t * 2)
    offsets = rate / S * np.cumsum(2 ** (pitch / 12))
    v = np.interp(offsets, np.arange(min(len(x), int(offsets[-1]) + 4)), x[: int(offsets[-1]) + 4])
    v = v / (np.sqrt(np.mean(v[:5500] ** 2)) + 0.004) * 0.29
    if muted:
        # High harmonics damp fast under the bridge hand. Bass resonance stays alive.
        v = lp(v, 360, 2) * 0.8 * np.exp(-20 * t) + v * np.exp(-52 * t)
        v += 0.48 * sine(TAU * hz(note) * t + 0.8) * np.exp(-24 * t)
        v += 0.068 * bp(rng.standard_normal(len(t)), 700, 6200) * np.exp(-100 * t)
    else:
        v *= 1.06 - np.minimum(1, t * 4) * 0.10
    return (
        v
        * np.minimum(t / 0.0008, 1)
        * np.clip((dur - t) / min(0.022 if muted else 0.043, dur * 0.25), 0, 1) ** 1.6
    )


def amp(x, side, lead=False):
    # Low cut before saturation keeps power chords legible. Oversample the nonlinearity.
    x = eq(hp(x, 76), 825, 3.5, 0.68)
    x = eq(x, 3210, 3.2, 0.81)
    x = eq(x, 185, -2.3, 1.45)
    v = resample_poly(x, 2, 1)
    v = np.tanh(v * (4.5 if lead else 5.8) + 0.052) - np.tanh(0.052)
    v = lp(hp(v, 39), 4400)
    v = np.tanh(v * 1.86 + 0.12 * v * v)
    v = resample_poly(v, 1, 2)
    # A 4x12 cabinet: narrow paper breakup, top cut, staggered mic reflection.
    v = hp(v, 78, 3)
    v = eq(v, 128 + side * 17, 4.6, 1.4)
    v = eq(v, 315, -2.71, 1.01)
    v = eq(v, 470 + side * 68, -3.1, 2.1)
    v = eq(v, 820 + side * 130, 1.83, 1.66)
    v = eq(v, 1460 + side * 190, -2.6, 3.1)
    v = eq(v, 1950 + side * 240, 3.6, 1.94)
    v = eq(v, 2520, -1.36, 3.35)
    v = eq(v, 3270 - side * 345, 1.45, 1.43)
    v = eq(v, 3980, 2.44, 2)
    v = lp(v, 5200 - 390 * side, 5)
    v = v + 0.22 * delay(v, 0.00046 + side * 0.0002) - 0.071 * delay(v, 0.00164)
    v = hp(v, 110)
    return v


def guitars(tr):
    name = "spot" if tr else "play"
    count = setlength(tr)
    length = N * count if tr else N * (count + 10)
    wall = np.zeros((2, length))
    leadbus = np.zeros_like(wall)
    for side in range(2):
        rng = np.random.default_rng(760 + side)
        track = np.zeros(length)
        for b in range(0, count, 4):
            for off, m, dur, mute in pattern(b, tr):
                gain = rng.uniform(-0.9, 0.4) - (3.5 if section(b, tr) == "break" else 0)
                drift = rng.uniform(0.001, 0.011) + side * 0.005
                for string, add in enumerate([0, 7] if mute else [0, 7, 12]):
                    delayS = drift + string * (0.0021 + 0.0018 * side)
                    z = pluck(m + add, dur * B + 0.008, rng, side, mute)
                    place(track, b + off + delayS / B, z, gain - [0, 4, 8][string])
        wall[side] = amp(track, side)
    # A spare, singing octave figure. Short bend to D, then descending through the flat second.
    rng = np.random.default_rng(214)
    for b in range(0, count, 4):
        sec = section(b, tr)
        notes = []
        if sec == "start" and b == 0:
            notes = [(1, 62, 1.94, 2)]
        elif sec == "start":
            notes = [(0.75, 63, 0.68, 0), (1.5, 62, 1.18, 0)]
        elif sec in ("riff", "peak", "strike"):
            notes = (
                [(0, 62, 1.15, 1.8), (1.5, 65, 0.75, 0), (2.5, 67, 1.4, 0)]
                if b % 8 == 0
                else [(0, 68, 1.32, 1), (1.5, 67, 0.78, 0), (2.75, 63, 1.0, 0)]
            )
            if b % 16 == 12:
                notes = [(0, 69, 1.7, 2), (2, 67, 0.43, 0), (2.5, 65, 0.72, 0), (3.5, 63, 0.45, 0)]
            if tr and b == 60:
                notes = [(0, 74, 2.7, 1.98), (3, 72, 0.75, 0)]
        elif sec == "break":
            notes = [(0.5, 62 + (b % 8) // 2, 2.7, 1.7)]
        elif sec == "drive" and b % 8 == 4:
            notes = [(2, 55, 0.65, 0), (2.75, 51, 0.57, 0), (3.5, 50, 0.45, 0)]
        elif sec == "build":
            notes = [(0, 69, 1.34, 2), (1.5, 72, 1.75, 0)] if b % 8 == 0 else [(0, 75, 1.27, 1)]
        elif sec == "tag" and b == 64:
            notes = [(0.75, 62, 4.5, 1)]
        for off, n, dur, bend in notes:
            for side in range(2):
                v = pluck(n, dur * B, rng, side, False, 1, bend)
                place(leadbus[side], b + off + 0.019 + side * 0.022, v, -1.8)
    for i in range(2):
        leadbus[i] = amp(leadbus[i], i, True)
    leadbus = hp(leadbus, 388)
    leadbus = leadbus + 0.33 * delay(leadbus[::-1], B * 0.75) + 0.16 * delay(leadbus, 1.5 * B)
    leadbus = leadbus + 0.36 * hall(leadbus, 3.1, 71, 0.062)
    wall = wall + 0.193 * hall(wall, 1.47, 97, 0.026)
    write(name + "-gtr", choke(wall, tr))
    write(name + "-lead", choke(leadbus, tr))
    print(name, "rhythm", power(wall), "lead", power(leadbus))


if __name__ == "__main__":
    for q in (True, False):
        guitars(q)
