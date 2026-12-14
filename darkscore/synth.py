"""AFTERDARK: phase locked sub, split-stack bass, acid pulse, brass and lift."""

import numpy as np
from arrange import (
    TAU,
    B,
    N,
    bp,
    choke,
    cv,
    delay,
    eq,
    hall,
    hp,
    hz,
    lp,
    pan,
    pattern,
    pedal,
    phase,
    place,
    section,
    setlength,
    sine,
    time,
    write,
)


def rev(bass, grain, b, root, beats, mute, velocity):
    t = time(beats * B)
    # Slides down under the kick, then returns to a locked fundamental.
    a = phase(hz(root - 12) * (1 + 0.255 * np.exp(-t * 69) + 0.002 * sine(17 * t)))
    env = (
        np.minimum(1, t / 0.005)
        * np.minimum(1, (beats * B - t) / 0.030)
        * (0.78 + 0.22 * np.exp(-t * 9))
    )
    side = cv(t, 0, 0.18, 0.034, 0.38, 0.089, 1)
    if b % 1 > 0.01:
        side = 1
    tone = sine(a) + 0.29 * sine(2 * a + 0.28) + 0.18 * sine(3 * a)
    place(bass, b, np.tanh(tone * 1.4) * env * side, velocity)
    # Parallel amp above sub, detuning for width above 160 Hz only.
    for i in (0, 1):
        p = a * 2 * (0.993 + 0.014 * i)
        f = 0.62 + 0.38 * sine(12 * t + b * 1.571) + 1.9 * np.exp(-t * 15)
        v = sine(p + 0.68 * f * sine(2 * p)) + 0.65 * sine(p * 1.506) + 0.36 * sine(p * 2.003)
        v = lp(hp(np.tanh(v * 3.5), 132), 1330)
        place(grain[i], b, v * env * (0.57 + 0.43 * side), velocity - 1 * mute)


def pulse(rng, m, dur, accent):
    t = time(dur * B)
    a = TAU * hz(m) * t
    # FM tick over a resonant pluck, alternate short ghost strokes.
    f = np.exp(-t * (15 if accent else 27))
    v = sine(a + f * 1.5 * sine(2.01 * a)) + 0.5 * sine(a * 1.991) + 0.34 * sine(a * 3.008)
    v = np.tanh(1.23 * v + 0.36 * rng.normal(size=len(t)) * np.exp(-t * 105))
    return (
        bp(v, 235, 5500 if accent else 2370)
        * np.minimum(t / 0.0018, 1)
        * np.minimum((t[-1] - t) / 0.017, 1)
        * f**0.73
    )


def brass(rng, m, dur):
    t = time(B * dur)
    out = np.zeros((2, len(t)))
    for k in range(2):
        for n in [0, 0, 7, 12, 12, 19]:
            pitch = hz(m + n) * 2 ** (rng.uniform(-0.11, 0.11) / 12)
            a = phase(
                pitch
                * (1 + 0.46 * np.exp(-t * 26) - 0.06 * (t / t[-1]) ** 3 + 0.004 * sine(31 * t + k))
            )
            # Smearing and air before the horn flares.
            a += 0.21 * sine(t * 9 + rng.uniform(0, 6)) + rng.uniform(0, 6)
            out[k] += np.arctan(4 * sine(a)) / (1.3 + n / 18)
        out[k] += bp(rng.normal(size=len(t)), 420, 3350) * 0.64
    out = np.tanh(out * 0.88)
    v = eq(eq(bp(out, 131, 3400), 555, 4, 1.6), 1350, 2, 3)
    return (
        v * np.minimum(1, t / 0.035) * np.minimum(1, (t[-1] - t) / 0.155) * np.exp(-1.5 * t / t[-1])
    )


