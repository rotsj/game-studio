"""Original 72 bpm harbor quartet and four soundscapes. 48 kHz stereo beds, mono Foley."""

import math
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt
from models import KINDS, OUT

RATE = 48000
AUDIO = OUT / "audio"
TAU = math.tau


def encode(name, signal):
    channels = 1 if signal.ndim == 1 else signal.shape[1]
    command = [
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
        str(channels),
        "-i",
        "pipe:0",
        "-c:a",
        "libopus",
        "-b:a",
        "40k" if channels == 2 else "32k",
        "-map_metadata",
        "-1",
        "-fflags",
        "+bitexact",
        "-flags:a",
        "+bitexact",
        str(AUDIO / (name + ".ogg")),
    ]
    subprocess.run(command, input=signal.astype("<f4").tobytes(), check=True)


def tone(t, hz, reed):
    if reed:
        return np.sin(TAU * hz * t + 0.1 * np.sin(TAU * 4 * t)) + 0.22 * np.sin(
            TAU * hz * 3 * t
        )
    return (
        np.sin(TAU * hz * t)
        + 0.47 * np.sin(TAU * hz * 2.005 * t) * np.exp(-5 * t)
        + 0.15 * np.sin(TAU * hz * 4.01 * t) * np.exp(-8 * t)
    )


def score(season):
    # 18 bars per minute (72 quarter notes), 3 groups of six-bar phrases.
    length = RATE * 60
    stereo = np.zeros((length, 2), dtype=np.float32)
    scale = [0, 2, 4, 7, 9, 12, 14, 16]
    root = [55, 57, 53, 52][season]
    intervals = [
        [0, 2, 1, 4, 2, 3],
        [2, 4, 5, 3, 1, 2],
        [4, 2, 1, 0, 3, 1],
        [1, 0, 2, 3, 2, 0],
    ][season]
    for beat in range(72):
        degree = intervals[(beat // 4) % 6]
        bass = root + scale[degree] - 12
        events = []
        if beat % 4 in [0, 2]:
            events.append((0, bass, False, 0.11, -0.18, 0.8))
        if beat % 4 != 3:
            events.append(
                (0.04, root + scale[(degree + beat % 3) % 8], False, 0.105, 0.25, 0.63)
            )
        if beat % 4 == 1:
            events.append(
                (0.42, root + scale[(degree + 2) % 8] + 12, False, 0.050, -0.36, 0.40)
            )
        if beat % 8 in [2, 4, 5]:
            events.append(
                (
                    0.12,
                    root + scale[(degree + 2 + beat % 3) % 8] + 12,
                    True,
                    0.046,
                    -0.25,
                    1.05,
                )
            )
        for off, midi, reed, gain, pan, duration in events:
            t = np.arange(int(RATE * duration)) / RATE
            hz = 440 * 2 ** ((midi - 69) / 12)
            env = (
                np.minimum(1, t / (0.115 if reed else 0.008))
                * np.exp(-(2.5 if reed else 4.4) * t)
                * np.minimum(1, (duration - t) / 0.11)
            )
            sig = gain * env * tone(t, hz, reed)
            index = (np.arange(len(t)) + int((beat * 60 / 72 + off) * RATE)) % length
            stereo[index, 0] += sig * (1 - pan)
            stereo[index, 1] += sig * (1 + pan)
    return stereo


def ambience(i):
    rng = np.random.default_rng(977 + i)
    t = np.arange(60 * RATE) / RATE
    surf = np.zeros((len(t), 2), dtype=np.float32)
    for channel in range(2):
        noise = sosfilt(
            butter(
                3,
                [(140, 1300), (280, 2200), (320, 1980), (90, 1600)][i],
                btype="bandpass",
                fs=RATE,
                output="sos",
            ),
            rng.normal(size=len(t)),
        )
        surf[:, channel] = noise * (
            0.043 + 0.032 * np.cos(TAU * (t / 6 + channel * 0.07)) ** 2
        )
    if i < 2:
        for j in range(18):
            start = rng.uniform(1, 59)
            n = int(0.26 * RATE)
            tt = np.arange(n) / RATE
            bird = (
                np.sin(TAU * (1650 * tt + 180 * np.sin(tt * 7) + 490 * tt**2))
                * np.sin(np.pi * tt / 0.26) ** 2
                * 0.033
            )
            surf[int(start * RATE) : int(start * RATE) + n, j % 2] += bird
    if i == 2:
        for j in range(270):
            start = rng.uniform(0.1, 59)
            tt = np.arange(int(0.29 * RATE)) / RATE
            crowd = (
                np.sin(TAU * rng.uniform(190, 490) * tt + 1.8 * np.sin(1800 * tt))
                * np.sin(np.pi * tt / 0.29) ** 3
                * 0.016
            )
            surf[int(start * RATE) : int(start * RATE) + len(tt), j % 2] += crowd
    edge = np.minimum(1, np.minimum(t, 60 - t) / 0.08)
    return surf * edge[:, None]


def cue(name, i):
    rng = np.random.default_rng(885 + i)
    duration = 0.35 + (i % 4) * 0.045
    if name in ["won", "lost", "flood"]:
        duration = 1.1
    t = np.arange(int(duration * RATE)) / RATE
    signal = np.zeros(len(t))
    hz = 180 * 2 ** (([0, 4, 7, 2, 9, 12, 5][i % 7] + (i % 3) * 3) / 12)
    noisy = name in [
        "demolish",
        "month",
        "flood",
        "road",
        "mine",
        "factory",
        "reject",
        "tax",
    ]
    for j in range(2 + i % 3):
        at = 0.01 + j * (0.122 if duration > 1 else 0.043)
        u = np.maximum(0, t - at)
        tail = 0.035 if noisy else 0.12
        env = (t >= at) * np.minimum(1, u / 0.003) * np.exp(-u / tail)
        noise = sosfilt(
            butter(
                2,
                [300 + i * 17, 1200 + i * 41],
                btype="bandpass",
                fs=RATE,
                output="sos",
            ),
            rng.normal(size=len(t)),
        )
        ratio = (
            0.78**j
            if name in ["lost", "reject", "flood"]
            else 2 ** ((j % 3) * 3 / 12)
        )
        signal += env * (
            noise * (0.55 if noisy else 0.13)
            + tone(u, hz * ratio, False) * (0.05 if noisy else 0.15)
        )
    return signal * np.minimum(1, (duration - t) / 0.04)


EXTRA = "demolish month flood tax policy reject won lost select clear rotate budget pause resume crowd utility".split()
if __name__ == "__main__":
    AUDIO.mkdir(exist_ok=True)
    for i, k in enumerate(KINDS + EXTRA):
        encode(k, cue(k, i))
    for i in range(4):
        encode("season-" + str(i), score(i))
        encode("ambience-" + str(i), ambience(i))
