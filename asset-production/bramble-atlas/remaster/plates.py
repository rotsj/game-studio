"""Production herbarium, wildlife and three-plane environments. All dimensions in plate units."""

import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "source"), str(HERE.parents[1] / "tools")]
from art import circ, group, path, rect, svg
from illustration import antler, card_art, fern, leaf, marks, rose, tyrant, woodland

# Species, plant structure, foliage and bloom pigments. Arrangement and silhouette
# distinguish species within a family. Germination studies sit underneath each mount.
SPECIMENS = {
    "fern": ("fern", "#47754c", "#9eaa71"),
    "briar": ("rose", "#406e53", "#c16c61"),
    "moss": ("moss", "#617a45", "#b08154"),
    "root": ("roots", "#647754", "#a7885c"),
    "rose": ("hip", "#397159", "#bf5654"),
    "juniper": ("needle", "#41665e", "#5f6b8a"),
    "larch": ("cone", "#687d45", "#ac7855"),
    "yarrow": ("umbel", "#557147", "#e6ce82"),
    "elm": ("broad", "#416d49", "#8b9b57"),
    "sloe": ("berry", "#53735d", "#52526d"),
    "iris": ("iris", "#607767", "#76669a"),
    "heather": ("bell", "#65744d", "#b27589"),
    "oak": ("oak", "#576d3e", "#ae7649"),
    "sage": ("whorl", "#739184", "#a18bb0"),
    "ash": ("pinnate", "#687c46", "#a1b66d"),
    "foxglove": ("spike", "#55795a", "#c57689"),
    "rowan": ("berries", "#587547", "#c86b41"),
    "thyme": ("whorl", "#758551", "#bd8b95"),
    "comet": ("star", "#527a61", "#d8b15c"),
    "cairn": ("stone", "#637957", "#a5ab70"),
    "poppy": ("cup", "#617d65", "#c65143"),
    "willow": ("willow", "#6e895d", "#c9b272"),
    "frost": ("reed", "#4c7a77", "#c9dad2"),
    "wren": ("feather", "#946c49", "#c4a46b"),
    "amber": ("resin", "#447262", "#dd9b47"),
    "iris2": ("iris", "#4d7e74", "#699cab"),
    "mist": ("grass", "#839283", "#bdbb99"),
    "bloom": ("star", "#4e7559", "#e1b5b4"),
    "bracken": ("bracken", "#7d7948", "#b79465"),
    "tide": ("roots", "#52786c", "#9e976b"),
}


def petal(x, y, n, r, pigment):
    bits = []
    for i in range(n):
        bits.append(
            group(
                [
                    path(
                        "M0 1C-5-3-7-8-4-12Q0-17 4-12C8-7 4-3 0 1Z",
                        pigment,
                        "#594e4a",
                        0.6,
                    ),
                    path("M0-2l1-8", "none", "#f8e6bf", 0.65),
                ],
                f"rotate({360*i/n+8})",
            )
        )
    bits += [circ(0, 0, 3.8, "#68543b"), circ(-1, -1, 1.8, "#edc762")]
    return group(bits, f"translate({x} {y}) scale({r/14})")


