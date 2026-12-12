"""48 kHz mono bell bank, family transitions and six circular room performances."""

from pathlib import Path
import hashlib
import io
import wave
import json
import subprocess
import numpy as np

OUT = Path("public/instrument")
RATE = 48000
TAU = 2 * np.pi
FAMILIES = ["pulse", "offbeat", "chord", "hold", "call-response", "mutation"]


def clock(d):
    return np.arange(round(d * RATE)) / RATE


def bell(pad, gain=1, sustain=False, duration=0.59):
    t = clock(0.86 if sustain else duration)
    f = [220, 330, 440][pad]
    ratios = [
        [1, 2.4, 2.95, 4.2, 5.75],
        [1, 1.98, 2.76, 3.98, 5.38],
        [1, 2.03, 3.48, 4.86, 6.52],
    ][pad]
    s = np.zeros(len(t))
    for j, (r, a) in enumerate(zip(ratios, [1, 0.45, 0.28, 0.14, 0.08])):
        hz = round(f * r / 5) * 5
        env = np.exp(-t * (4 + j * 2))
        if sustain:
            steady = 0.35 / (1 + j * 0.35)
            mix = np.clip((t - 0.05) / 0.33, 0, 1)
            env = env * (1 - mix) + mix * steady
        s += a * env * np.sin(TAU * hz * t)
    s *= np.minimum(1, t / 0.002) * np.minimum(1, (t[-1] - t) / 0.036)
    return s * (0.68 / max(abs(s))) * gain


def cue(notes, bright=0, rough=False):
    end = max(at + dur for at, hz, dur in notes)
    track = np.zeros(len(clock(end)) + 1)
    for at, hz, dur in notes:
        t = clock(dur)
        a = (
            np.exp(-t * 5 / dur)
            * np.minimum(1, t / 0.006)
            * np.minimum(1, (t[-1] - t) / 0.028)
        )
        shape = np.sin(TAU * hz * t) + 0.21 * np.sin(
            TAU * hz * (2.03 + bright * 0.4) * t
        )
        if rough:
            shape += 0.52 * np.sin(TAU * (hz * 1.082 * t - 12 * t * t))
        i = round(at * RATE)
        track[i : i + len(t)] += 0.5 * a * shape
    return track * 0.62 / max(abs(track))


PATTERNS = {
    "ready": [392],
    "listen": [493, 392],
    "answer": [330, 493],
    "hold": [165, 220],
    "release": [660, 440],
    "chord-lock": [330, 495, 660],
    "resonant": [784, 1175],
    "in-time": [659],
    "early": [330, 247],
    "late": [247, 294],
    "miss": [155, 147],
    "broken": [466, 277, 262],
    "six-miss": [233, 185, 146, 110],
    "phrase-clear": [330, 392, 494],
    "medal": [392, 494, 587, 784],
    "practice": [294, 392, 330],
    "daily": [440, 523, 659, 523],
    "unlock": [330, 440, 554, 660],
}
pieces = []
mapping = {}
start = 0


def add(key, s, loop=None):
    global start
    mapping[key] = {"first": start, "length": len(s)}
    if loop:
        mapping[key]["loop"] = loop
    pieces.extend([s, np.zeros(480)])
    start += len(s) + 480


for pad in range(3):
    for name, g in [("soft", 0.70), ("normal", 0.86), ("accent", 1), ("sustain", 0.78)]:
        add(
            f"{pad}-{name}",
            bell(pad, g, name == "sustain"),
            [19200, 28800] if name == "sustain" else None,
        )
for name, notes in PATTERNS.items():
    spacing = (
        0.115
        if name in ["medal", "six-miss", "practice", "daily", "unlock", "phrase-clear"]
        else 0.044
    )
    add(
        name,
        cue(
            [
                (i * spacing, n, 0.23 if spacing > 0.1 else 0.15)
                for i, n in enumerate(notes)
            ],
            rough=name in ["early", "late", "miss", "broken"],
        ),
    )
