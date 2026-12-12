"""Editable evening storefront, cast iron, deck oven and stockpot; light comes from the upper left."""

from paint import *


def cabinet():
    p = [rect(0, 0, 200, 260, paint("tile"))]
    for y in range(0, 159, 24):
        p += [line(f"M0 {y}H200", "#263d3a", 2), line(f"M0 {y + 2}H200", "#678174", 1)]
        for x in range((y // 24 % 2) * 24, 201, 50):
            p.append(line(f"M{x} {y}v24", "#304a44", 2))
    p += [
        path("M-5 160H210V260H-5Z", paint("shade")),
        rect(0, 166, 200, 50, paint("steel")),
        rect(0, 214, 200, 46, paint("dark")),
        line("M0 218H200", "#968e77", 2),
    ]
    return p


def hardware(i):
    p = cabinet()
    # Upper rail with cuisine-specific hanging utensils, etched labels remain live in the UI.
    p += [rect(0, 24, 200, 5, paint("copper"), 2)]
    for x, y in [(21, 57), (39, 46), (171, 49)]:
        p.extend(
            [
                line(f"M{x} 23q-5 5 0 9v{y - 32}", "#c4b087", 2.2),
                el(x, y + 4, 3.5, 7, "#b9aea0"),
                line(f"M{x - 1} {y + 1}v5", "#e5d5b7", 1),
            ]
        )
    if i == 0:
        p += [
            body("M14 150L39 82H161L186 150 177 180 23 180Z", "dark"),
            path("M22 146L43 91H157L179 146Z", "#402d29", "#ae8055", 2),
        ]
        for x in range(42, 157, 10):
            p.append(line(f"M{x} 91L{100 + (x - 100) * 1.29:.1f} 143", "#aa5b36", 4))
        for y in range(93, 146, 8):
            span = int(57 + (y - 90) * 0.37)
            p += [
                line(f"M{100 - span} {y}h{2 * span}", "#182425", 4),
                line(f"M{100 - span} {y - 1}h{2 * span}", "#728080", 1.7),
            ]
        p += [
            body("M15 150H186L177 179H23Z", "dark"),
            line("M23 154h154", "#c69763", 2),
            rect(75, 160, 49, 8, "#1e2524", 2),
        ]
    elif i == 1:
        p += [
            body("M23 168V110Q23 65 99 61Q176 64 176 106V168Z", "copper"),
            body("M35 148V111Q35 78 100 76Q164 79 164 110V148Z", "dark"),
            path("M44 140V112Q47 90 100 88Q153 91 155 112V140Z", "#8d573e"),
            path("M49 137L63 119H139L154 137Z", paint("steel")),
            line("M38 145h124", "#ecc180", 5),
            line("M40 141h120", "#312f2b", 2.5),
            body("M21 156H179L171 181H27Z", "dark"),
        ]
        for a in range(14):
            th = math.pi + (math.pi * a / 13)
            p.append(
                circ(
                    round(100 + 69 * math.cos(th), 1),
                    round(109 + 39 * math.sin(th), 1),
                    1.8,
                    "#f4cb8e",
                    "#966139",
                    0.8,
                )
            )
    else:
        p += [
            el(100, 161, 64, 17, paint("dark"), "#172829", 2),
            el(100, 156, 51, 12, paint("steel")),
            el(100, 155, 39, 8, "#b57542"),
            body("M48 102Q50 145 64 151Q98 166 136 151Q150 143 153 102Z", "copper"),
            el(100, 101, 52, 16, "#e5b77d", INK, 2),
            el(100, 100, 47, 12, paint("dark")),
            line(
                "M48 110q-24 -14 -25 0t27 13 M152 109q23 -14 24 0t-26 14", "#372d2a", 7
            ),
            line(
                "M45 109q-18 -10 -19 0t21 10 M154 108q18 -10 19 0t-21 11",
                "#c9a378",
                3.3,
            ),
            line("M61 119q0 15 9 25", "#eac48a", 3),
            line("M77 149q29 9 54 0", "#69432e", 2),
            body("M34 171L165 171 172 183H27Z", "dark"),
        ]
    for x in [50, 150]:
        p.extend(
            [
                el(x, 169, 7, 6, "#172424", "#b6a186", 1),
                line(f"M{x} 166v4", "#e2cba0", 1.4),
            ]
        )
    return "".join(p)


def painted_sign():
    # These brush strokes form the two lines of the shop sign without a font asset.
    strokes = {
        "S": "M8 1Q0 -2 1 4Q1 6 5 7Q11 9 7 12Q4 15 0 12",
        "A": "M0 13L4 0L9 13M2 8L7 8",
        "F": "M1 13V0H9M1 6H7",
        "R": "M1 13V0H5Q10 0 8 5Q7 7 1 7M5 7L10 13",
        "O": "M5 0Q0 0 1 8Q1 14 6 13Q11 13 9 5Q9 0 5 0Z",
        "N": "M1 13V0L9 13V0",
        "H": "M1 0V13M9 0V13M1 6H9",
        "I": "M1 0H8M4 0V13M0 13H8",
        "T": "M0 0H10M5 0V13",
    }
    plaque = [
        line("M5 -29V0 M100 -29V0", "#c1a179", 1.7),
        path("M0 3L5 0H101L106 4V43L101 47H4L0 42Z", "#233e37", "#d5a672", 2),
        line("M5 6V41H101V6Z", "#8b8c6e", 0.8),
    ]
    for word, x, y, scale, color in [
        ("SAFFRON", 12, 9, 1, "#f6e3b6"),
        ("SHIFT", 28, 28, 0.9, "#e7b071"),
    ]:
        glyphs = [
            group([line(strokes[ch], color, 2.1)], f"translate({i * 12} 0)")
            for i, ch in enumerate(word)
        ]
        plaque.append(group(glyphs, f"translate({x} {y}) scale({scale}) skewX(-4)"))
    return group(plaque, "translate(51 174) rotate(-4)")


def storefront():
    rng = random.Random(2822)
    c = [rect(0, 0, 450, 550, paint("sky"))]
    c += [circ(316, 104, 33, "#f3c789"), circ(304, 96, 29, "#465860")]
    for j in range(60):
        x = rng.randrange(450)
        y = rng.randrange(35, 214)
        c.append(circ(x, y, rng.choice([0.6, 1, 1.3]), "#c2a983"))
    for tier, base, color in [(0, 255, "#60585b"), (1, 286, "#3e4e4e")]:
        x = -10
        while x < 455:
            w = rng.randint(17, 56)
            h = rng.randint(15, 66)
            top = base - h
            c.extend(
                [
                    rect(x, top, w, h + 80, color),
                    path(
                        f"M{x - 3} {top}l{w // 2} -{rng.randint(7, 21)} {w // 2 + 4} 0v4H{x - 3}Z",
                        color,
                    ),
                ]
            )
            for pos in range(x + 4, x + w - 2, 9):
                for hy in range(top + 6, base, 13):
                    if rng.random() < 0.42:
                        c.append(rect(pos, hy, 3, 5, "#cb9e66"))
            x += w
    c.extend(
        [
            path("M0 277Q119 252 226 282T450 262V305H0Z", "#303e3d"),
            rect(0, 303, 450, 247, paint("tile")),
        ]
    )
    for y in range(305, 548, 23):
        c += [line(f"M0 {y}h450", "#233c3c", 2)]
        for x in range((y // 23 % 2) * 22, 450, 44):
            c.append(line(f"M{x} {y}v23", "#314d46", 1.8))
    # Bistro window set inside a masonry arcade, a ring of alternating sandstone voussoirs.
    c.extend(
        [
            path("M0 323V0H450V323H413V173Q413 45 227 48Q42 43 42 173V323Z", "#ad744e"),
            line("M36 322V171Q36 36 226 39Q419 39 419 171V322", "#e8ae70", 8),
            line("M47 322V168Q48 53 226 57Q402 58 407 168V322", "#413e39", 8),
            rect(40, 289, 372, 12, paint("copper")),
        ]
    )
    for x, y, a in [
        (45, 133, -16),
        (64, 100, -38),
        (98, 71, -52),
        (139, 54, -64),
        (182, 42, -77),
        (227, 39, -91),
        (273, 42, -105),
        (318, 51, -120),
        (361, 72, -130),
        (393, 102, -145),
        (414, 135, -164),
    ]:
        c.append(
            group(
                [line("M0 0l-21 -5", "#84583e", 3)], f"translate({x} {y}) rotate({a})"
            )
        )
    # Striped canvas awning, scalloped edge and binding.
    for i in range(12):
        xa = -42 + 48 * i
        xb = xa + 46
        col = ["#a84a36", "#d9af77"][i % 2]
        c += [
            path(f"M{xa + 14} 0H{xb + 14}L{xb} 36H{xa}Z", col, "#805834", 1),
            path(f"M{xa} 36h48v8q-24 16 -48 0Z", col, "#6a4935", 1.4),
        ]
    c.append(line("M0 36h450", "#ecbd80", 2))
    # Pendant lights and a glass spice cabinet.
    for x, y, s in [(102, 127, 0.75), (327, 153, 1.1)]:
        c.append(
            group(
                [
                    line("M0 -103v91", "#2e3836", 2),
                    circ(0, 1, 9, "#ffdf9d"),
                    body("M-28 1Q-22 -20 -5 -21L-4 -28H4L5 -21Q22 -19 28 1Z", "copper"),
                    el(0, 2, 27, 4, "#f2bc6b"),
                    el(0, 3, 17, 2, "#ffe8b6"),
                ],
                f"translate({x} {y}) scale({s})",
            )
        )
    c += [
        rect(35, 314, 102, 70, paint("shade"), 2),
        rect(41, 320, 90, 54, "#344843"),
        rect(35, 375, 104, 6, paint("shade")),
    ]
    for x, h, col in [
        (53, 25, "#be8952"),
        (71, 37, "#9c6542"),
        (90, 20, "#bcb486"),
        (107, 29, "#a8a779"),
        (122, 22, "#c39065"),
    ]:
        c += [
            rect(x - 5, 374 - h, 10, h, col, 3),
            rect(x - 6, 373 - h, 12, 4, "#d3b689", 1),
            rect(x - 4, 358, 8, 6, "#e8d7a3"),
        ]
    c += [rect(195, 314, 216, 5, paint("copper"))]
    for x, y, r in [(222, 352, 16), (266, 356, 24), (320, 344, 13), (363, 350, 17)]:
        c += [
            line(f"M{x} 313q-4 7 0 11v{y - 327}", "#dcab72", 3),
            circ(x, y, r, paint("copper"), INK, 2),
            el(x - 1, y - 1, r * 0.74, r * 0.75, "none", "#eab781", 1.5),
        ]
    c.append(painted_sign())
    # Front counter, still life, hanging towel.
    c += [
        path("M16 414L48 379H402L439 414Z", paint("steel"), INK, 2),
        rect(0, 414, 450, 13, paint("copper")),
        rect(0, 428, 450, 122, paint("shade")),
    ]
    for x in [12, 152, 292]:
        c.extend(
            [
                rect(x, 440, 130, 87, "#724b36", 3),
                rect(x + 5, 445, 120, 76, "#946143", 2),
                rect(x + 45, 451, 38, 4, "#d6ae78", 2),
            ]
        )
    for x, y, s in [(88, 400, 0.49), (154, 395, 0.43), (230, 400, 0.61)]:
        c.append(
            group(
                [
                    el(3, 14, 53, 9, "#4d5244"),
                    el(0, 9, 50, 9, "#c7b994"),
                    body("M-49 2Q-38 27 0 26Q38 27 49 2Z", "cream"),
                    el(0, 2, 48, 11, "#e5a74d"),
                    specks(
                        rng, 0, 0, 43, 9, 65, ["#f6cf71", "#cc8341", "#7c8450"], 2.7
                    ),
                    leaf(20, -4, 12, 0.7),
                ],
                f"translate({x} {y}) scale({s})",
            )
        )
    c.extend(
        [
            body(
                "M311 382L309 349Q310 339 319 339H328Q338 342 336 352L334 382Z", "glass"
            ),
            path("M321 339l1 -19h4v19Z", "#93a087"),
            leaf(326, 329, -45, 0.8),
            leaf(324, 321, 15, 0.65),
        ]
    )
    c += [
        path(
            "M343 399h40l5 51 -6 10 -6 -4 -6 5 -6 -5 -6 4 -7 -8Z",
            "#dfcb9f",
            "#896f54",
            1.5,
        ),
        line("M350 404l8 46 M357 403l9 48 M378 404l6 45", "#ae6246", 2.7),
    ]
    return "".join(c)


if __name__ == "__main__":
    for i, name in enumerate(["grill", "oven", "pot"]):
        raster(hardware(i), (200, 260), (512, 768)).save(
            OUT / f"{name}-bench.webp", quality=90, method=6
        )
    cover = raster(storefront(), (450, 550), (900, 1100))
    cover.save(OUT / "evening-pass.webp", quality=85, method=6)
