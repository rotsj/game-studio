"""Reconcile sources, atlas registration, PCM masters and installed notices."""

from pathlib import Path
import json, hashlib
from PIL import Image

BASE = Path(__file__).resolve().parents[2]
PUBLIC = BASE / "public"
families = ["dart", "ray", "orb", "eel", "crab", "crown"]
assets = {}
for path in sorted(
    [
        *(PUBLIC / "plates").glob("*"),
        *(PUBLIC / "sound").glob("*"),
        *(PUBLIC).glob("*icon*"),
    ]
):
    key = str(path.relative_to(PUBLIC))
    source = (
        "sound.py"
        if key.startswith("sound/")
        else "specimens.py"
        if path.stem.startswith(("swim", "diary"))
        else "habitats.py"
        if path.stem.startswith("sea-")
        else "instruments.py"
    )
    record = dict(
        source="scripts/plates/" + source,
        sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
        bytes=path.stat().st_size,
    )
    if path.suffix in [".webp", ".png"]:
        record["size"] = Image.open(path).size
    if key.startswith("sound/") and path.suffix == ".m4a":
        wav = BASE / ".cache/brine-masters" / (path.stem + ".wav")
        record["pcm24MasterSHA256"] = hashlib.sha256(wav.read_bytes()).hexdigest()
    assets[key] = record
species = [
    dict(
        speciesId=i,
        rig=families[i % 6],
        pivot=[0.5, 0.5],
        catchRange="run.gear.radius * viewport.width",
        frameSize=192,
        frames=6,
        swim=f"plates/swim-{i // 6}.webp",
        row=i % 6,
        diary=f"plates/diary-{i // 6}.webp",
        diaryRect=[(i % 3) * 256, (i % 6 // 3) * 256, 256, 256],
    )
    for i in range(36)
]
gear = [
    dict(rigId=i, swatch=[(i % 6) * 128, (i // 6) * 128, 128, 128]) for i in range(18)
]
regions = [
    dict(
        region=i,
        planes=[f"plates/sea-{i}-{j}.webp" for j in range(3)],
        verticalPeriod=1536,
    )
    for i in range(6)
]
(BASE / "scripts/plates/inventory.json").write_text(
    json.dumps(
        dict(
            provenance="Original project material; ASSET-LICENSES.md",
            species=species,
            rigs=gear,
            regions=regions,
            assets=assets,
        ),
        indent=2,
    )
    + "\n"
)
