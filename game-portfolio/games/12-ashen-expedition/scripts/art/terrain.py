"""Five masonry plates, etched surface materials, and the blind side of the chart."""

from common import *
from PIL import ImageDraw, ImageColor

TILES = [
    "floor",
    "wall",
    "stairs",
    "trap",
    "chest",
    "shop",
    "shrine",
    "secret",
    "water",
    "ash",
    "mirror",
    "briar",
    "door",
]
PALETTES = [
    ("#626853", "#7f8570", "#384d49"),
    ("#786955", "#998369", "#514447"),
    ("#827b6b", "#a19a82", "#494c48"),
    ("#74817c", "#9eaaa2", "#3f5558"),
    ("#7a6254", "#a2856b", "#51403c"),
]


def prop(t):
    p = path
    if t == "stairs":
        return p("M7 51L19 10H52L59 52Z", "#1d2829") + "".join(
            p(
                f"M{18-i*2} {15+i*7}L{49+i} {15+i*7}l2 5H{17-i*2}Z",
                "#b5b39a",
                "#343e39",
                1.8,
            )
            for i in range(6)
        )
    if t == "trap":
        return (
            p("M5 41L18 27l28 -1 13 14 -14 10H18Z", "#6e483a", "#e39672", 3)
            + p("M12 41l7 -19 6 16 6 -23 7 21 9 -17 4 22Z", "#d4c6a9", "#593d32", 2)
            + p("M12 45l37 1", stroke="#f6aa82", width=2)
        )
    if t == "chest" or t == "shop":
        a = (
            p("M9 29q0 -13 14 -14h20q11 0 12 13v19L16 51l-7 -7Z", "#70513a")
            + p("M9 29q10 8 46 0v7q-20 9 -46 0Z", "#bd9b60")
            + p("M18 18v12m26 -13v14M18 38v8m26 -8v9", stroke="#d2b579", width=3)
            + p("M27 29h9v12h-9Z", GOLD)
            + circle(31, 35, 1.8, INK)
        )
        return (
            a
            if t == "chest"
            else a + p("M5 18l7 -10h42l5 11 -9 5 -9 -5 -10 5 -10 -5 -9 5Z", "#b67457")
        )
    if t == "shrine":
        return (
            p("M10 50l6 -6h31l6 6v3H10Z", "#aaa78a")
            + p("M22 44l4 -20h12l4 20Z", "#727965")
            + p(
                "M31 9q-2 8 -8 13q0 11 10 11q12 -11 1 -18l1 8q-8 -3 -4 -14Z",
                "#edc278",
                "#73573b",
                1.6,
            )
            + p("M16 19l-4 -4m33 2 6 -5m-18 -9v4", stroke="#e1ca8f", width=2.2)
        )
    if t == "secret":
        return p(
            "M18 35q2 -12 12 -12l7 7 -8 9 -7 -4m11 -12 8 -7", stroke="#c5be88", width=2
        )
    if t == "water":
        return "".join(
            p(
                f"M3 {16+k*11}q7 -5 16 -1t17 0t22 -2",
                stroke=["#819e94", "#a7b9aa", "#6f908a"][k % 3],
                width=2,
            )
            for k in range(4)
        )
    if t == "ash":
        return p("M8 46q7 -10 15 -9l7 -9 15 7 12 13Z", "#49433c") + p(
            "M16 46l6 -1m10 -7 5 -2m8 6 5 1M26 29l2 -6m12 -4 1 -5",
            stroke="#df9863",
            width=2.5,
        )
    if t == "mirror":
        return p("M12 47l3 -29L40 7l12 15 -5 28 -19 5Z", "#7f9791", "#384947", 3) + p(
            "M17 43L37 12l6 5 -19 33Zm24 -12 5 -7 -3 20 -8 4Z", "#d6d3bc", "none"
        )
    if t == "briar":
        return p(
            "M7 53q11 -28 42 -35l9 -12m-43 35 -5 -16m17 7 -2 -17m12 13 9 10",
            stroke="#2a382b",
            width=6,
        ) + p(
            "M8 52q13 -29 40 -32l8 -11m-30 23 3 -14m11 10 10 7",
            stroke="#a6ae79",
            width=2,
        )
    if t == "door":
        return (
            p("M9 53V26Q10 13 32 7q22 9 23 20v26Z", "#9a927a", "#363c34", 3)
            + p("M16 52V28q1 -9 16 -15q14 6 15 16v23Z", "#645646")
            + p("M23 23v27m9 -33v33m7 -29v31", stroke="#a39474", width=1.5)
            + p("M14 30h35v6H14Z", "#4a4940")
            + p("M30 33v-5q4 -7 8 0v5m-10 0h12v10H28Z", "#d5b674")
        )
    return ""


