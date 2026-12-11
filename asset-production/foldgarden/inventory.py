"""Reconcile each shipped studio file with its recipe, licence and gameplay binding."""

from pathlib import Path
import hashlib, json
from PIL import Image

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1] / "game-portfolio/games/10-foldgarden/public"
bindings = {
    "turn": "committed rotation",
    "lift": "committed elevation change",
    "gate": "crossed matching numbered gate",
    "rune": "collected matching porcelain rune",
    "hinge": "committed paired turn",
    "portal": "arrived at marked portal endpoint",
    "tree": "released seed reached a tree",
    "stop": "release stopped short",
    "exhausted": "third failed release",
    "select": "selected terrace",
    "hint": "requested a hint",
    "undo": "undid last move",
    "win": "successful campaign release",
    "seal": "improved medal record",
    "chapter": "newly unlocked chapter",
    "daily": "successful seeded arrangement",
    "release": "committed release",
    "flow": "committed move extended path",
    "route": "release-only musical phrase",
}
rows = []
for p in sorted(GAME.rglob("*")):
    if not p.is_file() or p.name in ("_headers", "manifest.webmanifest"):
        continue
    name = p.stem
    row = {
        "path": str(p.relative_to(GAME)),
        "bytes": p.stat().st_size,
        "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
    }
    if p.suffix in (".png", ".webp"):
        row["dimensions"] = list(Image.open(p).size)
    if p.parent.name == "audio":
        prefix = name.split("-")[0]
        row.update(
            recipe="sound.py",
            role="chapter music" if name.startswith("chapter-") else bindings[prefix],
            codec="Ogg Opus",
            durationSeconds=90 if name.startswith("chapter-") else None,
        )
        if row["durationSeconds"] is None:
            del row["durationSeconds"]
    elif p.name.startswith("icon") or p.name.startswith("apple-touch"):
        row.update(recipe="icon.py", role="installation icon")
    elif name.startswith(("montagu", "nunito")):
        row.update(
            recipe="surfaces.py",
            role="local typography",
            source="Fontsource 5.3.1",
            rights="SIL OFL 1.1",
        )
    elif name in ["cover", "terraces"]:
        row.update(
            recipe="sculpt.py",
            role=(
                "title sculpture"
                if name == "cover"
                else "18 named fittings and 24 instanced plants and stones"
            ),
        )
    else:
        row.update(
            recipe="surfaces.py",
            role=(
                "chapter gallery landscape"
                if name.startswith("sky-")
                else {
                    "glaze-fx": "five phases each of seed, pollen, portal and water",
                    "marks": "12 plan, bearing and reward stamps",
                    "slip": "PBR base colour",
                    "rough": "PBR packed ambient/roughness/metallic",
                    "normal": "PBR tangent normal",
                }[name]
            ),
        )
    rows.append(row)
(HERE / "delivery.json").write_text(
    json.dumps(
        {
            "game": "10-foldgarden",
            "originalRights": "Original project material; no separate redistribution licence assigned. Font exceptions identified per file.",
            "modules": "anchors.json",
            "assets": rows,
        },
        indent=2,
    )
    + "\n"
)
