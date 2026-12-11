"""Compose 4 x 80 second scores and the hydrofoil's contact instruments."""

import math
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

OUT = (
    Path(__file__).resolve().parents[2]
    / "game-portfolio/games/05-countercurrent/public/audio"
)
OUT.mkdir(exist_ok=True)


def write(name, data, rate, quality):

    subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(rate),
            "-ac",
            "1",
            "-i",
            "-",
            "-map_metadata",
            "-1",
            "-c:a",
            "libvorbis",
            "-q:a",
            str(quality),
            str(OUT / (name + ".ogg")),
        ],
        input=data.astype("<f4").tobytes(),
        check=True,
    )


def noise(rng, n, cut, sr):
    return sosfilt(butter(2, cut, fs=sr, output="sos"), rng.normal(0, 1, n))


def note(hz, t):
    return np.sin(math.tau * hz * t)


rate = 48000
cues = [
    "launch",
    "pressure",
    "centre",
    "edge",
    "surge-start",
    "surge-loop",
    "surge-end",
    "scrape",
    "impact",
    "qualify",
    "finish",
    "failure",
]
for i, name in enumerate(cues):
    dur = [0.28, 0.09, 0.24, 0.14, 0.23, 0.8, 0.23, 0.23, 0.21, 0.56, 0.81, 0.62][i]
    t = np.arange(round(dur * rate)) / rate
    rng = np.random.default_rng(520 + i)
    airy = noise(rng, len(t), 2600, rate)
    env = (1 - np.exp(-150 * t)) * np.exp(-t * 4 / dur)
    if i in (0, 1, 4, 5, 6, 7, 8):
        f = [90, 220, 0, 0, 96, 109, 132, 72, 48][i]
        sweep = (100 if i in (0, 4) else -38) * t**2
        sig = (0.26 * note(1, f * t + sweep) + 0.42 * airy) * env
        if i == 5:
            sig = (0.07 * airy + 0.1 * note(110, t)) * (
                0.8 + 0.2 * np.cos(5 * math.tau * t)
            )
    else:
        harmony = {
            2: [660, 990],
            3: [352],
            9: [392, 493.88, 587.33],
            10: [392, 493.88, 587.33, 783.99],
            11: [246.94, 196, 146.83],
        }[i]
        sig = np.zeros(len(t))
        for j, hz in enumerate(harmony):
            u = np.maximum(0, t - j * dur * 0.16)
            sig += (
                0.22
                * (note(hz, u) + 0.25 * note(hz * 2.01, u))
                * np.exp(-u * 6 / dur)
                * (1 - np.exp(-u * 200))
            )
        sig += airy * env * 0.06
    sig *= np.clip((dur - t) * 150, 0, 1) * np.clip(t * 200, 0, 1)
    write(name, sig, rate, 3)
rate = 24000
bars = 40
beat = 0.5
for arrangement, base in enumerate([43, 46, 41, 48]):
    rng = np.random.default_rng(1834 + arrangement)
    stems = [np.zeros(80 * rate) for k in range(3)]

    def add(stem, at, tone):
        start = round(at * rate)
        ids = (np.arange(len(tone)) + start) % len(stem)
        stem[ids] += tone

    for bar in range(bars):
        root = base + ([0, 5, 3, 7, 0, 8, 5, 2][(bar // 2 + arrangement) % 8])
        for pulse in range(4):
            at = bar * 2 + pulse * beat
            hz = 440 * 2 ** ((root - 69) / 12)
            if pulse in (0, 2):
                t = np.arange(round(0.87 * rate)) / rate
                env = np.minimum(1, t / 0.052) * np.exp(-3.7 * t)
                add(stems[0], at, 0.15 * env * (note(hz, t) + 0.25 * note(hz * 2, t)))
            if (bar + pulse) % 3 != 1:
                t = np.arange(round(0.92 * rate)) / rate
                interval = [12, 19, 15, 22, 17, 14][(bar + 2 * pulse + arrangement) % 6]
                pitch = hz * 2 ** (interval / 12)
                add(
                    stems[0],
                    at + 0.25,
                    0.10
                    * np.minimum(1, t / 0.014)
                    * np.exp(-5 * t)
                    * (note(pitch, t) + 0.27 * note(pitch * 2.002, t)),
                )
            t = np.arange(round(0.28 * rate)) / rate
            brush = (
                noise(rng, len(t), 3700, rate) - noise(rng, len(t), 680, rate) * 0.25
            )
            add(
                stems[1],
                at + (pulse % 2) * 0.08,
                0.14 * brush * np.minimum(1, t / 0.015) * np.exp(-18 * t),
            )
            t = np.arange(round(0.32 * rate)) / rate
            add(
                stems[2],
                at,
                0.17
                * np.sin(math.tau * (55 * t + 0.92 * (1 - np.exp(-13 * t))))
                * np.exp(-12 * t)
                * np.minimum(1, t / 0.006),
            )
            t = np.arange(round(0.34 * rate)) / rate
            add(
                stems[2],
                at + 0.25,
                0.08
                * note(hz * 2 ** ([7, 12, 10, 14][pulse] / 12), t)
                * np.exp(-11 * t)
                * np.minimum(1, t / 0.011),
            )
    t = np.arange(len(stems[0])) / rate
    stems[0] += (
        0.032 * noise(rng, len(t), 2100, rate) * (0.6 - 0.4 * np.cos(math.tau * t / 8))
    )
    for j, key in enumerate(["calm", "charge", "sprint"]):
        # Brief endpoint taper avoids an encoder or hardware click.
        stems[j] *= np.minimum(1, np.minimum(t, 80 - t) * 40)
        write(f"reach-{arrangement+1}-{key}", stems[j], rate, -1)
import json

(OUT / "score.json").write_text(
    json.dumps(
        {
            "effects": cues,
            "effectHz": 48000,
            "scoreHz": rate,
            "loopStart": 0,
            "loopEnd": 80,
            "stems": ["calm", "charge", "sprint"],
            "arrangements": [
                "Estuary light",
                "Through the cut",
                "Greywater",
                "Renegade run",
            ],
            "courseArrangement": [i % 4 + 1 for i in range(18)],
        },
        indent=2,
    )
)
