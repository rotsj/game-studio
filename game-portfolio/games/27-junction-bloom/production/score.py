"""Junction Bloom studio master and transport exports. Run from any directory."""

from pathlib import Path
import sys, subprocess, json, hashlib
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT.parents[2] / "asset-production/tools"))
from audio import clock, burst, band, modes, master, RATE, TAU

OUT = ROOT / "public/sound"
WAV = ROOT / ".cache/masters"
WAV.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(277)


def wave(note, t, decay):
    freq = 440 * 2 ** ((note - 69) / 12)
    return modes(
        t, [(freq, 0.67), (freq * 3, 0.15), (freq * 4.03, 0.28), (freq * 7.1, 0.08)]
    ) * burst(t, 0, decay)


def export(name, sig, br):
    wav = WAV / (name + ".wav")
    master(wav, sig)
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(wav),
            "-map_metadata",
            "-1",
            "-c:a",
            "aac",
            "-b:a",
            br,
            "-movflags",
            "+faststart",
            str(OUT / (name + ".m4a")),
        ],
        check=True,
    )


def cue(name, n):
    t = clock(1.36)
    metal = band(len(t), rng, 1100 + n * 90, 390)
    knocks = {
        "latch": [0, 0.053],
        "spindle": [0, 0.032, 0.063, 0.095],
        "wait": [0.03, 0.16],
        "warning": [0, 0.19],
        "freight": [0, 0.08, 0.18, 0.28, 0.39, 0.50, 0.62],
        "loading": [0, 0.055, 0.12, 0.24],
        "bell": [0, 0.24],
        "punch": [0, 0.04, 0.11],
        "dispatch": [0, 0.08],
        "failure": [0, 0.19, 0.43],
        "roll": [0, 0.09, 0.17, 0.27, 0.36],
        "detour": [0, 0.14, 0.31],
        "cadence": [0, 0.18, 0.38, 0.61],
    }[name]
    sig = np.zeros(len(t))
    for i, at in enumerate(knocks):
        col = {
            "failure": [50, 45, 38],
            "warning": [76, 76],
            "bell": [83, 90],
            "cadence": [67, 69, 74, 79],
            "detour": [74, 78, 81],
        }.get(name)
        if col:
            sig += wave(col[i], np.maximum(0, t - at), 0.21 if name != "bell" else 0.32)
        else:
            sig += (
                metal * (0.70 if name == "freight" else 0.38)
                + modes(t, [(145 + n * 12, 0.5), (412 + n * 13, 0.24)])
            ) * burst(t, at, 0.023 + 0.009 * (i % 3))
    sig[:96] *= np.linspace(0, 1, 96)
    sig[-400:] *= np.linspace(1, 0, 400)
    return 0.47 * sig / max(abs(sig))


names = "latch spindle wait warning freight loading bell punch dispatch failure roll detour cadence".split()
pieces = []
for i, name in enumerate(names):
    s = cue(name, i)
    master(WAV / (name + ".wav"), s)
    pieces.append(np.pad(s, (0, int(1.5 * RATE) - len(s))))
export("mechanisms", np.concatenate(pieces), "72k")
for v in range(2):
    t = clock(24)

    def breeze(p):
        return (
            0.035 * band(len(t), rng, 365 + v * 90, 105)
            + 0.011 * band(len(t), rng, 1670, 340)
        ) * (0.7 + 0.3 * np.cos(TAU * t / 24 + p)) + 0.011 * np.sin(TAU * 48 * t)

    bed = np.stack([breeze(0.1), breeze(0.37)], axis=1)
    bed[:7200] *= np.linspace(0, 1, 7200)[:, None]
    bed[-7200:] *= np.linspace(1, 0, 7200)[:, None]
    export("platform-" + str(v), bed, "40k")
    # 24 bars of four beats at 90 BPM (64 seconds). Three 8-bar phrases.
    beat = 2 / 3
    seconds = 64
    score = np.zeros((seconds * RATE, 2))
    t = clock(1.42)
    for bar in range(24):
        root = [55, 62, 59, 60, 55, 57, 62, 55][bar % 8] + (5 if v else 0)
        pitches = [root + 12, root + 19, root + 16, root + 14]
        for j, pos in enumerate([0, 0.75, 1.5, 3]):
            if (j == 2 and bar % 3 == 0) or (bar % 8 == 7 and j > 1):
                continue
            n = pitches[(j + int(bar // 8 == 1)) % 4] + (
                12 if bar // 8 == 2 and j == 3 else 0
            )
            start = round(((bar * 4 + pos) * beat + 0.12) * RATE)
            length = min(len(t), len(score) - start)
            hit = wave(n, t, 0.22 + 0.06 * (j % 2)) * 0.17
            if j == 0:
                hit += wave(root - 12, t, 0.38) * 0.23
            pan = 0.38 + 0.24 * (j % 2)
            score[start : start + length] += hit[:length, None] * np.array(
                [pan, 1 - pan]
            )
        for pos in [1, 2.5, 3.5] if v else [1, 3.5]:
            start = round(((bar * 4 + pos) * beat + 0.12) * RATE)
            length = min(6000, len(score) - start)
            s = (
                band(6000, rng, 780 + bar % 2 * 230, 290)
                * burst(t[:6000], 0, 0.023)
                * 0.014
            )
            score[start : start + length] += s[:length, None]
    score[-4800:] *= np.linspace(1, 0, 4800)[:, None]
    export("line-" + str(v), score, "64k")
(OUT / "manifest.json").write_text(
    json.dumps(
        {
            "rate": RATE,
            "mechanisms": {n: [i * 1.5, 1.36] for i, n in enumerate(names)},
            "platformSeconds": 24,
            "lineSeconds": 64,
            "masters": {
                p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                for p in sorted(WAV.glob("*.wav"))
            },
        },
        indent=2,
    )
    + "\n"
)
