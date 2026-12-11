"""Write a reproducible manifest alongside the recipes, never into the installation."""

import hashlib
import json
from pathlib import Path
from PIL import Image
from plates import HERE, SPECIMENS

PUBLIC = HERE.parents[2] / "game-portfolio/games/04-bramble-atlas/public"
assets = []
for file in sorted((PUBLIC / "plates").iterdir()):
    key = file.stem
    if key.startswith(("card-", "hand-")):
        card = key.split("-", 1)[1]
        assert card in SPECIMENS
        role = f"cards.{card} " + (
            "full specimen" if key.startswith("card-") else "hand mount"
        )
    elif key.startswith("wood-"):
        role = "biome " + key.split("-")[1] + " " + key.split("-")[2] + " plane"
    elif key.startswith("frame-"):
        role = key.split("-")[1] + " family frame"
    elif key.startswith("vfx-"):
        role = key[4:] + " four-cell effect strip"
    elif key == "seal":
        role = "first playable page guidance seal"
    else:
        role = "encounter portrait or anchored animation of " + key
    entry = dict(
        file="plates/" + file.name,
        role=role,
        bytes=file.stat().st_size,
        sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
    )
    if file.suffix != ".svg":
        with Image.open(file) as im:
            entry.update(
                width=im.width, height=im.height, frames=getattr(im, "n_frames", 1)
            )
    assets.append(entry)
(HERE / "visuals.json").write_text(json.dumps(assets, indent=2) + "\n")
