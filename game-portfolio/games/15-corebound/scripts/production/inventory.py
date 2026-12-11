"""Write the game-scoped rights, mapping and digest inventory for the shipped media."""

import hashlib
import json
from pathlib import Path
from PIL import Image


def record(path):
    item = {
        "path": path.as_posix(),
        "bytes": path.stat().st_size,
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
    }
    if path.suffix in [".webp", ".png"]:
        with Image.open(path) as im:
            item["pixels"] = list(im.size)
    return item


media = sorted(
    p
    for p in Path("public").rglob("*")
    if p.is_file() and p.suffix in [".webp", ".svg", ".png", ".ogg", ".woff2", ".txt"]
)
inventory = {
    "game": "15-corebound",
    "rights": "public/NOTICE.txt",
    "strata": [
        "Cinder Shelf",
        "Violet Mantle",
        "Moss Moon",
        "Sable Belt",
        "Ember Vault",
        "Pearl Drift",
        "Iron Halo",
        "The Core Below",
    ],
    "terrain": {
        "sheet": "mineral-{stratum}.webp",
        "cell": [128, 128],
        "columns": [
            "ore",
            "armor",
            "anchor",
            "glass",
            "splitter",
            "volatile",
            "gravity",
        ],
        "variantsPerKind": 2,
        "rows": ["whole", "first fracture", "deep fracture"],
        "pivot": [64, 64],
        "physicsWidth": 34,
    },
    "heart": {
        "sheet": "heart.webp",
        "frames": 3,
        "cell": [512, 512],
        "drivenBy": "remaining health",
    },
    "equipment": {
        "sheet": "gear.webp",
        "cell": [96, 96],
        "order": [
            "drill",
            "prism",
            "scatter",
            "bore",
            "magnet",
            "phase",
            "echo",
            "fuse",
            "tether",
            "rime",
            "recycler",
            "comet",
            "overdrive",
        ],
    },
    "sound": {
        "sourceSampleRate": 24000,
        "opusDecodedSampleRate": 48000,
        "scoreLoopSamples": 2160000,
        "cavernLoopSamples": 2880000,
        "variantCount": 3,
        "families": [
            "launch",
            "drive",
            "wall",
            "ore",
            "armor",
            "glass",
            "anchor",
            "volatile",
            "splitter",
            "gravity",
            "collapse",
            "bank",
            "fail",
            "switch",
        ],
    },
    "files": [record(p) for p in media],
}
Path("scripts/production/inventory.json").write_text(
    json.dumps(inventory, indent=2) + "\n"
)
