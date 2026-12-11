"""Describe the exact game-scoped output and the atlas coordinates used at runtime."""

from pathlib import Path
import hashlib
import json
import re
from PIL import Image

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1] / "game-portfolio/games/28-saffron-shift"
MEDIA = GAME / "public/bistro"
recipes = re.findall(
    r"\['([^']+)', '(grill|oven|pot)', (\d+)\]", (GAME / "src/rules.ts").read_text()
)
assert len(recipes) == 12
files = []
for path in sorted(MEDIA.iterdir()):
    data = path.read_bytes()
    rec = {
        "path": "bistro/" + path.name,
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
    }
    if path.suffix == ".webp":
        with Image.open(path) as im:
            rec["width"], rec["height"] = im.size
    files.append(rec)
manifest = {
    "provenance": "Original Small Worlds Arcade project artwork, Foley and instrumental compositions. Supplied for redistribution with the game. No externally sourced clips, images or fonts.",
    "recipes": [
        {
            "id": i,
            "name": name,
            "station": station,
            "beats": int(beats),
            "column": i % 4,
            "railCellPx": 96,
            "passCellPx": 160,
            "passRows": ["cooking", "ready", "scorched"],
            "bookGrid": [i % 2, (i % 4) // 2],
            "bookCellPx": 384,
        }
        for i, (name, station, beats) in enumerate(recipes)
    ],
    "appliances": ["grill", "oven", "pot"],
    "effectFrames": {
        "width": 128,
        "height": 128,
        "columns": 4,
        "rows": ["steam", "serve", "scrub"],
    },
    "audio": json.loads((HERE / "audio.json").read_text()),
    "runtimeMedia": files,
    "runtimeMediaBytes": sum(r["bytes"] for r in files),
}
(HERE / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
