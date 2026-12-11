"""Fingerprint the shipped window, installation icon and room recordings."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
files = sorted(
    (
        *ROOT.glob("public/glass/*"),
        *ROOT.glob("public/score/*"),
        *ROOT.glob("public/*icon*"),
    )
)
items = []
for file in files:
    suffix = file.suffix
    score = file.parent.name == "score"
    item = {
        "path": str(file.relative_to(ROOT)),
        "bytes": file.stat().st_size,
        "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
        "recipe": "score.py"
        if score
        else (
            {"panes": "panes.py", "stone-nave": "wall.py"}.get(file.stem, "glass.py")
        ),
    }
    if suffix in (".webp", ".png"):
        with Image.open(file) as img:
            item["pixels"] = list(img.size)
    elif suffix == ".m4a":
        stream = json.loads(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(file)]
            )
        )["streams"][0]
        item.update(
            {
                k: stream[k]
                for k in (
                    "codec_name",
                    "channels",
                    "sample_rate",
                    "duration",
                    "bit_rate",
                )
            }
        )
    items.append(item)
inventory = {
    "game": "26-ember-choir",
    "provenance": "Original project-authored art and synthesis. See ../LICENSES.md.",
    "coordinates": {
        "voices": "144 px square cells, center pivot, rows and frames in public/glass/voices.json",
        "panes": "128 px square cells; hue rows correspond to voice rows, four varied cuts per row",
        "mounts": "48-unit squares aligned to each full pane; HP and path remain live",
        "tracery": "180 by 20 units, centered on the window frame",
        "cues": "Offsets and durations in seconds in public/score/cues.json",
    },
    "files": items,
}
parser = argparse.ArgumentParser()
parser.add_argument(
    "--check", action="store_true", help="Compare without updating the inventory"
)
args = parser.parse_args()
target = ROOT / "production/inventory.json"
if args.check:
    if json.loads(target.read_text()) != inventory:
        raise SystemExit(
            "The generated asset inventory differs from the approved files."
        )
    print(f"Verified {len(items)} asset records.")
else:
    target.write_text(json.dumps(inventory, indent=2) + "\n")