def botany(key, index):
    form, green, bloom = SPECIMENS[key]
    if key in ["fern", "briar", "moss"]:
        return card_art(key)
    rng = random.Random(217 + index)
    ink = "#354e42"
    a = []
    if form == "bracken":
        a = [
            fern(70, 181, -45, 0.88, (green, ink, bloom)),
            fern(72, 181, 16, 1.48, (green, ink, bloom)),
            fern(73, 179, 71, 0.77, (green, ink, bloom)),
        ]
    elif form == "feather":
        a = [
            path(
                "M44 183Q61 116 118 36C91 41 61 67 55 95l-6 28 8-8-9 20-3 27Z",
                green,
                ink,
                1.5,
            ),
            path(
                "M44 183Q114 132 118 36Q95 67 75 78l6-1-15 17 10-4-14 17Z",
                bloom,
                ink,
                1,
            ),
        ]
        for j in range(19):
            x, y = 47 + j * 3.47, 167 - j * 6.65
            a.append(
                path(
                    f"M{x} {y}l{14*math.sin(j/20*math.pi)+2:.1f} -5m-15 1 -3 -12",
                    "none",
                    "#5d4b37",
                    1,
                )
            )
        a.append(path("M38 193Q71 107 118 36", "none", "#e3c991", 2))
    elif form in ["roots", "stone"]:
        if form == "stone":
            for x, y, s in [(62, 160, 1.5), (96, 155, 1.1), (83, 137, 0.8)]:
                a.append(
                    group(
                        [
                            path(
                                "M-25 5-18-8 1-13 22-4 26 6 8 12-15 11Z",
                                "#909184",
                                ink,
                                1,
                            ),
                            path("M-20 1-7-8 7-7 3-3Z", "#bbc0a5"),
                        ],
                        f"translate({x} {y}) scale({s})",
                    )
                )
        else:
            for j in range(11):
                x = 25 + j * 10
                a.append(
                    path(
                        f"M80 118Q{95-j*3} 141 {x} {147+j%3*9}t{j-5} 28M{x} {147+j%3*9}l{j-8} 7 -8 3",
                        "none",
                        bloom,
                        1 + j % 3,
                    )
                )
        for x, y, ang in [(78, 137, -53), (80, 133, -16), (82, 135, 20), (84, 132, 54)]:
            a.append(fern(x, y, ang, rng.uniform(0.48, 0.91), (green, ink, "#a8b386")))
    else:
        stemx = 90 + index % 5 * 4
        a.append(path(f"M48 182Q66 165 73 130T{stemx} 49", "none", ink, 2.4))
        for j in range(6):
            side = (-1) ** j
            y = 151 - j * 16
            x = 63 + j * 6
            tx, ty = x + side * (24 + rng.randrange(9)), y - 15 - rng.randrange(8)
            a.append(path(f"M{x} {y}Q{x+side*9} {y-2} {tx} {ty}", "none", green, 1.65))
            if form in ["needle", "cone", "reed", "grass"]:
                for k in range(8):
                    bx = x + (tx - x) * k / 9
                    by = y + (ty - y) * k / 9
                    for direction in [-1, 1]:
                        a.append(
                            path(
                                f"M{bx:.1f} {by:.1f}q{direction*4} -7 {direction*(4+k%3)} -14",
                                "none",
                                green,
                                1.2,
                            )
                        )
            elif form == "oak":
                a.append(
                    group(
                        [
                            path(
                                "M0 0q-12-3-8-10-12-5-7-12-7-9-1-12 5 0 8 6-7-18 0-23 4 0 6 11 4-17 10-14 3 6-2 14 12-7 14-1 0 7-12 11 10-1 9 5-2 5-13 6 6 2 4 5Z",
                                green,
                                ink,
                                0.9,
                            ),
                            path("M0 0l1-37", "none", "#c0c390", 1.2),
                        ],
                        f"translate({tx} {ty}) rotate({side*53}) scale(.82)",
                    )
                )
            else:
                width = {
                    "willow": 6,
                    "grass": 3,
                    "broad": 21,
                    "pinnate": 11,
                    "iris": 6,
                    "spike": 11,
                }.get(form, 12)
                a.append(
                    leaf(
                        tx,
                        ty,
                        side * (49 + j * 2),
                        24 + (index + j) % 17,
                        width,
                        green,
                        "#b7c197",
                    )
                )
                if form in ["pinnate", "berries", "broad", "willow"]:
                    a.append(
                        leaf(
                            x + (tx - x) * 0.47,
                            y - 8,
                            side * 76,
                            22,
                            width * 0.8,
                            green,
                            "#c5c296",
                        )
                    )
            if form in ["berry", "berries", "hip", "resin", "needle", "cone", "oak"]:
                for k in range(3 if form in ["berry", "berries", "needle"] else 1):
                    bx, by = tx + (k - 1) * 5, ty + 3 + k % 2 * 4
                    a += [
                        path(f"M{tx} {ty-5}Q{bx-2} {ty-1} {bx} {by}", "none", ink, 0.8),
                        group(
                            [
                                path("M0-4Q5-5 5 1T0 8Q-6 6-5 0t5-4Z", bloom, ink, 0.9),
                                path("M-3-1l2-2", "none", "#dfc8a9", 1.3),
                            ],
                            f'translate({bx} {by}) scale({1 if form!="resin" else 1.6})',
                        ),
                    ]
            if form in ["bell", "whorl", "spike"]:
                a.append(
                    group(
                        [
                            path(
                                "M0-6q6-2 7 3l2 10-4-1-2 3-2-3-4 1 1-9Z",
                                bloom,
                                "#684e63",
                                1,
                            ),
                            path("M1-4l-1 6", "none", "#efc4b8", 1),
                        ],
                        f'translate({tx} {ty}) rotate({side*22}) scale({1.65 if form=="spike" else .85})',
                    )
                )
        if form in ["star", "cup", "iris", "umbel"]:
            for j, (x, y) in enumerate([(stemx, 46), (54, 89), (107, 101)]):
                a.append(path(f"M71 135Q{x-4} 108 {x} {y}", "none", green, 1.6))
                if form == "umbel":
                    for k in range(11):
                        bx, by = x + rng.randint(-12, 12), y + rng.randint(-10, 6)
                        a += [
                            path(f"M{x} {y+10}L{bx} {by}", "none", green, 0.9),
                            petal(bx, by, 5, 4, bloom),
                        ]
                else:
                    a.append(
                        petal(
                            x,
                            y,
                            {"cup": 4, "iris": 3, "star": 8}[form],
                            (26 if j == 0 else 16),
                            bloom,
                        )
                    )
    paper = ["#e9dfbc", "#efe0c8", "#e6dfbb"][index % 3]
    return "".join(
        [
            rect(0, 0, 160, 240, paper),
            path("M11 45Q45 26 86 37T149 30L148 170Q113 187 74 178T10 190Z", "#d4d0ad"),
            group(a, f"translate({-1 if index%2 else 1} 0)"),
            marks(85 + index, 480, 160, 240, ["#9b8b68", "#f9f2d6"]),
        ]
    )


