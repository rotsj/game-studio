"""Original 48 kHz harbour score and Foley. Run from the game directory."""

import json
import subprocess
import sys
import tempfile
from pathlib import Path
import numpy as np

GAME = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(GAME.parents[2] / "asset-production" / "tools"))
from audio import RATE, TAU, band, burst, clock, modes, master

OUT = GAME / "public" / "audio"
OUT.mkdir(exist_ok=True)
credits = {}


def export(name, signal, seed, peak, rate, loop=False):
    signal -= signal.mean()
    if not loop:
        signal[:96] *= np.linspace(0, 1, 96)
        signal[-960:] *= np.linspace(1, 0, 960)
    signal *= 10 ** (peak / 20) / max(np.abs(signal).max(), 1e-8)
    with tempfile.TemporaryDirectory(dir=GAME / "scripts") as scratch:
        wav = Path(scratch) / "master.wav"
        master(wav, signal)
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-i",
                str(wav),
                "-fflags",
                "+bitexact",
                "-flags:a",
                "+bitexact",
                "-map_metadata",
                "-1",
                "-c:a",
                "libopus",
                "-b:a",
                rate,
                "-vbr",
                "off",
                str(OUT / (name + ".ogg")),
            ],
            check=True,
        )
    credits[name] = dict(seed=seed, peakDbfs=peak, rate=RATE, samples=len(signal), loop=loop)


def bell(t, freq, notes):
    out = np.zeros(len(t))
    for at, factor, strength in notes:
        x = t - at
        for partial, amp, decay in [
            (1, 0.7, 0.25),
            (2.01, 0.22, 0.19),
            (2.72, 0.14, 0.12),
            (4.13, 0.09, 0.08),
        ]:
            out += strength * amp * np.sin(TAU * freq * factor * partial * x) * burst(t, at, decay)
    return out


def cues():
    for i in range(3):
        rng = np.random.default_rng(42 + i)
        t = clock(0.43)
        swash = band(len(t), rng, 910 + 90 * i, 590) * np.sin(np.pi * t / 0.43) ** 1.5
        knock = modes(t, [(135 + 8 * i, 0.65), (289 + 9 * i, 0.32), (740, 0.08)]) * burst(
            t, 0.006, 0.052
        )
        export(f"oar-{i+1}", 0.22 * swash + knock, 42 + i, -12, "56k")
        t = clock(0.8)
        export(
            f"lantern-{i+1}",
            bell(t, 440 * 2 ** (i / 12), [(0, 1, 1), (0.077, 2, 0.19)]),
            0,
            -11,
            "56k",
        )
        t = clock(0.65)
        foam = band(len(t), rng, 630 + 100 * i, 420) * burst(t, 0.016, 0.14)
        snap = modes(t, [(110 - i * 7, 0.82), (186, 0.45), (341, 0.32)]) * burst(t, 0, 0.07)
        export(f"strike-{i+1}", snap + 0.35 * foam, 42 + i, -10, "56k")
    for name, pitch, notes in [
        ("route", 280, [(0, 1, 1)]),
        ("tide", 220, [(0.01, 1, 0.6), (0.07, 1.5, 0.18)]),
        ("wait", 165, [(0, 1, 0.7), (0.13, 0.75, 0.48)]),
        ("ward-earned", 391, [(0, 1, 0.65), (0.08, 1.5, 0.7), (0.18, 2, 0.6)]),
        ("ward-spent", 261.63, [(0, 1.41, 0.7), (0.065, 1.1, 0.5), (0.13, 0.75, 0.8)]),
        ("arrival", 440, [(0, 1, 0.7), (0.12, 1.5, 0.8)]),
        ("watch-clear", 330, [(0, 1, 0.75), (0.15, 1.25, 0.7), (0.34, 1.5, 0.6)]),
        ("medal", 659, [(0, 1, 0.65), (0.09, 1.25, 0.5)]),
        ("unlock", 392, [(0, 1, 0.6), (0.12, 2, 0.7)]),
        ("hull-loss", 110, [(0, 1, 0.88), (0.2, 0.8, 0.55), (0.41, 0.6, 0.35)]),
    ]:
        t = clock(0.38 if name == "route" else 1.18)
        export(name, bell(t, pitch, notes), 0, -18 if name in ["tide", "route"] else -12, "48k")


