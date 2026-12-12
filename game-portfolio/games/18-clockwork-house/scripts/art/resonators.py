"""Chamber waltzes, breathing rooms and thirty-six close-miked mechanical contacts."""

from pathlib import Path
import math, sys, subprocess
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT.parents[2] / "asset-production/tools"))
from audio import RATE, TAU, clock, band, burst, modes

out = ROOT / "public/atelier/sound"
out.mkdir(parents=True, exist_ok=True)


def encode(name, x, peak, rate):
    x = np.asarray(x)
    x = x * (peak / max(0.001, np.max(np.abs(x))))
    pcm = np.rint(x * 32767).astype("<i2")
    subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(RATE),
            "-ac",
            "1",
            "-i",
            "pipe:0",
            "-c:a",
            "libopus",
            "-b:a",
            rate,
            "-vbr",
            "on",
            "-map_metadata",
            "-1",
            "-fflags",
            "+bitexact",
            str(out / (name + ".ogg")),
        ],
        input=pcm.tobytes(),
        check=True,
    )


# Independent contact, resonance, attack grouping and short damped tail.
instruments = {
    "step": (121, 0.17, [0, 0.044], 0.055, 710),
    "beat": (656, 0.24, [0, 0.047, 0.11], 0.042, 1750),
    "crate": (184, 0.42, [0, 0.055, 0.12, 0.19, 0.28], 0.133, 510),
    "lever": (429, 0.30, [0, 0.08, 0.105], 0.066, 994),
    "lift": (246, 0.52, [0, 0.10, 0.20, 0.30], 0.11, 650),
    "lamp": (949, 0.32, [0, 0.08], 0.09, 2630),
    "bell": (698, 1.3, [0], 0.49, 3300),
    "alarm": (390, 0.83, [0, 0.21, 0.42], 0.21, 1955),
    "rewind": (502, 0.48, [0, 0.081, 0.14, 0.19, 0.23, 0.26], 0.215, 1740),
    "key": (879, 0.61, [0, 0.09], 0.21, 2320),
    "memory": (741, 0.91, [0, 0.085, 0.19], 0.31, 3320),
    "escape": (587, 1.15, [0, 0.105, 0.23, 0.38], 0.32, 1920),
}
for j, (name, (f, d, attacks, tail, hz)) in enumerate(instruments.items()):
    for v in range(3):
        rng = np.random.default_rng(18000 + j * 3 + v)
        t = clock(d)
        s = np.zeros_like(t)
        air = band(len(t), rng, hz, hz * 0.48)
        for i, a in enumerate(attacks):
            p = f * (1 + 0.035 * v) * (2 ** (i / 4) if j >= 9 else 0.97**i)
            b = t - a
            body = modes(
                b, [(p, 1), (p * 2.013, 0.32), (p * 3.74, 0.19), (p * 5.18, 0.075)]
            )
            s += burst(t, a, tail) * body * 0.57 + burst(
                t, a, min(tail, 0.07)
            ) * air * (0.37 if j <= 4 else 0.10)
        if name == "rewind":
            s = s[::-1]
        s *= np.minimum(1, np.minimum(t, d - t) * 155)
        encode(f"{name}-{v}", s, 0.56, "48k")
# Six authored wings reuse the opening waltz at the final door.
motifs = [
    [0, 7, 10, 7, 3, 2, 0, -2],
    [0, 4, 7, 11, 7, 4, 2, -1],
    [0, 2, 3, 7, 5, 3, -2, 0],
    [0, 7, 5, 2, 4, 7, 10, 7],
    [0, 3, 8, 7, 3, 2, 0, -4],
]


def pitch(n):
    return 440 * 2 ** ((n - 69) / 12)


for wing, mel in enumerate(motifs):
    rng = np.random.default_rng(1810 + wing)
    root = [55, 53, 57, 50, 52][wing]
    duration = 50
    score = np.zeros(RATE * duration)
    beat = duration / 96

    def note(at, n, length, g, reed=False):
        t = clock(length)
        f = pitch(n)
        phase = TAU * f * t + 0.22 * np.sin(TAU * 4.4 * t)
        env = (
            (1 - np.exp(-t / (0.085 if reed else 0.035)))
            * np.minimum(1, (length - t) / 0.14)
            * np.exp(-t / length * 1.6)
        )
        body = (
            np.sin(phase)
            + (0.26 if reed else 0.36) * np.sin(2 * phase)
            + (0.32 if reed else 0.16) * np.sin(3 * phase)
            + 0.055 * np.sin(5 * phase)
        )
        sample = env * body * g
        start = int(round(at * RATE))
        np.add.at(score, (start + np.arange(len(t))) % len(score), sample)

    for bar in range(32):
        at = bar * 3 * beat
        bass = [0, -5, -2, -7, 0, -4, -7, -5][bar % 8]
        note(at, root + bass - 12, beat * 2.4, 0.46)
        for part in [1, 2]:
            note(
                at + part * beat,
                root + bass + (3 if bar % 3 else 4) + 12,
                beat * 0.68,
                0.17,
                True,
            )
            note(at + part * beat, root + bass + 7, beat * 0.70, 0.14)
        note(
            at + beat * 0.18,
            root + 12 + mel[(bar + wing) % 8],
            beat * (2.45 if bar % 2 == 0 else 1.5),
            0.44,
            True,
        )
        if bar % 2:
            note(
                at + 2 * beat, root + 12 + mel[(bar + wing + 1) % 8], beat * 0.85, 0.31
            )
    encode(
        "waltz-" + str(wing),
        score + np.roll(score, int(0.18 * RATE)) * 0.11,
        0.50,
        "42k",
    )
    t = clock(60)
    n = len(t)
    ambience = np.zeros(n)
    for k in range(3):
        # Integer cycles at each pitch make the resonant body seamless at 60 seconds.
        hz = round(pitch(root - 24 + k * 7) * 60) / 60
        ambience += np.sin(TAU * hz * t + 0.18 * np.sin(TAU * (k + 1) * t / 60)) * (
            0.12 / (k + 1)
        )
    ambience += band(n, rng, 280 + 52 * wing, 120) * (
        0.055 + 0.023 * np.cos(TAU * t / 60)
    )
    ambience += band(n, rng, 920 + 90 * wing, 160) * (
        0.012 + 0.009 * np.sin(TAU * t / 30)
    )
    encode("room-" + str(wing), ambience, 0.24, "25k")