# Layered, hand-cut animal profile. The throat mane is scored with individually tapered tufts.
def howler():
    outline = "M73 221Q55 188 62 166l-12 6 14-25-10 2 22-23-8 1 22-30-4-24 13 9 1-47q17 7 30 38l4-13 11 12 23-39 6 48 15 13-6-2 19 15 24 6 23 0 7 7-13 19-30 7-13 18-21 7 7 15-15-6 3 16-14-6-8 32-19-7-16 9-14-17-13 18-9-16Z"
    a = [
        path(outline, "#414d43", "#23362f", 2.2),
        path(
            "M61 166l31-44 10-29-2-48 21 41 21 3 28-43-4 40 22 17-11-3 22 17-18 6-28-6-16 7-11-7-18 19 9-22-29 34Z",
            "#ba9867",
        ),
        path("M103 50l18 37-8-2-4 18Z", "#734e46"),
        path("M146 87l21-37-4 35-8 8Z", "#825c4b"),
        path(
            "M125 106Q145 90 170 95l17 11-27-4-13 8 20-3 14 8 20-1 19 7 25 0-7 11-39 5-27 21-16 20-6-18-20 29 7-33-23 20 9-29-20 13 19-29-28 11Z",
            "#d9bf92",
        ),
        path("M159 107l14-3 12 6-13 3-12-1-6 3Z", "#243b34"),
        circ(173, 109, 3.6, "#ebc671"),
        circ(174, 109, 1.8, "#233c36"),
        path("M218 120l26-1 7 5-12 10-11-1 4-6Z", "#293c36"),
        path("M182 144q14-10 24-10l26-1-14 7-17 2-17 12Z", "#4c463b"),
        path("M209 138l4-2-2 6Z", "#e7d8ac"),
        path(
            "M95 147q-19 30-22 51l14-14-1 20 20-25 1 15 18-22-5 27 24-28-11 38-23 11-32-3Z",
            "#758168",
        ),
    ]
    for j in range(55):
        x = 77 + j % 10 * 5.2
        y = 130 + j // 10 * 12 + (j % 4) * 2
        a.append(
            path(f"M{x} {y}q-2 7 -6 12l3-10Z", ["#a8a17b", "#5b674f", "#c2ad83"][j % 3])
        )
    for x, y, ang, s in [
        (84, 165, -56, 0.31),
        (82, 166, -14, 0.38),
        (98, 180, -62, 0.24),
        (79, 171, 18, 0.27),
    ]:
        a.append(fern(x, y, ang, s, ("#415e46", "#71855f", "#baad82")))
    # Partition the cheek, ruff and muzzle into light-facing locks. Curved grain
    # follows the growth of the coat instead of a uniform texture over the face.
    skin = [
        path("M109 103q10-12 30-13l18 1-15 3-11 5-11 1-10 9Z", "#d4b37b"),
        path("M147 104q8-11 25-10l11 6-14-2-9 4Z", "#b38b58"),
        path("M180 110q9 0 23 5l20 3-5 5-21-3-10-4Z", "#e7cda1"),
        path("M119 130q20-18 44-15l-7 5-14 3-12 9 2-6Z", "#e5cda0"),
        path("M132 145l11-12 20-7-7 7-12 6-8 9Z", "#c6a674"),
        path("M168 134q7-6 15-6l6-3 15 1-10 4-17 3-11 7Z", "#c3a377"),
        path("M116 132q-15 17-28 22l7-9-9 3 19-17Z", "#b69a69"),
        path("M208 141q12-1 24-9l-8 8-20 5-15 10 5-7Z", "#cbb28e"),
        path("M226 122q7-2 17 0l-2 3-9 0Z", "#576056"),
        path("M230 127l6-2 2 2-6 3Z", "#1b302c"),
    ]
    rng = random.Random(813)
    for x0, y0, spread, angle, colors in [
        (121, 103, 10, -0.5, ["#dabc83", "#a78a61"]),
        (145, 130, 13, -0.65, ["#c7ac82", "#e3cda4"]),
        (192, 122, 10, 0.12, ["#ad9475", "#c1a47d"]),
        (100, 103, 9, -0.85, ["#9e7d5a", "#c09a6b"]),
        (94, 174, 14, -1.30, ["#a89f79", "#637360"]),
    ]:
        for _ in range(32):
            x = x0 + rng.uniform(-spread, spread)
            y = y0 + rng.uniform(-0.57 * spread, 0.57 * spread)
            dx = rng.uniform(1, 5)
            dy = dx * angle
            skin.append(
                path(
                    f"M{x:.1f} {y:.1f}q{dx*.5:.1f} {dy*.35:.1f} {dx:.1f} {dy:.1f}",
                    "none",
                    rng.choice(colors),
                    rng.uniform(0.4, 0.95),
                )
            )
    # Whisker bed and long, tapered vibrissae picked out against the background.
    for x, y in [(204, 126), (209, 124), (213, 127), (201, 129), (209, 130)]:
        skin.append(circ(x, y, 0.8, "#826f5c"))
    for i in range(4):
        skin.append(
            path(f"M{203+i*2} {127+i}q17 {i*2-3} 33 {5+i*2}", "none", "#ccb899", 0.55)
        )
    a.extend(skin)
    return "".join(a)


