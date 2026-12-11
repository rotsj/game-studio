"""48 kHz offline sound design, composition, 24-bit PCM masters and browser encoding."""

import argparse
import hashlib
import json
import subprocess
import tempfile
import wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RATE = 48000
TAU = 2 * np.pi


def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def burst(t, at, decay):
    x = np.maximum(t - at, 0)
    return (t >= at) * (-np.expm1(-x / 0.0018)) * np.exp(-x / decay)


def band(n, rng, center, width):
    """Circular band-limited noise. The first and last sample are natural neighbors."""
    hz = np.fft.rfftfreq(n, 1 / RATE)
    spec = np.fft.rfft(rng.standard_normal(n))
    mask = np.exp(-0.5 * ((hz - center) / width) ** 2)
    mask[0] = 0
    signal = np.fft.irfft(spec * mask, n=n)
    return signal / (np.std(signal) + 1e-12)


def modes(t, partials):
    return sum(amp * np.sin(TAU * hz * t) for hz, amp in partials)


def click(t, rng):
    # A pawl crossing three teeth, ending against a heavier brass stop.
    metal = modes(t, [(842, 0.22), (1469, 0.17), (2132, 0.09)])
    return sum(
        (0.28 * band(len(t), rng, 1800, 800) + metal) * burst(t, at, tail) * gain
        for at, tail, gain in [
            (0, 0.019, 0.7),
            (0.043, 0.024, 0.76),
            (0.092, 0.077, 1.1),
        ]
    )


def water(t, rng):
    n = len(t)
    envelope = np.sin(np.pi * t / (n / RATE)) ** 0.8
    flow = 0.30 * band(n, rng, 950, 500) + 0.11 * band(n, rng, 3200, 590)
    droplets = np.zeros(n)
    for at in rng.uniform(0.03, 0.61, 20):
        x = np.maximum(t - at, 0)
        pitch = rng.uniform(530, 1530)
        droplets += 0.16 * burst(t, at, 0.026) * np.sin(TAU * pitch * (x + 2.6 * x * x))
    return envelope * (flow * (0.7 + 0.3 * np.sin(TAU * 5 * t)) + droplets)


def page(t, rng):
    fibers = band(len(t), rng, 2450, 1200)
    rub = band(len(t), rng, 920, 350)
    return (
        fibers * burst(t, 0.007, 0.034) * 0.3
        + rub * burst(t, 0.04, 0.055) * 0.24
        + modes(t, [(233, 0.12), (491, 0.08)]) * burst(t, 0.109, 0.032)
    )


def impact(t, rng):
    x = t + 0.003
    return (
        np.sin(TAU * (128 * t + 2.2 * np.log(x / 0.003))) * burst(t, 0, 0.054)
        + 0.42 * band(len(t), rng, 1750, 700) * burst(t, 0, 0.015)
        + 0.15 * band(len(t), rng, 440, 140) * burst(t, 0.031, 0.061)
    )


def bloom(t, rng):
    out = np.zeros(len(t))
    for k, f in enumerate((392, 493.88, 587.33, 783.99)):
        at = 0.039 * k
        out += (
            0.42
            * modes(t - at, [(f, 1), (f * 2.005, 0.31), (f * 3.97, 0.10)])
            * burst(t, at, 0.145 + 0.014 * k)
        )
    return out + 0.09 * band(len(t), rng, 4500, 1100) * burst(t, 0.08, 0.134)


def jaw(t, rng):
    out = 0.35 * band(len(t), rng, 830, 620) * burst(t, 0, 0.038)
    for at, amp in [(0.036, 0.4), (0.083, 1), (0.12, 0.34)]:
        out += (
            amp
            * (
                modes(t - at, [(173, 0.45), (351, 0.24), (722, 0.21)])
                + 0.34 * band(len(t), rng, 2380, 1050)
            )
            * burst(t, at, 0.038)
        )
    return out


def stone(t, rng):
    return (
        0.62 * modes(t, [(117, 0.8), (283, 0.38), (457, 0.12)]) * burst(t, 0, 0.074)
        + 0.46 * band(len(t), rng, 880, 580) * burst(t, 0.002, 0.031)
        + 0.21 * band(len(t), rng, 1950, 900) * burst(t, 0.058, 0.035)
    )


def crypt(t, rng):
    n = len(t)
    period = n / RATE
    rumble = 0.19 * band(n, rng, 151, 63)
    channels = []
    for phase in (0, 1.4):
        wind = 0.13 * band(n, rng, 480, 140) + 0.06 * band(n, rng, 990, 210)
        resonance = 0.28 * np.sin(
            TAU * round(82.4 * period) * t / period + phase * 0.18
        )
        channels.append(
            rumble
            + wind * (0.7 + 0.26 * np.sin(TAU * 2 * t / period + phase))
            + resonance
        )
    out = np.stack(channels, axis=1)
    for at, pan in [(1.34, 0.3), (3.75, 0.72), (5.38, 0.35), (7.81, 0.61)]:
        x = (t - at) % period
        drip = modes(x, [(790, 0.62), (1901, 0.31)]) * burst(x, 0, 0.065)
        out += drip[:, None] * np.array([1 - pan, pan]) * 0.52
    return out


