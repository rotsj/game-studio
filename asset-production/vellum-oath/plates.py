"""Engraved clause proofs, portrait separations, wax stamps and cyanotype desk plates."""

from pathlib import Path
import math
import random
import subprocess
import sys
import tempfile
from PIL import Image, ImageDraw, ImageOps
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
from art import svg, path, circ

OUT = HERE.parents[1] / "game-portfolio/games/23-vellum-oath/public/folio"
OUT.mkdir(exist_ok=True, parents=True)
SCHOOLS = {"ember": "#873d2b", "jade": "#20594f", "iron": "#745628", "echo": "#394e75"}
# The outline and interior pen cuts are individually drawn on a common 100-unit plate.
ENGRAVINGS = [
    (
        "quill",
        "M16 87Q23 68 33 43Q47 15 89 9Q85 38 66 54L50 57L58 61Q41 71 30 68Z",
        "M17 90Q44 48 81 18M31 68L29 54M38 61L39 42M46 51L47 33M54 43L57 25M36 64L54 61M45 54L66 48M56 42L77 34",
    ),
    (
        "pavilion",
        "M8 53Q35 40 49 13L52 7L55 15Q66 37 94 52L83 57L80 86H67V60Q52 72 51 84Q49 70 33 60V86H20L18 57Z",
        "M13 53Q46 48 52 15Q57 44 87 53M33 53L52 17L69 53M18 57L85 57M24 59L25 82M73 60V82M45 18L47 5L60 8L51 13",
    ),
    (
        "flame",
        "M42 89Q7 71 27 44Q27 57 37 57Q31 42 46 26Q55 17 51 7Q76 18 67 43Q79 38 81 25Q97 55 77 78Q65 93 42 89Z",
        "M45 82Q31 73 42 56Q43 66 49 63Q44 48 58 31Q59 48 67 53Q78 64 58 82M25 67Q27 78 37 82",
    ),
    (
        "thorn",
        "M16 87Q26 69 44 52L24 45L21 33Q31 43 48 45L54 33L41 20L40 10Q50 22 58 25L75 8L72 18L63 32L84 26L90 17Q91 37 62 41L55 51L70 54L82 48Q77 63 51 60L25 88Z",
        "M21 84Q44 61 65 33M25 33Q37 19 43 41Q28 42 25 33M67 52Q57 30 80 37Q83 48 67 52",
    ),
    (
        "shield",
        "M14 24Q35 23 50 10Q65 23 86 24L81 55Q75 77 50 90Q23 77 18 55Z",
        "M21 29Q39 28 50 18Q61 28 79 29L74 55Q69 71 50 82Q32 70 25 53ZM50 23V76M31 46L50 32L69 46L50 63Z",
    ),
    (
        "eye",
        "M4 51Q24 20 52 23Q81 24 96 48Q73 77 49 77Q20 76 4 51Z",
        "M8 51Q49 10 92 48M9 53Q51 83 92 49M67 49A17 17 0 1 1 33 49A17 17 0 0 1 67 49ZM56 49A6 9 0 1 1 44 49A6 9 0 0 1 56 49ZM29 20L23 10M48 18V4M68 20L75 8",
    ),
    (
        "chalice",
        "M17 24Q50 18 83 24L77 39Q75 54 54 62V74Q57 79 70 81L72 86H27L29 81Q44 78 46 74V62Q26 55 23 40Z",
        "M18 25Q49 32 82 25M24 36Q48 42 77 36M33 43Q35 53 44 55M30 81H69M52 56Q63 52 69 44M50 29Q39 19 51 8Q53 19 60 17",
    ),
    (
        "tower",
        "M20 85L25 46L19 42L18 19H31V29H40V18H51L43 37L53 40L42 57L48 60L32 86ZM40 86L55 63L49 59L65 39L55 35L62 21H69V31H77V20H88L87 43L80 48L85 86Z",
        "M24 50H37M20 63H30M63 48H80M60 64H82M66 70L69 57L73 70M16 86H87",
    ),
    (
        "bell",
        "M14 67Q27 57 28 40Q29 19 46 18Q46 7 52 8Q59 10 55 18Q72 22 73 40Q74 58 87 65L86 71Q51 79 14 72Z",
        "M18 66Q54 73 82 66M34 38Q35 23 46 22M39 74Q44 91 56 78M22 82L78 15M19 48L14 44M80 48L87 40",
    ),
    (
        "scales",
        "M46 80L48 31L16 39L14 34L47 23Q45 13 51 10Q58 13 54 22L83 13L88 18L55 29L57 80L71 85V90H31V85Z",
        "M18 38L7 63H34L19 38M8 64Q20 80 34 64M81 22L68 45H95L82 21M68 46Q82 59 95 45M39 84H63",
    ),
    (
        "lantern",
        "M30 31L24 26L40 18Q38 6 50 6Q64 6 61 18L78 25L70 31L68 70L75 78L55 83L51 91L46 82L26 78L33 69Z",
        "M44 17Q42 10 50 10Q58 11 56 17M28 27L72 27M34 32L68 32M36 35L39 68L62 70L66 34M50 34V68M33 74L67 75M46 61Q41 50 53 40Q52 52 57 54Q61 62 53 65",
    ),
    (
        "wave",
        "M6 76Q21 76 27 62Q35 30 53 24Q69 15 84 26Q98 35 89 47Q91 38 83 40Q66 44 70 57Q77 54 82 49Q77 76 92 77Q63 92 43 79Q20 89 6 76Z",
        "M12 76Q30 74 40 53Q56 24 73 27M22 77Q40 73 48 55Q62 33 78 32M44 77Q57 69 62 52M65 70Q73 81 84 78",
    ),
    (
        "knot",
        "M26 26Q41 12 54 28L82 56Q99 74 78 86Q65 92 54 79L26 48Q14 39 26 26ZM32 32Q28 38 36 44L60 69Q71 83 78 74Q82 68 73 60L47 34Q38 24 32 32Z M18 76Q9 64 22 51L56 17Q70 4 84 16Q97 29 82 44L47 77Q30 94 18 76ZM26 69Q32 78 42 67L77 33Q83 27 77 21Q70 17 63 25L29 58Q23 64 26 69Z",
        "M31 27L48 44M54 65L72 82M24 56L38 44M59 27L71 16",
    ),
    (
        "key",
        "M14 65L57 32Q55 16 70 11Q88 5 92 20Q97 35 79 43L68 43L52 56L54 63L46 69L42 64L35 69L38 76L29 83L24 76L19 80Z",
        "M22 70L66 36M84 23A8 8 0 1 1 68 23A8 8 0 0 1 84 23ZM61 39L66 44",
    ),
    (
        "lancet",
        "M12 85L31 57L23 52L28 46L37 50L71 16L90 8L82 28L49 61L53 70L47 75L41 67L19 90Z",
        "M37 53L47 62M42 54L83 16L47 58M20 79L32 66M24 80L36 68M63 78Q59 71 64 62Q65 70 69 73Q73 80 67 82Z",
    ),
    (
        "arch",
        "M10 86V20L30 15L50 6L72 16L90 20V86H67V63Q66 45 50 36Q32 46 32 62V86Z",
        "M17 81V27L50 14L83 27V81M24 83V58Q25 37 50 24Q75 36 76 58V83M15 71H26M75 71H87M14 48H24M76 48H87M37 31L33 24M63 31L67 24",
    ),
    (
        "shoot",
        "M47 86Q51 68 47 51Q25 52 16 26Q37 19 50 44Q56 19 82 15Q85 43 57 54L55 82L69 87L53 85L47 92L46 85L33 89Z",
        "M49 51L23 31M47 46L32 39M52 55L75 22M62 43L75 35M61 42L62 30M29 79Q35 72 43 76M58 76Q69 67 78 72",
    ),
    (
        "book",
        "M7 25Q29 16 49 31Q71 15 93 22L90 73Q71 68 51 84Q28 70 9 78Z",
        "M12 28Q33 23 47 35L49 76Q29 65 15 70ZM52 35Q68 23 88 25L85 67Q70 63 54 76ZM19 36L40 41M19 43L40 48M20 50L41 54M59 41L81 34M59 48L80 41M60 55L80 48",
    ),
]
TOOLS = [
    "M5 33L18 7L28 3L29 14L8 35ZM9 31L23 11",
    "M3 32Q4 6 32 4Q29 29 3 32ZM4 32L26 10M14 22L13 13M19 16L27 15",
    "M6 6L32 32H6ZM11 17V27H21Z",
    "M5 24Q15 4 21 13T33 8M4 31Q14 11 20 20T32 15",
]


