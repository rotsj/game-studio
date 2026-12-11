"""Paint the evening pass, its hardware and twelve house plates from editable vector layers."""

from pathlib import Path
import math
import random
import subprocess
import sys
import tempfile
import numpy as np
from PIL import Image, ImageEnhance, ImageOps

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
from art import path, rect, circ, group, svg

OUT = HERE.parents[1] / "game-portfolio/games/28-saffron-shift/public/bistro"
OUT.mkdir(parents=True, exist_ok=True)
INK = "#352720"


def line(d, color, w=2):
    return path(d, "none", color, w, 'stroke-linecap="round" stroke-linejoin="round"')


def el(x, y, rx, ry, fill, stroke="none", w=1):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>'


def gradient(name, colors, radial=False):
    tag = "radialGradient" if radial else "linearGradient"
    axis = 'cx="33%" cy="20%" r="82%"' if radial else 'x1="0" y1="0" x2=".9" y2="1"'
    return (
        f'<{tag} id="{name}" {axis}>'
        + "".join(
            f'<stop offset="{i / (len(colors) - 1):.3f}" stop-color="{c}"/>'
            for i, c in enumerate(colors)
        )
        + f"</{tag}>"
    )


def paint(name):
    return f"url(#{name})"


DEFS = (
    "<defs>"
    + "".join(
        gradient(k, v, radial=k in ["plate", "dough", "food", "cream", "aub"])
        for k, v in {
            "plate": ["#fff4ce", "#dfd7b2", "#9ab4aa", "#54837e"],
            "steel": ["#405253", "#a4b2a2", "#546463", "#272f32", "#9ca9a0"],
            "copper": ["#f8ce82", "#c8874c", "#a45233", "#633725", "#e4ab65"],
            "tile": ["#4c7169", "#31534e", "#243f40"],
            "dough": ["#ffe6a1", "#e8af5a", "#b87839", "#935138"],
            "food": ["#f8bf6e", "#d8844a", "#a64630", "#773927"],
            "cream": ["#fff2c0", "#e2bf78", "#ac7645"],
            "aub": ["#bca3b2", "#806281", "#573c60", "#392b45"],
            "sky": ["#172e3b", "#3f5861", "#a26b54", "#efaf72"],
            "glass": ["#b7cec2", "#7d9e96", "#567f76"],
            "dark": ["#56615a", "#2b3839", "#1a2326"],
            "window": ["#9b5032", "#edaf64", "#e7b878", "#a86945"],
            "shade": ["#b87843", "#d89f66", "#835034", "#412e2a"],
        }.items()
    )
    + "</defs>"
)


def raster(markup, view, size):
    with tempfile.TemporaryDirectory() as tmp:
        source, target = Path(tmp) / "plate.svg", Path(tmp) / "out.png"
        source.write_text(svg(*size, DEFS + markup, f"{view[0]} {view[1]}"))
        subprocess.run(
            ["inkscape", str(source), "--export-filename=" + str(target)],
            capture_output=True,
            check=True,
        )
        im = Image.open(target).convert("RGBA")
    # Slight lithographic tooth, deterministic and shared by all colored materials.
    arr = np.array(im).astype("int16")
    grain = np.random.default_rng(2808).normal(0, 2.3, arr.shape[:2]).astype("int16")
    arr[:, :, :3] = np.clip(arr[:, :, :3] + grain[:, :, None], 0, 255)
    return Image.fromarray(arr.astype("uint8"))


def specks(rng, x, y, rx, ry, n, palette, rad=1.8):
    dots = []
    for _ in range(n):
        a = rng.uniform(0, math.tau)
        d = math.sqrt(rng.random())
        dots.append(
            el(
                round(x + rx * d * math.cos(a), 1),
                round(y + ry * d * math.sin(a), 1),
                round(rad * rng.uniform(0.45, 1.5), 1),
                round(rad * rng.uniform(0.35, 1), 1),
                rng.choice(palette),
            )
        )
    return "".join(dots)


