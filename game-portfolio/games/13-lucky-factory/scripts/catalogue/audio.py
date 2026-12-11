"""Factory score, room tone and Foley. Deterministic mono 48 kHz master recipes."""

from pathlib import Path
import subprocess, json, hashlib
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
out = ROOT / "public/audio"
out.mkdir(parents=True, exist_ok=True)
sr = 48000
meta = {}


def wave(t, hz):
    return np.sin(2 * np.pi * t * hz)


def write(name, s, seed, recipe, loop=False):
    s = s - np.mean(s)
    if not loop:
        s[:96] *= np.linspace(0, 1, 96)
        s[-480:] *= np.linspace(1, 0, 480)
    s = s / max(0.01, max(abs(s))) * 0.64
    pcm = (s * 32767).astype("<i2").tobytes()
    f = out / f"{name}.ogg"
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(sr),
            "-ac",
            "1",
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
            "28k" if loop else "48k",
            "-threads",
            "1",
            str(f),
        ],
        input=pcm,
        check=True,
    )
    meta[name] = dict(
        seconds=len(s) / sr,
        seed=seed,
        recipe=recipe,
        masterHash=hashlib.sha256(pcm).hexdigest(),
        loop=loop,
    )


def noise(r, n):
    x = r.normal(size=n)
    return x - np.roll(x, 1) * 0.8


families = ["belt", "stamp", "coin", "motor", "latch", "tear", "rent", "fail", "switch"]
for j, kind in enumerate(families):
    for i in range(4):
        seed = 13000 + 10 * j + i
        rng = np.random.default_rng(seed)
        sec = [0.25, 0.25, 0.42, 0.42, 0.22, 0.28, 0.59, 0.78, 0.16][j]
        t = np.arange(int(sec * sr)) / sr
        N = noise(rng, len(t))
        freq = [138, 91, 860, 71, 440, 290, 158, 87, 640][j] * (1 + i * 0.047)
        if kind in ["rent", "fail"]:
            tones = (
                wave(t, freq) + 0.45 * wave(t, freq * 1.5) + 0.22 * wave(t, freq * 3)
            )
            x = tones * (1 - np.exp(-t * 48)) * np.exp(-t * 6) + 0.25 * N * np.exp(
                -t * 50
            )
        elif kind == "coin":
            x = (
                wave(t, freq) + wave(t, freq * 2.7) * 0.54 + wave(t, freq * 4.04) * 0.22
            ) * np.exp(-t * 13)
        elif kind == "motor":
            x = (wave(t, freq) + 0.42 * wave(t, freq * 2)) * (
                1 + 0.2 * wave(t, 18)
            ) * np.exp(-t * 8) + N * 0.13 * np.exp(-t * 13)
        elif kind == "tear":
            x = (
                N
                * (0.25 + 0.75 * np.abs(wave(t, 33 + i * 3)))
                * np.sin(np.pi * t / sec) ** 1.4
            )
        else:
            x = (0.6 * N + wave(t, freq)) * np.exp(-t * (23 + j * 6))
            off = 0.052 + i * 0.006
            u = np.maximum(0, t - off)
            x += (t >= off) * np.exp(-u * 70) * (0.35 * N + wave(u, 1.7 * freq) * 0.6)
        write(f"{kind}-{i}", x, seed, dict(family=kind, pitchHz=freq, variant=i))
for tier in range(4):
    seed = 13100 + tier
    rng = np.random.default_rng(seed)
    n = 45 * sr
    x = np.zeros(n)
    beat = 45 / 80
    for b in range(160):
        onset = round(b * beat * sr / 2)
        dt = np.arange(int(0.72 * sr)) / sr
        root = [130.81, 164.81, 146.83, 110, 130.81][(b // 32 + tier) % 5]
        metal = root * [2, 3, 2.5, 4, 3, 2.5, 2, 1.5][(b + tier) % 8]
        note = (
            (0.23 * wave(dt, metal) + 0.07 * wave(dt, metal * 3.01))
            * np.exp(-dt * 10)
            * (1 - np.exp(-dt * 100))
        )
        if b % 8 in [2, 6]:
            note += noise(rng, len(dt)) * 0.065 * np.exp(-dt * (18 - tier))
        if b % 4 == 0:
            note += (
                (wave(dt, root / 2) + 0.18 * wave(dt, root * 1.5))
                * 0.44
                * np.exp(-dt * 6)
            )
        if b % 4 == tier:
            note += (
                wave(dt, 68 + tier * 11) * 0.24 + noise(rng, len(dt)) * 0.14
            ) * np.exp(-dt * 30)
        idx = (onset + np.arange(len(dt))) % n
        x[idx] += note
    write(
        f"shift-{tier}",
        x,
        seed,
        dict(
            beats=80,
            timbre=["flywheel", "stamp press", "conveyor", "cash drawer"][tier],
        ),
        True,
    )
t = np.arange(60 * sr) / sr
rng = np.random.default_rng(13200)
air = np.convolve(rng.normal(size=len(t)), np.ones(27) / 27, mode="same")
room = (wave(t, 55) * 0.17 + wave(t, 110) * 0.06 + air * 0.6) * (
    0.65 + 0.2 * wave(t, 0.1)
)
write("room", room, 13200, dict(mainsHz=55, airFilterSamples=27), True)
(ROOT / "scripts/catalogue/audio-ledger.json").write_text(
    json.dumps(meta, indent=2) + "\n"
)
