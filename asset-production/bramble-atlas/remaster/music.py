"""Compose four synchronized 90-second woodland arrangements and 30 action cues."""

import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "tools"))
import audio

OUT = HERE.parents[2] / "game-portfolio/games/04-bramble-atlas/public/sound"
OUT.mkdir(exist_ok=True)
manifest = {}


def encode(name, samples, rate, event):
    with tempfile.TemporaryDirectory() as work:
        raw = Path(work) / "samples.s16"
        pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2")
        pcm.tofile(raw)
        out = OUT / (name + ".ogg")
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
                str(rate),
                "-ac",
                "1",
                "-i",
                str(raw),
                "-map_metadata",
                "-1",
                "-c:a",
                "libvorbis",
                "-q:a",
                "1",
                "-fflags",
                "+bitexact",
                "-flags:a",
                "+bitexact",
                str(out),
            ],
            check=True,
        )
        manifest[name] = dict(
            event=event,
            seconds=round(len(pcm) / rate, 3),
            rate=rate,
            bytes=out.stat().st_size,
            sha256=hashlib.sha256(out.read_bytes()).hexdigest(),
        )


def cue(name, kind, pitches, seed, event):
    rng = np.random.default_rng(seed)
    length = 0.42 if len(pitches) < 3 else 0.85
    t = audio.clock(length)
    dust = {
        "paper": audio.page,
        "wood": audio.impact,
        "petals": audio.bloom,
        "stone": audio.stone,
    }[kind](t, rng)
    sig = dust * ({"petals": 0.26, "paper": 0.55, "wood": 0.3, "stone": 0.31}[kind])
    for n, midi in enumerate(pitches):
        f = 440 * 2 ** ((midi - 69) / 12)
        at = n * 0.079
        sig += (
            0.46
            * audio.modes(t - at, [(f, 1), (f * 2.013, 0.27), (f * 3.98, 0.14)])
            * audio.burst(t, at, 0.075 + 0.015 * n)
        )
    envelope = np.clip((length - t) / 0.048, 0, 1)
    encode(name, 0.61 * sig * envelope / max(1, np.abs(sig).max()), audio.RATE, event)


cues = [
    ("draw-trail", "paper", [70]),
    ("draw-thorn", "paper", [62]),
    ("draw-seed", "paper", [65]),
    ("play-trail", "paper", [62, 69]),
    ("play-thorn", "wood", [51, 58]),
    ("play-seed", "paper", [67, 71]),
    ("bloom", "petals", [62, 66, 69, 74]),
    ("guard", "stone", [62, 69]),
    ("hit", "wood", [45]),
    ("intent", "wood", [50, 49]),
    ("dusk", "stone", [55, 51, 48]),
    ("shelter", "paper", [67, 71]),
    ("ridge", "paper", [58, 61]),
    ("reward", "petals", [69, 74, 78]),
    ("skip", "paper", [65]),
    ("loss", "stone", [58, 54, 51, 46]),
    ("clear", "petals", [62, 69, 73, 76, 81]),
    ("defeat", "wood", [50, 57, 62]),
    ("retry", "paper", [55, 62, 67]),
    ("open", "paper", [57, 62, 66]),
    ("resume", "paper", [62, 69]),
    ("travel", "paper", [60, 67]),
    ("restore", "petals", [63, 70]),
    ("venom", "wood", [65, 61]),
    ("weaken", "stone", [65, 62]),
    ("thorns", "wood", [54, 61]),
    ("reflection", "stone", [72, 65]),
    ("guarded", "stone", [50, 57]),
    ("dawn", "paper", [55, 62, 69]),
    ("denied", "paper", [48]),
]
for i, (name, kind, pitches) in enumerate(cues):
    cue(name, kind, pitches, 468 + i, name.replace("-", " "))

# A 72-beat cycle at 48 bpm. Plucked gut strings and a low breath flute form
# exploration; a second synchronized part adds dry wood percussion and bowed fifths.
rate = 24000
seconds = 90
count = rate * seconds
score = [
    [0, 7, 9, 4, 2, 7, 4, 0],
    [0, 3, 7, 10, 7, 5, 3, 2],
    [0, 4, 9, 11, 7, 4, 2, 7],
    [0, 3, 5, 7, 6, 3, 2, 0],
]
for biome, root in enumerate([50, 48, 53, 45]):
    rng = np.random.default_rng(854 + biome)
    t = np.arange(count) / rate

    def add(buf, at, midi, level, length, tone):
        x = np.arange(int(length * rate)) / rate
        hz = 440 * 2 ** ((midi - 69) / 12)
        if tone == "flute":
            wave = (
                np.sin(2 * np.pi * hz * x + 0.026 * np.sin(29 * x))
                + 0.21 * np.sin(2 * np.pi * hz * 2 * x)
            ) * np.sin(np.pi * x / length) ** 1.4
        elif tone == "wood":
            wave = (
                (np.sin(2 * np.pi * hz * x) + 0.38 * np.sin(2 * np.pi * hz * 2.61 * x))
                * np.exp(-x / 0.095)
                * np.minimum(x / 0.003, 1)
            )
        else:
            wave = (
                (
                    np.sin(2 * np.pi * hz * x)
                    + 0.26 * np.sin(2 * np.pi * hz * 2.01 * x)
                    + 0.12 * np.sin(2 * np.pi * hz * 4 * x)
                )
                * np.exp(-x / 0.47)
                * np.minimum(x / 0.009, 1)
                * np.minimum((length - x) / 0.08, 1)
            )
        np.add.at(buf, (round(at * rate) + np.arange(len(x))) % count, level * wave)

    wind = sosfilt(
        butter(
            2,
            [280 + biome * 110, 1140 + biome * 300],
            fs=rate,
            btype="bandpass",
            output="sos",
        ),
        rng.normal(size=count),
    )
    bed = 0.035 * wind * (0.6 + 0.35 * np.sin(2 * np.pi * t * 3 / seconds))
    beat = seconds / 72
    combat = np.zeros(count)
    for bar in range(18):
        step = score[biome][bar % 8]
        bass = root + ([0, -5, -3, -7, 0, -5, -7, -3][bar % 8])
        for off, semi, level in [(0, 0, 0.24), (1.5, 7, 0.14), (3, 12, 0.12)]:
            add(bed, (bar * 4 + off) * beat, bass + semi, level, 2.1, "pluck")
        if bar % 3 != 1:
            add(bed, (bar * 4 + 1) * beat, root + 12 + step, 0.115, 2.8, "flute")
        for off in [0, 1.5, 2.5, 3.25]:
            add(
                combat,
                (bar * 4 + off) * beat,
                bass - 12 + (0 if off == 0 else 7),
                0.30 if off == 0 else 0.19,
                1,
                "wood",
            )
        if bar % 2:
            add(combat, (bar * 4 + 2) * beat, bass + 7, 0.15, 2.5, "flute")
    encode(f"forest-{biome}", bed, rate, "biome exploration and procedural wind")
    encode(f"combat-{biome}", combat, rate, "synchronized encounter stem")
(HERE / "audio.json").write_text(json.dumps(manifest, indent=2) + "\n")
