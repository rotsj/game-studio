"""48 kHz masters for Switchback Links. Pass a directory to keep the WAVs."""

from pathlib import Path
import json, sys, tempfile, subprocess
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT.parents[2] / "asset-production"))
from tools.audio import master, clock, band, burst, RATE, TAU

OUT = ROOT / "public/grounds"
rng = np.random.default_rng(2483)


def encode(name, data, bitrate):
    wav = work / (name + ".wav")
    master(wav, np.ascontiguousarray(data))
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(wav),
            "-c:a",
            "aac",
            "-b:a",
            bitrate,
            "-fflags",
            "+bitexact",
            "-flags:a",
            "+bitexact",
            "-map_metadata",
            "-1",
            str(OUT / (name + ".m4a")),
        ],
        check=True,
    )


def cues():
    bank = []
    starts = {}
    pos = 0
    parts = [
        ("soft", 0.18, [(254, 0, 0.025), (1150, 0.002, 0.012)]),
        ("hard", 0.23, [(326, 0, 0.032), (1678, 0, 0.014), (489, 0.002, 0.05)]),
        *[
            (f"rail{i}", 0.24, [(260 + i * 39, 0, 0.06), (733 + i * 65, 0.003, 0.04)])
            for i in range(3)
        ],
        ("sand", 0.38, [(1430, 0, 0.12)]),
        ("ice", 0.45, [(3200, 0, 0.15)]),
        ("skip", 0.4, [(730, 0.001, 0.038), (1050, 0.075, 0.028)]),
        ("splash", 0.65, [(168, 0, 0.13), (419, 0.038, 0.09), (710, 0.09, 0.08)]),
        (
            "cup",
            0.55,
            [
                (640, 0, 0.055),
                (440, 0.05, 0.065),
                (890, 0.11, 0.066),
                (318, 0.166, 0.09),
            ],
        ),
        ("punch", 0.2, [(180, 0, 0.032), (667, 0.023, 0.037)]),
        ("bust", 0.52, [(190, 0, 0.10), (146, 0.13, 0.13)]),
        (
            "result",
            1.7,
            [(f, 0, 0.34) for f in [220, 277, 370]]
            + [(f, 0.46, 0.4) for f in [196, 247, 330]],
        ),
    ]
    for name, dur, partials in parts:
        t = clock(dur)
        a = np.zeros(len(t))
        for f, at, decay in partials:
            env = burst(t, at, decay)
            delta = t - at
            if name in ["sand", "ice"]:
                part = band(len(t), rng, f, 1100) * (0.68 + 0.32 * np.sin(70 * t))
            else:
                part = np.sin(
                    TAU * f * delta + (0.42 * np.sin(TAU * f * 2.03 * delta))
                ) + 0.38 * band(len(t), rng, f * 2 + 800, f + 400) * np.exp(
                    -np.maximum(delta, 0) * 75
                )
            a += env * part
        a *= 0.58 / max(abs(a))
        a[-400:] *= np.linspace(1, 0, 400)
        starts[name] = [round(pos / RATE, 5), dur]
        spacer = np.zeros(round(0.12 * RATE))
        bank.extend([a, spacer])
        pos += len(a) + len(spacer)
    encode("contacts", np.concatenate(bank), "96k")
    (ROOT / "src/cues.json").write_text(json.dumps(starts, indent=2) + "\n")


def air(i):
    t = clock(28 + i * 4)
    rows = []
    for ch in range(2):
        slow = 0.64 + 0.22 * np.cos(TAU * t / (len(t) / RATE) * 3 + ch * 0.4)
        a = band(len(t), rng, 380 + i * 270, 240) * slow + 0.22 * band(
            len(t), rng, 1700, 680
        )
        for at in [3.2, 3.48, 13.8, 20.2, 20.45]:
            dx = t - at
            a += burst(t, at, 0.10) * np.sin(TAU * (1800 * dx + 1250 * dx**2)) * 0.84
        rows.append(a)
    stereo = np.array(rows).T
    encode("air" + str(i), stereo * 0.29 / np.max(abs(stereo)), "58k")


def theme(i):
    beat = [0.625, 0.6, 0.6875][i]
    duration = 80 * beat
    n = round(duration * RATE)
    mix = np.zeros((n, 2))

    def note(at, dur, f, amp, pan, brush=False):
        t = clock(dur)
        env = (1 - np.exp(-t * 270)) * np.exp(-t / (0.060 if brush else dur * 0.20))
        tone = (
            band(len(t), rng, 2400, 1250)
            if brush
            else np.sin(TAU * f * t)
            + 0.42 * np.sin(TAU * 2.002 * f * t)
            + 0.15 * np.sin(TAU * 3 * f * t)
        )
        ix = (np.arange(len(t)) + round(at * RATE)) % n
        mix[ix, 0] += tone * env * amp * (1 - pan)
        mix[ix, 1] += tone * env * amp * (1 + pan)

    steps = [[0, 7, 5, 2, 0], [0, 5, 2, 7, 5], [0, 3, 5, 0, 7]][i]
    for bar in range(20):
        root = [146.83, 130.81, 164.81][i] * 2 ** (steps[bar % 5] / 12)
        for b in [0, 2.5]:
            note((bar * 4 + b) * beat, 1.45, root * 0.5, 0.36, -0.12)
        for j, b in enumerate([0.5, 1.5, 3.25]):
            f = root * 2 ** ([4, 7, 12, 9, 7][(bar + j + i) % 5] / 12) * 2
            note((bar * 4 + b) * beat, 1.15, f, 0.18, 0.26 * (-1) ** j)
        for b in [1, 3]:
            note((bar * 4 + b) * beat, 0.33, 0, 0.11, 0.28, True)
    encode("theme" + str(i), mix * 0.58 / np.max(abs(mix)), "128k")


with tempfile.TemporaryDirectory() as tmp:
    work = Path(sys.argv[1] if len(sys.argv) > 1 else tmp)
    work.mkdir(exist_ok=True, parents=True)
    cues()
    for i in range(2):
        air(i)
    for i in range(3):
        theme(i)