def leaf(x, y, angle=0, s=1):
    return group(
        [
            path("M0 0 Q-14 -16 -33 -10 Q-26 3 0 0", "#66864d", "#426442", 1.7),
            line("M-2 -1l-23 -7", "#b7b985", 1.3),
            path("M0 0 Q2 -19 18 -26 Q20 -8 0 0", "#8a9f54", "#496e44", 1.5),
            line("M1 -1l12 -18", "#c6c387", 1),
        ],
        f"translate({x} {y}) rotate({angle}) scale({s})",
    )


def lemon(x, y, angle=0):
    return group(
        [
            path("M-19 0Q0 24 19 0Z", "#eeb44d", "#ab7738", 1.5),
            path("M-16 1Q0 18 16 1Z", "#ffe991"),
            line("M-12 2l7 7 M0 2v9 M10 2l-5 7", "#fff5c7", 1.7),
        ],
        f"translate({x} {y}) rotate({angle})",
    )


def body(d, fill):
    return path(d, paint(fill), INK, 2, 'stroke-linejoin="round"')


def food(i):
    rng = random.Random(723 + i)
    layers = []
    if i == 0:
        for x, y, angle in [(72, 107, -28), (116, 105, 26)]:
            layers.append(
                group(
                    [
                        body("M0 -40Q21 -43 25 -8T12 35Q-19 49 -24 18T-14 -26Z", "aub"),
                        path(
                            "M0 -32Q17 -32 18 -4T10 32Q-13 36 -17 15T-11 -19Z",
                            "#caa76b",
                        ),
                        line(
                            "M-11 -12l23 20 M-13 3l22 19 M-5 -18l18 15 M11 -17l-23 28 M16 -2L-6 25",
                            "#8a6041",
                            3,
                        ),
                        path(
                            "M-13 -29L-4 -43 2 -56 8 -57 4 -42 16 -32 2 -36 -5 -28Z",
                            "#668857",
                        ),
                    ],
                    f"translate({x} {y}) rotate({angle})",
                )
            )
    elif i == 1:
        for row in range(3):
            bits = [line("M-52 0H63", "#9a6a3c", 4), line("M-52 -1H63", "#f4c582", 1.4)]
            for j in range(5):
                x = -43 + j * 17
                bits += [
                    body(f"M{x} -8l8 -3 8 6 -2 11 -12 3 -5 -7Z", "food"),
                    line(f"M{x + 2} -6l6 -2 M{x + 5} 4l5 -2", "#ffd190", 2),
                    path(f"M{x + 13} -6l4 -2 4 14 -5 2Z", "#77834a"),
                ]
            layers.append(
                group(bits, f"translate({88 + row * 10} {86 + row * 17}) rotate(-28)")
            )
    elif i == 2:
        for x, y, a in [(77, 111, -16), (112, 117, 8), (129, 96, 37)]:
            layers.append(
                group(
                    [
                        path(
                            "M-5 -12L7 -45Q4 -53 9 -55Q12 -58 15 -52Q25 -53 20 -45L8 -10Z",
                            "#e8d3a1",
                            "#896b48",
                            1.7,
                        ),
                        body(
                            "M-18 -17Q-7 -28 10 -20Q28 -12 23 5Q17 24 -4 23Q-27 22 -26 4Z",
                            "food",
                        ),
                        line("M-16 -6l23 12 M-14 4l18 10", "#713f2e", 3),
                        line("M-19 -11q9 -10 17 -8", "#f6b878", 3),
                    ],
                    f"translate({x} {y}) rotate({a})",
                )
            )
    elif i == 3:
        for x, y, a in [(69, 100, -25), (107, 96, 12), (120, 121, -16)]:
            layers.append(
                group(
                    [
                        body("M-21 -18l44 4 2 28 -8 7 -38 -6Z", "cream"),
                        path("M-21 -18l42 3 -4 26 -38 -5Z", "#f5d991"),
                        line(
                            "M-16 -13l28 15 M-18 -4l26 13 M-4 -13l18 10", "#985b37", 3
                        ),
                        specks(rng, 0, 0, 17, 9, 9, ["#b86e4f", "#ad7a44"], 1.5),
                    ],
                    f"translate({x} {y}) rotate({a})",
                )
            )
    elif i == 4:
        for x, y, a in [(102, 114, 9), (94, 101, -9)]:
            layers.append(
                group(
                    [
                        body(
                            "M-57 -3Q-50 -29 -17 -26T27 -29Q63 -21 59 6T8 32Q-52 37 -58 10Z",
                            "dough",
                        ),
                        specks(
                            rng,
                            0,
                            1,
                            50,
                            23,
                            68,
                            ["#c58448", "#f8d895", "#ae6a36"],
                            2.4,
                        ),
                        "".join(
                            el(j, k, 4, 2.5, "#b85b59")
                            for j, k in [
                                (-29, -6),
                                (-5, 14),
                                (7, -9),
                                (33, 9),
                                (-40, 8),
                                (21, -16),
                            ]
                        ),
                    ],
                    f"translate({x} {y}) rotate({a})",
                )
            )
    elif i == 5:
        layers.extend(
            [
                el(100, 132, 56, 13, "#874932", INK, 2),
                body(
                    "M43 123Q71 105 88 76L95 55L107 55L115 79Q128 106 156 122Q119 139 43 123Z",
                    "copper",
                ),
                el(101, 55, 9, 5, "#dc985d", INK, 1.5),
                line("M74 101q14 -15 21 -34 M52 121q49 13 96 0", "#eec081", 3),
                line("M62 114q37 11 76 0", "#46716a", 3),
                el(100, 133, 41, 5, "#854a32"),
                specks(rng, 138, 134, 15, 5, 7, ["#e7a44d", "#e39b3a"], 4),
            ]
        )
    elif i == 6:
        layers.extend(
            [
                body("M45 122L110 65Q140 72 158 98L151 127L57 145Z", "dough"),
                path("M49 121L151 99 146 122 56 138Z", "#597c47"),
                specks(
                    rng, 102, 122, 40, 6, 30, ["#bdbe77", "#899a52", "#d6c584"], 1.6
                ),
                path("M45 119L113 64Q142 70 158 98L54 129Z", "#a6af68", INK, 1.8),
                group(
                    [
                        specks(
                            rng,
                            0,
                            0,
                            29,
                            10,
                            50,
                            ["#747e46", "#e4d69b", "#839e51", "#c0ae63"],
                            2.5,
                        )
                    ],
                    "translate(115 94) rotate(-14)",
                ),
                line("M115 68q24 6 39 27", "#fae3a4", 5),
            ]
        )
    elif i == 7:
        for x, y, a in [(75, 93, -18), (126, 95, 16), (100, 123, -6)]:
            layers.append(
                group(
                    [
                        body("M-27 8L-18 -15 7 -22 28 -1 19 17 -15 21Z", "dough"),
                        path("M-24 8L-7 0 6 -19 11 -2 23 0 16 11Z", "#d39850"),
                        line(
                            "M-22 10l15 -9 12 -18 M-5 1l19 10 M9 -16l4 12 10 4",
                            "#ffdf91",
                            2.8,
                        ),
                        specks(
                            rng, 0, 2, 12, 6, 24, ["#787842", "#856b41", "#5d683d"], 1.5
                        ),
                    ],
                    f"translate({x} {y}) rotate({a})",
                )
            )
    else:
        top, rx, base = [
            (100, 52, "#bd6c44"),
            (103, 56, "#e6b13f"),
            (96, 45, "#835338"),
            (112, 57, "#d3ba7b"),
        ][i - 8]
        bowlPaint = ["glass", "copper", "tile", "glass"][i - 8]
        layers.extend(
            [
                body(
                    f"M{100 - rx} {top}Q{104 - rx} 143 84 147Q106 155 122 145Q{99 + rx} 129 {100 + rx} {top}Z",
                    bowlPaint,
                ),
                el(100, top, rx, 18, paint("cream"), INK, 1.8),
                el(100, top, rx - 4, 14, base),
            ]
        )
        if i in [9, 11]:
            layers.extend(
                [
                    el(100, top - 5, rx - 7, 22, base),
                    specks(
                        rng,
                        100,
                        top - 6,
                        rx - 9,
                        22,
                        260,
                        ["#ffdf81", "#db9d43", "#f6d952"]
                        if i == 9
                        else ["#f8dfa2", "#b5a26a", "#ebcb8a"],
                        1.7,
                    ),
                ]
            )
        if i == 8:
            layers.extend(
                [
                    line("M69 99q16 -12 41 -3t11 7q-13 6 -28 0", "#edbb70", 3),
                    specks(
                        rng, 100, 99, 43, 11, 34, ["#a25331", "#e8aa59", "#647449"], 2
                    ),
                ]
            )
        if i == 10:
            layers.extend(
                [
                    specks(
                        rng, 100, 95, 35, 9, 22, ["#da9252", "#74643d", "#b47948"], 4
                    ),
                    line(
                        "M58 106q-18 -10 -18 4t22 10 M142 106q17 -12 19 -1t-19 15",
                        "#956942",
                        5,
                    ),
                ]
            )
        if i == 11:
            layers.extend(
                [
                    specks(rng, 103, 108, 45, 10, 16, ["#af5143", "#bf6350"], 2.8),
                    leaf(101, 95, -8, 1.18),
                    leaf(131, 105, 45, 0.76),
                    line("M57 126q40 20 85 1", "#f0ddae", 3),
                ]
            )
            for h in range(6):
                layers.append(
                    path(
                        f"M{66 + 12 * h} {133 + int(4 * math.sin(h / 5 * math.pi))}l5 2 3 -3 -5 -2Z",
                        "#e0c590",
                    )
                )
        if i == 8:
            layers.append(line("M58 118q42 26 84 0", "#dccc98", 2.5))
        if i == 9:
            layers.extend(
                [
                    line(
                        "M84 92q5 -5 14 2 M105 83q5 -3 10 1 M117 96l9 -3", "#b14e2c", 2
                    ),
                    leaf(71, 103, -62, 0.46),
                ]
            )
    if i < 8 and i != 5:
        layers.extend(
            [
                leaf(153, 122, -40, 0.6),
                lemon(61, 133, -12) if i < 4 else leaf(60, 131, -150, 0.42),
            ]
        )
    return "".join(layers)


