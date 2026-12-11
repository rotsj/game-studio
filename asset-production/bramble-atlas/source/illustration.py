"""Mosswood field plates. All shapes are original cut marks on a shared paper ground."""

import math
import random
from art import circ, group, path, rect

INK = "#253d36"
MOSS = "#456a4d"
PALE = "#e6e2bb"
HONEY = "#d8ac64"


def marks(seed, count, width, height, colors):
    rng = random.Random(seed)
    bits = []
    for _ in range(count):
        x, y = rng.uniform(0, width), rng.uniform(0, height)
        length = rng.uniform(0.25, 2.1)
        bits.append(
            path(
                f"M{x:.1f} {y:.1f}l{length:.1f} -.3",
                "none",
                rng.choice(colors),
                rng.choice([0.35, 0.55, 0.72]),
            )
        )
    return group(bits, extra='opacity=".48"')


def leaf(x, y, angle, length, broad, fill, vein):
    # Toothed botanical leaf with a single carved pale midrib.
    d = "M0 0Q-7-8-7-15l-1-3 2-1-1-4 2-1 0-5 2-1L0-39Q5-32 6-24l2 1-1 4 2 0-2 5 1 1Q7-5 0 0Z"
    return group(
        [path(d, fill), path("M0-2Q1-19 0-35m0 22-4-7m4 0 4-6", "none", vein, 1.25)],
        f"translate({x:.2f} {y:.2f}) rotate({angle:.2f}) scale({broad / 15:.3f} {length / 39:.3f})",
    )


def fern(x, y, angle, scale=1, palette=(INK, MOSS, "#71966a")):
    a = [path("M0 1C-5-21 2-55 0-94", "none", palette[0], 1.7)]
    for i in range(13):
        t = i / 13
        length = 5 + 23 * math.sin(math.pi * (0.06 + 0.9 * t)) ** 0.8 * (1 - 0.38 * t)
        for side in (-1, 1):
            a.append(
                leaf(
                    -1.5 * math.sin(t * 5),
                    -7 - i * 6.4 - (1 if side > 0 else 0),
                    side * (63 - t * 25),
                    length,
                    length * 0.33,
                    palette[(i + (side > 0)) % 2],
                    palette[2],
                )
            )
    a.append(leaf(0, -84, 1, 15, 4, palette[1], palette[2]))
    return group(a, f"translate({x} {y}) rotate({angle}) scale({scale})")


def rose(x, y, size):
    bits = []
    for i in range(5):
        bits.append(
            group(
                [
                    path(
                        "M0 1C-12-5-18-15-13-22Q-7-28-3-24Q2-31 10-25C21-16 12-4 0 1Z",
                        "#bb625e",
                        "#703d43",
                        1,
                    ),
                    path("M-3-2Q-8-12-9-18M0-3Q1-15 5-22", "none", "#f1b18d", 1.3),
                ],
                f"rotate({i * 72 + 14})",
            )
        )
    bits.append(circ(0, 0, 6, "#68453b"))
    for i in range(12):
        a = i * 0.524
        bits.append(circ(5 * math.sin(a), 5 * math.cos(a), 1.6, "#efd28a"))
    return group(bits, f"translate({x} {y}) scale({size})")


