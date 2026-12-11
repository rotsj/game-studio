"""Painted backcloth and fly pieces for the Crooked Keep puppet theatre."""

import math, random
from art import path, rect, circ, group, svg
from masonry import band

INK = "#211a2d"
GOLD = "#e2bc78"


def arch(x, y, w, h, light="#e8a65d"):
    return group(
        [
            path(
                f"M0 {h}V{h * 0.34}Q0 {h * 0.17} {w * 0.5} 0Q{w} {h * 0.17} {w} {h * 0.34}V{h}Z",
                light,
                "#222034",
                1,
            ),
            path(f"M{w / 2} 2v{h}M0 {h * 0.58}h{w}", "none", "#38293d", 1.8),
        ],
        f"translate({x} {y})",
    )


def tower(x, y, w, h, roof, flag=False):
    rng = random.Random(x * 31 + y)
    roofc = ["#39253f", "#473246", "#604057", "#8a5365"]
    a = []
    a += [
        path(f"M0 {roof}H{w}V{h}H0Z", "#564555", "#221929", 2),
        path(f"M{w * 0.62} {roof}H{w}V{h}H{w * 0.7}Z", "#382e41"),
    ]
    for r in range(0, int(h - roof), 7):
        for j in range(0, w, 10):
            xx = min(w - 5, j + (r % 2) * 4)
            a.append(
                path(
                    f"M{xx} {r + roof + 3}l{rng.randrange(3, 8)} -.7",
                    "none",
                    rng.choice(["#755969", "#493c4e"]),
                    1,
                )
            )
    a += [
        path(
            f"M-6 {roof + 4}Q{w * 0.24} {roof * 0.53} {w * 0.53} 0Q{w * 0.67} {roof * 0.56} {w + 6} {roof}L{w * 0.44} {roof + 8}Z",
            roofc[1],
            INK,
            2,
        ),
        path(
            f"M-5 {roof + 3}Q{w * 0.2} {roof * 0.64} {w * 0.53} 1L{w * 0.43} {roof + 5}Z",
            roofc[2],
        ),
        path(
            f"M{w * 0.53} 0L{w * 0.74} {roof}M-4 {roof + 4}l{w * 0.5} 2 {w * 0.62} -7",
            "none",
            "#b08b83",
            1.6,
        ),
    ]
    for i in range(1, 6):
        u = i / 6
        yy = roof * u
        a.append(
            path(
                f"M{w * (0.52 - 0.50 * u)} {yy}q{w * 0.24 * u} 4 {w * 0.96 * u} -.5",
                "none",
                "#35283e",
                1.4,
            )
        )
    a.append(arch(w * 0.31, roof + 12, w * 0.32, max(9, w * 0.48)))
    if flag:
        a += [
            path(f"M{w * 0.53} 2v-17", "none", GOLD, 1.3),
            path(f"M{w * 0.53} -15q10 -4 22 2l-5 3 4 3q-12 -6 -21 -2Z", "#cf6267"),
        ]
    return group(a, f"translate({x} {y})")


