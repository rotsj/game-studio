"""Original 48kHz water recordings, resonator Foley and two-bar variations on a dive theme."""

from pathlib import Path
import sys, subprocess, json, hashlib
import numpy as np
from scipy.signal import butter, sosfilt

BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BASE.parents[2] / "asset-production/tools"))
from audio import master, RATE, clock, burst

OUT = BASE / "public/sound"
MASTERS = BASE / ".cache/brine-masters"
TAU = 2 * np.pi
rng = np.random.default_rng(220322)
records = {}


def write(name, s, role, loop=False):
    s -= s.mean(axis=0)
    s *= dict(score=0.52, water=0.40, foley=0.63)[role] / max(0.001, np.max(np.abs(s)))
    if not loop:
        s[:96] *= np.linspace(0, 1, 96)
        s[-480:] *= np.linspace(1, 0, 480)
    wav = MASTERS / (name + ".wav")
    master(wav, s)
    path = OUT / (name + ".m4a")
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(wav),
            "-map_metadata",
            "-1",
            "-c:a",
            "aac",
            "-b:a",
            "128k" if loop else "80k",
            "-movflags",
            "+faststart",
            str(path),
        ],
        check=True,
    )
    records[name] = dict(
        role=role,
        channels=2 if s.ndim > 1 else 1,
        samples=len(s),
        rate=RATE,
        loop=[0, len(s)] if loop else None,
        sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
    )


def noise(t, f, q):
    return sosfilt(
        butter(2, [f, q], btype="bandpass", fs=RATE, output="sos"),
        rng.standard_normal(len(t)),
    )


def cues():
    bell = [392, 293.66, 523.25, 369.99, 246.94, 196]
    for i, f in enumerate(bell):
        t = clock(0.6)
        v = (
            np.sin(TAU * f * t + sinus(t, f * 0.5) * (0.08 + i * 0.08))
            + 0.30 * sinus(t, f * (2 + 0.1 * i))
            + 0.15 * sinus(t, f * (4.4 - i * 0.2))
        ) * burst(t, 0.026, 0.13 + i * 0.025)
        write(
            "trait-" + str(i),
            v + noise(t, 2200, 4300) * burst(t, 0.005, 0.014) * 1.5,
            "foley",
        )
    events = {
        "clasp": (770, 0.11, [0, 0.04]),
        "deploy": (250, 0.21, [0, 0.04, 0.12]),
        "release": (510, 0.12, [0, 0.065]),
        "coil": (460, 0.13, [0, 0.028, 0.058, 0.094]),
        "scrape": (147, 0.20, [0, 0.037, 0.081]),
        "strain": (980, 0.21, [0, 0.095]),
        "snap": (125, 0.27, [0, 0.011]),
        "bank": (510, 0.49, [0, 0.053, 0.11, 0.18, 0.27]),
        "landing": (392, 0.56, [0, 0.14, 0.30]),
        "sighting": (440, 0.13, [0]),
        "miss": (152, 0.12, [0]),
    }
    for name, (f, decay, hits) in events.items():
        t = clock(max(hits) + decay * 4)
        s = np.zeros_like(t)
        rough = noise(t, 600 if name in ["scrape", "snap"] else 1600, 4400)
        for i, at in enumerate(hits):
            hz = f * (
                2 ** (i * ([0, 4, 7][i % 3]) / 24)
                if name in ["bank", "landing"]
                else 1 + i * 0.019
            )
            s += (sinus(t, hz) * 0.48 + sinus(t, hz * 2.7) * 0.2) * burst(
                t, at, decay * 0.52
            ) + rough * burst(t, at, decay * (1.1 if name == "scrape" else 0.17))
        write(name, s, "foley")


def sinus(t, f):
    return np.sin(TAU * f * t)


def ocean():
    for layer in range(3):
        t = clock(24)
        result = []
        for ch in range(2):
            wave = noise(t, 55 + layer * 37, 300 + layer * 130) + 0.16 * noise(
                t, 450, 1800
            )
            wave *= 0.6 + 0.23 * sinus(t, (2 + layer) / 24) + 0.13 * sinus(t, 7 / 24)
            for i in range(16):
                at = rng.uniform(0.25, 23.1)
                wave += (
                    (0.033 + 0.01 * layer)
                    * sinus(t, 95 + 25 * layer + i * 4)
                    * burst(t, at, 0.13)
                )
            # Crossfade the last 0.4s across the opening to remove the noise seam.
            n = int(0.4 * RATE)
            w = np.linspace(0, 1, n)
            tail = wave[-n:].copy()
            wave[:n] = tail * (1 - w) + wave[:n] * w
            wave[-n:] = tail * (1 - w) + tail[0] * w
            result.append(wave)
        write("water-" + str(layer), np.column_stack(result), "water", True)


def score(ascent):
    dur = 64
    t = clock(dur)
    s = np.zeros((len(t), 2))
    changes = [(50, 57, 65), (46, 53, 60), (48, 55, 62), (45, 52, 60)]
    tune = [0, 7, 10, 5, 3, 7, 2, 0]
    for bar in range(16):
        for j in range(2 if ascent else 1):
            note = (
                changes[(bar // 2) % 4][(bar + j) % 3]
                + 12
                + (tune[(bar + j) % 8] if j else 0)
            )
            hz = 440 * 2 ** ((note - 69) / 12)
            at = bar * 4 + j * 2
            # Wrap sustained notes from the end of the phrase into the opening.
            idx = (int(at * RATE) + np.arange(4 * RATE)) % len(t)
            u = clock(4)
            env = np.sin(np.pi * u / 4) ** 1.85
            for ch in range(2):
                voice = (
                    sinus(u, hz * (1 + (ch - 0.5) * 0.0008))
                    + 0.28 * sinus(u, hz * 2)
                    + 0.16 * sinus(u, hz * 3 + 0.4)
                )
                s[idx, ch] += env * voice * 0.30
        if ascent:
            for beat in range(4):
                idx = (int((bar * 4 + beat) * RATE) + np.arange(RATE)) % len(t)
                u = clock(1)
                s[idx] += (
                    (sinus(u, 88) + 0.25 * sinus(u, 177)) * burst(u, 0, 0.15) * 0.15
                )[:, None]
        # Bowed glass under the reed phrase.
        fundamental = 440 * 2 ** ((changes[(bar // 2) % 4][0] - 81) / 12)
        u = clock(8)
        idx = (bar * 4 * RATE + np.arange(len(u))) % len(t)
        for ch in range(2):
            s[idx, ch] += (
                0.2
                * np.sin(np.pi * u / 8) ** 2
                * (
                    sinus(u, fundamental)
                    + 0.34 * sinus(u, 2.01 * fundamental + ch * 0.1)
                )
            )
    write("ascent" if ascent else "descent", s, "score", True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    MASTERS.mkdir(exist_ok=True, parents=True)
    cues()
    ocean()
    score(False)
    score(True)
    (OUT / "cues.json").write_text(json.dumps(records, indent=2) + "\n")
