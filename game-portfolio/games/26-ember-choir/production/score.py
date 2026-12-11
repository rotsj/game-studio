"""Render original 48 kHz Ember Choir performances, optional WAV masters and AAC delivery."""

import argparse
import json
import subprocess
import tempfile
import wave
from pathlib import Path
import numpy as np

rate = 48000
tau = 2 * np.pi
out = Path(__file__).resolve().parents[1] / "public/score"
out.mkdir(exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("--masters", type=Path)
options = parser.parse_args()


def time(s):
    return np.arange(round(rate * s)) / rate


def ramp(t, attack, release):
    return np.minimum(t / attack, 1) * np.minimum((t[-1] - t) / release, 1)


def vowel(t, hz, idx):
    f1, f2 = [(760, 1250), (370, 2250), (470, 920), (285, 1740)][idx]
    signal = np.zeros(len(t))
    for h in range(1, 16):
        freq = hz * h
        a = (
            0.12 / h
            + 0.46 * np.exp(-(((freq - f1) / 260) ** 2))
            + 0.24 * np.exp(-(((freq - f2) / 330) ** 2))
        ) / np.sqrt(h)
        signal += a * np.sin(tau * freq * t + 0.014 * h * np.sin(tau * 4.2 * t))
    return signal


def export(name, samples, channels, bitrate, masters):
    pcm = (np.clip(samples, -0.98, 0.98) * 8388607).astype("<i4").reshape(-1)
    with wave.open(str(masters / (name + ".wav")), "wb") as w:
        w.setparams((channels, 3, rate, 0, "NONE", "not compressed"))
        w.writeframes(pcm.view("uint8").reshape(-1, 4)[:, :3].tobytes())
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(masters / (name + ".wav")),
            "-c:a",
            "aac",
            "-profile:a",
            "aac_low",
            "-b:a",
            bitrate,
            "-movflags",
            "+faststart",
            str(out / (name + ".m4a")),
        ],
        check=True,
    )


def note(m):
    return 440 * 2 ** ((m - 69) / 12)


with tempfile.TemporaryDirectory() as tmp:
    masters = options.masters or Path(tmp)
    masters.mkdir(exist_ok=True, parents=True)
    voices = []
    index = {}

    def put(name, v):
        i = sum(len(a) for a in voices)
        v = v * ramp(np.arange(len(v)) / rate, 0.005, 0.03)
        index[name] = [i / rate, len(v) / rate]
        voices.extend([v, np.zeros(rate // 12)])

    for i, name in enumerate(["pink", "lime", "gold", "wild"]):
        t = time(0.34)
        put(name, vowel(t, note(60), i) * ramp(t, 0.025, 0.19) * 0.48)
    for i, (name, hz, tail) in enumerate(
        [
            ("back1", 420, 0.12),
            ("back2", 376, 0.13),
            ("knock", 148, 0.24),
            ("denied", 110, 0.16),
            ("ring", 690, 0.75),
            ("release", 540, 0.77),
            ("clasp", 830, 0.16),
        ]
    ):
        t = time(tail)
        decay = np.exp(-t / (tail * 0.22))
        tone = (
            0.29 * np.sin(tau * hz * t)
            + 0.14 * np.sin(tau * hz * 2.71 * t)
            + 0.08 * np.sin(tau * hz * 4.16 * t)
        )
        if name == "release":
            tone += 0.17 * vowel(t, note(74), 1)
        put(name, tone * decay)
    for name, notes in [
        ("surge", [60, 67, 72, 76]),
        ("cadence", [62, 65, 69, 74]),
        ("loss", [57, 55, 50]),
    ]:
        t = time(1.1)
        audio = np.zeros(len(t))
        for j, m in enumerate(notes):
            offset = j * 0.082
            v = np.maximum(0, t - offset)
            audio += (
                0.19
                * vowel(v, note(m), j % 4)
                * np.exp(-v / 0.37)
                * np.minimum(v / 0.03, 1)
            )
        put(name, audio)
    export("utterances", np.concatenate(voices), 1, "96k", masters)
    (out / "cues.json").write_text(json.dumps(index, indent=2))
    t = time(8)
    randoms = np.random.default_rng(469)
    freqs = np.fft.rfftfreq(len(t), 1 / rate)
    band = np.exp(-(((freqs - 470) / 290) ** 2))
    air = np.fft.irfft(np.fft.rfft(randoms.normal(size=len(t))) * band)
    export("chapel", air * 0.23 + 0.008 * np.sin(tau * 55 * t), 1, "64k", masters)
    for family, (name, shift) in enumerate(
        zip(
            ["seal", "armor", "rescue", "ember", "boss", "switch"],
            [0, -5, 2, -2, -7, 5],
        )
    ):
        # Sixteen four-beat measures, breath between phrases, a plagal return in bar sixteen.
        t = time(64)
        score = np.zeros((len(t), 2), np.float32)
        progression = [50, 53, 48, 45, 50, 55, 53, 48, 50, 57, 55, 48, 53, 55, 48, 50]
        for bar, root in enumerate(progression):
            root += shift
            for beat, step in [(0, 0), (1.5, 7), (2.5, 12 if bar % 2 == 0 else 3)]:
                sec = bar * 4 + beat
                d = 2.8 if beat == 0 else 1.4
                nt = time(d)
                hz = note(root + step)
                env = ramp(nt, 0.16, 0.75) * np.exp(-nt / 2.2)
                organ = sum(
                    np.sin(tau * hz * h * nt) * v
                    for h, v in [(1, 0.13), (2, 0.047), (3, 0.022), (5, 0.009)]
                )
                sig = organ * env
                pos = (round(rate * sec) + np.arange(len(sig))) % len(t)
                score[pos, 0] += sig
                score[(pos + 571) % len(t), 1] += sig * 0.96
            if bar % 2 == family % 2 or bar == 15:
                melody = [12, 15, 14, 7, 10, 9][(bar + family) % 6]
                nt = time(2.25)
                sig = (
                    0.12
                    * vowel(nt, note(root + melody), family % 4)
                    * ramp(nt, 0.35, 0.8)
                )
                pos = (round(rate * (bar * 4 + 1)) + np.arange(len(sig))) % len(t)
                score[pos, 1] += sig
                score[(pos + 1681) % len(t), 0] += sig * 0.86
        score += (
            np.roll(score, 5219, axis=0) * 0.14 + np.roll(score, 10103, axis=0) * 0.07
        )
        export(name, score, 2, "128k", masters)
