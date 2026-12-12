"""Write the original kiln, water and garden score in the local Ogg/Opus pipeline."""

from pathlib import Path
import numpy as np
import subprocess, json
from concurrent.futures import ThreadPoolExecutor

OUT = (
    Path(__file__).resolve().parents[2]
    / "game-portfolio/games/10-foldgarden/public/studio/audio"
)
OUT.mkdir(exist_ok=True, parents=True)
RATE = 24000
TAU = 2 * np.pi


def bell(hz, seconds=0.8, glass=False):
    t = np.arange(int(seconds * RATE)) / RATE
    voice = sum(
        a * np.sin(TAU * hz * ratio * t) * np.exp(-t / (seconds * decay))
        for ratio, a, decay in (
            [(1, 0.7, 0.25), (2.72, 0.26, 0.18), (4.07, 0.15, 0.13), (6.1, 0.04, 0.055)]
            if glass
            else [(1, 0.84, 0.21), (3.0, 0.22, 0.11), (4.04, 0.16, 0.08)]
        )
    )
    return voice * (1 - np.exp(-t / 0.004)) * np.minimum(1, (seconds - t) / 0.03)


def put(buf, voice, at, level, wrap=False):
    pos = int(at * RATE) % len(buf)
    n = min(len(voice), len(buf) - pos)
    buf[pos : pos + n] += level * voice[:n]
    if wrap and n < len(voice):
        buf[: len(voice) - n] += level * voice[n:]


def encode(name, signal):
    raw = (np.clip(signal, -0.89, 0.89) * 32767).astype("<i2").tobytes()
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
            "28k",
            "-application",
            "audio",
            "-fflags",
            "+bitexact",
            "-flags:a",
            "+bitexact",
            str(OUT / (name + ".ogg")),
        ],
        input=raw,
        check=True,
    )


events = {
    "select": [66],
    "turn-a": [48, 55],
    "turn-b": [50, 55],
    "lift-a": [52, 59, 64],
    "lift-b": [50, 57, 62],
    "hinge": [49, 56, 49],
    "gate-1": [60, 67],
    "gate-2": [62, 69],
    "portal-in": [67, 74, 79],
    "portal-out": [79, 74, 67],
    "rune-1": [76, 83],
    "rune-2": [79, 86],
    "tree": [69, 73, 76],
    "stop": [53, 48],
    "exhausted": [52, 48, 43],
    "win": [60, 64, 67, 72],
    "seal": [76, 79, 84],
    "chapter": [64, 69, 73, 76, 81],
    "daily": [71, 74, 78, 83],
    "release": [62, 69],
    "hint": [74, 78],
    "undo": [63, 55],
    "route": [62, 66, 69, 74, 69, 66],
    "flow": [67, 71, 74],
}


def cue(item):
    key, notes = item
    slow = key in ("win", "seal", "daily", "chapter", "exhausted", "route")
    gap = 0.26 if slow else 0.074
    tail = (
        1.3
        if slow
        else 0.29 if key in ["select", "turn-a", "turn-b", "hinge"] else 0.62
    )
    out = np.zeros(round((len(notes) * gap + tail) * RATE))
    rng = np.random.default_rng(sum(map(ord, key)))
    for i, note in enumerate(notes):
        struck = bell(
            440 * 2 ** ((note - 69) / 12),
            tail,
            "portal" in key or "rune" in key or slow,
        )
        if key.startswith(("turn", "lift", "hinge")):
            t = np.arange(len(struck)) / RATE
            struck += rng.normal(0, 0.15, len(t)) * np.exp(-t / 0.023)
        put(out, struck, i * gap, 0.62 / (1 + len(notes) * 0.08))
    encode(key, out)


def score(ch):
    seqs = [
        [0, 4, 7, 9, 7, 2, 4, 0],
        [0, 2, 7, 11, 7, 4, 2, 0],
        [0, 3, 7, 10, 7, 5, 3, 2],
        [0, 5, 7, 12, 9, 7, 5, 2],
        [0, 3, 5, 10, 7, 3, 2, 0],
        [0, 4, 9, 12, 11, 7, 4, 2],
    ]
    root = [55, 53, 57, 50, 52, 55][ch]
    out = np.zeros(90 * RATE)
    rng = np.random.default_rng(4310 + ch)
    # Sixteen measures; all tails wrap into the start of the circular arrangement.
    for bar in range(16):
        for beat in [0, 1.5, 2.5] if (bar + ch) % 3 else [0, 2, 3.5]:
            off = seqs[ch][(bar + int(beat * 2)) % 8]
            at = (bar * 4 + beat) * 90 / 64
            put(
                out,
                bell(440 * 2 ** ((root + off - 69) / 12), 1.8),
                at,
                0.23 if beat else 0.32,
                True,
            )
        if bar % 2 == 0:
            hz = 440 * 2 ** ((root + 12 + seqs[ch][bar % 8] - 69) / 12)
            put(out, bell(hz, 3.0, True), bar * 90 / 16 + 0.27, 0.15, True)
    # Soft filtered stream with smooth circular level changes and small water plips.
    noise = rng.normal(0, 1, len(out))
    filtered = np.convolve(noise, np.ones(12) / 12, "same")
    t = np.arange(len(out)) / RATE
    out += 0.036 * filtered * (0.74 + 0.26 * np.sin(TAU * t / 90 * 3))
    for j in range(72):
        at = rng.random() * 90
        tt = np.arange(3600) / RATE
        hz = rng.uniform(300, 660)
        plip = (
            np.sin(TAU * hz * (tt + 1.6 * tt**2))
            * (1 - np.exp(-tt / 0.004))
            * np.exp(-tt / 0.024)
        )
        put(out, plip, at, 0.035, True)
    encode("chapter-" + str(ch), out)


with ThreadPoolExecutor(2) as pool:
    list(pool.map(cue, events.items()))
    list(pool.map(score, range(6)))