def plates():
    for g, station in enumerate(["grill", "oven", "pot"]):
        masters = Image.new("RGBA", (768, 768))
        tickets = Image.new("RGBA", (384, 96))
        work = Image.new("RGBA", (640, 480))
        for col in range(4):
            identifier = 4 * g + col
            plate = (
                group([el(100, 141, 83, 19, "#202b2a")], extra='opacity=".42"')
                + el(100, 121, 84, 39, paint("plate"), INK, 2.6)
                + el(100, 118, 76, 32, "none", "#72928a", 2)
                + el(100, 118, 72, 30, "none", "#ede4c6", 2)
            )
            meal = food(identifier)
            master = raster(plate + meal, (200, 200), (384, 384))
            masters.paste(master, ((col % 2) * 384, (col // 2) * 384))
            tickets.paste(
                master.resize((96, 96), Image.Resampling.LANCZOS), (col * 96, 0)
            )
            for row in range(3):
                art = (
                    master
                    if row == 1
                    else raster(meal, (200, 200), (160, 160))
                    if row == 0
                    else master.copy()
                )
                if row == 2:
                    burned = ImageOps.colorize(
                        ImageOps.grayscale(art), "#211f22", "#8e6d51"
                    ).convert("RGBA")
                    burned.putalpha(art.getchannel("A"))
                    art = burned
                work.paste(
                    art.resize((160, 160), Image.Resampling.LANCZOS),
                    (col * 160, row * 160),
                )
        for name, im in [("book", masters), ("rail", tickets), ("pass", work)]:
            im.save(OUT / f"{station}-{name}.webp", quality=89, method=6)


if __name__ == "__main__":
    plates()
