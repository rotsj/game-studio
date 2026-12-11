"""Greenbank at 68 BPM. Synthesize original 48 kHz mono Ogg Opus and document PCM levels."""

from pathlib import Path
import json
import subprocess
import sys
import tempfile
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from tools.audio import RATE, TAU, clock, band, burst, modes, master

OUT = HERE.parents[1] / "game-portfolio/games/02-kilnkeeper/public/audio"
OUT.mkdir(exist_ok=True, parents=True)
CUES = [
    "select",
    "clay",
    "stoke",
    "vent",
    "fire",
    "exact",
    "near",
    "crack",
    "synergy",
    "win",
    "fail",
]


def effect(name, variant, rng):
    stretch = 1 + variant * 0.065
    t = clock((0.85 if name in ["exact", "synergy", "win", "fail"] else 0.45) * stretch)

    def ring(pitch, tail=0.1, at=0):
        hz = pitch * stretch
        return modes(
            t - at, [(hz, 0.75), (hz * 2.37, 0.17), (hz * 4.12, 0.08)]
        ) * burst(t, at, tail)

    def rub(center, width, at, tail):
        return band(len(t), rng, center, width) * burst(t, at, tail)

    if name == "select":
        return ring(415, 0.06) + 0.24 * rub(2400, 940, 0.008, 0.035)
    if name == "clay":
        return ring(245, 0.052) + 0.6 * rub(630, 210, 0.013, 0.043)
    if name == "stoke":
        return (
            0.85 * rub(330, 150, 0.013, 0.095)
            + 0.24 * rub(1590, 750, 0.03, 0.067)
            + ring(105, 0.04)
        )
    if name == "vent":
        return (
            0.64 * rub(2800, 640, 0, 0.104)
            + 0.31 * rub(800, 350, 0.021, 0.10)
            + ring(322, 0.026)
        )
    if name == "fire":
        return (
            ring(150, 0.045)
            + 0.28 * rub(1880, 770, 0.02, 0.018)
            + 0.77 * ring(280, 0.060, 0.102)
        )
    if name == "exact":
        return ring(780, 0.15) + 0.37 * ring(1560, 0.22, 0.031)
    if name == "near":
        return ring(390, 0.065) + 0.34 * rub(880, 320, 0.014, 0.081)
    if name == "crack":
        return (
            rub(1950, 900, 0, 0.010)
            + 0.70 * rub(900, 400, 0.026, 0.016)
            + ring(420, 0.034, 0.068)
        )
    notes = {
        "synergy": [523, 659, 784],
        "win": [392, 493.88, 587.33, 783.99],
        "fail": [349.23, 293.66, 220],
    }[name]
    return sum(ring(pitch, 0.12, i * 0.115) for i, pitch in enumerate(notes))


def arrangement(index, rng):
    # Two beds and two marimba variants. All tails return to the head; beats are never time-stretched.
    t = clock(75)
    result = np.zeros(len(t))

    def event(at, length, fn):
        x = clock(length)
        pos = (round(at * RATE) + np.arange(len(x))) % len(t)
        result[pos] += fn(x)

    if index < 2:
        result += 0.45 * band(len(t), rng, 103 + index * 14, 28) + 0.12 * band(
            len(t), rng, 380, 95
        )
        result *= 0.78 + 0.22 * np.cos(TAU * t / 75)
        for k in range(24):
            at = rng.uniform(0, 75)
            event(
                at,
                0.42,
                lambda x: 0.52
                * band(len(x), rng, 1370, 510)
                * np.sin(np.pi * x / 0.42) ** 2,
            )
        for k in range(75):
            at = rng.uniform(10, 32) if index == 0 else rng.uniform(27, 65)
            hz = rng.uniform(900, 1900)
            event(at, 0.23, lambda x: 0.22 * np.sin(TAU * hz * x) * burst(x, 0, 0.032))
    else:
        roots = [[50, 53, 55, 48], [50, 57, 55, 53]][index - 2]
        for bar in range(20):
            root = roots[bar % 4]
            for beat, interval, amp in [(0, 0, 0.45), (1.5, 12, 0.27), (2.5, 7, 0.21)]:
                if bar % 3 == 1 and beat == 1.5:
                    continue
                hz = 440 * 2 ** ((root + interval - 69) / 12)
                event(
                    (bar * 4 + beat) * 60 / 68,
                    1.65,
                    lambda x: amp
                    * modes(x, [(hz, 1), (hz * 3.97, 0.27), (hz * 9.94, 0.035)])
                    * burst(x, 0, 0.26),
                )
    return result


def build():
    meta = {}
    with tempfile.TemporaryDirectory() as folder:

        def save(name, pcm, loop, peak):
            pcm = pcm - pcm.mean()
            if not loop:
                pcm[:96] *= np.linspace(0, 1, 96)
                pcm[-480:] *= np.linspace(1, 0, 480)
            pcm *= 10 ** (peak / 20) / max(abs(pcm))
            wav = Path(folder) / "studio.wav"
            master(wav, pcm)
            file = OUT / (name + ".ogg")
            subprocess.run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-loglevel",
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
                    "28k" if loop else "58k",
                    str(file),
                ],
                check=True,
            )
            meta[name] = dict(
                rate=RATE,
                channels=1,
                samples=len(pcm),
                peakDbFS=peak,
                rmsDbFS=round(10 * np.log10(np.mean(pcm**2)), 2),
                loopSamples=[0, len(pcm)] if loop else None,
                bytes=file.stat().st_size,
            )

        for n, name in enumerate(CUES):
            for v in range(2):
                save(
                    f"{name}-{v}",
                    effect(name, v, np.random.default_rng(900 + n * 7 + v)),
                    False,
                    -8 if name in ["win", "crack", "fire"] else -11,
                )
        for n, name in enumerate(["kiln", "rain", "marimba", "porcelain"]):
            save(
                name,
                arrangement(n, np.random.default_rng(620 + n)),
                True,
                -20 if n < 2 else -17,
            )
    (HERE / "audio.json").write_text(json.dumps(meta, indent=2) + "\n")


if __name__ == "__main__":
    build()
