"""Rebuild visual assets with the game's locked Sharp and Pillow's animated WebP encoder."""

import json
import sys
import shutil
import subprocess
from PIL import Image
from plates import HERE, SPECIMENS, CREATURES, botany, environment, svg

PUBLIC = HERE.parents[2] / "game-portfolio/games/04-bramble-atlas/public"
OUT = PUBLIC / "plates"
OUT.mkdir(exist_ok=True)
jobs = []


def plate(file, w, h, size, body):
    jobs.append(dict(out=str(OUT / file), markup=svg(w, h, body, size)))


if "--portraits" not in sys.argv:
    for i, key in enumerate(SPECIMENS):
        plate("card-" + key + ".webp", 768, 1152, "160 240", botany(key, i))
    for i in range(4):
        for layer in ["backdrop", "midground", "foreground"]:
            suffix = "avif" if layer == "backdrop" else "webp"
            plate(
                f"wood-{i}-{layer}.{suffix}",
                2048 if layer == "backdrop" else 1200,
                1024 if layer == "backdrop" else 600,
                "400 200",
                environment(i, layer),
            )
for key, draw in CREATURES.items():
    plate(key + ".webp", 1600, 1200, "320 240", draw())
subprocess.run(
    ["node", str(HERE / "render.cjs")], input=json.dumps(jobs), text=True, check=True
)
for fx in ["impact", "bloom", "card-play"]:
    shutil.copyfile(HERE.parent / "exports" / f"vfx-{fx}.webp", OUT / f"vfx-{fx}.webp")
# Six anchored variations per clip, with a slow inhale, a forward lunge or a fast recoil.
# The port of each portrait and its 0.87 baseline remain fixed at scene transitions.
for key in CREATURES:
    source = (
        Image.open(OUT / (key + ".webp"))
        .convert("RGBA")
        .resize((1024, 768), Image.Resampling.LANCZOS)
    )
    for mood, frames, durations in [
        ("idle", [0, 0.2, 0.7, 1, 0.65, 0.25], [340, 220, 220, 350, 240, 240]),
        ("attack", [0, -0.38, 0.9, 1, 0.42, 0.12], [40, 50, 45, 65, 65, 65]),
        ("hurt", [0.9, -0.35, 0.27, -0.12, 0.08, 0], [35, 35, 40, 45, 55, 50]),
    ]:
        result = []
        for t in frames:
            angle = {"idle": -0.65, "attack": -4, "hurt": 3.5}[mood] * t
            dx = {"idle": 0, "attack": 22, "hurt": -16}[mood] * t
            dy = {"idle": -4, "attack": 5, "hurt": 2}[mood] * t
            result.append(
                source.rotate(
                    angle,
                    Image.Resampling.BICUBIC,
                    center=(512, 665),
                    translate=(round(dx), round(dy)),
                )
            )
        result[0].save(
            OUT / f"{key}-{mood}.webp",
            save_all=True,
            append_images=result[1:],
            duration=durations,
            loop=0 if mood == "idle" else 1,
            quality=78,
            method=3,
        )
from mounts import mount, scene_thumbnails

mount(OUT)
scene_thumbnails(OUT)
