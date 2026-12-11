"""Fingerprint all shipped art and record how the shared kit maps to sixty rooms."""

from pathlib import Path
import hashlib, json, struct
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
out = ROOT / "public/atelier"


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


raw = (out / "cabinet.glb").read_bytes()
length = struct.unpack_from("<I", raw, 12)[0]
glb = json.loads(raw[20 : 20 + length])
recipes = {
    "cabinet.glb": "miniatures.py",
    "porcelain.webp": "porcelain.py",
    "elevation.svg": "engraving.py",
    "lantern-pool.png": "miniatures.py",
    "contact.png": "miniatures.py",
}
assets = []
for p in sorted((*out.rglob("*"), *(ROOT / "public").glob("*icon*"))):
    if not p.is_file():
        continue
    name = p.name
    if name in recipes:
        recipe = recipes[name]
    elif name.startswith("walnut-"):
        recipe = "miniatures.py"
    elif p.suffix == ".svg":
        recipe = "engraving.py"
    elif p.suffix == ".ogg":
        recipe = "resonators.py"
    elif p.parent.name == "fonts":
        recipe = "fonts.py"
    else:
        recipe = "../icons.mjs"
    item = {
        "path": str(p.relative_to(ROOT)),
        "bytes": p.stat().st_size,
        "sha256": sha(p),
        "source": recipe,
    }
    if p.suffix in (".png", ".webp"):
        item["dimensions"] = list(Image.open(p).size)
    if p.suffix == ".ogg":
        item.update(
            channels=1, sampleRate=48000, codec="Opus", purpose=name.split("-")[0]
        )
    assets.append(item)
rooms = json.loads((ROOT / "src/rooms.json").read_text())
data = {
    "format": "clockwork-house-art/v1",
    "sourceDirectory": "scripts/art",
    "rights": "ASSET-LICENSES.md",
    "coordinates": {
        "grid": "7 x 9, 63 cells per floor",
        "cellOrigin": "centre, +X east, +Z south",
        "floorSpacing": 1.62,
        "camera": [5, 15, 16],
        "target": [0, 0.58, -0.12],
    },
    "models": [m["name"] for m in glb["meshes"]],
    "figureAtlas": {
        "cellPixels": 128,
        "pivot": [64, 94],
        "pixelsPerWorldUnit": 77,
        "sourcePixels": 256,
        "directions": 8,
        "poses": ["rest", "step", "alarm", "capture"],
        "actorOrder": ["courier", "patrol", "sentry", "listener", "lantern", "hunter"],
        "propOrder": ["crate", "gate", "key", "memory", "lever", "door", "door-open"],
    },
    "roomBindings": [
        {
            "id": r["id"],
            "wing": r["wing"],
            "clockColumn": [0, -1, 1][r["id"] % 3],
            "musicFamily": r["wing"] % 5,
            "upperFloor": any(n >= 63 for n in r["open"]),
            "keepers": [g["kind"] for g in r["guards"]],
        }
        for r in rooms
    ],
    "files": assets,
}
(ROOT / "scripts/art/inventory.json").write_text(json.dumps(data, indent=2) + "\n")
