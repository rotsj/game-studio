"""Cut the chart, coastal panoramas, pieces and eight-frame plates. Run from the game."""

import math
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from PIL import Image

GAME = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(GAME.parents[2] / "asset-production" / "tools"))
from art import svg, path, rect, circ, group  # shared original-project SVG helpers

OUT = GAME / "public" / "plates"
MASTERS = GAME / "scripts" / "art"
OUT.mkdir(exist_ok=True)
INK = "#112c3d"
CHALK = "#dbdbc3"
COAST = [
    (
        "salt-spit",
        "#47747c",
        "#e7bc87",
        646,
        1,
        [26, 35, 13, 16, 30, 60, 86, 83, 100, 96, 66, 34, -8],
    ),
    (
        "quay-mouth",
        "#57747c",
        "#eaaa76",
        555,
        2,
        [-8, 16, 17, 50, 48, 62, 81, 76, 45, 38, 47, 19, 10],
    ),
    (
        "gale-reach",
        "#4c6a7e",
        "#d9b795",
        702,
        3,
        [-20, 0, 24, 17, 39, 58, 51, 80, 98, 90, 52, 22, 6],
    ),
    ("skerry", "#416876", "#d9c99a", 490, 4, [-3, 8, 7, 28, 66, 83, 76, 70, 44, 34, 11, 0, 12]),
    (
        "windward",
        "#596875",
        "#dca87f",
        675,
        5,
        [20, 11, 47, 64, 62, 72, 76, 83, 106, 94, 58, 33, 12],
    ),
    (
        "storm-shelf",
        "#485f73",
        "#e5aa80",
        584,
        6,
        [-7, 36, 51, 48, 51, 88, 102, 105, 90, 41, 20, 20, -7],
    ),
]


def outline(points, close=False):
    return "M" + " ".join(f"{x:.1f} {y:.1f}" for x, y in points) + ("Z" if close else "")