def stag():
    a = [
        group([antler(-1), antler(1)], "translate(151 40) scale(.91 .93)"),
        path(
            "M94 221q9-22 18-56l8-40-18-28-19-17 22 1 23 14 10-13 15 4 17-7 19 11 28-19-6 25-18 15-4 26-18 42 13 37Z",
            "#719495",
            "#354f55",
            2.4,
        ),
        path("M124 107l16-18 24 6-12 30-7 9 4 24-13 15-9-33Z", "#c6d9cd"),
        path("M166 93l16 5 11 16-17 37-15 12 2-28-11-10Z", "#9fb8b5"),
        path("M128 114l13 1 6 8-9-1Zm39 3 13-9-4 9-10 4Z", "#314b4b"),
        path("M142 158l10-4 12 3-6 9-7 2Z", "#31494d"),
        path("M118 160l14 10 5 27 20-26-12 38-17 12-17-8Z", "#92aba5"),
    ]
    for s in (-1, 1):
        for j in range(8):
            x = 149 + s * (12 + j * 4)
            y = 134 + j * 7
            a.append(
                path(
                    f"M{x} {y}l{s*4} 12 -5 7",
                    "none",
                    "#c9d6c6" if s < 0 else "#486b71",
                    1.45,
                )
            )
    return "".join(a)


