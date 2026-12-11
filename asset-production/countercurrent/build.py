"""Model Harbor Wake, export self-contained GLBs and bake the exported triangles."""

import json
import math
import random
import subprocess
import sys
import tempfile
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "tools"), str(HERE / "source")]
from art import (
    SIZES,
    circ,
    embed,
    group,
    job,
    label,
    path,
    rect,
    render,
    save_json,
    svg,
)
from glb import read_glb, write_glb
from river import foil, river
from bake import projection as project, raster, save_png

OUT = HERE / "exports"
PREV = HERE / "previews"


def wakes(frame):
    rng = random.Random(822)
    a = []
    for side in (-1, 1):
        for j in range(7):
            x = 64 + side * (4 + j * 0.8)
            l = 43 + j * 7 + frame * 1.1
            d = f"M{x} 8q{side * (3 + j)} {l * 0.39} {side * (11 + 3.1 * j)} {l * 0.62}t{side * (8 + j)} {l * 0.38}"
            a.append(
                path(
                    d,
                    "none",
                    ["#518997", "#80b3b6", "#c8e3d4", "#aacfc6"][j % 4],
                    3 - j * 0.17,
                    f'stroke-dasharray="{9 + j} {2 + j * 0.64}" stroke-dashoffset="{frame * 2}" stroke-linecap="round"',
                )
            )
        for _ in range(46):
            t = rng.random()
            x = 64 + side * (8 + 34 * t + rng.uniform(-7, 7))
            y = 12 + 94 * t + 3 * math.sin(11 * t + frame)
            a.append(
                circ(
                    round(x, 1),
                    round(y, 1),
                    rng.choice([0.6, 0.9, 1.4]),
                    rng.choice(["#90c0bc", "#d5e5d5", "#e2f0db"]),
                )
            )
    return "".join(a)


def texture():
    # Opposite edges are periodic; height derivatives can also drive normal maps.
    n = 256
    y, x = np.mgrid[0:n, 0:n] * math.tau / n
    h = (
        np.sin(x * 3 + np.sin(y * 2))
        + np.sin(x * 5 - y * 3 + 0.4 * np.cos(x * 2))
        + np.cos(y * 7 + x * 3)
    ) * 0.22
    channels = (
        np.stack([47 + 12 * h, 110 + 18 * h, 125 + 18 * h], axis=-1)
        .clip(0, 255)
        .astype("uint8")
    )
    subprocess.run(
        [
            "magick",
            "-size",
            f"{n}x{n}",
            "-depth",
            "8",
            "rgb:-",
            "-strip",
            "-quality",
            "92",
            str(OUT / "river-water-material.webp"),
        ],
        input=channels.tobytes(),
        check=True,
    )


def viewport(w, h):
    top = 70 if w == 320 else 101
    field_w = 280 if w == 320 else w
    field_h = h - top - (59 if w == 320 else 78)
    return (w - field_w) / 2, top, field_w, field_h


def ui(w, h, scene, run):
    m = 15 if w == 320 else 19
    left, top, field_w, field_h = viewport(w, h)
    r = run["r"]
    a = [
        rect(0, 0, w, h, "#e7e2ca"),
        rect(0, 0, w, 5, "#c95636"),
        label(m, 24, "COUNTERCURRENT", 11, "#385558", weight="bold", spacing=1.6),
        label(w - m, 24, "COURSE 01  /  18", 10, "#385558", anchor="end", spacing=0.8),
        label(
            m,
            top - 12,
            "Harbor Wake",
            25 if w == 320 else 33,
            "#193d45",
            "Georgia,serif",
        ),
        label(w - m, top - 28, "TIME LEFT", 9, "#51676a", anchor="end", spacing=1),
        label(
            w - m,
            top - 10,
            f"{run['timeLeft']:.1f} s",
            15,
            "#1c424b",
            weight="bold",
            anchor="end",
        ),
        group([scene], f"translate({left} {top})", extra='clip-path="url(#field)"'),
        '<defs><clipPath id="field">'
        + rect(0, 0, field_w, field_h, "white")
        + "</clipPath></defs>",
        group(
            [
                rect(0, 0, 92, 24, "#1d434b", 4),
                label(8, 16, f"GATES   {r['gates']} / 8", 11, "#ffe9bd", weight="bold"),
            ],
            f"translate({left + m} {top + 8})",
        ),
        label(m, h - 34, "DART", 13, "#173e49", weight="bold", spacing=1.4),
        label(
            m,
            h - 15,
            f"Hull  {r['hull']} / 3    ·    Charge  {round(r['charge'])}%",
            11,
            "#38535a",
        ),
        rect(w - m - 78, h - 57, 78, 56, "#ac4e31", 8),
        label(
            w - m - 39, h - 25, "Surge", 16, "#fff4d2", weight="bold", anchor="middle"
        ),
    ]
    return svg(w, h, "".join(a))