def panorama(tmp, name, sky, sun, tower_x, seed, heights):
    rng = random.Random(seed)
    w, h = 960, 304
    horizon = 192

    # Eroded cliff profile, independently cut vertical fissures, tide shelves at the base.
    def relief(x):
        t = min(11.999, max(0, x / 80))
        a = int(t)
        return (
            horizon
            - heights[a]
            - (heights[a + 1] - heights[a]) * (t - a)
            + 2 * math.sin(x / 11)
            + 2 * math.sin(x / 4.7)
        )

    plate = [rect(0, 0, w, h, sky)]
    sx, sy = tower_x - 154 + 9 * seed, 90 - 3 * seed
    plate += [circ(sx, sy, 51, sun), circ(sx, sy, 57, "none", sun, 0.8)]
    for i in range(120):
        x, y = rng.randrange(w), rng.randrange(3, horizon - 4)
        width = rng.randrange(10, 78)
        plate.append(
            path(
                f"M{x} {y}q{width//2} -2 {width} 0",
                "none",
                CHALK,
                rng.choice([0.65, 1.15]),
                'opacity=".45"',
            )
        )
    for i in range(13):
        x, y = rng.randrange(-160, w - 80), rng.randrange(23, 136)
        size = rng.randrange(68, 160)
        plate.append(
            path(
                f"M{x} {y}q{size//4} -4 {size//3} -7q{size//5} -11 {size//3} -2l{size//4} 3 35 6q-{size//3} -1 -{size} 2Z",
                "#37596c",
                extra='opacity=".58"',
            )
        )
        for j in range(2):
            plate.append(
                path(f"M{x+12*j} {y+4+j*3}q{size//2} -3 {size-14*j} -1", "none", "#a9b5ad", 1)
            )
    # A distant island chain, then two cut plates in the foreground.
    ridge = [
        (x, 178 - 14 * math.sin(x / 77 + seed) - 7 * math.sin(x / 34 + seed))
        for x in range(0, w + 1, 8)
    ]
    plate.append(path(outline(ridge + [(w, 206), (0, 206)], True), "#698588", "#9aa99b", 1.4))
    plate.append(rect(0, horizon - 1, w, h - horizon + 1, "#356578"))
    for j in range(180):
        x, y = rng.randrange(-30, w), rng.randrange(horizon, h)
        le = rng.randrange(6, 84)
        plate.append(
            path(
                f"M{x} {y}q{le*.4:.1f} -3 {le} -1",
                "none",
                rng.choice(["#97b6b5", "#c1cbb9", "#204758"]),
                rng.uniform(0.8, 2),
            )
        )
    ridge = [(x, relief(x)) for x in range(0, w + 1, 4)]
    toe = [(x, horizon + 19 + 5 * math.sin(x / 36) + 3 * math.sin(x / 8)) for x in range(w, -1, -8)]
    plate.append(path(outline(ridge + toe, True), "#233e4a", "#ced1b6", 2))
    for x in range(0, w, 4):
        y = relief(x)
        length = max(0, (horizon + 19 - y) * rng.uniform(0.26, 0.9))
        shift = -length * rng.uniform(0.09, 0.32)
        plate.append(
            path(
                f"M{x} {y+1:.1f}l{shift*.34:.1f} {length*.42:.1f} -3 1 {shift*.66:.1f} {length*.55:.1f}",
                "none",
                rng.choice(["#b1b6a3", "#7e928c", "#506969"]),
                rng.uniform(0.8, 2.4),
            )
        )
    for i in range(65):
        x = rng.randrange(w)
        y = horizon + 18 + 5 * math.sin(x / 36) + 3 * math.sin(x / 8)
        plate.append(path(f"M{x} {y:.1f}l6 1 11 -2 9 2", "none", "#dadbc4", rng.uniform(1, 2.7)))
    # Gallery, striped tapering tower, lantern cage, glazed window and keeper's cottage.
    tower = [
        path("M-12 0l6-61H6L13 0Z", CHALK, INK, 2),
        path("m-8 -35 16-8 2 12-19 9Z", "#b85f48"),
        path("M3 -59h3L12 -2H6Z", "#7c8e86"),
        rect(-3, -13, 6, 13, INK),
        rect(-9, -64, 18, 5, INK),
        rect(-6, -76, 12, 12, "#f8cb82", extra='stroke="#112c3d" stroke-width="2"'),
        path("M-10 -76 0-84l10 8ZM0 -84v-6", INK, INK, 2),
        path("M-11 -63v-5h22v5m-17-4v5m5-13v10m5-10v10", "none", INK, 1.4),
        path("M16 -1v-12l10-8 12 7v14Z", CHALK, INK, 1.5),
        path("m12 -13 14-10 15 9-4 3-10-8-12 8Z", "#ac604b"),
        rect(23, -11, 4, 10, INK),
        rect(32, -10, 3, 4, INK),
    ]
    ty = relief(tower_x) + 2
    plate += [
        path(f"M{tower_x-7} {ty-70:.1f}l-205 -7 -12 19Z", "#f7de94", extra='opacity=".25"'),
        group(tower, f"translate({tower_x} {ty:.1f})"),
    ]
    for j in range(6):
        x, y = tower_x - 135 + rng.randrange(-60, 74), rng.randrange(28, 66)
        plate.append(path(f"M{x} {y}q5 -2 10 4 2-7 9-8", "none", INK, 2))
    # Foreground long rolling swell has repeated, asymmetric foam cuts with dry-brush gaps.
    for j in range(4):
        y = 232 + j * 20
        pts = [
            (x, y + 7 * math.sin(x / (49 + j * 8) + seed + j) + 2 * math.sin(x / 12))
            for x in range(-4, w + 6, 5)
        ]
        plate.append(
            path(
                outline(pts + [(w + 6, h + 5), (-4, h + 5)], True),
                ["#3a6571", "#38616b", "#274d5e", "#264556"][j],
                "#8ca9a6",
                1.3,
            )
        )
        for k in range(30):
            x = rng.randrange(w)
            yy = y + 7 * math.sin(x / (49 + j * 8) + seed + j)
            plate.append(
                path(
                    f"M{x} {yy+2:.1f}q9 -4 17 -2l-5 2 13-1",
                    "none",
                    rng.choice(["#d7d6bd", "#adbdaf", "#839e9d"]),
                    rng.uniform(1, 2),
                )
            )
    export_raster(tmp, name, svg(w, h, "".join(plate)))