def heron():
    a = [
        path(
            "M99 223q2-55 27-76 9-9 20-11l7-21q-9-12-7-25 1-14 14-24l-19 4 14-11-24 4 33-15q17-7 29 4l29 12 53 24-55-12q-23-5-30 0-9 7 0 18 17 23 8 43-6 14-23 27l-7 54-22-5-29 10Z",
            "#37484c",
            "#263538",
            2.3,
        ),
        path("M159 58q17-14 34 1l17 8-23 4-16-3-12 10-7 19q-6-22 7-39Z", "#c5c4aa"),
        path("M196 65l26 2 55 21-61-14-20-4Z", "#c6ab73"),
        circ(187, 63, 4.4, "#e1ba64"),
        circ(187, 63, 2.2, "#263333"),
        path("M162 91q-2 13 12 27t-3 36l-19 12 10-19 4-15-10-21Z", "#9eada4"),
        path(
            "M102 223q-3-44 25-73 16-13 35-12 23 2 12 27l-18 27-3-10-18 23 0-11-16 21 2-12Z",
            "#687e80",
        ),
    ]
    for j in range(28):
        x = 119 + j % 7 * 6
        y = 158 + j // 7 * 11
        a.append(
            path(
                f"M{x} {y}q4-6 8-6-2 8-9 11Z", ["#9aa69c", "#52686f", "#bdba9b"][j % 3]
            )
        )
    return "".join(a)


def choir():
    def singer(x, y, s, tilt):
        a = [
            path(
                "M-12 8q-8 31-20 47l15-3-5 10 17-6 12 5 11-8 11 2q-15-19-17-46Z",
                "#bdab81",
                "#3d4837",
                2,
            ),
            path(
                "M-37 5q14-5 16-21l4 4 5-17 5 5 8-16 4 14 8-3 4 13 7 1 5 10 11 7q-25 20-77 3Z",
                "#a15e50",
                "#453c36",
                2,
            ),
            path("M-35 5q20-6 28-24l7-9-4 17L9-17 3-5q15 3 33 8Q3 18-35 5Z", "#cb8660"),
            path("M-14 17l11 1-4 6-6-1Zm17 2 10-4-2 7-7 1Z", "#3c4738"),
            path("M-3 34q1-10 6-7l2 10Z", "#484940"),
        ]
        for j in range(7):
            a.append(path(f"M{-22+j*6} 8l{j%3-2} 5", "none", "#d8b384", 1))
        return group(a, f"translate({x} {y}) rotate({tilt}) scale({s})")

    return (
        singer(104, 139, 1.08, -18)
        + singer(210, 133, 1.15, 13)
        + singer(153, 110, 1.67, -4)
    )