def draw_tiles():
    overlays = {t: render(svg(prop(t), 64, 64), None) for t in TILES if prop(t)}
    for b, (stone, hi, shadow) in enumerate(PALETTES):
        rng = random.Random(8781 + b)
        atlas = Image.new("RGB", (1024, 1024), shadow)
        for row, t in enumerate(TILES):
            for col in range(16):
                im = Image.new("RGB", (64, 64), shadow)
                d = ImageDraw.Draw(im)
                if t == "wall":
                    for sy in range(-9, 69, 21):
                        sx = -rng.randint(8, 29)
                        while sx < 64:
                            w = rng.randint(22, 39)
                            coords = [
                                (sx, sy + 3),
                                (sx + 4, sy),
                                (sx + w - 3, sy + 1),
                                (sx + w - 1, sy + 6),
                                (sx + w - 2, sy + 17),
                                (sx + w - 7, sy + 20),
                                (sx + 2, sy + 18),
                            ]
                            d.polygon(coords, fill=stone)
                            d.line(coords[:3], fill=hi, width=2)
                            for k in range(4):
                                x = sx + w - rng.randint(3, 10)
                                y = sy + rng.randrange(7, 18)
                                d.line((x - 3, y + 1, x, y - 2), fill=shadow)
                            sx += w
                else:
                    for yy in (0, 32):
                        xx = -rng.randrange(7, 38)
                        while xx < 64:
                            ww = rng.randrange(28, 57)
                            pp = [
                                (xx + 2, yy + 4),
                                (xx + 7, yy + 1),
                                (xx + ww - 7, yy),
                                (xx + ww - 1, yy + 4),
                                (xx + ww - 2, yy + 26),
                                (xx + ww - 8, yy + 31),
                                (xx + 3, yy + 30),
                                (xx, yy + 23),
                            ]
                            d.polygon(pp, fill=hi if rng.random() < 0.14 else stone)
                            d.line(pp[0:3], fill=hi, width=1)
                            xx += ww
                    for k in range(3):
                        x, y = rng.randrange(64), rng.randrange(64)
                        d.line((x, y, x + 2, y - 3, x + 6, y - 4), fill=shadow)
                if t == "wall":
                    # The player reads the vertical riser, broken top lip and heavy mortar at thumb scale.
                    im = im.point(lambda z: int(z * 0.73))
                    d = ImageDraw.Draw(im)
                    d.polygon(
                        [
                            (0, 2),
                            (4, 0),
                            (63, 0),
                            (63, 8),
                            (42, 11),
                            (28, 8),
                            (14, 11),
                            (0, 9),
                        ],
                        fill=stone,
                    )
                    d.line(
                        [(0, 8), (14, 10), (28, 7), (42, 10), (63, 7)], fill=hi, width=2
                    )
                    d.line(
                        [(0, 59), (13, 58), (29, 60), (50, 57), (63, 58)],
                        fill=shadow,
                        width=3,
                    )
                if b == 0:
                    for k in range(7):
                        x, y = rng.randrange(64), rng.choice(
                            [0, 31, 62]
                        ) + rng.randrange(-3, 4)
                        d.line((x, y, x + rng.randrange(2, 8), y - 1), fill="#758574")
                if b == 1:
                    for k in range(5):
                        x, y = rng.randrange(64), rng.randrange(64)
                        d.ellipse((x, y, x + 3, y + 2), fill="#907968")
                if b == 2 and col % 3 == 0:
                    d.line((6, 34, 11, 30, 17, 29), fill="#c0b59b", width=2)
                    d.ellipse((15, 26, 19, 29), fill="#b9ac92")
                if b == 3:
                    for k in range(7):
                        x, y = rng.randrange(64), rng.randrange(64)
                        d.line((x, y, x + 2, y - 3), fill="#bbc0ab")
                if b == 4 and col % 2 == 0:
                    d.line((34, 1, 29, 8, 32, 12, 24, 17), fill="#bb825c")
                if t in overlays:
                    im.paste(overlays[t], mask=overlays[t].getchannel("A"))
                atlas.paste(im, (col * 64, row * 64))
        texture(atlas, b + 12, 2).save(OUT / f"stone-{b}.webp", quality=84)


