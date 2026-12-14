"""Rebuild Afterdark and the full 30-second trailer mix from source."""

import json
import math
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "output"
ASSETS = ROOT.parent / "assets"
FFMPEG = os.getenv("FFMPEG") or "ffmpeg"
FFPROBE = os.getenv("FFPROBE") or "ffprobe"


def run(*args):
    result = subprocess.run(
        args, cwd=ROOT, capture_output=True, encoding="utf-8", errors="replace", check=False
    )
    if result.returncode:
        raise RuntimeError(f"{args[0]} failed\n{result.stderr}")
    return result


def measure(path, loudnorm):
    log = run(
        FFMPEG,
        "-nostdin",
        "-hide_banner",
        "-nostats",
        "-xerror",
        "-i",
        path,
        "-af",
        loudnorm + ":print_format=json",
        "-f",
        "null",
        "-",
    ).stderr
    # FFmpeg sends the loudnorm JSON to stderr alongside its progress log.
    start = log.rfind("{")
    if start < 0:
        raise RuntimeError(f"No loudness report for {path.name}\n{log}")
    return json.JSONDecoder().raw_decode(log[start:])[0]


def verify(path, target, frames=None):
    report = run(
        FFPROBE,
        "-v",
        "error",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=codec_name,channels,sample_rate,duration_ts",
        "-of",
        "json",
        path,
    )
    audio = json.loads(report.stdout)["streams"][0]
    codec = "pcm_s24le" if frames else "mp3"
    if (audio["codec_name"], audio["channels"], int(audio["sample_rate"])) != (codec, 2, 48000):
        raise RuntimeError(f"Unexpected audio format in {path.name}: {audio}")
    if frames and audio["duration_ts"] != frames:
        raise RuntimeError(f"Expected {frames} sample frames in {path.name}: {audio}")
    reading = measure(path, f"loudnorm=I={target}:TP=-1.95:LRA=11")
    level, peak = float(reading["input_i"]), float(reading["input_tp"])
    print(f"{path.name}  {level:.2f} LUFS  {peak:.2f} dBTP", flush=True)
    if not (math.isfinite(peak) and peak <= -1 and abs(level - target) < 1):
        raise RuntimeError(f"Mastering check failed for {path.name}")


def master(stem, title, frames, target):
    source = ROOT / "stems" / f"{stem}-mix.wav"
    dest = OUTPUT / f"{title}.wav"
    # Two passes preserve the source dynamics. Keep the game loop sample-accurate.
    loudnorm = f"loudnorm=I={target}:TP=-1.95:LRA=11"
    m = measure(source, loudnorm)
    filters = (
        f"{loudnorm}:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
        f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
        f":offset={m['target_offset']}:linear=true,aresample=48000,"
        f"apad=whole_len={frames},atrim=end_sample={frames}"
    )
    run(
        FFMPEG,
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-i",
        source,
        "-af",
        filters,
        "-ar",
        "48000",
        "-ac",
        "2",
        "-c:a",
        "pcm_s24le",
        dest,
    )
    verify(dest, target, frames)
    return dest


def main():
    for tool in (FFMPEG, FFPROBE):
        if not shutil.which(tool):
            raise SystemExit(f"Cannot find {tool}. See darkscore/README.md for setup.")
    if "libmp3lame" not in run(FFMPEG, "-hide_banner", "-encoders").stdout:
        raise SystemExit("This FFmpeg build lacks the libmp3lame encoder.")
    OUTPUT.mkdir(exist_ok=True)
    (ROOT / "stems").mkdir(exist_ok=True)
    ASSETS.mkdir(exist_ok=True)

    for script in (
        "../trailer/audio/overture.py",
        "drums/engine_room.py",
        "guitar.py",
        "synth.py",
        "mix.py",
    ):
        print(f"Rendering {script}", flush=True)
        subprocess.run([sys.executable, "-B", "-X", "utf8", script], cwd=ROOT, check=True)

    game = master("play", "Afterdark", 2_560_000, -14.5)
    master("spot", "Trailer-Master", 1_440_000, -14)
    mp3 = OUTPUT / "Afterdark.mp3"
    run(
        FFMPEG,
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-i",
        game,
        "-metadata",
        "title=Afterdark",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "160k",
        "-ar",
        "48000",
        mp3,
    )
    verify(mp3, -14.5)
    mp3.replace(ASSETS / mp3.name)
    print("Ready: darkscore/output/{Afterdark,Trailer-Master}.wav and assets/Afterdark.mp3")


if __name__ == "__main__":
    main()
