"""Reconcile locally shipped media, atlas registrations and per-file provenance."""

import hashlib
import json
from common import GAME, Image
from figures import CAST
from terrain import TILES


def inventory():
    files = []
    for base in ["folio", "sound", "type"]:
        for f in sorted((GAME / "public" / base).glob("*")):
            if f.suffix not in [".webp", ".svg", ".ogg", ".woff2", ".txt"]:
                continue
            if base == "type":
                source = (
                    "@fontsource/"
                    + ("castoro" if f.name.startswith("castoro") else "source-sans-3")
                    + "@5.3.2"
                )
            elif base == "sound":
                source = "soundtrack.py"
            elif f.stem == "frontispiece":
                source = "landscape.py"
            elif f.stem in ["items", "marks"]:
                source = "reliquary.py"
            elif f.stem == "figures":
                source = "figures.py"
            else:
                source = "terrain.py"
            rec = {
                "path": str(f.relative_to(GAME / "public")),
                "source": source,
                "sha256": hashlib.sha256(f.read_bytes()).hexdigest(),
                "bytes": f.stat().st_size,
            }
            if f.suffix == ".webp":
                with Image.open(f) as im:
                    rec["dimensions"] = list(im.size)
            files.append(rec)
    for name in ["icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"]:
        f = GAME / "public" / name
        record = {
            "path": name,
            "source": "icon.py",
            "bytes": f.stat().st_size,
            "sha256": hashlib.sha256(f.read_bytes()).hexdigest(),
        }
        if f.suffix == ".png":
            with Image.open(f) as image:
                record["dimensions"] = list(image.size)
        files.append(record)
    data = {
        "units": "pixel",
        "tileAtlas": {
            "families": [
                "Mossvault",
                "Cinder Warren",
                "Glass Crypt",
                "Tide Archive",
                "Sunken Crown",
            ],
            "tile": 64,
            "variantsPerRow": 16,
            "rows": TILES,
            "pivot": [32, 32],
        },
        "figures": {
            "registeredSourceSize": [128, 128],
            "tile": 64,
            "pivot": [32, 54],
            "rows": [row[0] for row in CAST],
            "columns": {
                "walk": [0, 15],
                "idle": [16, 19],
                "strike": [20, 23],
                "wound": [24, 27],
                "fall": [28, 31],
            },
        },
        "satchel": {
            "tile": 96,
            "columns": 8,
            "order": "ITEM_DEFS index, then concealed wrapper at index 48",
        },
        "files": files,
    }
    (GAME / "scripts/art/inventory.json").write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__":
    inventory()
