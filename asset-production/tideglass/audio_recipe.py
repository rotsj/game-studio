"""Produce Tideglass's original 48 kHz mono sound bank.

Requires numpy and ffmpeg with libopus. Run from any directory with python3.
Deterministic seeds and encoding settings are recorded in audio/runtime-cues.json.
"""
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'tools'))
from audio import RATE, band, burst, click, clock, master, modes, water

OUT = HERE.parents[1] / 'game-portfolio/games/01-tideglass/public/audio'
OUT.mkdir(parents=True, exist_ok=True)
records = {}


def bell(t, pitches, spacing=.11, decay=.35):
    result = np.zeros(len(t))
    for i, pitch in enumerate(pitches):
        x = t - i * spacing
        result += modes(x, [(pitch, 1), (pitch * 2.01, .28), (pitch * 3.99, .08)]) * burst(t, i * spacing, decay)
    return result


def sputter(t, rng):
    noise = band(len(t), rng, 600, 300)
    return sum(noise * burst(t, at, .018) for at in (.005, .045, .088))


def drain(t, rng):
    # A descending, bubbling siphon with a fading rush of water.
    noise = band(len(t), rng, 850, 500)
    envelope = (-np.expm1(-t / .025)) * np.exp(-t / .38)
    suction = np.sin(2 * np.pi * (420 * t - 145 * t * t))
    result = envelope * (noise * .48 + suction * .22)
    for at, pitch in ((.05, 620), (.16, 490), (.29, 370), (.43, 280)):
        x = np.maximum(t - at, 0)
        result += .24 * burst(t, at, .065) * np.sin(2 * np.pi * (pitch * x - 150 * x * x))
    return result


def music(t, rng):
    del rng
    # 16 bars at 72 beats per minute. Harmonic tails wrap over the loop boundary.
    period = len(t) / RATE
    beat = 60 / 72
    result = np.zeros(len(t))
    roots = (48, 53, 45, 50, 48, 53, 55, 48, 45, 50, 53, 55, 48, 53, 50, 48)
    melody = (72, 76, 79, 76, 69, 72, 77, 74, 72, 76, 81, 79, 77, 74, 72, 67)
    for bar, (root, note) in enumerate(zip(roots, melody)):
        start = bar * 4 * beat
        for offset, midi, level in ((0, root, .16), (0, root + 7, .07), (0, root + 12, .06), (beat, note, .15), (3 * beat, note + 4, .11)):
            x = (t - start - offset) % period
            hz = 440 * 2 ** ((midi - 69) / 12)
            if offset == 0:
                env = (-np.expm1(-x / .12)) * np.exp(-x / 1.5)
                voice = modes(x, [(hz, 1), (hz * 2, .22), (hz * 3, .11)])
            else:
                env = burst(x, 0, .6)
                voice = modes(x, [(hz, 1), (hz * 2.01, .25), (hz * 4.02, .08)])
            result += level * voice * env
    return result


def sea(t, rng):
    n = len(t)
    period = n / RATE
    surf = band(n, rng, 340, 210)
    foam = band(n, rng, 1300, 400)
    swell = .40 + .25 * np.sin(2 * np.pi * 8 * t / period) + .1 * np.sin(2 * np.pi * 13 * t / period)
    return swell * (surf * .7 + foam * .18)


def harbour(t, rng):
    n = len(t)
    period = n / RATE
    out = band(n, rng, 120, 55) * .12
    for at in (3, 18, 33, 48, 63):
        x = (t - at) % period
        out += .15 * modes(x, [(247, 1), (495, .28), (742, .15)]) * burst(x, 0, 1.3)
    for at in (9, 25, 40, 56):
        x = (t - at) % period
        out += .08 * np.sin(2 * np.pi * (110 * x + 20 * x * x)) * burst(x, 0, .55)
    return out


def produce(name, recipe, seconds, seed, loop=False, role='effect'):
    rng = np.random.default_rng(seed)
    signal = np.asarray(recipe(clock(seconds), rng), dtype=np.float64)
    signal -= signal.mean()
    if not loop:
        signal[:48] *= np.linspace(0, 1, 48)
        signal[-480:] *= np.linspace(1, 0, 480)
    signal *= .6 / max(np.max(np.abs(signal)), 1e-10)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / 'master.wav'
        master(wav, signal)
        master_hash = hashlib.sha256(wav.read_bytes()).hexdigest()
        target = OUT / f'{name}.ogg'
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav), '-fflags', '+bitexact', '-flags:a', '+bitexact', '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', '28k' if loop else '48k', str(target)], check=True)
    records[name] = {'path': f'public/audio/{name}.ogg', 'role': role, 'sampleRate': RATE, 'channels': 1, 'samples': len(signal), 'loop': loop, 'seed': seed, 'bitrate': '28k' if loop else '48k', 'masterPCM24Sha256': master_hash, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'bytes': target.stat().st_size}


for i in range(6):
    produce(f'water-{i + 1}', water, .70, 110 + i, role='water flow')
for i in range(4):
    produce(f'blocked-{i + 1}', sputter, .24, 200 + i, role='blocked port')
    produce(f'gear-{i + 1}', click, .32, 250 + i, role='linked gear')
for i in range(3):
    produce(f'completion-{i + 1}', lambda t, r, i=i: bell(t, [392 + i * 22, 493.88 + i * 28, 587.33 + i * 33], decay=.3), .9, 300 + i, role='completion')
    produce(f'medal-{i + 1}', lambda t, r, i=i: bell(t, [261.63 * (i + 4) / 4, 329.63 * (i + 4) / 4, 392 * (i + 4) / 4, 523.25 * (i + 4) / 4], .12, .45), 1.25, 320 + i, role='medal fanfare')
for name, pitches, decay in [('turn', [420, 294], .045), ('valve', [340, 310], .08), ('preview', [620], .035), ('surge-3', [392, 493], .14), ('surge-4', [392, 493, 587], .14), ('surge-5', [392, 493, 587, 784], .16), ('bell', [147], .8), ('failure', [294, 220, 147], .32), ('unlock', [330, 440, 660], .3), ('daily', [440, 587, 740], .3)]:
    recipe = drain if name == 'failure' else lambda t, r, pitches=pitches, decay=decay: bell(t, pitches, .09, decay)
    produce(name, recipe, 1.1 if name in ('bell', 'failure', 'unlock', 'daily') else .65, 400 + len(records), role=name)
produce('sea-bed', sea, 80, 510, True, 'surf ambience')
produce('harbour-bed', harbour, 80, 511, True, 'buoy and rope ambience')
produce('harbour-music', music, 160 / 3, 512, True, '16 bars celesta and harmonium at 72 BPM')
(HERE / 'audio/runtime-cues.json').write_text(json.dumps({'format': 'tideglass-audio/v1', 'generator': 'asset-production/tideglass/audio_recipe.py', 'assets': records}, indent=2) + '\n')
print(f'Generated {len(records)} cues, {sum(x["bytes"] for x in records.values())} bytes')