def score(t, rng):
    # Four measures of an original crooked waltz in D minor. Tails wrap to the
    # head of this loop; individual attacks keep the same phase on every pass.
    period = len(t) / RATE
    beat = period / 12
    out = np.zeros((len(t), 2))

    def note(at, midi, voice, pan, level):
        x = (t - at * beat) % period
        hz = 440 * 2 ** ((midi - 69) / 12)
        bank = {
            "pluck": [(hz, 1), (hz * 2.01, 0.26), (hz * 3, 0.16)],
            "reed": [(hz, 0.75), (hz * 3, 0.31), (hz * 5, 0.13)],
            "organ": [(hz, 0.7), (hz * 2, 0.21), (hz * 4, 0.10)],
        }[voice]
        if voice == "organ":
            env = (-np.expm1(-x / 0.10)) * np.exp(-x / 0.44)
        elif voice == "reed":
            env = (-np.expm1(-x / 0.036)) * np.exp(-x / 0.17)
        else:
            env = burst(x, 0, 0.13)
        v = modes(x, bank) * env * level
        out[:] += v[:, None] * np.array([1 - pan, pan])

    for m, root in enumerate((50, 46, 43, 45)):
        note(3 * m, root, "pluck", 0.41, 0.84)
        note(3 * m + 0.99, root + 12, "organ", 0.61, 0.26)
        note(3 * m + 2, root + 7, "pluck", 0.47, 0.40)
    for at, pitch in [
        (1.5, 65),
        (2, 64),
        (3, 62),
        (4.5, 65),
        (5.5, 67),
        (7, 63),
        (8, 62),
        (9.5, 61),
        (10.5, 57),
    ]:
        note(at, pitch, "reed", 0.54, 0.56)
    return out


# id, synthesis recipe, length, seed, peak dBFS, looping, content binding, bus, voices
CUES = {
    "tideglass": [
        (
            "gear-click",
            click,
            0.32,
            25,
            -5,
            False,
            "turn(c, index) changes a linked rotary",
            "mechanism",
            2,
        ),
        (
            "water-flow",
            water,
            0.70,
            110,
            -8,
            False,
            "trace(next).wet gains a cell after a committed turn",
            "water",
            2,
        ),
    ],
    "bramble-atlas": [
        (
            "card-play",
            page,
            0.26,
            410,
            -9,
            False,
            "play accepts a card instance",
            "card",
            2,
        ),
        (
            "briar-impact",
            impact,
            0.32,
            432,
            -6,
            False,
            "resolved play reduces foe health",
            "impact",
            2,
        ),
        (
            "bloom",
            bloom,
            0.88,
            428,
            -6,
            False,
            "Run.lastBloom becomes true on accepted play",
            "reward",
            1,
        ),
    ],
    "dreadkeep": [
        (
            "masonry-impact",
            stone,
            0.36,
            201,
            -7,
            False,
            "Run.flashes kind hit",
            "impact",
            3,
        ),
        (
            "grinning-floor-bite",
            jaw,
            0.33,
            202,
            -6,
            False,
            "fixture teeth activates against grounded hero",
            "mechanism",
            2,
        ),
        (
            "crooked-keep-air",
            crypt,
            8,
            203,
            -18,
            True,
            "BIOMES[0] wave ambience",
            "ambient",
            1,
        ),
        (
            "crooked-keep-waltz",
            score,
            9.6,
            204,
            -12,
            True,
            "BIOMES[0] wave music, four bars at 75 BPM in 3/4",
            "music",
            1,
        ),
    ],
}


def master(path, signal):
    packed = (
        np.rint(np.clip(signal, -1, 1) * 8388607)
        .astype("<i4")
        .view(np.uint8)
        .reshape(-1, 4)[:, :3]
        .copy()
    )
    with wave.open(str(path), "wb") as f:
        f.setparams(
            (
                1 if signal.ndim == 1 else signal.shape[1],
                3,
                RATE,
                0,
                "NONE",
                "not compressed",
            )
        )
        f.writeframes(packed.tobytes())


def generate(game, folder):
    out = ROOT / game / "audio"
    out.mkdir(exist_ok=True)
    records = {}
    folder.mkdir(parents=True, exist_ok=True)
    for ident, recipe, dur, seed, db, loop, ref, bus, voices in CUES[game]:
        signal = recipe(clock(dur), np.random.default_rng(seed))
        signal -= signal.mean(axis=0)
        if not loop:
            # Remove any residual DC at the edges without rounding off the attack.
            fade = round(0.010 * RATE)
            signal[:48] *= np.linspace(0, 1, 48)
            signal[-fade:] *= np.linspace(1, 0, fade)
        signal *= 10 ** (db / 20) / np.max(np.abs(signal))
        wav = folder / (ident + ".wav")
        master(wav, signal)
        filename = ident + ".ogg"
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(wav),
                "-fflags",
                "+bitexact",
                "-flags:a",
                "+bitexact",
                "-map_metadata",
                "-1",
                "-c:a",
                "libopus",
                "-b:a",
                "112k" if loop else "72k",
                "-frame_duration",
                "20",
                str(out / filename),
            ],
            check=True,
        )
        records[filename] = dict(
            referent=ref,
            role=bus,
            source=f"tools/audio.py#{recipe.__name__}",
            seed=seed,
            rate=RATE,
            channels=2 if signal.ndim == 2 else 1,
            samples=len(signal),
            durationSeconds=dur,
            masterPCM24Sha256=hashlib.sha256(wav.read_bytes()).hexdigest(),
            masterPeakDbfs=db,
            loopSamples=[0, len(signal)] if loop else None,
            loopEndExclusive=True,
            startSample=0,
            voiceLimit=voices,
            gainDb=0,
            duckDb=-5 if bus in ("ambient", "music") else 0,
        )
    (out / "cues.json").write_text(json.dumps(records, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", choices=[*CUES, "all"], default="all", nargs="?")
    parser.add_argument(
        "--masters", type=Path, help="retain 24-bit WAV masters in this directory"
    )
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        for game in CUES if args.game == "all" else [args.game]:
            generate(game, (args.masters or Path(temp)) / game)
