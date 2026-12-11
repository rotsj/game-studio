"""48 kHz original score and Foley. Reuses the pack's band-limited noise and envelope."""

import json
import subprocess
import sys

import numpy as np
from treasury import OUT, ROOT

sys.path.insert(0, str(ROOT / "asset-production/tools"))
from audio import RATE, band, burst, clock

TAU = 2 * np.pi


def encode(name, a, bitrate):
    raw = (
        np.rint(np.clip(a, -1, 1) * 8388607)
        .astype("<i4")
        .view(np.uint8)
        .reshape(-1, 4)[:, :3]
        .copy()
    )
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s24le",
            "-ar",
            str(RATE),
            "-ac",
            str(1 if a.ndim == 1 else 2),
            "-i",
            "pipe:0",
            "-c:a",
            "aac",
            "-b:a",
            bitrate,
            "-movflags",
            "+faststart",
            str(OUT / f"{name}.m4a"),
        ],
        input=raw.tobytes(),
        check=True,
    )


def note(freq, duration, voice):
    t = clock(duration)
    if voice == "bass":
        return (
            (
                np.sin(TAU * freq * t)
                + 0.34 * np.sin(TAU * 2 * freq * t)
                + 0.13 * np.sin(TAU * 3 * freq * t)
            )
            * burst(t, 0, 0.29)
            * (1 - np.exp(-t / 0.017))
        )
    return (
        np.sin(TAU * freq * t)
        + 0.46 * np.sin(TAU * 2.003 * freq * t) * np.exp(-t / 0.55)
        + 0.20 * np.sin(TAU * 3.003 * freq * t) * np.exp(-t / 0.21)
        + 0.1 * np.sin(TAU * 5.03 * freq * t) * np.exp(-t / 0.11)
    ) * burst(t, 0, 0.48)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def district(k):
    pulse = 0.75
    rng = np.random.default_rng(309 + k)
    out = np.zeros((round(64 * pulse * RATE), 2))

    def add(x, at, vol, pan=0):
        idx = (int(at * RATE) + np.arange(len(x))) % len(out)
        out[idx] += vol * x[:, None] * np.array([1 - pan, 1 + pan])

    changes = [
        (50, [57, 60, 64, 67]),
        (43, [53, 59, 62, 65]),
        (48, [55, 59, 62, 64]),
        (45, [55, 58, 61, 65]),
        (50, [53, 57, 60, 64]),
        (43, [53, 57, 59, 64]),
        (40, [50, 55, 59, 62]),
        (45, [55, 58, 61, 64]),
    ]
    melody = [
        (0, 7),
        (1.67, 12),
        (3.0, 10),
        (4.67, 7),
        (6.67, 4),
        (8.0, 2),
        (10.0, 5),
        (11.67, 4),
        (13.0, 0),
        (15.0, -2),
    ]
    for bar in range(16):
        root, chord = changes[(bar + k * 2) % 8]
        start = bar * 4 * pulse
        for beat in range(4):
            pitch = [root, root + 7, root + 12, root + 7 + (1 if bar % 2 == 0 else -2)][
                beat
            ]
            add(note(hz(pitch - 12 + k), 0.9, "bass"), start + beat * pulse, 0.095)
            t = clock(0.32)
            brush = band(len(t), rng, 3900, 1600) * burst(t, 0.005, 0.046)
            add(
                brush,
                start + (beat + 0.67) * pulse,
                0.012 if beat % 2 else 0.008,
                -0.22,
            )
        for off in [0.66, 2.5] if bar % 2 == 0 else [1.0, 3.66]:
            for j, midi in enumerate(chord):
                add(
                    note(hz(midi + k), 1.8, "piano"),
                    start + off * pulse + j * 0.011,
                    0.029,
                    (j - 1.5) * 0.1,
                )
    for phrase in range(4):
        for j, (beat, offset) in enumerate(melody):
            if (phrase + j + k) % 6 == 0:
                continue
            add(
                note(hz(69 + offset + ([0, 3, -2][k])), 1.8, "piano"),
                (phrase * 16 + beat) * pulse,
                0.048,
                0.22,
            )
    encode(f"score-{k}", out, "128k")


def bank():
    rng = np.random.default_rng(2501)
    clips = []
    mapping = {}
    position = 0

    def cue(name, a):
        nonlocal position
        a = a / (np.max(np.abs(a)) + 1e-8) * 0.57
        mapping[name] = [round(position / RATE, 4), round(len(a) / RATE, 4)]
        clips.extend([a, np.zeros(round(0.12 * RATE))])
        position += len(a) + round(0.12 * RATE)

    for i in range(3):
        t = clock(0.36)
        n = band(len(t), rng, 2500, 1200)
        a = np.zeros_like(t)
        for at in [0, 0.036 + i * 0.005, 0.093, 0.159 - i * 0.008, 0.218]:
            xx = np.maximum(0, t - at)
            f = rng.uniform(440, 780)
            a += (
                0.45 * n
                + np.sin(TAU * f * xx) * 0.64
                + np.sin(TAU * f * 2.36 * xx) * 0.18
            ) * burst(t, at, 0.013)
        cue(f"roll{i}", a)
    for i, name in enumerate(["latch0", "latch1", "release", "drawer"]):
        t = clock(0.48)
        n = band(len(t), rng, 1800, 1150)
        f = [930, 1020, 740, 340][i]
        a = (n * 0.7 + np.sin(TAU * f * t) + 0.32 * np.sin(TAU * f * 2.17 * t)) * burst(
            t, 0.012, 0.018
        )
        a += (n * 0.3 + np.sin(TAU * f * 0.55 * t)) * burst(t, 0.074, 0.032)
        if i >= 2:
            a += band(len(t), rng, 890, 380) * burst(t, 0.05, 0.10) * 0.34
        cue(name, a)
    for name, ch in [
        ("cash", [71, 78, 83]),
        ("chain", [71, 78, 83, 86]),
        ("miss", [50, 49]),
        ("win", [62, 69, 73, 76, 81]),
        ("lose", [57, 53, 50, 45]),
    ]:
        t = clock(1.4 if name in ["win", "lose"] else 0.72)
        a = np.zeros_like(t)
        for j, m in enumerate(ch):
            at = j * (0.095 if name in ["win", "lose"] else 0.048)
            x = t - at
            a += (
                np.sin(TAU * hz(m) * x) + 0.31 * np.sin(TAU * hz(m) * 2.01 * x)
            ) * burst(t, at, 0.15)
        cue(name, a)
    encode("mechanism", np.concatenate(clips), "96k")
    source = ROOT / "game-portfolio/games/25-velvet-vault/src/cues.json"
    source.write_text(json.dumps(mapping, indent=2) + "\n")
    t = clock(25)
    hum = 0.012 * (1 + 0.3 * np.sin(TAU * 5 * t)) * np.sin(TAU * 60 * t)
    room = (
        hum
        + 0.022 * band(len(t), rng, 330, 190)
        + 0.008 * band(len(t), rng, 2000, 1200) * (1 + 0.4 * np.sin(TAU * 12 * t))
    )
    encode("projector", room, "64k")


if __name__ == "__main__":
    bank()
    for district_id in range(3):
        district(district_id)
