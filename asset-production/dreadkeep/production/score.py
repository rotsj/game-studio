"""Original four-part theatre score, wind beds and foley. No sample libraries."""

import numpy as np, subprocess, math, json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[2] / "game-portfolio/games/20-dreadkeep"
OUT = GAME / "public/theatre/sound"
OUT.mkdir(exist_ok=True)
SR = 24000
TAU = math.tau
cues = (
    list(json.loads((HERE / "emblems.json").read_text()))
    + "place stack reject upgrade recycle gate escape recover break win loss party step armor wing stealth heal engineer boss burn poison slow root seal".split()
)
assert len(cues) == 60
ledger = {}


def emit(key, wave, bitrate=40):
    n = len(wave)
    wave = wave / (max(0.45, np.max(abs(wave))) * 1.3)
    channels = 1 if wave.ndim == 1 else 2
    raw = np.round(np.clip(wave, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(SR),
            "-ac",
            str(channels),
            "-i",
            "-",
            "-map_metadata",
            "-1",
            "-c:a",
            "libopus",
            "-b:a",
            str(bitrate) + "k",
            str(OUT / (key + ".ogg")),
        ],
        input=raw,
        check=True,
    )
    ledger[key] = {"channels": channels, "samples48k": n * 2, "loop": n == SR * 60}


for i, key in enumerate(cues):
    rng = np.random.default_rng(625 + i)
    d = (
        0.07
        if key == "reject"
        else 0.18
        if key == "gate"
        else 1.18
        if key in ["win", "loss", "escape", "recover", "break"]
        else 0.26 + i % 6 * 0.043
    )
    t = np.arange(round(SR * d)) / SR
    n = len(t)
    hz = 130.81 * 2 ** (([0, 3, 7, 10, 5, 8, 2, 12][i % 8] + (i % 3) * 3) / 12)
    v = np.zeros(n)
    noise = rng.normal(size=n)
    metal = key in [
        "gate",
        "teeth",
        "rock",
        "scythe",
        "armor",
        "reject",
        "engineer",
        "step",
        "crusher",
        "recycle",
        "place",
    ]
    for j in range(3 if d > 0.6 or key in ["stack", "upgrade"] else 1):
        u = np.maximum(0, t - j * d / 5)
        f = (
            hz
            * (1, 1.26 if key != "loss" else 0.89, 1.50 if key != "break" else 0.71)[j]
        )
        env = (1 - np.exp(-u * 230)) * np.exp(-u * (12 if metal else 4.2) / d)
        tone = sum(
            a
            * np.sin(TAU * (f * k * u + (4 if metal else 0.6) * (1 - np.exp(-u * 35))))
            for k, a in [
                (1, 0.63),
                (2.01, 0.22),
                (3.68 if metal else 3, 0.12),
                (6.1, 0.07),
            ]
        )
        v += env * (tone + noise * 0.20 * np.exp(-u * 65))
    v *= np.minimum(1, (d - t) * 70)
    emit(key, v, 33)
for i, root in enumerate([43, 46, 41, 48]):
    rng = np.random.default_rng(185 + i)
    n = 60 * SR
    time = np.arange(n) / SR
    part = np.zeros((n, 2))
    bass = np.zeros_like(part)
    air = np.zeros_like(part)

    def note(track, at, steps, dur, kind, pan):
        t = np.arange(int(dur * SR)) / SR
        hz = 440 * 2 ** ((root + steps - 69) / 12)
        vib = t + 0.0002 * np.sin(TAU * 4 * t)
        env = (1 - np.exp(-t * (16 if kind == "organ" else 80))) * np.minimum(
            1, (dur - t) * 6
        )
        a = np.sin(TAU * hz * vib)
        a += 0.3 * np.sin(TAU * hz * 2 * t) + (
            0.42 if kind == "reed" else 0.14
        ) * np.sin(TAU * hz * 3 * t)
        a *= (
            env
            * np.exp(-t * (3.3 if kind == "pluck" else 1.5))
            * (0.28 if kind == "organ" else 0.36)
        )
        idx = (int(at * SR) + np.arange(len(t))) % n
        track[idx, 0] += a * (1 - pan)
        track[idx, 1] += a * pan

    # 24 measures in 3/4, with staggered chord inversions and answered phrases.
    for bar in range(24):
        chord = [0, 5, 3, 7, 0, 8, 5, 7][bar % 8]
        at = bar * 2.5
        note(bass, at, chord - 12, 1.65, "reed", 0.5)
        note(bass, at + 1.66, chord - 5, 0.72, "pluck", 0.54)
        for beat, interval in enumerate(
            ([3, 7, 12], [7, 10, 7], [12, 7, 3], [7, 2, 5])[(bar + i) % 4]
        ):
            note(
                part,
                at + beat * (2.5 / 3),
                chord + interval + (12 if bar % 4 == 3 else 0),
                0.8,
                "pluck",
                0.32 + 0.14 * beat,
            )
        if bar % 2 == 0:
            note(part, at + 0.82, chord + 15, 2.4, "organ", 0.59)
    for channel in range(2):
        noise = rng.normal(0, 1, n)
        spectrum = np.fft.rfft(noise)
        f = np.fft.rfftfreq(n, 1 / SR)
        air[:, channel] = np.fft.irfft(
            spectrum
            * (
                np.exp(-(((f - 110 - i * 40) / 130) ** 2)) * 0.9
                + np.exp(-(((f - 750) / 430) ** 2)) * 0.15
            )
        ) * (0.5 + 0.25 * np.sin(TAU * time / 20 + 0.6 * i))
        air[:, channel] += 0.045 * np.sin(
            TAU * (75 + i * 7) * time + 0.32 * np.sin(TAU * time / 15)
        )
    for name, w, b in [("theme", part, 44), ("bass", bass, 32), ("air", air, 34)]:
        emit(f"{name}-{i}", w, b)
(OUT / "cues.json").write_text(json.dumps(ledger, separators=(",", ":")) + "\n")
