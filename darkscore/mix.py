"""Mix console. Gains are stereo RMS references for the unmastered buses."""

import numpy as np
import pyloudnorm as pyln
from arrange import N, S, cv, db, eq, hall, hp, limiter, lp, power, read, write
from scipy.ndimage import maximum_filter1d, uniform_filter1d


def setlevel(x, target):
    return x * db(target - power(x))


def bus(tr):
    mode = "spot" if tr else "play"

    def stem(name):
        return read(f"stems/{mode}-{name}.wav")

    def fx(name):
        return read(f"../trailer/audio/{name}.wav")

    drums = read("drums/" + ("trailer" if tr else "game") + "_drums.wav")
    b = np.arange(drums.shape[-1]) / N
    gtr = setlevel(eq(stem("gtr"), 2480, -1.9, 0.96), -18.35)
    lead = setlevel(eq(stem("lead"), 2280, -2.15, 0.9), -24.1)
    horn = setlevel(stem("horn"), -24)
    arp = setlevel(stem("pulse"), -23.6)
    sub = setlevel(stem("sub"), -16.9)
    bass = setlevel(stem("drive"), -23)
    drums = setlevel(drums, -15.45)
    # Gentle duck keyed from the bass drum. Keep the first transient intact.
    env = maximum_filter1d(np.abs(lp(drums.mean(axis=0), 89)), 2410)
    duck = uniform_filter1d(np.maximum(0.58, 1 - env * 0.83), 1560)
    # Compressed wet return in the upper midrange for a broad, deep room.
    space = hall(lead + gtr * 0.4 + arp * 0.66 + horn + hp(drums, 290) * 0.62, 2.68, 124, 0.046)
    space = setlevel(space, -29.2)
    if tr:
        space *= cv(
            b,
            0,
            1,
            7.17,
            1,
            7.81,
            0.14,
            8,
            1,
            53.98,
            1,
            55.43,
            0.06,
            58,
            0.015,
            60,
            1,
            69,
            1,
            71.82,
            0,
        )
    # Music leaves a valley for the acceleration, then swells back into the bends.
    music = drums + duck * (sub + bass) + (0.48 + 0.52 * duck) * (gtr + lead + horn + arp) + space
    if tr:
        music *= cv(
            b,
            0,
            0.89,
            3.7,
            0.8,
            4.7,
            0.96,
            7.5,
            0.9,
            8,
            1,
            12,
            1,
            14,
            0.74,
            15.8,
            0.95,
            23,
            1,
            33,
            0.96,
            34,
            0.74,
            36,
            1,
            50,
            1,
            53,
            0.89,
            60,
            1.1,
            64,
            1.02,
            67,
            0.88,
            70,
            0.64,
            72,
            0.4,
        )
        v8 = fx("V8")
        rev = hp(np.tanh(hp(v8, 87) * 6), 160)
        v8 = eq(v8 + 0.068 * rev, 290, -1.5, 0.92)
        v8 = setlevel(v8, -20.45)
        road = setlevel(fx("road"), -24.75)
        accent = setlevel(fx("punctuation"), -21.35)
        flight = setlevel(fx("freefall"), -30.6)
        space = hall(v8 + road * 0.85 + accent * 0.73, 2.32, 191, 0.042)
        space = setlevel(space, -30.7)
        space *= cv(b, 0, 1, 54, 1, 55.2, 0.17, 59.7, 0.26, 60, 1, 69, 1, 71.95, 0)
        music += v8 + road + accent + flight + space
        music *= cv(b, 0, 0, 0.006, 1, 71.4, 1, 71.975, 0)
    # Stereo linked bus compression and a short lookahead on the hardest landings.
    x = hp(music, 25, 3)
    low = lp(x, 94)
    x += 0.94 * (low.mean(axis=0) - low)
    x = eq(x, 279, -1.2, 0.73)
    rms = np.sqrt(np.maximum(0, uniform_filter1d(np.mean(x * x, axis=0), size=6890)))
    x = x * (1 / (1 + (rms / 0.34) ** 3)) ** 0.147
    x = limiter(x, 1.04)
    x = 0.92 * x + 0.08 * np.tanh(2 * x)
    x *= 0.86
    write(mode + "-mix", x)
    print(
        mode,
        "stereo RMS",
        power(x),
        "mono",
        power(x.mean(axis=0)),
        "LUFS",
        pyln.Meter(S).integrated_loudness(x.T),
        "peak",
        np.max(abs(x)),
    )


if __name__ == "__main__":
    for tr in [True, False]:
        bus(tr)
