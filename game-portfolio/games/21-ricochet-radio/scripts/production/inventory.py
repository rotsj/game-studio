"""Fingerprint render sources and runtime exports, including decoded geometry and scored family."""

from pathlib import Path
import hashlib, json, subprocess
from PIL import Image

GAME = Path(__file__).resolve().parents[2]
PACK = GAME / "public/cabinet"
families = ["relay", "gates", "storm", "echo", "choice", "multiball"]
paths = (
    sorted(PACK.glob("*"))
    + [
        GAME / "public" / name
        for name in ["icon-192.png", "icon-512.png", "apple-touch-icon.png", "icon.svg"]
    ]
    + [
        GAME / "src" / name
        for name in ["instrument.woff2", "hardware.json", "cues.json"]
    ]
)
items = []
for p in paths:
    item = {
        "path": str(p.relative_to(GAME)),
        "bytes": p.stat().st_size,
        "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
    }
    if p.suffix in [".webp", ".png"]:
        with Image.open(p) as im:
            item["pixels"] = im.size
    if p.suffix == ".m4a":
        data = json.loads(
            subprocess.check_output(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_entries",
                    "stream=codec_name,channels,sample_rate,duration",
                    "-of",
                    "json",
                    str(p),
                ]
            )
        )
        item.update(data["streams"][0])
    if p.name.startswith("ident-"):
        item["family"] = families[int(p.stem[-1])]
    if p.name.startswith("bed-"):
        item["layout"] = int(p.stem[-1])
    items.append(item)
(Path(__file__).parent / "inventory.json").write_text(
    json.dumps(
        {
            "game": "21-ricochet-radio",
            "units": "360 by 570 logical coordinates",
            "records": items,
        },
        indent=2,
    )
    + "\n"
)
