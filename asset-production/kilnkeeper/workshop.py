"""Original Greenbank studio linocuts. Run from any directory with Pillow, NumPy and CairoSVG."""

from io import BytesIO
from pathlib import Path
import math
import random
import sys
import cairosvg
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from tools.art import svg, path, rect, circ, group, label

OUT = HERE.parents[1] / "game-portfolio/games/02-kilnkeeper/public/workshop"
OUT.mkdir(exist_ok=True, parents=True)
INK = "#283b37"


def raster(markup, width, height):
    encoded = cairosvg.svg2png(
        bytestring=markup.encode(), output_width=width, output_height=height
    )
    return Image.open(BytesIO(encoded)).convert("RGBA")


def line(d, color, weight):
    return path(
        d, "none", color, weight, 'stroke-linecap="round" stroke-linejoin="round"'
    )


def ellipse(x, y, rx, ry, fill):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}"/>'


def window(studio):
    sky, far, near, sun = [
        ("#c4d9c1", "#92b8a7", "#648e85", "#ffe4a3"),
        ("#e7c39f", "#b49d84", "#788983", "#ffecb7"),
        ("#778ba0", "#697e86", "#496a72", "#f7cf8e"),
    ][studio]
    out = [
        rect(-12, -9, 176, 230, "#6d6652"),
        rect(-9, -9, 165, 219, "#efe2b9"),
        rect(-3, -9, 152, 211, sky),
    ]
    out += [
        circ(72, 39, 20, sun),
        path("M0 140Q24 103 43 118Q91 62 151 100V196H0Z", far),
        path("M0 125Q39 132 66 145Q111 106 151 119V201H0Z", near),
    ]
    for x in range(0, 148, 13):
        y = 132 + 8 * math.sin(x / 22)
        out.append(line(f"M{x} 197V{y:.1f}m0 12 -5 -8m5 17 7 -8", "#4e7169", 1.8))
    out += [
        rect(0, 102, 151, 6, "#e3dbb7"),
        rect(86, 0, 6, 205, "#e3dbb7"),
        rect(-3, 202, 165, 11, "#aa8e65"),
        rect(-4, 213, 167, 4, INK),
    ]
    return "".join(out)


def jar(x, y, s, w, color):
    d = f"M{-w*.36} -44Q0 -48 {w*.36} -44L{w*.32} -34Q{w*.53} -29 {w*.50} -21L{w*.41} -3Q0 3 {-w*.40} -3L{-w*.50} -23Q{-w*.52} -30 {-w*.32} -34Z"
    return group(
        [
            path(d, color, INK, 2),
            ellipse(0, -44, w * 0.35, 2.4, "#eadcaa"),
            line(f"M{-w*.43} -22Q0 -17 {w*.43} -22", "#dec69b", 3),
        ],
        f"translate({x} {y}) scale({s})",
    )


def branch(x, y, scale, shade):
    out = [line("M0 0Q-2 -26 9 -67M2 -32Q-16 -46 -24 -54M4 -45Q18 -49 23 -61", INK, 2)]
    for a, b, rot in [
        (9, -66, 12),
        (4, -52, -28),
        (-20, -52, -53),
        (-10, -40, -77),
        (17, -53, 43),
        (5, -24, 67),
    ]:
        out.append(
            group(
                [path("M0 0Q-8 -8 -2 -19Q7 -10 0 0", shade)],
                f"translate({a} {b}) rotate({rot})",
            )
        )
    return group(out, f"translate({x} {y}) scale({scale})")


