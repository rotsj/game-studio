"""Original 48 kHz desk Foley and D-minor chamber ground. No recorded samples."""

from pathlib import Path
import sys
import subprocess
import tempfile
import json
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
from audio import RATE, TAU, clock, burst, band, modes, master

OUT = HERE.parents[1] / "game-portfolio/games/23-vellum-oath/public/folio"
rng = np.random.default_rng(9523)
events = {}
SEP = 0.045
samples = []


def cue(name, signal):
    start = sum(len(s) for s in samples)
    # Guard intervals isolate neighboring cues in lossy transforms.
    signal = signal * np.minimum(1, np.linspace(1, 0, len(signal)) * 40)
    signal = 0.62 * signal / max(0.01, np.abs(signal).max())
    samples.extend([signal, np.zeros(round(SEP * RATE))])
    events[name] = {"start": start / RATE, "duration": len(signal) / RATE}


def write(ident, signal, bitrate):
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "mix.wav"
        master(path, signal)
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-i",
                str(path),
                "-c:a",
                "aac",
                "-b:a",
                bitrate,
                "-movflags",
                "+faststart",
                str(OUT / f"{ident}.m4a"),
            ],
            check=True,
        )


def pluck(t, p, decay=1, timbre=0):
    return sum(
        a
        * np.sin(TAU * p * h * t + 0.04 * h * np.sin(TAU * 4 * t))
        * burst(t, 0, decay / (1 + 0.2 * h))
        for h, a in enumerate(
            [
                [0, 1, 0.48, 0.21, 0.08],
                [0, 1, 0.06, 0.22, 0.11],
                [0, 0.6, 0.22, 0.3, 0.04, 0.12],
                [0, 1, 0.12, 0.02, 0.15],
            ][timbre]
        )
        if h
    )


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


for k in range(4):
    t = clock(0.15 + k * 0.013)
    noise = band(len(t), rng, 1800 + 190 * k, 800)
    cue(
        "nib" + str(k),
        noise
        * burst(t, 0.003, 0.037)
        * (0.23 + 0.77 * np.sin(TAU * (15 * t + 22 * t * t)) ** 2)
        + 0.18 * pluck(t, 720 + k * 75, 0.035),
    )
for k in range(2):
    t = clock(0.26)
    cue(
        "stamp" + str(k),
        0.5 * band(len(t), rng, 700, 400) * burst(t, 0.003, 0.027)
        + 0.55
        * modes(t, [(143 + 18 * k, 0.7), (252 + 17 * k, 0.35), (644, 0.15)])
        * burst(t, 0.007, 0.077),
    )
t = clock(0.73)
cue(
    "break",
    0.7 * band(len(t), rng, 2400, 800) * burst(t, 0.004, 0.013)
    + 0.3 * band(len(t), rng, 1450, 500) * burst(t, 0.045, 0.02)
    + 0.52 * pluck(t, 73.42, 0.32, 2),
)
for name, p, decay in [
    ("turn", 180, 0.14),
    ("ward", 390, 0.21),
    ("hit", 155, 0.06),
    ("heal", 660, 0.37),
    ("fall", 220, 0.41),
    ("close", 330, 0.51),
    ("deny", 235, 0.07),
    ("lift", 590, 0.055),
]:
    t = clock(max(0.19, decay * 2.7))
    cue(
        name,
        0.24 * band(len(t), rng, 1100 + int(p), 649) * burst(t, 0.001, 0.025)
        + pluck(t, p, decay, 1)
        + 0.35 * pluck(t, p * 1.5, decay * 0.7),
    )
for house in range(8):
    t = clock(1.7)
    cadence = np.zeros(len(t))
    for j, m in enumerate(
        [62 + house % 3, 65 + (house * 2) % 5, 69 + house % 7, 62 + house % 4]
    ):
        at = round(j * 0.24 * RATE)
        cadence[at:] += pluck(t[: len(t) - at], hz(m), 0.37, house % 4) * (
            0.6 if j < 3 else 1
        )
    cue("cadence" + str(house), cadence)
for s in range(4):
    cue("colour" + str(s), pluck(clock(1.6), hz(62), 0.65, s))
write("desk-cues", np.concatenate(samples), "88k")
(OUT / "cue-map.json").write_text(json.dumps(events, separators=(",", ":")) + "\n")

# Sixteen 4/4 bars at 60 bpm. Viola da gamba, archlute and treble quill.
score = np.zeros((RATE * 64, 2), dtype=np.float32)
chords = [
    (50, 57, 65),
    (48, 55, 64),
    (46, 53, 62),
    (45, 52, 61),
    (50, 57, 65),
    (53, 60, 69),
    (48, 55, 64),
    (45, 52, 61),
]
for bar in range(16):
    bass, fifth, third = chords[bar % 8]
    for beat, note, tone, pan, amp, decay in [
        (0, bass, 2, 0.42, 0.24, 1.15),
        (1, fifth, 0, 0.62, 0.18, 0.9),
        (1.5, third, 1, 0.37, 0.11, 0.52),
        (2, bass + 12, 0, 0.55, 0.16, 0.71),
        (3, third + (12 if bar % 4 == 2 else 0), 3, 0.32, 0.14, 1.05),
        (3.5, fifth + 12, 1, 0.7, 0.07, 0.63),
    ]:
        at = int((bar * 4 + beat) * RATE)
        length = min(int(2.6 * RATE), len(score) - at)
        t = np.arange(length) / RATE
        note_signal = pluck(t, hz(note), decay, tone) * amp
        score[at : at + length] += np.stack(
            [note_signal * (1 - pan), note_signal * pan], axis=1
        )
score[-RATE // 2 :] *= np.linspace(1, 0, RATE // 2)[:, None]
write("ground", score, "60k")
for n in range(2):
    t = clock(20 + n * 4)
    room = []
    for channel in range(2):
        rustle = band(len(t), rng, 350 + n * 340, 155) + 0.19 * band(
            len(t), rng, 1850, 640
        )
        flutter = (
            0.5 + 0.5 * np.cos(TAU * t / len(t) * RATE * (3 + n) + channel * 0.22)
        ) ** 7
        room.append(
            0.024 * rustle * (0.38 + 0.62 * flutter)
            + 0.005 * np.sin(TAU * (100 + n * 25) * t)
        )
    stereo = np.stack(room, axis=1)
    stereo[:1200] *= np.linspace(0, 1, 1200)[:, None]
    stereo[-1200:] *= np.linspace(1, 0, 1200)[:, None]
    write("room" + str(n), stereo, "40k")