motifs = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [2, 1, 0], [0, 2, 0], [1, 2, 0]]
for i, f in enumerate(FAMILIES):
    add(
        f + "-entry",
        cue([(j * 0.112, [220, 330, 440][n], 0.28) for j, n in enumerate(motifs[i])]),
    )


masters = {}


def encode(name, signal, bitrate):
    # Signed 24-bit input preserves the quiet room texture before Opus compression.
    v = np.int32(np.clip(signal, -1, 1) * (2**23 - 1)).astype("<i4")
    data = v.view("uint8").reshape(-1, 4)[:, :3].copy().tobytes()
    wav = io.BytesIO()
    with wave.open(wav, "wb") as master:
        master.setparams((1, 3, RATE, len(signal), "NONE", "not compressed"))
        master.writeframes(data)
    masters[name + ".wav"] = hashlib.sha256(wav.getbuffer()).hexdigest()
    subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s24le",
            "-ar",
            str(RATE),
            "-ac",
            "1",
            "-i",
            "pipe:0",
            "-c:a",
            "libopus",
            "-b:a",
            bitrate,
            "-application",
            "audio",
            "-map_metadata",
            "-1",
            "-fflags",
            "+bitexact",
            "-flags:a",
            "+bitexact",
            str(OUT / (name + ".ogg")),
        ],
        input=data,
        check=True,
    )


encode("bells", np.concatenate(pieces), "80k")
Path("src/bank.json").write_text(json.dumps(mapping, indent=2) + "\n")
for i, name in enumerate(FAMILIES):
    t = clock(60)
    rng = np.random.default_rng(815 + i)
    # Periodic noise via an inverse FFT; integer Fourier bins ensure a continuous seam.
    hz = np.fft.rfftfreq(len(t), 1 / RATE)
    spec = rng.normal(size=len(hz)) + 1j * rng.normal(size=len(hz))
    spec *= np.exp(-0.5 * ((hz - 310 - i * 23) / 130) ** 2) + 0.25 * np.exp(
        -0.5 * ((hz - 1100) / 290) ** 2
    )
    air = np.fft.irfft(spec, n=len(t))
    air *= 0.065 / max(abs(air))
    air *= 0.68 + 0.21 * np.sin(TAU * t / 60) + 0.11 * np.cos(TAU * 3 * t / 60)
    # Distant felted strokes occupy the low register beneath the independent prompt bank.
    for j in range(12):
        at = 1.5 + j * 4.8 + (j % 3) * 0.17
        if (j + i) % 5 == 2:
            continue
        n = motifs[i][j % 3]
        freq = [55, 82.5, 110][n] * (1 + 0.003 * (i - 2))
        d = clock(2.4)
        env = (
            (1 - np.exp(-d / 0.32))
            * np.exp(-2.4 * d)
            * (1 - np.exp(-(d[-1] - d) / 0.15))
        )
        v = 0.05 * env * (np.sin(TAU * freq * d) + 0.18 * np.sin(TAU * freq * 2.7 * d))
        pos = round(at * RATE)
        air[pos : pos + len(d)] += v
    # Opus resets prediction at the physical file boundary. Ease both ends to the
    # room's noise floor over 35 ms so independent decoders join the loop cleanly.
    edge = round(0.035 * RATE)
    ease = np.sin(np.linspace(0, np.pi / 2, edge)) ** 2
    air[:edge] *= ease
    air[-edge:] *= ease[::-1]
    encode("room-" + name, air, "30k")
checks = {
    p.name: hashlib.sha256(p.read_bytes()).hexdigest()
    for p in sorted(OUT.glob("*.ogg"))
}
Path("scripts/remaster/audio-sha256.json").write_text(
    json.dumps({"wav24Masters": masters, "oggOpus": checks}, indent=2) + "\n"
)
