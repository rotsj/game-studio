"""Render 48 kHz PCM masters into .cache/masters and encode the cabinet's AAC banks."""

import sys, subprocess, wave, json
from pathlib import Path
import numpy as np

GAME = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(GAME.parents[2] / "asset-production"))
from tools.audio import RATE, TAU, clock, burst, modes, band

OUT = GAME / "public/cabinet"
OUT.mkdir(exist_ok=True)
MASTERS = GAME / ".cache/masters"
MASTERS.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(21042)


def encode(name, a):
    a = np.clip(a, -1, 1)
    f = MASTERS / (name + ".wav")
    with wave.open(str(f), "wb") as w:
        w.setparams((1 if a.ndim == 1 else 2, 2, RATE, 0, "NONE", "not compressed"))
        w.writeframes((a * 32767).astype("<i2").tobytes())
    subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(f),
            "-c:a",
            "aac",
            "-b:a",
            "144k" if a.ndim == 2 else "96k",
            "-movflags",
            "+faststart",
            str(OUT / (name + ".m4a")),
        ],
        check=True,
    )


def resonance(t, hz, decay):
    return burst(t, 0, decay) * modes(
        t, [(hz, 0.67), (hz * 2.013, 0.23), (hz * 4.06, 0.1)]
    )


def effects():
    cues = {}
    pieces = []
    samples = 0

    def add(name, a):
        nonlocal samples
        a *= np.minimum(1, np.maximum(0, (np.arange(len(a))[::-1]) / 550))
        a *= 0.68 / (max(abs(a)) + 0.001)
        cues[name] = [round(samples / RATE, 5), round(len(a) / RATE, 5)]
        pieces.extend([a, np.zeros(RATE // 10)])
        samples += len(a) + RATE // 10

    for i in range(3):
        t = clock(0.11 + 0.045 * i)
        add(
            "rail" + str(i),
            band(len(t), rng, 800 + 450 * i, 550) * burst(t, 0, 0.009)
            + resonance(t, 203 + 70 * i, 0.023 + 0.008 * i),
        )
    for i in range(2):
        t = clock(0.15)
        add(
            "coil" + str(i),
            resonance(t, 93 + i * 23, 0.035)
            + band(len(t), rng, 1200, 650) * burst(t, 0.003, 0.012)
            + 0.45 * resonance(t - 0.054, 164 + i * 22, 0.019),
        )
    t = clock(0.32)
    add(
        "spring",
        np.sin(TAU * (97 * t + 5.4 * np.log(1 + 24 * t))) * burst(t, 0, 0.068)
        + 0.52 * band(len(t), rng, 1650, 500) * burst(t, 0.023, 0.04),
    )
    for i, n in enumerate([0, 2, 4, 7, 9, 12]):
        t = clock(0.46)
        add(
            "note" + str(i),
            resonance(t, 349.23 * 2 ** (n / 12), 0.112)
            + 0.12 * resonance(t, 115, 0.018),
        )
    for name, pitches, decay in [
        ("chain", [659, 988], 0.16),
        ("gate", [470, 201], 0.036),
        ("fork", [330, 495], 0.09),
        ("storm", [233, 932, 349], 0.11),
        ("echo", [620, 465], 0.13),
        ("dual", [293, 392, 587], 0.11),
        ("drain", [177, 91, 53], 0.07),
        ("won", [349, 440, 523, 698], 0.20),
        ("lost", [349, 278, 233, 174], 0.125),
    ]:
        t = clock(0.72 if name in ["won", "lost"] else 0.45)
        add(
            name,
            sum(
                resonance(t - i * 0.067, f, decay) * 0.8**i
                for i, f in enumerate(pitches)
            ),
        )
    encode("mechanics", np.concatenate(pieces))
    (GAME / "src/cues.json").write_text(json.dumps(cues, indent=2) + "\n")


def idents():
    lines = [
        [0, 4, 7, 11, 7, 4, 2, 0],
        [0, 2, 5, 9, 7, 5, 2, -3],
        [0, 3, 7, 10, 5, 2, 3, 0],
        [0, 7, 9, 4, 2, 7, 4, 0],
        [0, 5, 7, 12, 9, 7, 5, 2],
        [0, 3, 5, 7, 12, 10, 7, 0],
    ]
    for family, notes in enumerate(lines):
        beat = 0.4
        samples = round(32 * beat * RATE)
        out = np.zeros((samples, 2))
        base = [174.61, 146.83, 196, 164.81, 155.56, 185][family]

        def place(at, a, pan):
            indices = (np.arange(len(a)) + round(at * RATE)) % samples
            out[indices, 0] += a * (1 - pan)
            out[indices, 1] += a * pan

        for bar in range(8):
            root = base * 2 ** ([0, -5, -3, -5, 0, -3, -5, 0][bar] / 12)
            for step in [0, 2, 3.5]:
                t = clock(0.57)
                place(
                    (4 * bar + step) * beat, resonance(t, root / 2, 0.14) * 0.51, 0.49
                )
            for j, step in enumerate(
                [0, 0.75, 2, 3.25] if bar % 2 == 0 else [0.5, 1.5, 2.75]
            ):
                hz = (
                    root
                    * 2 ** (notes[(bar + 2 * j) % 8] / 12)
                    * (2 if j % 2 == 0 else 1)
                )
                t = clock(0.93)
                a = resonance(t, hz, 0.16 + 0.025 * family) * 0.37
                place((bar * 4 + step) * beat, a, 0.34 + 0.14 * (j % 3))
                place((bar * 4 + step + 0.48) * beat, a * 0.16, 0.71)
            t = clock(1.3)
            place(
                (bar * 4) * beat,
                0.07
                * burst(t, 0, 0.52)
                * np.sin(TAU * (root * 0.998 * t + root * 0.19 * t * t)),
                0.55,
            )
        encode("ident-" + str(family), out)
    t = clock(2)
    for i in range(2):
        noise = band(len(t), rng, 310 + i * 270, 175)
        a = (
            0.032 * np.sin(TAU * (50 + i * 10) * t)
            + 0.015 * np.sin(TAU * 150 * t)
            + 0.014 * noise
        )
        encode("room-" + str(i), np.column_stack([a, 0.95 * a]))


if __name__ == "__main__":
    effects()
    idents()