def build(tr):
    rng = np.random.default_rng(620)
    name = "spot" if tr else "play"
    count = setlength(tr)
    n = N * (count if tr else count + 10)
    bass = np.zeros(n)
    grain = np.zeros((2, n))
    arp = np.zeros_like(grain)
    air = np.zeros_like(grain)
    for b in range(0, count, 4):
        sec = section(b, tr)
        m = pedal(b, tr)
        if sec == "air":
            continue
        for off, root, dur, palm in pattern(b, tr):
            rev(
                bass,
                grain,
                b + off,
                root,
                dur + (0.066 if palm else 0.024),
                palm,
                (-0.55 if palm else 0) + (-2 if sec == "break" else 0),
            )
        if sec == "tag" and b > 64:
            continue
        if b in (
            (0, 4, 8, 24, 32, 40, 48, 60, 64)
            if tr
            else (0, 8, 16, 32, 48, 56, 64, 80, 88, 100, 108, 112, 120)
        ):
            place(
                air,
                b,
                brass(rng, m, 5.8 if b == 64 and tr else 3.45),
                0 if sec in ("start", "tag", "strike") else -3,
            )
        # Offset accents spell 3+3+2 over the half-time drum backbeat.
        notes = [50, 62, 57, 63, 62, 50, 69, 57, 50, 62, 57, 65, 63, 57, 62, 51]
        if b % 8:
            notes = [50, 57, 62, 65, 57, 62, 67, 63, 50, 57, 62, 63, 57, 51, 50, 57]
        if sec == "break":
            notes = [m + 12, m + 24, 62, m + 19, 62, m + 24, 69, 67] * 2
        for i, note in enumerate(notes):
            if tr and b + i * 0.25 >= 53.86 and b < 60:
                continue
            if sec in ("start", "tag") and i not in [2, 3, 6, 10, 11, 14]:
                continue
            if sec in ("strike", "riff") and i in [0, 4, 5, 8, 13]:
                continue
            if sec == "build" and i > 7:
                note += 12
            acc = i % 8 in [0, 3, 6]
            velocity = (
                (0.6 if acc else -5.3)
                + rng.uniform(-1.0, 1.0)
                + dict(
                    riff=-2.9, drive=0.1, build=2, tag=-5, peak=-2, start=-1, **{"break": 2.1}
                ).get(sec, 0)
            )
            place(
                arp,
                b + i / 4 + rng.uniform(0.001, 0.009),
                pulse(rng, note, 0.37 if acc else 0.23, acc),
                velocity,
                0.39 * sine(i * 1.8),
            )
    # Turbine pitch risers, a resonant air layer, then pre-impact breaks.
    for stop, dur in (
        [(7, 3), (14, 2), (24, 4), (34, 3), (40, 3), (54, 6), (64, 2)]
        if tr
        else [(8, 3), (16, 2), (32, 6), (48, 4), (64, 7), (80, 6), (100, 4), (112, 7), (128, 3)]
    ):
        t = time(B * dur)
        u = t / t[-1]
        for k in (0, 1):
            p = phase(hz(50) * 2 ** (u**1.84 * 2.98 + k * 0.015))
            v = np.tanh(sine(p + 1.41 * sine(1.499 * p)) * 1.8)
            v = 0.38 * v + 1.97 * bp(rng.normal(size=len(t)), 730, 8500)
            place(
                air[k],
                stop - dur,
                v * (u**2.2) * np.minimum(1, (1 - u) * 16),
                -2 if dur >= 4 else -5,
            )
    arp += 0.28 * delay(arp[::-1], 0.75 * B) + 0.17 * delay(arp, 1.5 * B)
    arp = hp(arp, 214)
    arp += 0.34 * hall(arp, 2.13, 88, 0.033)
    air += 0.64 * hall(air, 3.7, 13, 0.045)
    write(name + "-pulse", choke(arp, tr))
    write(name + "-horn", choke(air, tr))
    write(name + "-sub", choke(pan(lp(hp(bass, 25), 121), 0), tr))
    write(name + "-drive", choke(grain + 0.137 * hall(grain, 1.15, 32, 0.018), tr))
    print(name, "electronic layers rendered")


if __name__ == "__main__":
    for tr in (True, False):
        build(tr)
