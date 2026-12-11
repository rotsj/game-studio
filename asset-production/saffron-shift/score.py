"""Original 48 kHz market instrumentals and kitchen sounds. Run from any directory."""

from pathlib import Path
import json
import math
import subprocess
import sys
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
from audio import RATE, TAU, clock, band, burst, modes

OUT = HERE.parents[1] / "game-portfolio/games/28-saffron-shift/public/bistro"
RNG = np.random.default_rng(28714)


def encode(name, samples, rate):
    data = np.ascontiguousarray(samples, dtype="<f4")
    channels = samples.shape[1] if samples.ndim == 2 else 1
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
            str(RATE),
            "-ac",
            str(channels),
            "-i",
            "pipe:0",
            "-c:a",
            "aac",
            "-b:a",
            rate,
            "-movflags",
            "+faststart",
            str(OUT / (name + ".m4a")),
        ],
        input=data.tobytes(),
        check=True,
    )


def pluck(pitch, duration, soft=False):
    t = clock(duration)
    f = 440 * 2 ** ((pitch - 69) / 12)
    env = (-np.expm1(-t / 0.006)) * np.exp(-t / (0.42 if soft else 0.29))
    partials = sum(
        np.sin(TAU * f * k * t + 0.04 * k) * np.exp(-t * k * 0.8) / (k**1.55)
        for k in range(1, 8)
    )
    return (partials + np.sin(TAU * f * 1.002 * t) * 0.17) * env


def music(name, bpm, progression, motif, busy):
    beat = 60 / bpm
    secs = beat * 96
    size = round(secs * RATE)
    stereo = np.zeros((size, 2), dtype="float32")

    def put(at, wave, gain, pan):
        start = round(at * beat * RATE) % size
        for ch, level in [(0, math.sqrt(1 - pan)), (1, math.sqrt(pan))]:
            first = min(size - start, len(wave))
            stereo[start : start + first, ch] += gain * level * wave[:first]
            if first < len(wave):
                stereo[: len(wave) - first, ch] += gain * level * wave[first:]

    for bar in range(24):
        root = progression[bar % len(progression)]
        for offset, interval in [(0, 0), (2, 7)]:
            put(4 * bar + offset, pluck(root + interval, 1.3, True), 0.18, 0.43)
        for ix, interval in enumerate(motif[bar % len(motif)]):
            if interval is None:
                continue
            wave = pluck(root + 12 + interval, 1.45)
            at = 4 * bar + ix * 0.5
            put(at, wave, 0.22 if ix % 2 == 0 else 0.145, 0.63)
            put(at + 0.31, wave, 0.031, 0.18)
        for j in range(8):
            if busy == 0 and j not in [2, 6]:
                continue
            t = clock(0.15)
            sh = band(len(t), RNG, 3800, 1600) * burst(t, 0.002, 0.025)
            put(4 * bar + j / 2, sh, 0.035 if j % 2 else 0.022, 0.25)
        for j in [0, 1.5, 3] if busy == 2 else [0, 2.5] if busy == 1 else [0]:
            t = clock(0.28)
            skin = np.sin(TAU * (82 * t + 0.95 * (-np.expm1(-t / 0.037)))) * burst(
                t, 0.001, 0.063
            )
            put(4 * bar + j, skin, 0.19, 0.51)
    encode(name, stereo, "128k")
    return secs


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    loops = {
        "market": music(
            "market",
            90,
            [50, 48, 46, 45],
            [
                [7, None, 10, None, 5, 7, None, 3],
                [3, None, 7, 10, None, None, 7, None],
                [5, None, 3, None, 7, None, 10, None],
                [7, 5, 3, None, None, 2, 0, None],
            ],
            1,
        ),
        "rush": music(
            "rush",
            96,
            [50, 53, 48, 45],
            [
                [0, 7, 10, None, 12, 10, 7, 5],
                [3, None, 7, 10, 7, None, 5, 3],
                [7, 3, 5, 7, 10, None, 7, 3],
                [5, None, 3, 2, 0, 7, None, 5],
            ],
            2,
        ),
        "midnight": music(
            "midnight",
            80,
            [50, 46, 48, 45],
            [
                [0, None, None, 7, None, None, 3, None],
                [3, None, None, None, 2, None, None, None],
                [7, None, 5, None, None, None, 3, None],
                [2, None, None, None, 0, None, None, None],
            ],
            0,
        ),
    }
    cue_names = [
        "ticket",
        "grill",
        "oven",
        "pot",
        "ready",
        "scrub",
        "serve",
        "burn",
        "blackout",
        "loss",
        "wait",
        "denied",
        "open",
        "close",
        "win",
    ]
    waves = []
    for name in cue_names:
        t = clock(1)
        metal = lambda f: modes(t, [(f, 0.5), (f * 2.61, 0.21), (f * 3.98, 0.1)])
        noise = band(len(t), RNG, 2600, 1800)
        if name == "ticket":
            w = noise * (burst(t, 0.01, 0.025) + 0.4 * burst(t, 0.08, 0.05))
        elif name in ["grill", "pot", "scrub"]:
            center = {"grill": 2900, "pot": 4400, "scrub": 1450}[name]
            w = band(len(t), RNG, center, 1000) * (
                0.42 * burst(t, 0.01, 0.12) + 0.35 * burst(t, 0.12, 0.08)
            )
        elif name == "oven":
            w = metal(206) * burst(t, 0.01, 0.055) + 0.65 * noise * burst(
                t, 0.05, 0.022
            )
        elif name in ["ready", "serve", "open", "win", "close"]:
            tune = {
                "ready": [82, 89],
                "serve": [74, 78, 81],
                "open": [62, 69, 74],
                "close": [65, 62, 57],
                "win": [74, 78, 81, 86],
            }[name]
            w = np.zeros_like(t)
            for j, n in enumerate(tune):
                f = 440 * 2 ** ((n - 69) / 12)
                w += metal(f) * burst(t, 0.006 + j * 0.10, 0.17)
        elif name in ["burn", "blackout", "loss", "denied"]:
            f = {"burn": 147, "blackout": 90, "loss": 110, "denied": 185}[name]
            w = (metal(f) + 0.4 * noise) * burst(t, 0.01, 0.095) + 0.48 * metal(
                f * 0.77
            ) * burst(t, 0.19, 0.13)
        else:
            w = metal(330) * burst(t, 0.004, 0.026)
        waves.append(0.65 * w / max(0.65, np.max(np.abs(w))))
    encode("calls", np.concatenate(waves), "96k")
    beds = ["quiet", "crowded", "grill-loop", "oven-loop", "pot-loop"]
    tracks = []
    for idx, _ in enumerate(beds):
        t = clock(4)
        low = band(
            len(t),
            RNG,
            [185, 450, 1850, 230, 3100][idx],
            [90, 340, 1000, 145, 1300][idx],
        )
        mod = 0.53 + 0.21 * np.sin(TAU * t * (idx + 1) * 0.5)
        w = low * mod + 0.25 * band(len(t), RNG, 900, 330)
        tracks.append(0.45 * w / max(0.01, np.max(np.abs(w))))
    encode("room", np.concatenate(tracks), "80k")
    (HERE / "audio.json").write_text(
        json.dumps(
            {
                "sampleRate": RATE,
                "scoreSeconds": loops,
                "cueSeconds": dict(zip(cue_names, range(len(cue_names)))),
                "roomSeconds": {name: 4 * i for i, name in enumerate(beds)},
                "roomLoopLength": 4,
            },
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    main()
