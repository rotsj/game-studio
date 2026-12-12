"""Original 48 kHz mono chamber score and Foley. Outputs deterministic Ogg/Opus."""

import sys, subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT.parents[2] / "asset-production/tools"))
from audio import clock, modes, burst, page, impact, band, RATE, TAU

OUT = ROOT / "public/sound"
OUT.mkdir(exist_ok=True)


def write(name, samples, rate):
    samples = np.clip(samples, -0.85, 0.85)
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
            "1",
            "-i",
            "pipe:0",
            "-c:a",
            "libopus",
            "-vbr",
            "on",
            "-b:a",
            rate,
            "-fflags",
            "+bitexact",
            "-flags:a",
            "+bitexact",
            str(OUT / (name + ".ogg")),
        ],
        input=samples.astype("<f4").tobytes(),
        check=True,
    )


def voice(sec, hz, era, bowed):
    t = clock(sec)
    a = 0.13 if bowed else 0.008
    env = (
        (1 - np.exp(-t / a))
        * np.exp(-t / (sec * 0.68 if bowed else 0.55))
        * np.minimum(1, (sec - t) / 0.17)
    )
    phi = TAU * hz * t + 0.18 * np.sin(TAU * (4.7 + era * 0.1) * t)
    harmonics = [
        1,
        0.23 + era * 0.018,
        0.16 if bowed else 0.10,
        0.06,
        0.035 + era * 0.004,
    ]
    return env * sum(v * np.sin(k * phi) for k, v in enumerate(harmonics, 1))


def mix(loop, at, note):
    at = round(at * RATE) % len(loop)
    end = min(len(loop) - at, len(note))
    loop[at : at + end] += note[:end]
    if end < len(note):
        loop[: len(note) - end] += note[end:]


def track(era, rng):
    score = np.zeros(50 * RATE)
    tonic = [146.83, 130.81, 164.81, 146.83, 123.47, 174.61][era]
    # The same descending minor-third/major-second signature returns in each stanza.
    for verse in range(4):
        t = verse * 12.5
        chord = [0, -5, -2, 0][verse]
        for j, (beat, step) in enumerate(
            [(0, 7), (1.6, 4), (3.1, 2), (6.2, 0), (8.2, 2), (9.7, -3)]
        ):
            hz = tonic * 2 ** ((step + chord) / 12)
            mix(score, t + beat, voice(2.4, hz, era, True) * 0.19)
            if era >= 2:
                mix(score, t + beat + 0.13, voice(0.95, hz * 2, era, False) * 0.065)
        for j in range(4 + era):
            mix(
                score,
                t + j * 12.5 / (4 + era),
                voice(
                    1.7,
                    tonic * 0.5 * 2 ** ((chord + [0, 7, 12, 7][j % 4]) / 12),
                    era,
                    False,
                )
                * 0.16,
            )
        if era >= 3:
            mix(
                score,
                t + 4.3,
                voice(4, tonic * 2 ** ((chord + 7) / 12), era, True) * 0.08,
            )
    room = np.zeros(45 * RATE)
    t = clock(45)
    # Continuous chamber air with slow cyclic breath, distant pigeons and cloth rustle.
    room += (
        band(len(t), rng, 170 + 42 * era, 90)
        * 0.023
        * (0.8 + 0.2 * np.sin(TAU * t / 45))
    )
    room += band(len(t), rng, 740 + 60 * era, 260) * 0.009
    for j in range(4 + era):
        at = (4.5 + j * 5.7) % 45
        f = clock(0.85)
        note = (
            np.sin(
                TAU * ((310 + era * 16) * f + 17 * f * f) + 0.6 * np.sin(TAU * 2.7 * f)
            )
            * np.sin(np.pi * f / 0.85) ** 2
        )
        mix(room, at, note * 0.024)
    write(f"theme-{era}", score, "44k")
    write(f"room-{era}", room, "28k")


def effects(i, rng):
    hz = [185, 196, 220, 207.65, 174.61, 233.08][i]
    t = clock(0.65)
    rub = band(len(t), rng, 2100 + i * 120, 690)
    write(
        f"quill-{i}",
        rub
        * (
            burst(t, 0.01, 0.04)
            + 0.7 * burst(t, 0.10, 0.08)
            + 0.6 * burst(t, 0.22, 0.04)
        )
        * 0.15,
        "48k",
    )
    write(
        f"arrive-{i}",
        page(t, rng) * 0.52 + np.sin(TAU * hz * 2 * t) * burst(t, 0.05, 0.22) * 0.16,
        "48k",
    )
    write(
        f"choice-{i}",
        modes(t, [(hz, 0.26), (hz * 2, 0.09), (hz * 3, 0.04)]) * burst(t, 0.003, 0.15),
        "48k",
    )
    write(f"seal-{i}", impact(t, rng) * 0.39, "48k")
    write(
        f"wax-{i}",
        impact(t, rng) * 0.32
        + rub * burst(t, 0.038, 0.018) * 0.16
        + modes(t, [(hz * 0.5, 0.25), (hz * 0.75, 0.05)]) * burst(t, 0.065, 0.18),
        "48k",
    )
    motif = np.zeros(round(1.9 * RATE))
    for j, k in enumerate([7, 4, 2]):
        mix(motif, j * 0.44, voice(0.82, hz * 2 ** (k / 12), i, True) * 0.27)
    write(f"crest-{i}", motif, "52k")


if __name__ == "__main__":
    for i in range(6):
        rng = np.random.default_rng(4130 + i)
        track(i, rng)
        effects(i, rng)
