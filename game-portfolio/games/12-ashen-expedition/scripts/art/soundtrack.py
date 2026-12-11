"""Author the mono score, lantern rooms and resolved-turn Foley. PCM masters are optional."""

import argparse, sys, json, tempfile
from common import GAME, Path, subprocess, np

sys.path.insert(0, str(GAME.parents[2] / "asset-production/tools"))
from audio import master, band, modes, burst, RATE

OUT = GAME / "public/sound"
CUES = [
    "step",
    "steel",
    "hurt",
    "trap",
    "find",
    "shrine",
    "warn",
    "guardian",
    "descent",
    "quiet",
]
TIMBRES = [98, 116.54, 130.81, 110, 146.83]


def generate(dest):
    OUT.mkdir(exist_ok=True)
    records = {}

    def write(n, signal, db, loop=False):
        signal -= signal.mean()
        slope = np.linspace(0, 1, int(RATE * (0.09 if loop else 0.004)))
        signal[: len(slope)] *= slope
        signal[-len(slope) :] *= slope[::-1]
        signal *= 10 ** (db / 20) / max(0.00001, np.abs(signal).max())
        pcm = dest / (n + ".wav")
        master(pcm, signal)
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(pcm),
                "-threads",
                "1",
                "-fflags",
                "+bitexact",
                "-flags:a",
                "+bitexact",
                "-map_metadata",
                "-1",
                "-c:a",
                "libopus",
                "-b:a",
                "40k" if loop else "60k",
                str(OUT / (n + ".ogg")),
            ],
            check=True,
        )
        records[n] = {
            "samples": len(signal),
            "rate": RATE,
            "peakDbfs": db,
            "loop": loop,
        }

    for b, f in enumerate(TIMBRES):
        rng = np.random.default_rng(1287 + b)
        t = np.arange(50 * RATE) / RATE
        music = np.zeros_like(t)
        intervals = [
            [0, 7, 3, 2],
            [0, 6, 3, -2],
            [0, 7, 10, 5],
            [0, 5, 2, -5],
            [0, 7, 8, 3],
        ][b]
        for j in range(8):
            start = 0.4 + j * 6.1
            local = t - start
            env = np.where(local > 0, np.sin(np.pi * np.clip(local / 7, 0, 1)) ** 2, 0)
            pitch = f * 2 ** (intervals[j % 4] / 12)
            music += env * (
                0.23
                * np.sin(2 * np.pi * pitch * t + 0.11 * np.sin(2 * np.pi * 0.7 * t))
                + 0.07 * np.sin(2 * np.pi * pitch * 2.002 * t)
                + 0.06 * np.sin(2 * np.pi * f * 0.5 * t)
            )
            music += (
                0.07 * burst(t, start + 0.8, 1.3) * np.cos(2 * np.pi * pitch * 3 * t)
            )
        write("score-" + str(b), music, -17, True)
        t = np.arange(60 * RATE) / RATE
        room = band(len(t), rng, [480, 650, 220, 780, 360][b], 170) * (
            0.26 + 0.07 * np.sin(2 * np.pi * t / 15)
        )
        for at in rng.uniform(0.3, 58, 18):
            pitch = f * rng.choice([2, 3, 4])
            room += 0.13 * burst(t, at, 0.14 + b * 0.03) * np.sin(2 * np.pi * pitch * t)
        write("room-" + str(b), room, -22, True)
    for k, n in enumerate(CUES):
        for v in range(4):
            dur = [0.23, 0.41, 0.32, 0.38, 0.55, 0.95, 0.7, 1.2, 1.1, 0.24][k]
            t = np.arange(round(RATE * dur)) / RATE
            rng = np.random.default_rng(512 + k * 19 + v)
            pitch = [105, 440, 82, 680, 550, 329, 185, 92, 196, 205][k] * 2 ** (v / 24)
            noise = band(
                len(t),
                rng,
                [760, 2100, 230, 3200, 2700, 1100, 530, 360, 600, 900][k],
                350,
            )
            signal = (
                (0.58 if k < 4 else 0.18)
                * noise
                * burst(t, 0.007, 0.029 if k != 0 else 0.058)
            )
            if k in [0, 2, 7]:
                signal += (
                    0.33
                    * modes(t, [(pitch, 0.8), (pitch * 1.52, 0.23)])
                    * burst(t, 0.015, dur * 0.32)
                )
            elif k in [1, 3]:
                signal += (
                    0.32
                    * modes(t, [(pitch, 1), (pitch * 2.71, 0.32), (pitch * 4.29, 0.21)])
                    * burst(t, 0.018, dur * 0.21)
                )
            else:
                for j, ratio in enumerate(([1, 0.78] if k == 6 else [1, 1.333, 1.5])):
                    signal += (
                        0.31
                        * np.sin(2 * np.pi * pitch * ratio * t)
                        * burst(t, 0.012 + dur * 0.18 * j, dur * 0.22)
                    )
            write(f"{n}-{v}", signal, -9 if k in [3, 6, 7] else -12)
    for i, f in enumerate(TIMBRES[:4]):
        t = np.arange(RATE * 2) / RATE
        signal = np.zeros_like(t)
        for j, interval in enumerate([[0, 7, 12], [0, 3, 10], [0, 5, 7], [0, 2, 9]][i]):
            pitch = f * 2 * 2 ** (interval / 12)
            signal += modes(t, [(pitch, 1), (pitch * 2, 0.24)]) * burst(
                t, 0.04 + j * 0.25, 0.3
            )
        write("motif-" + str(i), signal, -15)
    (GAME / "scripts/art/audio-index.json").write_text(
        json.dumps(records, indent=2) + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--masters", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        dst = args.masters or Path(tmp)
        dst.mkdir(exist_ok=True, parents=True)
        generate(dst)
