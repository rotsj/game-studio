"""Record shipped file hashes and the binding from content names to engraved cells."""

import hashlib
import json
from pathlib import Path
from PIL import Image
from plates import HERE, OUT, SCHOOLS, ENGRAVINGS


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def create():
    assets = {}
    for p in sorted(OUT.iterdir()):
        item = {"bytes": p.stat().st_size, "sha256": sha(p)}
        if p.suffix == ".webp":
            with Image.open(p) as image:
                item.update(pixels=image.size, mode=image.mode)
        assets[p.name] = item
    book = Path("/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf")
    from fontTools.ttLib import TTFont

    version = TTFont(book)["name"].getDebugName(5)
    houses = [
        "The Gilded Court",
        "The Red Masque",
        "The High Archive",
        "The Verdant Glass",
        "The Brass Bastion",
        "The White Lantern",
        "The Scarlet Measure",
        "The Last Testament",
    ]
    record = {
        "game": "23-vellum-oath",
        "source": "assets created for Small Worlds Arcade. See public/folio/CREDITS.txt and the game's ASSETS.md.",
        "portraitAtlas": {
            "retained": "oath-houses.webp",
            "sha256": sha(OUT.parent / "oath-houses.webp"),
            "source": "original project OpenAI generation, ASSETS.md",
        },
        "houses": [
            {
                "id": h,
                "name": name,
                "portrait": f"house-{h}.webp",
                "overlay": f"crest-{h}.svg",
                "artBox": [512, 640],
                "frameBox": [120, 156],
            }
            for h, name in enumerate(houses)
        ],
        "cards": {
            f"{s}-{n}": {
                "motif": entry[0],
                "page": f"clauses-{s}.webp",
                "rect": [420 * (n % 3), 280 * (n // 3), 420, 280],
            }
            for s in SCHOOLS
            for n, entry in enumerate(ENGRAVINGS)
        },
        "plates": {
            "ink": "sRGB, straight alpha",
            "pivot": "center",
            "trim": "none; motifs have transparent margins inside the cell",
            "folio": "side light painted on the desk; paper grain is tiled behind live type",
            "wax": "128x128 cells 0–3 are school stamps; 4–8 are successive fracture frames",
        },
        "sound": {
            "master": "48 kHz / 24 bit original synthesis",
            "export": "AAC-LC",
            "cueSheet": "cue-map.json · seconds from decoded audio start; 45 ms silence between cuts",
            "music": {"file": "ground.m4a", "samples": [0, 3072000], "channels": 2},
            "rooms": [
                {"file": "room0.m4a", "samples": [0, 960000]},
                {"file": "room1.m4a", "samples": [0, 1152000]},
            ],
            "levels": "maximum 5 cue voices at 0.52 gain, school colour 0.12, looping beds 0.38, duck to 0.20 for 300 ms. Music and Foley have separate saved switches.",
        },
        "font": {
            "source": "NotoSerif-Regular.ttf, Debian fonts-noto-core",
            "upstream": "https://github.com/notofonts/noto-fonts",
            "upstreamVersion": version,
            "sourceHash": sha(book),
            "modification": "Latin and punctuation subset, renamed Court Book, WOFF",
            "license": "FONT-LICENSE.txt",
        },
        "files": assets,
    }
    (HERE / "inventory.json").write_text(
        json.dumps(record, indent=2, ensure_ascii=False) + "\n"
    )


if __name__ == "__main__":
    create()
