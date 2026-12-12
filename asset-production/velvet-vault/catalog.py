"""Capture the generated asset IDs, sizes and SHA-256 fingerprints; fail on incomplete pictures."""

import hashlib
import json
import subprocess

from PIL import Image
from treasury import FAMILIES, OUT

items = []
for file in sorted(OUT.iterdir()):
    b = file.read_bytes()
    item = {"file": file.name, "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()}
    if file.suffix == ".webp":
        im = Image.open(file)
        im.load()
        item.update(pixels=list(im.size), channels=im.mode)
        if file.stem in {f"{f}-{i}" for f in FAMILIES for i in range(1, 9)}:
            item["contractId"] = file.stem
    elif file.suffix == ".m4a":
        data = json.loads(
            subprocess.check_output(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-select_streams",
                    "a:0",
                    "-show_entries",
                    "stream=codec_name,channels,sample_rate,duration",
                    "-of",
                    "json",
                    file,
                ]
            )
        )
        item.update(data["streams"][0])
    items.append(item)
assert len({i["contractId"] for i in items if "contractId" in i}) == 48
from pathlib import Path

Path(__file__).with_name("manifest.json").write_text(
    json.dumps({"collection": "velvet-vault", "assets": items}, indent=2) + "\n"
)