def raster(markup, width, height):
    with tempfile.TemporaryDirectory() as temp:
        src = Path(temp) / "plate.svg"
        dest = Path(temp) / "proof.png"
        src.write_text(markup)
        subprocess.run(
            [
                "inkscape",
                str(src),
                "-w",
                str(width),
                "-h",
                str(height),
                "-o",
                str(dest),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return Image.open(dest).convert("RGBA").copy()


def plate(n, school, s):
    color = SCHOOLS[school]
    _, shape, cuts = ENGRAVINGS[n]
    # Fine lines follow the shoulder of an elliptical medallion. The central motif
    # masks its rays; each school changes both the instrument and printing direction.
    rings = "".join(
        f'<ellipse cx="70" cy="48" rx="{r}" ry="{r * 0.76}" fill="none" stroke="{color}" stroke-width="{w}"/>'
        for r, w in [(47, 0.6), (44, 0.9), (42, 0.4)]
    )
    rays = "".join(
        path(
            f"M{70 + math.cos(a) * 32:.2f} {48 + math.sin(a) * 23:.2f}l{math.cos(a) * 9:.2f} {math.sin(a) * 8:.2f}",
            "none",
            color,
            0.6,
        )
        for a in np.linspace(0, 2 * math.pi, 76, endpoint=False)
    )
    frond = path("M4 79Q18 87 40 75", "none", color, 0.9)
    for j in range(6):
        x, y = 6 + j * 5, 80 + math.sin(j * 0.8) * 2
        blade = path(
            "M0 0Q-5 -5 -4 -10Q1 -8 0 0ZM1 1Q8 -2 10 -1Q8 3 1 1Z", "#c4af83", color, 0.6
        ) + path("M0 0L-3 -7M2 1L8 0", "none", color, 0.45)
        frond += f'<g transform="translate({x} {y}) rotate({-18 + j * 4})">{blade}</g>'
    pattern = f'<pattern id="h{n}" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate({27 + s * 21})"><path d="M0 0V3" stroke="{color}" stroke-width=".58"/></pattern>'
    central = (
        path(shape, "#e8d6a5", color, 2.1, 'fill-rule="evenodd"')
        + path(shape, f"url(#h{n})", "none", 1, 'fill-rule="evenodd"')
        + path(
            cuts, "none", color, 1.9, 'stroke-linecap="round" stroke-linejoin="round"'
        )
    )
    return f'<defs>{pattern}</defs>{rings}{rays}{frond}<g transform="translate(140 0) scale(-1 1)">{frond}</g><g transform="translate(29 3) scale(.84)">{central}</g><g transform="translate(107 56) scale(.55)">{path(TOOLS[s], "none", color, 2.5)}</g>'


def cards():
    for s, school in enumerate(SCHOOLS):
        body = "".join(
            f'<g transform="translate({(n % 3) * 140} {(n // 3) * 280 / 3}) scale(1 .9929078)">{plate(n, school, s)}</g>'
            for n in range(18)
        )
        raster(svg(420, 560, body), 1260, 1680).save(
            OUT / f"clauses-{school}.webp", quality=81, method=6
        )


def portraits():
    atlas = Image.open(OUT.parent / "oath-houses.webp")
    for h in range(8):
        x, y = h % 4, h // 4
        crop = atlas.crop(
            (
                round(x * atlas.width / 4),
                round(y * atlas.height / 2),
                round((x + 1) * atlas.width / 4),
                round((y + 1) * atlas.height / 2),
            )
        )
        ImageOps.fit(
            crop,
            (512, 640),
            centering=([0.67, 0.77, 0.70, 0.72, 0.73, 0.65, 0.43, 0.85][h], 0.4),
        ).save(OUT / f"house-{h}.webp", quality=78, method=6)
        crest = ENGRAVINGS[[9, 14, 17, 11, 4, 10, 0, 15][h]]
        rail = "".join(
            f'<ellipse cx="60" cy="74" rx="{rx}" ry="{ry}" fill="none" stroke="{color}" stroke-width="{w}"/>'
            for rx, ry, w, color in [
                (55, 70, 2, "#b58d50"),
                (53, 68, 1, "#e0ca8d"),
                (51, 66, 2, "#283e48"),
            ]
        )
        ticks = "".join(
            path(
                f"M{60 + 53 * math.cos(a):.2f} {74 + 68 * math.sin(a):.2f}L{60 + 55 * math.cos(a):.2f} {74 + 70 * math.sin(a):.2f}",
                "none",
                "#f2da9b",
                0.8,
            )
            for a in np.linspace(0, 2 * math.pi, 125)
        )
        crestart = path(crest[1], "#dcc390", "#533d2a", 3) + path(
            crest[2], "none", "#533d2a", 3
        )
        (OUT / f"crest-{h}.svg").write_text(
            svg(
                120,
                156,
                rail
                + ticks
                + '<g transform="translate(47 128) scale(.26)">'
                + crestart
                + "</g>",
            )
        )


def desk():
    for n, name in enumerate(["desk", "revision", "closing"]):
        rng = np.random.default_rng(907 + n)
        y, x = np.ogrid[:1280, :960]
        light = 14 * np.exp(-((x - 210) ** 2 + (y - 280) ** 2) / 480000)
        low = rng.normal(0, 1.3, (1280, 960))
        grain = light + low + 1.6 * np.cos((x * 0.7 + y) * 0.038)
        img = Image.fromarray(
            np.uint8(
                np.clip(
                    np.array([(11, 31, 49), (67, 49, 33), (28, 37, 44)][n])
                    + grain[:, :, None] * [0.5, 0.9, 1.12],
                    0,
                    255,
                )
            )
        )
        d = ImageDraw.Draw(img, "RGBA")
        for side in range(4):
            cx, cy = [(70, 80), (910, 80), (25, 1190), (910, 1180)][side]
            for k in range(9):
                rad = 51 + k * 9
                d.ellipse(
                    (cx - rad, cy - rad, cx + rad, cy + rad),
                    outline=(150, 173, 170, 26),
                )
            for a in np.linspace(0, 6.28, 96):
                rad = 155 if round(a * 100) % 3 else 142
                d.line(
                    (
                        cx + 125 * math.cos(a),
                        cy + 125 * math.sin(a),
                        cx + rad * math.cos(a),
                        cy + rad * math.sin(a),
                    ),
                    fill=(151, 183, 181, 40),
                    width=2,
                )
        for k in range(4):
            v = 14 + k * 4
            d.rectangle((v, v, 959 - v, 1279 - v), outline=(149, 181, 180, 51))
        img.save(OUT / f"{name}.webp", quality=63)
    rng = random.Random(301)
    paper = Image.new("RGB", (240, 320), "#eee1c5")
    d = ImageDraw.Draw(paper)
    for _ in range(3800):
        x, y = rng.randrange(240), rng.randrange(320)
        d.line(
            (x, y, x + rng.choice([0, 1, 2]), y + 1),
            fill=rng.choice(["#e7d8b8", "#f4e9ce", "#ecddbf"]),
        )
    paper.save(OUT / "paper.webp", quality=77)
    back = paper.copy()
    d = ImageDraw.Draw(back)
    d.rectangle((9, 9, 230, 310), fill="#203c4a", outline="#916e44", width=4)
    for k in range(40):
        d.arc((18 + k, 23 + k, 222 - k, 297 - k), k * 8, 250 + k * 8, fill="#9a885b")
    back.save(OUT / "deck-back.webp", quality=82)


def wax():
    cells = Image.new("RGBA", (128 * 9, 128))
    for k in range(9):
        col = (
            ["#9a4936", "#426c54", "#92703c", "#546689"][k % 4] if k < 4 else "#9a4936"
        )
        shape = "M64 6Q79 8 88 12T110 26Q116 43 120 59T115 85Q101 106 88 113T58 120Q44 116 29 111T11 91Q9 79 5 67T11 43Q16 25 34 15Q48 12 64 6Z"
        outline = (
            path(shape, col, "#442b25", 3)
            + circ(63, 62, 47, "none", "#ccb384", 3)
            + circ(63, 63, 42, "none", "#462f28", 2)
        )
        mark = f'<g transform="translate(35 34) scale(1.7)">{path(TOOLS[k % 4 if k < 4 else 0], "none", "#f2dab1", 2.5)}</g>'
        crack = (
            path(
                "M62 9L55 39L70 48L52 67L69 82L58 118",
                "none",
                "#2e262b",
                max(0, k - 3) * 2,
            )
            if k >= 4
            else ""
        )
        cells.paste(
            raster(svg(128, 128, outline + mark + crack), 128, 128), (k * 128, 0)
        )
    cells.save(OUT / "wax.webp", quality=83)


if __name__ == "__main__":
    cards()
    portraits()
    desk()
    wax()
