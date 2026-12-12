"""List the runtime editions separately from the retained representative pack."""

from pathlib import Path
import hashlib
import json
from PIL import Image

here = Path(__file__).resolve().parent
game = here.parents[1] / "game-portfolio/games/05-countercurrent"
rows = []
for file in sorted((game / "public").rglob("*")):
    if not file.is_file() or file.name in ("_headers", "manifest.webmanifest"):
        continue
    short = file.relative_to(game / "public").as_posix()
    if short.startswith("type/"):
        family = (
            "Barlow Semi Condensed" if "arlow" in short.lower() else "IBM Plex Mono"
        )
        source = (
            "@fontsource/barlow-semi-condensed@5.3.1"
            if family.startswith("Barlow")
            else "@fontsource/ibm-plex-mono@5.3.2"
        )
        rights = "OFL-1.1"
    elif file.name == "Three-LICENSE.txt":
        source = "three@0.187.0"
        rights = "MIT"
    else:
        source = (
            "asset-production/countercurrent/score.py"
            if short.startswith("audio/")
            else (
                "asset-production/countercurrent/production.py"
                if short.startswith("river/")
                else "game-portfolio/games/05-countercurrent/public/icon.svg"
            )
        )
        rights = "Original Small Worlds Arcade project material"
    row = {
        "id": short,
        "bytes": file.stat().st_size,
        "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
        "source": source,
        "rights": rights,
    }
    if file.suffix in (".avif", ".png", ".webp"):
        with Image.open(file) as im:
            row["pixels"] = im.size
    rows.append(row)
(here / "production-manifest.json").write_text(
    json.dumps({"game": "05-countercurrent", "files": rows}, indent=2) + "\n"
)