def skyline():
    rng = random.Random(778)
    a = [
        '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#202137"/><stop offset=".59" stop-color="#65506a"/><stop offset="1" stop-color="#d49789"/></linearGradient><radialGradient id="moon"><stop stop-color="#fff5cc"/><stop offset=".83" stop-color="#f5d6a1"/><stop offset="1" stop-color="#d4a684"/></radialGradient></defs>',
        rect(0, 0, 480, 275, "url(#sky)"),
    ]
    for i in range(100):
        x, y = rng.randrange(480), rng.randrange(180)
        a.append(
            path(
                f"M{x} {y - 2}l.7 1.5 1.8 .5-1.6 .7-.9 1.7-.5-1.8-1.7-.6 1.6-.6Z",
                "#ddc3a0",
            )
        )
    a.append(circ(290, 85, 69, "url(#moon)"))
    a.append(circ(290, 85, 74, "none", "#a58a8d", 0.6))
    for i in range(35):
        x, y = rng.uniform(-50, 50), rng.uniform(-48, 48)
        if x * x + y * y < 2800:
            a.append(path(f"M{290 + x} {85 + y}q4 -3 8 .1l-2 .8Z", "#e7c696"))
    for j, c in enumerate(["#a98387", "#7c6476", "#564d65", "#3b394f"]):
        yy = 145 + j * 19
        pts = " ".join(f"{x},{yy + rng.randint(-23, 13)}" for x in range(-9, 501, 13))
        a.append(f'<polygon points="-10,286 {pts} 500,286" fill="{c}"/>')
    for xx in range(-5, 505, 13):
        hh = rng.randrange(12, 40)
        y = 222 + rng.randrange(-7, 9)
        a.append(
            path(f"M{xx - 8} {y}l7 -{hh} 6 {hh * 0.69}-3 -2 5 {hh * 0.31}Z", "#353043")
        )
    a += [
        path(
            "M45 263Q100 233 145 236L168 209 281 201 328 223 373 231 417 266Z",
            "#352d41",
            INK,
            2,
        ),
        tower(138, 106, 38, 132, 48, True),
        tower(267, 56, 36, 173, 63, True),
        tower(248, 105, 24, 106, 36),
        tower(172, 46, 54, 184, 80, True),
        tower(216, 85, 38, 146, 52),
        tower(303, 102, 37, 137, 47, True),
    ]
    a.append(
        path(
            "M149 236V181l8 1v-8l9 1v8h9v-9h9v9l8-1v-8h9v9h9v-9h9v9l9-1 45-7 34 8v55Z",
            "#644c5b",
            INK,
            2,
        )
    )
    for x in [166, 185, 267, 287]:
        a.append(arch(x, 193, 10, 19))
    a += [
        arch(211, 186, 40, 52, "#271e30"),
        path("M214 207l6 10 5-15 6 13 6-14 8 11v-14Z", "#dbc1a0"),
        path(
            "M229 235Q211 240 193 242T167 250Q201 251 210 256Q194 261 177 264H225Q257 256 238 251L218 245 240 236Z",
            "#b89587",
        ),
        tower(123, 143, 27, 105, 36),
        tower(310, 142, 36, 103, 42),
    ]
    for i in range(12):
        x, y = rng.uniform(300, 415), rng.uniform(57, 107)
        a.append(path(f"M{x} {y}q5 -3 8 2q3 -6 9 -5l-8 9Z", "#3d3549"))
    a += [
        path("M0 233Q75 215 136 249T268 263Q329 234 386 241T480 221V275H0Z", "#242335")
    ]
    # Foreground etched thorn branches twist inward from the print edge.
    for flip in [False, True]:
        b = [
            path(
                "M0 266Q17 249 20 215L15 186 24 164 21 191 29 208 38 194 51 185 40 202 33 220 50 213 63 196 60 213 46 226 32 231 20 262Z",
                "#201e2e",
            )
        ]
        for x, y in [(15, 211), (21, 185), (37, 202), (51, 188), (54, 212), (35, 228)]:
            b.append(path(f"M{x} {y}q-11 -7 -12 -16 10 3 12 16Z", "#302c40"))
        a.append(group(b, "translate(480 0) scale(-1 1)" if flip else ""))
    return "".join(a)


def floor(index):
    base = band()
    palettes = [
        ("#81505c", "#e5b266", "#c77849"),
        ("#514d68", "#b4cbe0", "#9c9bdf"),
        ("#40594f", "#c6dfa0", "#8cce76"),
        ("#684958", "#e5bac6", "#d884ac"),
    ]
    stone, rim, lit = palettes[index]
    add = []
    for col, x in enumerate((53, 157, 261)):
        if index == 0:
            cloth = path(
                "M-11 0l22 1-2 34-8 8-10-7Z", "#694052", "#2a2330", 1.2
            ) + path("M0 6l6 10-6 10-6-10Z", "#b7926d")
        elif index == 1:
            cloth = arch(-10, 0, 20, 47, "#747598") + path(
                "M-7 30l7-10 7 10-7 9Z", "#b8aeb9"
            )
        elif index == 2:
            cloth = path(
                "M-13 48Q-11 24 -3 18T6 -4M-7 30l-9-13m14 4 11-11",
                "none",
                "#74875c",
                2.2,
            ) + "".join(
                path(f"M{x} {y}q-8 0 -7-8 7 0 7 8Z", "#85915e")
                for x, y in [(-8, 34), (-4, 22), (2, 9), (-14, 21)]
            )
        else:
            cloth = path(
                "M-13 1L12 0l-2 40-6-8-4 14-4-12-7 6Z", "#744654", "#332537", 1.5
            ) + path("M0 6l4 4-4 8-4-8Z", "#dac095")
        add.append(group([cloth], f"translate({x} 23)"))
    for x in [105, 209]:
        add.append(
            group(
                [
                    path("M-8 1l4 7 5 4 6-6 2-6Z", "#a78562", "#2a2030", 1.4),
                    path("M-5 0Q-10 -6 -2 -12l-1 6q6-3 4-13 9 10 4 16L4 0Z", lit),
                    path("M-2 0q-2-4 3-9l2 8Z", "#ffe7a4"),
                ],
                f"translate({x} 48)",
            )
        )
    return svg(
        2048,
        1024,
        base
        + rect(0, 0, 320, 73, "#292231", extra='opacity=".27"')
        + "".join(add)
        + path("M1 73H319", "none", rim, 1),
        "320 87",
    ).replace("viewBox=", 'preserveAspectRatio="none" viewBox=')
