"""Publish checksums of the local Sunward assets with their source and pivots."""

from pathlib import Path
import hashlib, json
from models import OUT, KINDS, PROPS
from score import EXTRA

fonts = {
    "work-sans": "https://registry.npmjs.org/@fontsource/work-sans/-/work-sans-5.3.1.tgz",
    "plex-mono": "https://registry.npmjs.org/@fontsource/ibm-plex-mono/-/ibm-plex-mono-5.3.2.tgz",
}
items = []
for path in sorted(OUT.rglob("*")):
    if not path.is_file() or path.name == "inventory.json":
        continue
    data = path.read_bytes()
    name = path.relative_to(OUT).as_posix()
    row = dict(file=name, bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
    row["source"] = (
        "models.py"
        if path.suffix == ".glb" or path.stem == "maquette"
        else (
            "score.py"
            if name.startswith("audio/")
            else (
                fonts["plex-mono" if path.name.startswith("plex") else "work-sans"]
                if name.startswith("fonts/")
                else (
                    "editable SVG"
                    if path.name == "civic-life.svg"
                    else "ASSET-LICENSES.md" if name == "NOTICE.txt" else "coast.py"
                )
            )
        )
    )
    items.append(row)
doc = dict(
    game="17-sunward-city",
    revision=1,
    author="Small Worlds Arcade",
    rights="See NOTICE.txt and fonts/*-license.txt",
    assets=items,
    mesh=dict(
        units="one parcel",
        origin="lot center, Y up, ground at zero",
        buildingIds=KINDS,
        shoreProps=PROPS,
        lod=["wind", "hotel", "tower", "port", "water"],
        scale="300 ms construction from ground; occupied uses authoritative lot model",
    ),
    plates=dict(
        file="maquette.webp",
        order=KINDS + PROPS,
        columns=8,
        frame=[128, 144],
        groundPivot=[64, 105.84],
        space="sRGB, straight alpha",
    ),
    terrain=dict(order=["land", "water", "ridge", "marsh", "clay", "coast"], size=512),
    charter=dict(
        districts=[
            "Harbor",
            "Orchard",
            "Foundry",
            "Windward",
            "Festival",
            "Floodplain",
        ],
        label="SCENARIOS[id].name",
        paper="charter-{family}.webp",
        policy="seal-{research index}.svg",
    ),
    audio=dict(
        rateHz=48000,
        loops=dict(
            durationSeconds=60,
            channels=2,
            startSample=0,
            endSample=2880000,
            season="floor(month / 3) % 4",
            ambience=["shore", "occupied", "market", "high water"],
        ),
        effects=dict(channels=1, cues=KINDS + EXTRA, maxVoices=5),
        codec="Ogg Opus",
    ),
    effects=dict(
        file="particles.webp",
        size=[256, 256],
        frame=[64, 64],
        rows=["dust", "rain", "spark"],
        frames=4,
    ),
)
(OUT / "inventory.json").write_text(json.dumps(doc, indent=2) + "\n")