def root_lord():
    # Project rooted feet below the bark mantle into the near bank.
    roots = path(
        "M93 223q9-22 8-47l29-25 46 8 37 15q-6 22 17 42l-19-3 15 13-34-9-13 9-16-9-22 6-14-6-21 7 11-11Z",
        "#635c46",
        "#394b3c",
        1.8,
    )
    for x in range(110, 206, 9):
        roots += path(f"M{x} 180q-4 22 {x%9-5} 32l-7 6", "none", "#948c64", 1.6)
    return roots + tyrant()


def etched_stag():
    a = [
        path(
            "M112 87q-8-28-28-39 24 11 36 34l11 15Zm66 4q16-18 25-42-5 28-14 40l-8 12Z",
            "#766449",
            "#3e4c42",
            1.7,
        ),
        stag(),
    ]
    for x, y, d in [
        (126, 100, "M0 10 5 0 15-6l-7 9Z"),
        (168, 105, "M0 8 8-1 14 0 5 6Z"),
        (153, 136, "M0 0l6-14 2 18-4 9Z"),
        (138, 172, "M0 0l-4 14 5-6 5-12Z"),
    ]:
        a.append(group([path(d, "#d7e5d6")], f"translate({x} {y})"))
    for j in range(30):
        x = 126 + j % 7 * 3.4
        y = 123 + j // 7 * 6 + j % 2
        a.append(path(f"M{x:.1f} {y}l2 -3", "none", "#9eada1", 0.85))
    a.append(path("M134 118l5 1-3 1Zm34-3 6-2-2 2Z", "#efcf83"))
    return "".join(a)


def rooted_choir():
    # Fine gills face the viewer; each column grows from its own trail of rootlets.
    a = [
        path(
            "M68 217q17-12 23-38l26-17 42 13 40-15 17 18q-4 26 19 39l-29-6 9 10-36-8-15 11-22-9-31 10 10-12-30 6 6-8Z",
            "#766e52",
            "#41523c",
            1.8,
        ),
        choir(),
    ]
    for x, y, s, tilt in [
        (104, 139, 1.08, -18),
        (210, 133, 1.15, 13),
        (153, 110, 1.67, -4),
    ]:
        detail = []
        for i in range(-4, 5):
            detail.append(
                path(
                    f"M{i*6} 6q4 1 {3-i*.4:.1f} {4-abs(i)*.45:.1f}",
                    "none",
                    "#694d3e",
                    1,
                )
            )
        for k in range(13):
            tx = math.sin(k * 2.7) * (14 + k % 3)
            ty = -7 - abs(math.cos(k * 1.6)) * 12
            detail.append(path(f"M{tx:.1f} {ty:.1f}q2 -2 4 -.6l-1 1.8Z", "#d4a47b"))
        detail += [
            path(
                "M-10 30q-3 13-7 19m6-11-3 11m20-18 8 12m-5-3 2 6", "none", "#8f8563", 1
            ),
            path("M-7 28l4-1-2 7Z", "#e7d2a3"),
        ]
        a.append(group(detail, f"translate({x} {y}) rotate({tilt}) scale({s})"))
    return "".join(a)


def crested_heron():
    a = [
        heron(),
        path("M164 57q-15-3-31 2l20-10-28 3q18-10 37-6l10 4Z", "#4a5554"),
        path("M169 57q-12-5-24-3l11-3 13 2Z", "#d7d3b8"),
        path("M158 80q-6 16 4 25-4-10-1-17l6-13Z", "#ddd9ba"),
        path("M155 145q-18-1-31 15l15-9-15 18 21-16Z", "#94a097"),
        path("M174 165q-3 25-16 40l4-21-9 12 4-16Z", "#344c50"),
    ]
    for j in range(24):
        x = 163 + j % 4 * 2
        y = 107 + j // 4 * 3
        a.append(path(f"M{x} {y}l2 5", "none", "#c0c3ac", 0.65))
    return "".join(a)


