"""Small-scale engravings for inventory, journal, focus and class seals."""

from figures import *

RUNE = [
    "M1 4l4 -8m-7 5 7 -3",
    "M-4 -4l8 8m-4 -8v9",
    "M0 -5q-7 6 0 9q7 -3 0 -9Z",
    "M-3 -5h6l-4 5h4l-6 6",
    "M-3 -5v7q4 5 7 -2",
    "M-5 -3l5 -2 5 2 -1 5 -4 3 -4 -3Z",
    "M-4 3l8 -7m-4 0 3 -1",
    "M0 -6v12m-5 -7 5 4 5 -4",
    "M0 -6q-8 9 0 12q7 -3 2 -8",
    "M-4 0h8m-4 -5v10m-3 -8 6 6",
    "M0 -5l5 4 -5 5 -5 -5Z",
    "M-4 5l8 -10m-6 6 -2 -1m6 -2 2 1",
]


def icons():
    shapes = {}
    for i in range(48):
        fam = i // 4
        k = i % 4
        palette = ["#9caa74", "#bd8162", "#beb9aa", "#8fafac", "#cfaf74", "#aa9b90"][
            i // 8
        ]
        if k == 0:
            a = path(
                "M10 50L17 39l-6 -6 3 -4 8 3L45 8l11 -2 -4 14 -25 19 3 8 -4 2 -5 -6 -9 11Z",
                palette,
            ) + path("M23 33L48 13", stroke=BONE, width=2)
        elif k == 1:
            a = path(
                "M23 10l9 5 9 -5 14 9 -5 12 -6 -2 2 23 -16 4 -14 -5 2 -23 -6 3 -6 -12Z",
                palette,
            ) + path("M21 17q11 11 22 0M19 42l24 2m-23 4 23 2", stroke=BONE, width=2)
        elif k == 2:
            a = (
                path(
                    "M25 7h15v6l-4 1v9q19 10 17 24q-2 10 -21 10q-20 0 -21 -12q-1 -11 17 -23V14l-3 -1Z",
                    BONE,
                )
                + path("M16 40q8 -5 15 0t17 -1q6 13 -15 14q-21 0 -17 -13Z", palette)
                + path("M23 31l-4 5", stroke="#fff1ca", width=3)
            )
        else:
            a = (
                path("M22 8q-8 12 6 19m13 -20q6 10 -5 19", stroke="#ceb676", width=2)
                + path("M32 21l17 15 -7 15 -11 6 -15 -10 -3 -12Z", palette)
                + path("M32 26l10 10 -5 11 -7 4 -10 -7 -1 -9Z", BONE)
            )
        a += group(
            circle(0, 0, 8, "#4c4a3c") + path(RUNE[fam], stroke="#ebd69e", width=1.6),
            "translate(32 36)",
        )
        shapes["item-" + str(i)] = a
    shapes["wrapped"] = (
        path("M9 29l8 -12 23 -5 13 10 2 18 -13 13 -22 -3 -10 -9Z", "#9a8567")
        + path("M16 18l28 30m-25 0 29 -30m-32 19 34 -9", stroke="#574a38", width=3.5)
        + path("M24 25q-12 -10 -8 -2l11 8q9 -17 13 -10t-11 11", stroke=BONE, width=1.8)
    )
    for i in range(4):
        shapes[CAST[i][0]] = circle(32, 32, 28, "#363e35", "#ac9767", 2) + figure(i)
    for i in range(5):
        shapes["guardian-" + str(i)] = figure(24 + i)
    marks = {
        "hp": "M6 22Q7 7 20 9l10 8 10 -8q15 -4 17 12q1 10 -27 33Q5 32 6 22Z",
        "food": "M14 49q-8 -14 10 -34q12 -10 23 -5q14 11 -10 37 -15 13 -23 2Zm7 -24 7 5m1 -13 6 5",
        "light": "M21 23v-5q0 -18 13 -15q10 3 10 20m-26 1h29l-4 24 -10 8 -12 -8Z",
        "satchel": "M13 21l8 -9h23l7 10 -1 23 -10 8 -23 -5Z M15 25q14 15 33 -1m-20 2h7v10h-7Z",
        "stairs": "M9 50h14V39h11V27h10V15h10",
        "eye": "M4 32q26 -33 55 0q-27 31 -55 0Zm20 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0",
        "boot": "M19 8l19 2 -3 25 15 7 2 10 -39 -1 -1 -10 6 -9Z",
        "blade": "M12 52l12 -15 -8 -6 3 -4 8 4 21 -24 8 -2 -2 10 -23 23 4 7 -4 3 -5 -6Z",
        "mail": "M10 15l21 -9 22 9 -2 21 -12 13 -9 6 -12 -10 -6 -10Z",
        "relic": "M31 5l21 26 -20 27L10 32Z",
    }
    for n, d in marks.items():
        shapes[n] = path(d, "none", BONE, 3.8)
    for n in ("blade", "mail", "relic"):
        shapes["empty-" + n] = shapes[n]
    # SVG marks are 32-unit symbols, also exported as a 96px indexed tile sheet.
    out = (
        '<svg xmlns="http://www.w3.org/2000/svg"><defs>'
        + "".join(
            f'<symbol id="{n}" viewBox="0 0 32 32"><g transform="scale(.5)">{s}</g></symbol>'
            for n, s in shapes.items()
        )
        + "</defs></svg>"
    )
    (OUT / "marks.svg").write_text(out)
    render(
        svg(
            "".join(
                f'<svg x="{i%8*96}" y="{i//8*96}" width="96" height="96" viewBox="0 0 64 64">{s}</svg>'
                for i, s in enumerate(list(shapes.values())[:49])
            ),
            768,
            672,
        ),
        "items.webp",
    )


if __name__ == "__main__":
    icons()