def scene(studio):
    rng = random.Random(159 + studio)
    wall = ["#d3c7a6", "#c8bc9b", "#acb9ae"][studio]
    metal = ["#697d6a", "#847d64", "#697e82"][studio]
    out = [
        rect(0, 0, 720, 480, wall),
        path("M0 189 156 100 367 0H529L85 291H0Z", "#e7d8ad"),
        window(studio),
    ]
    # Tongue-and-groove wall, shelf, crockery and a framed potter’s study.
    for x in range(165, 720, 54):
        out.extend(
            [line(f"M{x} 0v274", "#b4ab92", 1.6), line(f"M{x+3} 0v274", "#e2d4b0", 1)]
        )
    out += [
        path("M557 44 720 38V54L557 61Z", "#82775c"),
        path("M570 59v16l18 -16M690 54v15l12 -15", INK),
        jar(594, 44, 0.68, 36, "#af7349"),
        jar(632, 42, 0.86, 39, "#52726b"),
        jar(683, 40, 0.72, 37, "#d7c8a4"),
        group(
            [
                rect(0, 0, 73, 91, "#5f6554"),
                rect(4, 4, 65, 83, "#e6d9ac"),
                line(
                    "M15 67h46M26 56Q18 43 26 37L31 34v-9h12v10l6 5q6 8-2 17zM19 48h36",
                    "#78593f",
                    2,
                ),
                line("M17 72h20m3 0h8", "#988967", 1),
            ],
            "translate(608 83) rotate(5)",
        ),
        rect(0, 248, 720, 116, "#a4aaa0"),
    ]
    for y in range(249, 356, 28):
        out.append(line(f"M0 {y}h720", "#c9c7af", 2))
        for x in range(-20 + ((y - 249) // 28 % 2) * 18, 720, 46):
            out.append(line(f"M{x} {y}v27", "#c4c4ae", 2))
    out += [
        rect(0, 350, 720, 130, "#aa805a"),
        path("M0 385 720 351v21L0 417Z", "#c19869"),
        rect(0, 433, 720, 47, "#805e47"),
    ]
    for i in range(76):
        x, y = rng.randint(0, 720), rng.randrange(360, 480)
        out.append(line(f"M{x} {y}q14 -2 {rng.randint(19,80)} -3", "#947052", 1))
    out += [
        branch(62, 321, 0.98, "#71876b"),
        branch(49, 328, 0.80, "#8a8052"),
        jar(53, 362, 1.10, 45, "#ad683d"),
        jar(679, 353, 0.88, 46, "#e3d7b4"),
        line("M676 318l-9 -63m15 63 8 -76m-16 74 -14 -40", "#624e38", 3.3),
        line("M667 260l-3 -18m26 5 2 -12", "#c9a268", 6),
        ellipse(352, 422, 238, 18, "#8d6e50"),
    ]
    # Cast iron jacket and chimney. Double rim, peened rivets, banding and a removable ash tray.
    out += [
        path("M315 99 309 25 356 -5h72l-64 44 8 64Z", "#3d504a", INK, 4),
        path("m316 31 42 -26 10 5 -40 29 5 55h-11Z", "#879085"),
        line("M321 50l42 -6m-43 -1 42 -6", "#b0ad92", 2),
        path("m162 381 5 43 26 1 11 -45m318 0 9 44h22l7 -49", INK),
        path(
            "M131 363V241Q132 114 252 88Q347 51 438 84Q558 109 582 213L589 366 570 397 159 397Z",
            "#48574c",
            INK,
            6,
        ),
        path(
            "M139 364 140 241Q140 138 250 100Q358 64 453 99Q563 134 574 232L578 362Z",
            metal,
            INK,
            3,
        ),
        path("M155 230Q167 140 259 108Q365 75 443 104", "none", "#acb09a", 4),
        rect(150, 363, 421, 31, "#80866d", 5),
        rect(146, 365, 430, 8, "#b1ac85", 2),
    ]
    for x, y in [
        (152, 239),
        (158, 348),
        (559, 239),
        (560, 348),
        (182, 169),
        (528, 163),
        (248, 116),
        (457, 115),
        (168, 380),
        (550, 380),
    ]:
        out += [
            circ(x, y, 5, INK),
            circ(x - 1, y - 1, 3.8, "#bdba98"),
            line(f"M{x-2} {y+1}l3 -2", INK, 1),
        ]
    # Arch and recessed refractory brick courses converge on the hot chamber.
    cx, cy = 358, 251
    out += [path("M169 356V244A190 147 0 0 1 549 244V356Z", "#333e35", INK, 4)]
    for i in range(15):
        a, b = math.pi + i * math.pi / 15, math.pi + (i + 1) * math.pi / 15
        pts = [
            (cx + math.cos(t) * rx, cy + math.sin(t) * ry)
            for t, rx, ry in [
                (a, 180, 140),
                (b, 180, 140),
                (b, 145, 106),
                (a, 145, 106),
            ]
        ]
        brick = ["#d5a56a", "#c68c58", "#c89461", "#deb77e", "#cd9765"][
            (i * 3 + studio) % 5
        ]
        out.append(
            path(
                "M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in pts) + "Z",
                brick,
                "#504c3d",
                2.4,
            )
        )
        x, y = pts[0]
        out.append(line(f"M{x+3:.1f} {y:.1f}l9 -2", "#efd094", 1.5))
    for side in [0, 1]:
        for row in range(4):
            x = 178 if not side else 504
            out.append(
                rect(
                    x,
                    cy + row * 24,
                    35,
                    23,
                    ["#c8915e", "#d1a26d", "#c69b6b"][row % 3],
                    1,
                )
            )
    out += [path("M213 349V251A145 106 0 0 1 503 251V349Z", "url(#furnace)", INK, 3)]
    for j in range(5):
        y = 261 + j * 17
        out.append(line(f"M216 {y}q144 -5 282 0", "#98513e", 1))
        for x in range(225 + (j % 2) * 23, 495, 50):
            out.append(line(f"M{x} {y-2}v-13", "#894b39", 1))
    out += [
        path("m211 335 43 -17 205 0 46 17v11H211Z", "#aa6440"),
        path("m211 334 39 -16h211l44 16Z", "#d59258"),
        rect(201, 343, 314, 9, "#584235"),
        rect(201, 342, 314, 3, "#e4b575"),
        rect(241, 375, 236, 14, INK, 3),
    ]
    for x in range(254, 470, 11):
        out.append(line(f"M{x} 378l-4 8", "#ac8158", 2))
    for x in range(31):
        a, b = rng.uniform(218, 498), rng.uniform(349, 356)
        out.append(ellipse(a, b, rng.uniform(1, 5), 1.2, "#eeaa63"))
    # Printed manufacturer's plate, split screws and etched radiating lines.
    out += [
        rect(316, 94, 83, 16, "#3b4c42", 4),
        label(357, 105, "GREENBANK", 8, "#e8d9af", "sans-serif", "bold", "middle", 1.4),
    ]
    for k in range(490):
        x, y = rng.uniform(0, 720), rng.uniform(0, 480)
        out.append(
            path(
                f"m{x:.1f} {y:.1f}l{rng.uniform(.5,3):.1f} -.3",
                "none",
                "#403b2e",
                0.6,
                'opacity=".36"',
            )
        )
    defs = '<defs><radialGradient id="furnace" cx=".49" cy=".90" r=".87"><stop stop-color="#df9256"/><stop offset=".50" stop-color="#aa6045"/><stop offset="1" stop-color="#573b34"/></radialGradient></defs>'
    img = raster(svg(720, 480, defs + "".join(out)), 2048, 1365).convert("RGB")
    pixels = np.array(img, dtype=np.int16)
    grain = np.random.default_rng(42 + studio).normal(0, 2.9, (1365, 2048, 1))
    Image.fromarray((pixels + grain).clip(0, 255).astype("uint8")).save(
        OUT / f"studio-{studio}.avif", quality=55, speed=6
    )


if __name__ == "__main__":
    for studio in range(3):
        scene(studio)
