"""Original 48 kHz split-stem score, mono ambience and 44.1 kHz Foley masters encoded as local mono Opus."""

from pathlib import Path
import numpy as np, subprocess, sys, json

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from audio import burst, TAU, band

DEST = (
    Path(__file__).resolve().parents[2]
    / "game-portfolio/games/11-redline-descent/public/mine/sound"
)


def export(name, s, rate, bps):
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
            str(rate),
            "-ac",
            str(s.shape[1] if s.ndim == 2 else 1),
            "-i",
            "-",
            "-map_metadata",
            "-1",
            "-fflags",
            "+bitexact",
            "-flags:a",
            "+bitexact",
            "-c:a",
            "libopus",
            "-b:a",
            bps,
            str(DEST / (name + ".ogg")),
        ],
        input=np.asarray(s, "<f4").tobytes(),
        check=True,
    )


def score(n):
    sr = 48000
    duration = 40 + n * 2
    t = np.arange(sr * duration) / sr
    rng = np.random.default_rng(4110 + n)
    fundamental = [82.4069, 73.416, 87.307, 69.296, 65.406, 77.782][n]
    s = np.zeros(len(t))
    kick = np.zeros(len(t))
    # A muted baritone descends five scale degrees in alternating octaves.
    # Quantise the modal drone to the loop length, overlay a bowed steel overtone.
    for beat in range(40):
        at = beat * duration / 40
        f = fundamental * 2 ** ([7, 5, 3, 2, 0][beat % 5] / 12) * [1, 0.5, 1, 1][(beat // 5) % 4]
        ix = int(at * sr)
        local = np.arange(min(sr * 2, len(t) - ix)) / sr
        env = burst(local, 0, 0.26 + (beat % 5) * 0.11)
        tone = sum(
            np.sin(TAU * (f * h * local + 0.21 * np.exp(-local * 18)))
            * g
            * np.exp(-local * h * 0.8)
            for h, g in [(1, 0.17), (2, 0.07), (3, 0.035), (5, 0.02), (7, 0.009)]
        )
        s[ix : ix + len(local)] += env * tone
        if beat % 7 in (0, 3) or beat % 9 == 6:
            kick[ix : ix + len(local)] += (
                0.18
                * burst(local, 0, 0.084)
                * np.sin(TAU * (42 * local + 0.9 * (1 - np.exp(-local * 25))))
            )
    for ratio in [1.5, 2.007, 2.51]:
        hz = round(fundamental * ratio * duration) / duration
        s += (
            0.014
            * np.sin(TAU * hz * t + 0.04 * np.sin(TAU * t / duration * 3))
            * (0.62 + 0.38 * np.cos(TAU * t / duration * (1 + n % 3)))
        )
    edge = np.minimum(1, np.minimum(t, duration - t) / 0.018)
    export("score-" + str(n), np.column_stack((s * edge, kick * edge)), sr, "46k")
    dur = 45
    t = np.arange(sr * dur) / sr
    bearing = round((36 + n * 2.7) * dur) / dur
    air = 0.012 * band(len(t), rng, 170 + 94 * n, 120) + 0.006 * band(
        len(t), rng, 850 + 170 * n, 480
    )
    hum = np.sin(TAU * bearing * t) * 0.045 + np.sin(TAU * 3 * bearing * t) * 0.009
    s = (hum + air) * (0.75 + 0.25 * np.sin(TAU * t / dur * (3 + n)))
    for j in range(5 + n):
        at = (j + 0.6) * dur / (6 + n)
        local = np.maximum(0, t - at)
        s += (
            0.034
            * burst(t, at, 0.34)
            * np.sin(TAU * (330 + n * 95) * local + 0.5 * np.sin(local * 30))
        )
    export("air-" + str(n), s, sr, "17k")


groups = {
    "fire": (5, 95, 0.25),
    "hit": (4, 380, 0.24),
    "latch": (3, 230, 0.19),
    "bank": (3, 610, 0.40),
    "hurt": (3, 102, 0.46),
    "warning": (2, 225, 0.46),
    "guardian": (2, 135, 0.31),
    "pin": (3, 680, 0.19),
    "empty": (2, 270, 0.14),
    "chain": (2, 520, 0.35),
    "exit": (1, 370, 0.62),
    "lost": (1, 79, 0.65),
    "won": (1, 460, 0.8),
}


def effects():
    for k, (count, hz, duration) in groups.items():
        for i in range(count):
            sr = 44100
            t = np.arange(round(sr * duration)) / sr
            f = hz * (1 + 0.07 * i)
            rng = np.random.default_rng(459 + int(hz) + i)
            noise = rng.normal(size=len(t))
            if k in ["fire", "guardian", "hurt", "lost", "warning"]:
                ring = np.sin(TAU * (f * t + 1.4 * (1 - np.exp(-t * 24)))) + 0.25 * np.sin(
                    TAU * 2.43 * f * t
                )
                if k == "warning":
                    ring = np.sin(TAU * f * (t + 0.7 * t * t)) * (
                        0.45 + 0.55 * np.sin(TAU * 5 * t) ** 2
                    )
                s = 0.26 * ring * burst(t, 0, duration * 0.29) + noise * 0.10 * burst(
                    t, 0.001, 0.031
                )
            else:
                s = np.zeros(len(t))
                strikes = 2 if k in ["pin", "latch", "hit", "empty"] else 3
                for j in range(strikes):
                    at = j * 0.040 if strikes == 2 else j * duration * 0.19
                    local = t - at
                    fq = f * (1.55 if j == 1 else 1) * (1.8 if j == 2 else 1)
                    s += burst(t, at, duration * 0.17) * (
                        np.sin(TAU * fq * local) * 0.17 + np.sin(TAU * fq * 2.63 * local) * 0.073
                    )
                    s += noise * 0.07 * burst(t, at, 0.012)
            s *= np.minimum(1, (duration - t) / 0.018)
            export(f"{k}-{i}", s, sr, "33k")


if __name__ == "__main__":
    DEST.mkdir(parents=True, exist_ok=True)
    for n in range(6):
        score(n)
    effects()