def specimen(kind):
    if kind == "fern":
        a = [fern(78, 182, -32, 0.96), fern(77, 182, 17, 1.44), fern(81, 182, 47, 0.90)]
        a.extend(
            [
                path(
                    "M70 182Q34 131 44 117Q48 107 53 114Q57 122 48 124",
                    "none",
                    MOSS,
                    3.8,
                ),
                path("M72 180Q42 145 44 127", "none", "#adbd80", 1.2),
            ]
        )
    elif kind == "briar":
        a = [
            path("M41 178Q69 153 72 135T86 98Q107 84 108 52", "none", "#794f4c", 5),
            path("M75 132Q53 119 51 98M84 101q22 3 35-5", "none", "#795549", 3),
        ]
        for x, y, angle in [
            (48, 169, 32),
            (62, 149, -23),
            (75, 127, 41),
            (80, 109, -28),
            (93, 91, 36),
            (105, 69, 18),
        ]:
            a.append(
                group(
                    [path("M0 0q1 7-7 12l11-3Z", "#985c54", INK, 0.6)],
                    f"translate({x} {y}) rotate({angle})",
                )
            )
        for x, y, angle, l in [
            (70, 137, -68, 34),
            (68, 135, -30, 29),
            (85, 103, 71, 29),
            (87, 102, 39, 24),
            (101, 75, -47, 27),
            (57, 117, -58, 22),
            (108, 59, 48, 20),
        ]:
            a.append(leaf(x, y, angle, l, l * 0.53, "#42634c", "#adbc81"))
        a.extend(
            [
                rose(106, 52, 0.83),
                rose(49, 92, 0.53),
                path("M118 97q7 2 6 13", "none", MOSS, 2),
                path("M123 105q-8 1-7 10t11 6q8-11-4-16Z", "#aa5549", "#684740", 1.2),
                path("M119 120l3 5 5-5", "none", INK, 2),
            ]
        )
    else:
        a = [
            path(
                "M31 158Q35 146 47 145Q39 132 55 130Q67 110 79 120Q84 106 99 118Q115 112 122 131Q138 133 136 153L125 169 99 180 65 179 36 168Z",
                "#385e45",
                INK,
                1.5,
            )
        ]
        rng = random.Random(391)
        for _ in range(62):
            x = rng.uniform(38, 130)
            t = (x - 84) / 48
            y = rng.uniform(138 - 16 * (1 - t * t), 156 + 12 * (1 - t * t))
            a.append(
                group(
                    [
                        path(
                            "M0 2q-6-2-5-7l4 4q-3-7 1-13 3 4 2 10l5-6q1 8-7 12Z",
                            rng.choice(["#70905d", "#889c66", "#426e50", "#b1ae73"]),
                        )
                    ],
                    f"translate({x:.1f} {y:.1f}) rotate({rng.randint(-30, 30)})",
                )
            )
        for x, y, tipx, tipy in [
            (53, 134, 40, 86),
            (64, 135, 63, 61),
            (77, 129, 84, 78),
            (88, 125, 94, 44),
            (101, 132, 118, 60),
            (112, 137, 129, 95),
        ]:
            a.append(
                path(
                    f"M{x} {y}Q{x - 4} {y - 34} {tipx} {tipy}", "none", "#85644a", 1.65
                )
            )
            a.append(
                group(
                    [
                        path("M0 0Q-4-9 1-16Q5-21 7-16Q9-6 2 0Z", "#bd7949", INK, 1.1),
                        path("M1-11l3-4", "none", "#f0c684", 1.4),
                    ],
                    f"translate({tipx} {tipy}) rotate(36)",
                )
            )
    return "".join(a)


def card_art(kind):
    paper = {"fern": "#e4dfbb", "briar": "#eddbc2", "moss": "#e1dfad"}[kind]
    washed = {"fern": "#c3cba4", "briar": "#ddbaa5", "moss": "#c1c699"}[kind]
    a = [
        rect(0, 0, 160, 240, paper),
        path("M12 43Q47 27 82 35T150 28V176Q105 196 65 183T9 192Z", washed),
        group(
            [
                path(
                    "M16 170Q58 157 93 164t52-13m-125 24q32-8 61-5t64-10",
                    "none",
                    "#b1a682",
                    0.65,
                )
            ]
        ),
        specimen(kind),
        path("M19 205h122", "none", "#998e70", 0.7),
        marks(55, 720, 160, 240, [paper, "#a69b79", "#fff3d4"]),
    ]
    return "".join(a)


def antler(side):
    b = [
        path(
            "M18 45Q28 24 48 18Q71 12 77-11Q79-26 72-37Q76-35 79-31Q87-2 67 15Q87 13 99-2Q96 17 70 23Q44 23 32 49Z",
            "#654f3e",
            INK,
            1.4,
        ),
        path("M44 24Q59 7 52-14Q61-8 60 8L73-3Q70 8 56 18Z", "#72573d", INK, 1.3),
        path("M68 19Q86 18 98 7l12-17-2 15-11 13-23 6Z", "#756043", INK, 1.2),
        path("M27 42Q37 27 54 22t24-20", "none", "#c2ac72", 2.2),
    ]
    for x, y, deg in [
        (50, -12, 16),
        (72, -32, -21),
        (89, 12, 72),
        (105, -5, 18),
        (57, 0, -38),
    ]:
        b.append(leaf(x, y, deg, 9, 5, "#8e9b5b", "#c4bc7d"))
    return group(b, f"scale({side} 1)")