def main():
    OUT.mkdir(exist_ok=True)
    PREV.mkdir(exist_ok=True)
    s = json.loads(
        subprocess.check_output(["node", str(HERE / "source/race.mjs")], text=True)
    )
    write_glb(OUT / "harbor-wake-river-kit.glb", river(s))
    write_glb(OUT / "dart-foil.glb", foil())
    banks = read_glb(OUT / "harbor-wake-river-kit.glb")
    boat = read_glb(OUT / "dart-foil.glb")
    texture()
    wake_sheet = svg(
        768,
        128,
        "".join(group([wakes(i)], f"translate({128 * i} 0)") for i in range(6)),
    )
    render([job(wake_sheet, 768, 128, OUT / "dart-wake-frames.webp")])
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        # Native-scale cutout is a crop of the model projection, magnified for a 256px sprite.
        # Decode and render actual export bytes. The cutout reuses a 390x665
        # reference camera at 3.1x, centered on the unraised waterline origin.
        w, h = 390, 665
        scale = 3.1
        bw, bh = round(w * scale), round(h * scale)
        bx, by = project(np.array([[s["r"]["x"], 0, 0.0]]), bw, bh)[0]
        baked = raster(boat, bw, bh, shift=(s["r"]["x"], 0, 0))
        left, top = round(bx) - 128, round(by) - 128
        save_png(tmp / "foil.png", baked[top : top + 256, left : left + 256])
        subprocess.run(
            [
                "magick",
                str(tmp / "foil.png"),
                "-strip",
                "-quality",
                "95",
                str(OUT / "dart-foil-plate.webp"),
            ],
            check=True,
        )
        subprocess.run(
            [
                "magick",
                str(OUT / "dart-wake-frames.webp"),
                "-crop",
                "128x128+256+0",
                "+repage",
                "-strip",
                str(tmp / "wake.png"),
            ],
            check=True,
        )

        def scene(w, h, actors=True):
            scale = 1 if w >= 1000 else 2
            bw, bh = w * scale, h * scale
            save_png(tmp / "river.png", raster(banks, bw, bh))
            river_plate = embed(tmp / "river.png", 0, 0, w, h)
            if not actors:
                return river_plate
            bx, by = project(np.array([[s["r"]["x"], 0, 0.0]]), w, h)[0]
            wash = embed(
                tmp / "wake.png", bx - w * 0.12, by + h * 0.018, w * 0.24, h * 0.135
            )
            shadow = f'<ellipse cx="{bx + w * 0.012}" cy="{by + h * 0.012}" rx="{w * 0.034}" ry="{h * 0.034}" fill="#173e4a" opacity=".54"/>'
            save_png(tmp / "dart.png", raster(boat, bw, bh, shift=(s["r"]["x"], 0, 0)))
            g = s["gates"][0]
            gx, gy = project(
                np.array([[g["x"], 0, (g["z"] - s["r"]["z"]) / 11]]), w, h
            )[0]
            target = path(f"M{gx} {gy - 13}l4 4-4 4-4-4Z", "#ffe8a6", "#a0533c", 1)
            return (
                river_plate
                + wash
                + shadow
                + embed(tmp / "dart.png", 0, 0, w, h)
                + target
            )

        # Isolated plate and cutout can be recomposed at moving race coordinates.
        plate = svg(2048, 4096, scene(2048, 4096, False))
        render([job(plate, 2048, 4096, OUT / "harbor-wake-fallback.avif")])
        jobs = []
        for w, h in SIZES:
            _, _, field_w, field_h = viewport(w, h)
            jobs.append(
                job(
                    ui(w, h, scene(field_w, field_h), s),
                    w,
                    h,
                    PREV / f"harbor-wake-{w}x{h}.png",
                )
            )
        render(jobs)
    assets = {
        "harbor-wake-river-kit.glb": dict(
            referent="courses[0] visual banks, rocks, gates and seam",
            role="Named modular shore and reed meshes, marker buoys, embedded linear vertex colors and water. Fixed first reach only.",
        ),
        "dart-foil.glb": dict(
            referent="hulls.dart",
            role="Local model. Keel, chines, gunwales, canopy, fins, winglets, deck rails, rivets and louvers.",
            pivot=[0, 0, 0],
        ),
        "harbor-wake-fallback.avif": dict(
            referent="courses[0] Harbor Wake",
            role="Background bake of river GLB at the sampled race position, no boat or HUD.",
        ),
        "dart-foil-plate.webp": dict(
            referent="hulls.dart",
            role="Transparent foil GLB bake, 256 px cutout, hero anchor at center.",
            pivot=[0.5, 0.5],
        ),
        "river-water-material.webp": dict(
            referent="courses[0] river surface",
            role="Optional periodic base-color swatch for a future animated water pass. The baked water uses vertex color.",
        ),
        "dart-wake-frames.webp": dict(
            referent="Race.speed and Race.boosting, Dart stern",
            role="Six-frame local wake sheet",
            frames=6,
            cell=[128, 128],
            pivot=[0.5, 0.0625],
            frameMs=70,
        ),
    }
    save_json(
        HERE / "sample.json",
        dict(
            assets=assets,
            geometry=dict(
                source="game-portfolio/games/05-countercurrent/src/canvas-river.ts CanvasRiver.draw and src/rules.ts",
                snapshot="source/race.mjs: course 0, seed 0, Dart, 80 unboosted neutral steps",
                world="Y up, +Z forward. Model Z = (simulation Z − snapshot Z) / 11. Model X = simulation X. Bank lip is beyond ±1.91.",
                camera="gy/h = .79 − 11*z*(.79−.055)/112; scale = w*(.12+.07*gy/h); px = w/2+x*scale; py = gy−.72*y*scale. Bake and preview decode the GLB positions; a Three orthographic view needs this depth-dependent X correction.",
                raceZ=s["r"]["z"],
                gates=s["gates"][:3],
                rock=s["rocks"][0],
                strokeReference="each screen uses a single uniform X/Z ground mapping for buoy centers, course rock and boat",
            ),
            inspection="At 320px the orange posts keep the aperture open. White wake separates the Dart from the quieter teal current. Bank reeds are scenic; the course rock sits in the water. Only the first reach and neutral steering pose are sampled.",
        ),
    )


if __name__ == "__main__":
    main()
