"""From the repository root run python asset-production/redline-descent/build.py after npm ci in the game."""

from figures import *
from scenery import draw_level
from kit import *
from PIL import Image, ImageDraw, ImageFilter
import subprocess, io, json, hashlib

PROD = Path(__file__).resolve().parent
GAME = PROD.parents[1] / "game-portfolio/games/11-redline-descent"
DEST = GAME / "public/mine"


def raster(content, size):
    command = "const sharp=require('sharp');let b=[];process.stdin.on('data',x=>b.push(x)).on('end',()=>sharp(Buffer.concat(b)).png().toBuffer().then(v=>process.stdout.write(v)))"
    return Image.open(
        io.BytesIO(
            subprocess.check_output(
                ["node", "-e", command],
                input=svg(size, size, content, "128 128").encode(),
                cwd=GAME,
            )
        )
    ).convert("RGBA")


def atlas(rows, cols, cell, fn, name):
    page = Image.new("RGBA", (cols * cell, rows * cell))
    for row in range(rows):
        for col in range(cols):
            page.paste(raster(fn(row, col), cell), (col * cell, row * cell))
    page.save(DEST / (name + ".webp"), method=5, quality=91)
    return page


def weapon_sign(i):
    body = equipment(i)
    for grad in ["coat", "metal", "dark", "glass"]:
        body = body.replace(f'id="{grad}"', f'id="w{i}-{grad}"').replace(
            f"url(#{grad})", f"url(#w{i}-{grad})"
        )
    return body


def build():
    DEST.mkdir(parents=True, exist_ok=True)
    rigs = atlas(3, 3, 384, rig, "rigs-4x")
    for cell, name, page in [(192, "rigs-2x", rigs)]:
        page.resize((cell * 3, cell * 3), Image.Resampling.LANCZOS).save(
            DEST / (name + ".webp"), quality=92
        )
    drones = atlas(6, 3, 192, drone, "drones-4x")
    drones.resize((288, 576), Image.Resampling.LANCZOS).save(DEST / "drones-2x.webp", quality=92)
    atlas(6, 3, 192, lambda b, f: drone(5, f, b, True), "guardians")
    atlas(6, 8, 128, tile, "hardware")
    atlas(6, 6, 96, lambda r, c: equipment(r * 6 + c), "workshop")
    plates = Image.new("RGBA", (768, 256))
    for j in range(3):
        plates.paste(
            rigs.crop((0, j * 384, 384, (j + 1) * 384)).resize(
                (256, 256), Image.Resampling.LANCZOS
            ),
            (j * 256, 0),
        )
    plates.save(DEST / "suits.webp", quality=93)
    signs = "".join(
        f'<symbol id="{name}" viewBox="0 0 24 24">{sign(i)}</symbol>'
        for i, name in enumerate(MODULES)
    )
    signs += "".join(
        f'<symbol id="{name}" viewBox="0 0 24 24"><g transform="scale(.19)">{weapon_sign(i)}</g></symbol>'
        for i, name in enumerate(WEAPONS)
    )
    suit_signs = [
        "M4 5h16v7l-4 5v4H8v-4l-4-5zm3 3v4h10V8z",
        "M3 5l8 3v8l-3 4v-8L3 9zm10 3l8-3v4l-5 3v8l-3-4z",
        "M5 5h14l2 5-7 11h-4L3 10zm3 4h8V7H8z",
    ]
    signs += "".join(
        f'<symbol id="{name}" viewBox="0 0 24 24"><path d="{mark}" fill="currentColor" fill-rule="evenodd"/></symbol>'
        for name, mark in zip(["brake", "scout", "drill"], suit_signs)
    )
    (DEST / "signs.svg").write_text(svg(24, 24, signs))
    for i in range(6):
        back, front = draw_level(i, DEST)
        if i:
            continue
        hero = back.copy().convert("RGBA")
        cables = ImageDraw.Draw(hero)
        for x, y, xx, yy in [
            (106, -10, 332, 355),
            (112, -10, 340, 355),
            (705, -5, 632, 340),
            (698, -2, 626, 340),
        ]:
            cables.line((x, y, xx, yy), fill="#263134", width=7)
            cables.line((x - 2, y, xx - 2, yy), fill="#af936c", width=2)
        suit = raster(rig(0), 775).rotate(-13, Image.Resampling.BICUBIC)
        hero.alpha_composite(suit, (114, 89))
        hero.alpha_composite(front)
        hero.convert("RGB").resize((900, 900), Image.Resampling.LANCZOS).save(
            DEST / "hoist.webp", quality=88
        )
    (DEST / "equipment.json").write_text(
        json.dumps(
            {
                "weapons": WEAPONS,
                "modules": MODULES,
                "suits": ["brake", "scout", "drill"],
                "cell": 96,
                "cols": 6,
            },
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    build()
