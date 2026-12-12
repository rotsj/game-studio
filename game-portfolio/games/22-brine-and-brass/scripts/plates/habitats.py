"""Looping pressure-blue intaglio prints. Each of three planes has a 1536px period."""

import math, random
import numpy as np
from PIL import Image, ImageDraw
from specimens import OUT

W, H = 768, 1536


# All inks are mixtures of the five project pigments.
def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


dark = (7, 22, 34)
blue = (15, 39, 58)
white = (226, 238, 244)


def profile(y, r, plane, side):
    a = 2 * math.pi * y / H + side * 2.7
    tooth = math.sin(11 * a + 0.6 * math.sin(4 * a)) + math.cos(19 * a) * 0.35
    widths = [
        28 * math.tanh(math.sin(a * 4) * 4) + 10 * math.sin(6 * a),
        25 * math.sin(a * 5),
        19 * math.tanh(5 * math.sin(11 * a)),
        22 * math.sin(2 * a) ** 4,
        32 * math.sin(a * 2) ** 6,
        19 * math.sin(a * 6) + 12 * math.sin(a * 9),
    ]
    return [192, 96, 26][plane] + [1.4, 1, 0.6][plane] * (
        widths[r] + 15 * math.sin(a * 2.0) + 7 * tooth
    )


def illustration(r, plane):
    if plane == 0:
        yy, xx = np.mgrid[0:H, 0:W]
        ray = (
            np.clip(
                0.5 + 0.5 * np.cos(xx / 63 + np.sin(yy * np.pi * 2 / H) * 1.7), 0, 1
            )
            ** 4
        )
        field = 0.018 + 0.087 * np.exp(-(((xx - 420) / 260) ** 2)) + ray * 0.037
        noise = np.random.default_rng(r + 500).normal(0, 0.004, (H, W))
        a = np.array(blue) + (field + noise)[:, :, None] * (
            np.array(white) - np.array(blue)
        )
        im = Image.fromarray(np.uint8(a)).convert("RGBA")
    else:
        im = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(im)
    rng = random.Random(231 + r * 241 + plane * 31)
    rock = [mix(blue, white, 0.056), mix(blue, dark, 0.24), dark][plane]
    lighter = [0.105, 0.195, 0.112][plane]

    def coord(side, x, y):
        return (x if side == 0 else W - x, y)

    for side in range(2):
        pts = [coord(side, profile(y, r, plane, side), y) for y in range(-2, H + 4, 3)]
        d.polygon([coord(side, -1, -2)] + pts + [coord(side, -1, H + 2)], fill=rock)
        # Parallel striation curves intersect folded shelves. Hatching follows the surface.
        for k in range(85):
            depth = k * 2.8
            points = [
                coord(
                    side,
                    profile(y, r, plane, side)
                    - depth
                    + math.sin(y * 2 * math.pi / H * (3 + k % 8) + k)
                    * min(3, depth * 0.08),
                    y,
                )
                for y in range(-2, H + 3, 4)
            ]
            d.line(
                points,
                fill=mix(
                    rock,
                    white,
                    lighter
                    * (0.35 + 0.65 * abs(math.sin(k * 2.9)))
                    * math.exp(-k / 100),
                ),
                width=2 if k % 11 == 0 else 1,
            )
        for i in range(1350):
            y = rng.randrange(H)
            x = profile(y, r, plane, side) * rng.random()
            dx = rng.uniform(-12, 10)
            col = mix(rock, white, rng.uniform(0.012, lighter))
            for shift in (-H, 0, H):
                d.line(
                    [
                        coord(side, x, y + shift),
                        coord(side, x + dx, y + shift + rng.uniform(3, 16)),
                    ],
                    fill=col,
                    width=1,
                )
        for n in range(12 if plane else 5):
            y = (n * H / (12 if plane else 5) + rng.randrange(76)) % H
            foot = profile(y, r, plane, side) - 8
            length = rng.randrange(43, 110) if plane else rng.randrange(90, 180)
            feature_color = mix(rock, white, lighter * (0.88 if plane else 0.65))
            # Render border-crossing structures on both ends of the plate.
            for shift in [-H, 0, H]:

                def pt(x, v):
                    return coord(side, foot + x, y + shift + v)

                pr = random.Random(r * 10000 + plane * 200 + side * 100 + n)
                if r in [1, 3, 4]:
                    for stem in range(6 if r == 4 else 4):
                        x = stem * 8 + pr.uniform(-3, 4)
                        ht = length * pr.uniform(0.3, 1.15)
                        wd = pr.uniform(3, 8)
                        lean = ht * (0.13 if r != 4 else 0.06)
                        d.polygon(
                            [
                                pt(x, 6),
                                pt(x + lean - wd, -ht),
                                pt(x + lean + wd, -ht),
                                pt(x + wd * 2, 4),
                            ],
                            fill=rock,
                            outline=feature_color,
                        )
                        for j in range(4):
                            d.line(
                                [
                                    pt(x + wd * j / 2, 4),
                                    pt(x + lean - wd + j * wd / 2, -ht),
                                ],
                                fill=feature_color,
                                width=1,
                            )
                        cap = pt(x + lean, -ht)
                        d.ellipse(
                            (cap[0] - wd, cap[1] - 2.5, cap[0] + wd, cap[1] + 2.5),
                            fill=dark,
                            outline=feature_color,
                        )
                        if r == 1:
                            for j in range(6):
                                px, py = pt(x + lean + math.sin(j) * 4, -ht - j * 4 - 4)
                                d.ellipse(
                                    (px, py, px + 2, py + 2), outline=feature_color
                                )
                elif r == 2:
                    for j in range(8):
                        x = pr.uniform(-6, 35)
                        ht = pr.uniform(0.32, 0.95) * length
                        d.polygon(
                            [
                                pt(x, 0),
                                pt(x + ht * 0.29, -ht),
                                pt(x + ht * 0.38, -ht - 7),
                                pt(x + ht * 0.43, -ht),
                                pt(x + 11, 0),
                            ],
                            fill=rock,
                            outline=feature_color,
                        )
                        d.line(
                            [pt(x + 6, 0), pt(x + ht * 0.38, -ht - 7)],
                            fill=feature_color,
                        )
                else:
                    # Branching gorgonians alternate with kelp fronds.
                    def branch(x, z, ln, ang, g):
                        ex = x + math.cos(ang) * ln
                        ez = z + math.sin(ang) * ln
                        d.line(
                            [pt(x, z), pt(ex, ez)],
                            fill=feature_color,
                            width=max(1, g - 1),
                        )
                        if g > 0:
                            branch(
                                ex,
                                ez,
                                ln * pr.uniform(0.64, 0.83),
                                ang + pr.uniform(0.18, 0.62),
                                g - 1,
                            )
                            branch(
                                ex,
                                ez,
                                ln * pr.uniform(0.62, 0.85),
                                ang - pr.uniform(0.18, 0.72),
                                g - 1,
                            )

                    if n % 2 == 0 or r == 5:
                        branch(-4, 3, length * 0.36, -0.97, 5)
                    else:
                        for f in range(5):
                            strand = []
                            for j in range(22):
                                u = j / 21
                                x = (
                                    f * 2
                                    + u * (8 + f * 7)
                                    + math.sin(u * 7 + f) * 9 * u
                                )
                                strand.append((x, -u * length * (1 - f * 0.09)))
                            d.polygon(
                                [
                                    pt(x + math.sin(i * math.pi / 21) * 4, z)
                                    for i, (x, z) in enumerate(strand)
                                ]
                                + [
                                    pt(x - math.sin(i * math.pi / 21) * 3, z)
                                    for i, (x, z) in reversed(list(enumerate(strand)))
                                ],
                                fill=rock,
                                outline=feature_color,
                            )
    if plane == 0:
        for i in range(650):
            x = rng.randrange(W)
            y = rng.randrange(H)
            d.point((x, y), fill=mix(blue, white, rng.uniform(0.09, 0.35)))
    im.save(OUT / f"sea-{r}-{plane}.webp", quality=78, method=4)


if __name__ == "__main__":
    for r in range(6):
        for plane in range(3):
            illustration(r, plane)