def papers():
    rng = random.Random(613)
    bg = Image.new("RGB", (540, 660), "#202a29")
    d = ImageDraw.Draw(bg)
    # These curves are the engraved compass printed on the reverse of every chart.
    cx, cy = 268, 269
    for radius in [51, 54, 94, 101, 142, 146, 209, 211, 247, 284]:
        d.ellipse(
            (cx - radius, cy - radius, cx + radius, cy + radius),
            outline="#2d3936",
            width=1,
        )
    for i in range(120):
        a = i * math.pi / 60
        l = 8 if i % 5 == 0 else 3
        d.line(
            (
                cx + math.cos(a) * 146,
                cy + math.sin(a) * 146,
                cx + math.cos(a) * (146 + l),
                cy + math.sin(a) * (146 + l),
            ),
            fill="#39433d",
        )
    for i in range(16):
        a = i * math.pi / 8
        rad = 122 if i % 4 == 0 else 85 if i % 2 == 0 else 50
        pts = [
            (cx, cy),
            (cx + math.cos(a - 0.37) * 25, cy + math.sin(a - 0.37) * 25),
            (cx + math.cos(a) * rad, cy + math.sin(a) * rad),
            (cx + math.cos(a + 0.37) * 25, cy + math.sin(a + 0.37) * 25),
        ]
        d.polygon(pts, fill="#303b35", outline="#3a4239")
        d.polygon([pts[0], pts[2], pts[3]], fill="#28322e")
    for x, y, sx, sy in [
        (11, 11, 1, 1),
        (529, 11, -1, 1),
        (11, 649, 1, -1),
        (529, 649, -1, -1),
    ]:
        for delta in [0, 4]:
            d.line(
                [
                    (x + sx * 29, y + sy * delta),
                    (x + sx * delta, y + sy * delta),
                    (x + sx * delta, y + sy * 33),
                ],
                fill="#59604e",
            )
        d.ellipse(
            (x + sx * 12 - 2, y + sy * 12 - 2, x + sx * 12 + 2, y + sy * 12 + 2),
            outline="#75755f",
        )
    for k in range(2, 34):
        x = k * 15
        d.line((x, 4, x, 7 + k % 3), fill="#515748")
    for i in range(380):
        x, y = rng.randrange(540), rng.randrange(660)
        d.line((x, y, x + rng.randrange(1, 4), y), fill="#3c443c")
    Image.blend(bg, texture(bg, 19, 1.8), 0.32).save(
        OUT / "blind-chart.webp", quality=82
    )
    paper = texture(Image.new("RGB", (256, 256), "#2d302a"), 37, 3)
    paper.save(OUT / "paper.webp", quality=82)
    panel = paper.convert("RGBA")
    d = ImageDraw.Draw(panel)
    d.rectangle((5, 5, 250, 250), outline="#877e60")
    d.rectangle((8, 8, 247, 247), outline="#545745")
    for x, y, sx, sy in [
        (6, 6, 1, 1),
        (249, 6, -1, 1),
        (6, 249, 1, -1),
        (249, 249, -1, -1),
    ]:
        d.line(
            [
                (x + sx * 25, y + sy * 4),
                (x + sx * 11, y + sy * 4),
                (x + sx * 4, y + sy * 11),
                (x + sx * 4, y + sy * 25),
            ],
            fill="#b4a57b",
        )
    panel.save(OUT / "binding.webp", quality=90)
    a = np.indices((512, 512))
    radius = np.hypot((a[1] - 255.5) / 256, (a[0] - 255.5) / 256)
    alpha = np.uint8(np.clip(1 - radius, 0, 1) ** 1.8 * 140)
    mask = Image.new("RGBA", (512, 512), (238, 175, 88))
    mask.putalpha(Image.fromarray(alpha))
    mask.save(OUT / "lantern.webp", lossless=True)


if __name__ == "__main__":
    draw_tiles()
    papers()
