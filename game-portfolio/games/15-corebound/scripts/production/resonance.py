"""Render original periodic 24 kHz mono source, encode Ogg/Opus at 48 kHz playback."""

from pathlib import Path
import subprocess
import numpy as np
from scipy.ndimage import gaussian_filter1d

OUT = Path("public/sound")
OUT.mkdir(exist_ok=True)
RATE = 24000
FAMILIES = {
    "launch": (162, 0.37, 4.2, 0.35),
    "drive": (90, 0.55, 5, 0.47),
    "wall": (850, 0.15, 1.3, 0.1),
    "ore": (342, 0.23, 1.7, 0.3),
    "armor": (213, 0.52, 3.8, 0.22),
    "glass": (1192, 0.39, 1.48, 0.10),
    "anchor": (141, 0.45, 4.8, 0.44),
    "volatile": (103, 0.42, 2.4, 0.48),
    "splitter": (596, 0.26, 2.9, 0.26),
    "gravity": (249, 0.43, 1.65, 0.16),
    "collapse": (90, 0.58, 2.1, 0.64),
    "bank": (392, 0.75, 1.5, 0.1),
    "fail": (69, 0.8, 2.43, 0.2),
    "switch": (559, 0.18, 2.63, 0.18),
}


def export(name, s, bitrate):
    data = (
        np.asarray(np.clip(s, -0.98, 0.98) * 8388607, dtype="<i4")
        .view(np.uint8)
        .reshape(-1, 4)[:, :3]
        .copy()
    )
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "s24le",
            "-ar",
            str(RATE),
            "-ac",
            "1",
            "-i",
            "pipe:0",
            "-c:a",
            "libopus",
            "-b:a",
            bitrate,
            "-vbr",
            "on",
            str(OUT / (name + ".ogg")),
        ],
        input=data.tobytes(),
        check=True,
    )


for j, (name, (freq, dur, ratio, air)) in enumerate(FAMILIES.items()):
    for v in range(3):
        rng = np.random.default_rng(152011 + j * 131 + v)
        t = np.arange(int(dur * RATE)) / RATE
        f = freq * (1 + v * 0.035)
        bend = 18 if name in ["launch", "drive", "volatile", "fail"] else 0.13
        phase = 2 * np.pi * f * t + bend * (1 - np.exp(-t * 21))
        attack = np.minimum(t / 0.003, 1)
        ring = (
            np.sin(phase) * np.exp(-t * 5 / dur)
            + 0.4 * np.sin(phase * ratio) * np.exp(-t * 9 / dur)
            + 0.13 * np.sin(phase * 3.86) * np.exp(-t * 10 / dur)
        )
        grain = gaussian_filter1d(
            rng.normal(size=len(t)), 0.8 if name == "glass" else 2.8
        )
        impact = (ring * 0.42 + grain * air * np.exp(-t * 11 / dur)) * attack
        if name == "bank":
            for shift, interval in [(0.09, 1.25), (0.19, 1.5)]:
                age = np.maximum(0, t - shift)
                impact += (
                    np.sin(2 * np.pi * f * interval * age) * np.exp(-age * 10) * 0.22
                )
        export(f"{name}-{v}", impact * np.clip((dur - t) * 160, 0, 1), "34k")
for i in range(8):
    rng = np.random.default_rng(156012 + i)
    f = [65.406, 73.416, 82.407, 61.735, 69.296, 77.782, 58.27, 55][i]
    t = np.arange(RATE * 45) / RATE
    s = np.zeros(len(t))
    # Three six-beat phrases. Delay and resonance wrap at the exact loop endpoint.
    intervals = [0, 7, 10, 3, 7, 5, 0, 12, 10, 5, 3, 7]
    for j in range(24):
        start = j * 45 / 24
        age = (t - start) % 45
        note = f * 2 ** ((intervals[(j + i) % 12] + (12 if j % 3 != 0 else 0)) / 12)
        env = (1 - np.exp(-age * 14)) * np.exp(-age * (1.9 if j % 3 else 0.85))
        s += (
            env
            * (
                np.sin(2 * np.pi * note * age)
                + 0.30 * np.sin(2 * np.pi * note * 2.013 * age)
                + 0.11 * np.sin(2 * np.pi * note * 3.51 * age)
            )
            * 0.135
        )
        if j % 4 == 0:
            s += (
                np.sin(2 * np.pi * f * 0.5 * age)
                * np.minimum(age * 6, 1)
                * np.exp(-age * 0.56)
                * 0.10
            )
    export(f"score-{i}", s, "20k")
    t = np.arange(RATE * 60) / RATE
    wind = gaussian_filter1d(rng.normal(size=len(t)), 12 + i, mode="wrap")
    s = wind * (0.19 + 0.11 * np.sin(t * np.pi / 15 + i))
    for j in range(4):
        hz = round(f * (0.5 + j * 0.487) * 60) / 60
        s += 0.024 * np.sin(
            2 * np.pi * hz * t + 0.85 * np.sin(t * 2 * np.pi * (1 + j) / 60 + i)
        )
    for j in range(9):
        age = (t - rng.uniform(0, 60)) % 60
        s += (
            0.05
            * np.sin(age * 2 * np.pi * f * (2 + j % 3))
            * np.minimum(age * 30, 1)
            * np.exp(-age * 4)
        )
    export(f"cavern-{i}", s, "16k")