def soundings(tmp, family_cuts):
    # Land outside the neatline forms the shoulders of a bathymetric channel.
    # This continuous underprint carries across cell boundaries, below all rule marks.
    shades = []
    for side in range(2):
        cuts = []
        for i in range(19):
            d = i * 6.8
            points = []
            for y in range(-6, 616, 4):
                x = (
                    70
                    + 34 * math.cos(y / 67 + 0.4)
                    + 22 * math.sin(y / 36 + 1.4)
                    + 6 * math.cos(y / 12)
                    - d
                )
                x += 16 * math.cos(y / (66 + 0.5 * i) + i * 0.064)
                if side:
                    x = 500 - x * 0.88 + 19 * math.cos(y / 39 + 1)
                points.append((x, y))
            if i == 0:
                bank = -4 if not side else 504
                cuts.append(
                    path(
                        outline(points + [(bank, 616), (bank, -6)], True),
                        "#7fb0b4",
                        extra='opacity=".12"',
                    )
                )
            cuts.append(
                path(
                    outline(points),
                    "none",
                    "#a0ccc4",
                    1.45 if i % 4 == 0 else 0.7,
                    extra='opacity=".6"' if i % 4 == 0 else 'opacity=".4"',
                )
            )
        shades.extend(cuts)
    for y in range(6):
        for x in range(5):
            family = (x * 7 + y * 5) % 12
            shades.append(
                group(family_cuts[family], f"translate({x*100} {y*100}) scale({100/256})")
            )
    export_raster(tmp, "soundings", svg(800, 960, "".join(shades), view="500 600"))


def sea_tiles():
    cells = []
    family_cuts = []
    for i in range(12):
        rng = random.Random(120 + i)
        # Broken engraving lines follow one family of currents. Their length and rhythm
        # vary by quadrant rather than becoming an opaque periodic hatch.
        cuts = []
        for j in range(7):
            x, y = rng.randrange(4, 152), 22 + j * 32 + rng.randrange(-11, 11)
            w, bend = rng.randrange(24, 78), rng.randrange(4, 18)
            cuts.append(
                path(
                    f"M{x} {y}q{w*.36:.0f} {-bend} {w} -3q-{w*.45:.0f} {-bend+3} -{w} 3Z",
                    "#a2c6c3",
                    extra='opacity=".45"',
                )
            )
            if j % 2 == 0:
                cuts.append(path(f"M{x+12} {y+6}q11 -4 23 -2", "none", "#a2c6c3", 1.6))
        # Twelve separate tool cuts. The short oval cuts on the herring and shell,
        # broken whitecaps, reeds and kelp follow the local current.
        emblems = [
            "M-24 0q13-9 24-1 7 4 17 2m-31 6q14-5 24-1",
            "M-18 1q8-11 20-6l7 3-9 1q-11-3-18 2m12 6 8-2 7 1",
            "M-20 1q-1-8 9-12 11 2 14 11-2 3-12 5zM-15-5l6 8m-1-12 2 11m6-7-3 6",
            "M-10 13q6-10 3-25m1 18 7-9-3-6m-7 12-7-6 2-8",
            "M-20 0q9-9 20-2l7-4-1 7-6-2q-10 6-20 1zm26 8 8-2 5 2-4 3z",
            "M-22 5q20-16 38-9l7-3m-38 15q13-7 23-5",
            "M-12 10q5-7 5-18l3-7 2 11m-2 8q9-2 14-14m-18 21q-12-5-14-14",
            "M-24 2q6-4 13-2l12-10q-1 8 7 7l13-4m-30 14q8-4 16-3",
            "M-20 0q9-9 19-4 9 5-1 10-13 5-17-1m9-4q5-4 9-1",
            "M-20 7q9-7 14-8 7 0 15-6m-18 12 13-3m-5-8 10-4",
            "M-9 10q-4-11-1-19m2 14q7-4 9-15m-4 17 10-9m-19 7-5-7",
            "M-23 4q12-8 19-5l15-4 9 2m-34 12q14-5 23-4",
        ]
        cuts.append(
            path(
                emblems[i],
                "none",
                "#a3c4bc",
                2.4,
                f'transform="translate({80+(i*29)%117} {67+(i*23)%135})" opacity=".62" stroke-linecap="round"',
            )
        )
        family_cuts.append(cuts)
        cells.append(group(cuts, f"translate({(i%4)*256} {(i//4)*256})"))
    (GAME / "scripts" / "current-cuts.svg").write_text(svg(1024, 768, "".join(cells)))
    return family_cuts