def tyrant():
    a = [antler(-1), antler(1)]
    a.extend(
        [
            path(
                "M-73 140Q-86 104-64 75L-44 61-41 41-56 26-35 33-27 21-12 30 3 20 17 32 31 22 45 38 62 29 50 51 54 69Q83 77 91 135L66 130 53 144 32 129 16 145-2 128-25 146-41 133-58 143Z",
                "#64533e",
                INK,
                3,
            ),
            path("M-70 129Q-70 90-48 83L-35 63-31 95-50 128-42 101Z", "#869064"),
            path("M46 74Q64 79 73 107L61 100 52 122 47 105 33 130 38 97Z", "#49593f"),
            path(
                "M-43 50l18-15 18 7 14-7 21 7 17 16-9 29-8 14-13 5-13 22-9-14-14-6-10-22Z",
                "#a38b60",
                INK,
                2.1,
            ),
            path("M-40 51l14-10 21 6-8 12-4 10-17-5Z", "#c6ac76"),
            path("M42 54L24 42 5 50 14 63 13 77 26 72 35 64Z", "#695c46"),
            path("M-35 64l13 0 13 9-16-3Zm47 7 9-11 14-3-8 10Z", "#202f2b"),
            path("M-25 66l8 3-6 1Zm45-2 9-4-3 4Z", "#fff2af"),
            path("M-9 51l8-6 8 6-6 17 5 13-9 5-7-4 5-14Z", "#b59c70", INK, 1.2),
            path("M-21 90l13 4 8-3 7 3 13-8-9 15-12 14-6-13Z", "#423f33"),
            path("M-15 91l4 9 2-7m17-1-3 11 8-13", "#d2ba84"),
        ]
    )
    for side in (-1, 1):
        grooves = []
        for i in range(7):
            x = 22 + i * 5
            grooves.append(
                path(
                    f"M{x} {71 + i * 2}q6 9 -3 22t-6 18",
                    "none",
                    "#bdab79" if i % 2 else "#4c4a39",
                    1.4,
                )
            )
        a.append(group(grooves, f"scale({side} 1)"))
    for x, y, angle, sz in [
        (-24, 38, -62, 0.24),
        (-39, 40, -45, 0.30),
        (-28, 37, -12, 0.22),
        (35, 38, 61, 0.19),
        (-58, 92, -52, 0.19),
    ]:
        a.append(fern(x, y, angle, sz, ("#56694c", "#78865a", "#a7aa6e")))
    # Shelf fungi project from the shoulder and catch the same gold sidelight.
    for x, y, s in [(-54, 86, 1), (-63, 94, 0.7), (41, 86, 0.74), (47, 94, 0.5)]:
        a.append(
            group(
                [
                    path("M-12 0Q-9-7 2-6 10-4 9-1 2 4-12 0Z", "#b7724f", INK, 1),
                    path("M-11 0Q-1 3 9-1", "none", "#ebc58b", 1.7),
                ],
                f"translate({x} {y}) scale({s})",
            )
        )
    return group(a, "translate(157 50) scale(1.05)")


def woodland(layer):
    rng = random.Random(73)
    if layer == "backdrop":
        a = [rect(0, 0, 400, 200, "#adb8a0"), circ(272, 41, 27, "#ebd2a0")]
        for row, color in [(0, "#91a793"), (1, "#789887")]:
            for i in range(43):
                x = i * 10 + rng.randint(-6, 6)
                ht = rng.randint(35, 90) + row * 8
                a.append(
                    path(f"M{x} 166v-{ht}l-9-25 9 10 2-64 4 81 9-14-7 23 1 55Z", color)
                )
        a += [
            path("M0 119Q56 90 101 111t93-6 92-8 114-4V200H0Z", "#829987"),
            marks(25, 2100, 400, 200, ["#c6c8a9", "#668878", "#e0cea6"]),
        ]
    elif layer == "midground":
        a = [path("M0 175Q74 124 132 145t117-16 151-3v74H0Z", "#617e64")]
        for side in [0, 1]:
            trunks = []
            for x, dx, ht in [(0, 13, 35), (28, 10, 26), (74, 7, 0), (41, 6, 40)]:
                trunks.append(
                    path(
                        f"M{x - 9} 188q19-59 8-110l-15-35 16 22-5-66h{dx}l4 64 28-45-23 57 2 18 22-16-21 24q-7 51 11 85Z",
                        "#426552",
                    )
                )
            for i in range(36):
                x = rng.randrange(0, 89)
                trunks.append(
                    leaf(
                        x,
                        rng.randint(0, 50),
                        rng.randint(-95, 95),
                        rng.randint(10, 30),
                        rng.randint(4, 11),
                        "#59775b",
                        "#869570",
                    )
                )
            a.append(group(trunks, "translate(400 0) scale(-1 1)" if side else ""))
    else:
        a = [path("M0 147Q39 142 70 162t81 16q37-6 61 7 92 8 188-38v53H0Z", "#344e42")]
        for x in range(-10, 405, 16):
            if 119 < x < 285:
                continue
            a.append(
                fern(
                    x,
                    176 + rng.randrange(13),
                    rng.randrange(-58, 60),
                    rng.uniform(0.23, 0.44),
                    ("#34503f", "#54704d", "#8a986e"),
                )
            )
        a.append(
            group([marks(54, 135, 400, 16, ["#a1a578", "#8c9864"])], "translate(0 184)")
        )
    return "".join(a)