def sea(name, seconds, strength, seed):
    t = clock(seconds)
    rng = np.random.default_rng(seed)
    cycle = lambda n, phase: 0.5 + 0.5 * np.sin(TAU * n * t / seconds + phase)
    wash = band(len(t), rng, 340 + 115 * strength, 250) * (0.22 + 0.55 * cycle(11, 0.6) ** 2)
    wash += band(len(t), rng, 1500, 650) * (0.1 + 0.22 * strength) * cycle(15, 0.1) ** 4
    for at in [8, seconds * 0.67]:
        x = (t - at) % seconds
        env = np.sin(np.pi * np.clip(x / 1.1, 0, 1)) ** 2
        # The double cry glides down, unlike the steady register of a lantern bell.
        wash += (
            env
            * 0.19
            * np.sin(TAU * (780 * x + 170 * np.log1p(x * 3)))
            * (1 - 0.9 * np.exp(-(((x - 0.54) / 0.09) ** 2)))
        )
    for at in [3.4, seconds * 0.35, seconds * 0.85]:
        x = (t - at) % seconds
        wash += (
            0.2 * np.sin(TAU * (155 * x + 21 * x * x)) * np.sin(TAU * 36 * x) * burst(x, 0, 0.19)
        )
    export(name, wash, seed, -16, "40k", True)


def concertina():
    beat = 60 / 64
    t = clock(32 * beat)
    out = np.zeros(len(t))

    def note(at, length, midi, voice, amp):
        start = round(at * beat * RATE)
        n = round(length * beat * RATE)
        x = np.arange(n) / RATE
        f = 440 * 2 ** ((midi - 69) / 12)
        env = np.minimum(1, x / 0.08) * np.minimum(1, (n / RATE - x) / 0.13)
        if voice == "reed":
            v = modes(
                x, [(f, 0.63), (f * 1.004, 0.26), (f * 2, 0.24), (f * 3, 0.19), (f * 5, 0.07)]
            ) * (0.86 + 0.14 * np.sin(TAU * 3.1 * x))
        else:
            v = modes(
                x, [(f, 0.72), (f * 1.001, 0.4), (f * 2, 0.32), (f * 3, 0.15), (f * 4, 0.08)]
            ) * (1 - np.exp(-x / 0.15))
        out[start : start + n] += env * v * amp

    for bar, root in enumerate([50, 46, 53, 48, 50, 43, 45, 50]):
        note(bar * 4, 3.8, root - 12, "strings", 0.43)
        note(bar * 4 + 1.05, 2.7, root - 5, "strings", 0.24)
    for at, beats, midi in [
        (0, 1.8, 62),
        (2, 1.4, 65),
        (4, 2.8, 67),
        (7, 0.7, 65),
        (8, 1.7, 65),
        (10, 1.7, 69),
        (12, 2.7, 67),
        (15, 0.8, 64),
        (16, 2.2, 62),
        (18.5, 1.2, 60),
        (20, 2.7, 58),
        (23, 0.7, 60),
        (24, 1.5, 61),
        (26, 1.7, 64),
        (28, 3.7, 62),
    ]:
        note(at, beats, midi, "reed", 0.43)
    export("watch-song", out, 0, -15, "48k", True)


if __name__ == "__main__":
    cues()
    sea("calm", 80, 0.25, 130)
    sea("rough", 80, 0.7, 131)
    sea("storm", 40, 1.25, 132)
    concertina()
    (GAME / "scripts" / "audio-inventory.json").write_text(json.dumps(credits, indent=2) + "\n")