def frames(tmp, actor):
    content = (
        (MASTERS / f"{actor}.svg").read_text().split(">", 1)[1].rsplit("</svg>", 1)[0]
        if actor != "surf"
        else ""
    )
    poses = []
    for i in range(8):
        t = i / 8
        s = math.sin(math.tau * t)
        if actor == "surf":
            art = [
                path(
                    f"M{14-j*4+i*4} {84-j*9-i*2}q23 -16 56 -7l19 -1q-18 6-37 5t-38 9",
                    "none",
                    "#c5e0dc",
                    2 + j,
                    f'opacity="{(1-t)*.7:.2f}"',
                )
                for j in range(3)
            ]
        else:
            art = [
                group(
                    [content],
                    f"rotate({s*(3 if actor=='boat' else 2):.2f} 64 66) translate(0 {-2*s:.2f})",
                )
            ]
            if actor == "lantern":
                art.append(circ(64, 68 - int(t * 16), 5 * (1 - t), "#fff5b0"))
            if actor == "ward" and i > 1:
                art.append(path("m72 20-12 29 10 4-16 29 8-4-7 24", "none", "#112c3d", i))
        poses.append(group(art, f"translate({i*128} 0)"))
    source = tmp / f"{actor}.svg"
    source.write_text(svg(1024, 128, "".join(poses)))
    png = tmp / f"{actor}.png"
    subprocess.run(["inkscape", str(source), "-o", str(png)], check=True, stdout=subprocess.DEVNULL)
    Image.open(png).save(OUT / f"{actor}-frames.webp", lossless=True)


def export_raster(tmp, name, art):
    source, png = tmp / f"{name}.svg", tmp / f"{name}.png"
    source.write_text(art)
    subprocess.run(["inkscape", str(source), "-o", str(png)], check=True, stdout=subprocess.DEVNULL)
    Image.open(png).save(OUT / f"{name}.webp", lossless=True)


def build():
    family_cuts = sea_tiles()
    for source in MASTERS.glob("*.svg"):
        shutil.copy(source, OUT / source.name)
    with tempfile.TemporaryDirectory(dir=GAME / "scripts") as scratch:
        tmp = Path(scratch)
        for record in COAST:
            panorama(tmp, *record)
        soundings(tmp, family_cuts)
        for actor in ["boat", "lantern", "ward", "storm", "surf"]:
            frames(tmp, actor)
        boat = (MASTERS / "boat.svg").read_text().split(">", 1)[1].rsplit("</svg>", 1)[0]
        badge = svg(
            512,
            512,
            rect(0, 0, 512, 512, INK)
            + circ(256, 256, 186, "none", "#95b0ac", 3)
            + circ(256, 256, 176, "none", "#648b8e", 1.5)
            + group([boat], "translate(67 59) scale(3)"),
        )
        icon = GAME / "public" / "icon.svg"
        icon.write_text(badge)
        for size, file in [
            (192, "icon-192.png"),
            (512, "icon-512.png"),
            (180, "apple-touch-icon.png"),
        ]:
            subprocess.run(
                ["inkscape", str(icon), "-w", str(size), "-o", str(GAME / "public" / file)],
                check=True,
                stdout=subprocess.DEVNULL,
            )


if __name__ == "__main__":
    build()
