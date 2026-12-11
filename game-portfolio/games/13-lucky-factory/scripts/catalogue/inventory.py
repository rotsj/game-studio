"""Record export hashes, dimensions and semantic IDs after rebuilding the pack."""

from pathlib import Path
from hashlib import sha256
import json
from PIL import Image
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[2]
ns = "{http://www.w3.org/2000/svg}"
master = ElementTree.parse(ROOT / "public/workshop/catalogue.svg")
families = "coin fruit gear power wild worker seed ore animal tool crate star".split()
machines = "press belt furnace dyno sorter harvester foundry canteen accelerator recycler".split()


def entries(ids, pixels):
    return [
        {
            "id": id,
            "source": "workshop/catalogue.svg#" + id,
            "nominalPixels": pixels,
            "pivot": [0.5, 0.5],
        }
        for id in ids
    ]


objects = (
    entries([f"{f}-{v}" for f in families for v in range(6)], 128)
    + entries([f"{m}-{s}" for m in machines for s in range(4)], 256)
    + entries(
        [f"starter-{i}" for i in range(6)] + [f"charter-{i}" for i in range(12)], 48
    )
)
assert {item["id"] for item in objects} == {
    node.attrib["id"] for node in master.iter(ns + "symbol")
}
files = []
for f in sorted((ROOT / "public").rglob("*")):
    if not f.is_file() or f.name in ["manifest.webmanifest", "_headers"]:
        continue
    data = f.read_bytes()
    item = {
        "file": f.relative_to(ROOT / "public").as_posix(),
        "bytes": len(data),
        "sha256": sha256(data).hexdigest(),
        "rights": "SIL OFL 1.1"
        if f.parent.name == "type"
        else "Original project material",
    }
    if f.suffix in [".webp", ".png"]:
        item["dimensions"] = Image.open(f).size
    files.append(item)
(Path(__file__).parent / "inventory.json").write_text(
    json.dumps(
        {
            "objects": objects,
            "files": files,
            "liveFaces": {
                "file": "workshop/line-faces.webp",
                "rows": 7,
                "columns": 16,
                "framePixels": 64,
                "order": "parts then machines in objects order",
            },
            "actuators": {
                "pattern": "workshop/actuator-{effect}.webp",
                "rows": "Standard, Left Lane, Outer Ring, Specialist",
                "columns": 4,
                "framePixels": 64,
            },
            "states": {
                "selected": "enamel rim",
                "disabled": "desaturated ink",
                "output": "receipt cursor, slot rim and value tab",
            },
        },
        indent=2,
    )
    + "\n"
)
