"""Audit the installed pack, map rows to model IDs, and record its local source."""

from pathlib import Path
import hashlib, json, subprocess
from PIL import Image
from kit import WEAPONS, MODULES
from sound import groups

PACK = Path(__file__).resolve().parent
MINE = PACK.parents[1] / "game-portfolio/games/11-redline-descent/public/mine"


def audit():
    items = []
    for f in sorted(p for p in MINE.rglob("*") if p.is_file()):
        name = str(f.relative_to(MINE))
        record = {
            "path": name,
            "bytes": f.stat().st_size,
            "sha256": hashlib.sha256(f.read_bytes()).hexdigest(),
        }
        if name.startswith("type/"):
            record.update(
                source="Fontsource Latin subset; matching family OFL in type/", rights="SIL OFL 1.1"
            )
        else:
            record["rights"] = "Original portfolio material"
            if f.suffix == ".webp":
                record["dimensions"] = list(Image.open(f).size)
                record["source"] = (
                    "scenery.py"
                    if f.stem.startswith("level-")
                    else (
                        "figures.py + scenery.py"
                        if f.stem == "hoist"
                        else "kit.py" if f.stem in ["workshop", "hardware"] else "figures.py"
                    )
                )
            elif f.suffix == ".ogg":
                a = json.loads(
                    subprocess.check_output(
                        [
                            "ffprobe",
                            "-v",
                            "error",
                            "-select_streams",
                            "a:0",
                            "-show_entries",
                            "stream=duration,channels,sample_rate,codec_name",
                            "-of",
                            "json",
                            str(f),
                        ]
                    )
                )["streams"][0]
                record.update(
                    source="sound.py",
                    duration=round(float(a["duration"]), 3),
                    encodedRate=int(a["sample_rate"]),
                    channels=a["channels"],
                    codec=a["codec_name"],
                )
            elif f.name == "panel.svg":
                record["source"] = "Authored runtime vector"
            else:
                record["source"] = "kit.py + build.py"
        items.append(record)
    data = {
        "format": "redline-production-pack/v1",
        "scope": "/games/redline-descent/",
        "cells": {
            "rig-rows": ["brake", "scout", "drill"],
            "drone-rows": ["drone", "mite", "wisp", "turret", "leech", "guard"],
            "actor-columns": ["idle", "thrust", "damage"],
            "guardian-and-level-rows": [
                "foundry",
                "turbine",
                "fracture",
                "hive",
                "deep-vault",
                "red-core",
            ],
            "hardware-columns": [
                "shelf",
                "ore",
                "spikes",
                "muzzle",
                "smoke",
                "spark",
                "fragment",
                "cable",
            ],
            "workshop-row-major": WEAPONS + MODULES,
            "workshop-cell": 96,
            "hardware-cell": 128,
            "pivot": "center; landing lip 40/128 of hardware cell from top",
            "level-layout": "2048x1024 with 1024-square background and alpha foreground",
        },
        "cueVariants": {key: v[0] for key, v in groups.items()},
        "assets": items,
    }
    (PACK / "delivery.json").write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__":
    audit()