CREATURES = {
    "howler": howler,
    "tyrant": root_lord,
    "stag": etched_stag,
    "choir": rooted_choir,
    "heron": crested_heron,
}

PALETTES = [
    [
        "#adb8a0",
        "#ebd2a0",
        "#91a793",
        "#789887",
        "#829987",
        "#617e64",
        "#426552",
        "#59775b",
        "#869570",
        "#344e42",
        "#34503f",
        "#54704d",
        "#8a986e",
    ],
    [
        "#a7c2be",
        "#f5d2ac",
        "#8bb1b0",
        "#74979d",
        "#769b9c",
        "#527f85",
        "#355b65",
        "#597e7c",
        "#829e90",
        "#294952",
        "#314d53",
        "#557573",
        "#8aaa91",
    ],
    [
        "#dcc995",
        "#f6e2ad",
        "#baaa7a",
        "#a09269",
        "#b0a375",
        "#868457",
        "#615e41",
        "#808454",
        "#a8a574",
        "#474b36",
        "#4c5439",
        "#788558",
        "#b3ac79",
    ],
    [
        "#ba8675",
        "#f1b386",
        "#9a736f",
        "#87636b",
        "#946b69",
        "#78545a",
        "#483e4a",
        "#654c52",
        "#947064",
        "#372f3a",
        "#453840",
        "#6c4a4b",
        "#b47762",
    ],
]


def environment(biome, layer):
    body = woodland(layer)
    for old, new in zip(PALETTES[0], PALETTES[biome]):
        body = body.replace(old, new)
    rng = random.Random(310 + biome)
    if layer == "backdrop":
        # Faint horizontal gouache strokes diffuse the sky behind the face.
        for j in range(45):
            x, y = rng.randint(0, 400), rng.randint(2, 146)
            body += path(
                f"M{x} {y}q17 -2 39 -1",
                "none",
                "#f4e3ba",
                rng.uniform(0.3, 1),
                'opacity=".25"',
            )
    if layer == "midground":
        # A visible bend in the water grounds the portrait. Broken strokes and
        # pale bank edges make the middle distance distinct from the woodcut treeline.
        water = ["#99ad95", "#a6c2bf", "#c6b784", "#b18980"][biome]
        land = ["#7b9074", "#719a95", "#ad9f70", "#967772"][biome]
        bank = path(
            "M93 158q27-15 73-14t56-11q-5 9-30 13l-35 5q-19 4 10 9l34 4q23 3 22 17h-62q28-8-4-12l-34-5q-19-3-30-6Z",
            water,
        )
        glints = bank + path(
            "M117 157q26-7 41-7m4-1 26-4m-30 16 31 4m5 3 10 4", "none", "#f5e1b4", 0.85
        )
        body += group([glints], extra='opacity=".88"')
        for side in (-1, 1):
            herbs = []
            for j in range(24):
                x = rng.randrange(0, 104)
                y = rng.randrange(119, 167)
                herbs.append(path(f"M{x} {y}l-1 -5 2 2 2-7 1 7 3-2-2 6Z", land))
            body += group(herbs, "translate(400 0) scale(-1 1)" if side == 1 else "")
    if layer == "foreground" and biome:
        for i in range(36):
            x = rng.choice([rng.randrange(65), rng.randrange(336, 400)])
            y = rng.randrange(159, 202)
            g = PALETTES[biome]
            if biome == 1:
                bits = path("M0 0q-3-26 3-46l-1 31 12-17-9 24Z", g[10]) + path(
                    "M2-33q-3-11 2-15 4 2 2 10Z", g[12]
                )
            elif biome == 2:
                bits = leaf(0, 0, -37, 25, 11, g[11], g[12]) + leaf(
                    0, -12, 15, 28, 8, g[12], g[11]
                )
            else:
                bits = path("M0 0q9-24 0-51l7 14 6-10-4 17 9-4-8 10-5 23Z", g[9])
            body += group([bits], f"translate({x} {y}) rotate({rng.randrange(-40,41)})")
    return body
