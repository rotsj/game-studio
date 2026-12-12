"""Record the complete game-scoped export mappings and reproducible provenance."""

from pathlib import Path
import hashlib
import json
import subprocess
from PIL import Image

root = Path(__file__).resolve().parents[2]
out = root / "public" / "grounds"
images = []
for item in sorted(out.glob("*")):
    record = dict(
        path="./grounds/" + item.name,
        bytes=item.stat().st_size,
        sha256=hashlib.sha256(item.read_bytes()).hexdigest(),
    )
    if item.suffix == ".webp":
        with Image.open(item) as im:
            record.update(
                size=im.size, mode=im.mode, source="scripts/production/grounds.py"
            )
    elif item.suffix == ".m4a":
        stream = json.loads(
            subprocess.check_output(
                [
                    "ffprobe",
                    "-loglevel",
                    "error",
                    "-show_streams",
                    "-of",
                    "json",
                    str(item),
                ]
            )
        )["streams"][0]
        record.update(
            source="scripts/production/audio.py",
            codec=stream["codec_name"],
            channels=stream["channels"],
            sampleRate=int(stream["sample_rate"]),
            seconds=float(stream["duration"]),
        )
    elif item.suffix == ".svg":
        record.update(source="scripts/production/grounds.py#equipment")
    else:
        record.update(source="LICENSES.md")
    images.append(record)
kinds = ["fairway", "sand", "water", "ice", "bank", "wind"]
atlas = []
for i, kind in enumerate(kinds):
    atlas.append(
        dict(
            terrain=kind,
            holeIDs=list(range(i * 8, i * 8 + 8)),
            plate=kind + "-plate.webp",
            music=f"theme{i // 2}.m4a",
            atmosphere=f"air{int(i >= 3)}.m4a",
            variants=[
                [(i % 3) * 256, (i // 3 * 2 + v) * 256, 256, 256] for v in (0, 1)
            ],
        )
    )
manifest = dict(
    game="24-switchback-links",
    notice="./grounds/NOTICE.txt",
    artSource="Original Small Worlds Arcade engraving, material, equipment and sprite recipes.",
    audioSource="Original compositions and synthesized performances. 48 kHz PCM masters.",
    families=atlas,
    variantSelector="hole.id % 2",
    equipment=["draw", "punch", "skip", "brake", "bank", "windcut"],
    medalDies=["clay", "silver", "gold"],
    sprites="../../src/frames.json",
    spriteColumns=["sourceX", "sourceY", "width", "height", "pivotX", "pivotY"],
    cueColumns=["offsetSeconds", "durationSeconds"],
    audioOffsetsSeconds="../../src/cues.json",
    files=images,
)
(root / "scripts" / "production" / "inventory.json").write_text(
    json.dumps(manifest, indent=2) + "\n"
)
