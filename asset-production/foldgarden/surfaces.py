"""Lacquered gallery landscapes, porcelain slip maps, plan stamps and release frames."""

from pathlib import Path
import math, random, json, tarfile, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = (
    Path(__file__).resolve().parents[2]
    / "game-portfolio/games/10-foldgarden/public/studio"
)
rng = np.random.default_rng(10810)
W, H = 2048, 1024
palettes = [
    ("b1cbc2", "ebddba", "e2aa73", "9aaf9f", "6e8f80"),
    ("b3d2c8", "dee3c3", "e5c084", "91b8ab", "73978f"),
    ("d3b8ad", "edcfba", "d99172", "b6a29c", "958982"),
    ("a5bccd", "d3dadd", "ddd0a3", "92abba", "708b99"),
    ("c5bca4", "e7d8b7", "dbad79", "aca991", "838e7b"),
    ("a8c5c6", "e1cfc0", "e6ae80", "9dafaa", "77958f"),
]


def color(s):
    return np.array(list(bytes.fromhex(s)), dtype=float)


for ch, (sky, paper, sun, far, near) in enumerate(palettes):
    r = random.Random(310 + ch)
    y = np.linspace(0, 1, H)[:, None, None]
    field = (color(sky) * (1 - y) + color(paper) * y).repeat(W, axis=1)
    img = Image.fromarray(np.uint8(field))
    d = ImageDraw.Draw(img, "RGBA")
    xc = round(W * 0.72)
    yc = 216
    rad = 96
    d.ellipse(
        (xc - rad, yc - rad, xc + rad, yc + rad), fill=(*color(sun).astype(int), 210)
    )
    # Fine slip lines cut into the sun and a cloud brush on the left horizon.
    for j in range(13):
        yj = yc + r.randrange(3, rad)
        dx = (rad**2 - (yj - yc) ** 2) ** 0.5
        d.line(
            (xc - dx, yj, xc + dx, yj),
            fill=(255, 241, 207, r.randrange(25, 75)),
            width=r.randrange(1, 4),
        )
    for j in range(42):
        x = r.randrange(W)
        yy = r.randrange(76, 460)
        d.line(
            (x, yy, x + r.randrange(18, 96), yy),
            fill=(252, 245, 219, r.randrange(18, 54)),
            width=r.choice([1, 1, 2]),
        )
    for layer, (floor, amp, shade) in enumerate(
        [(430, 62, far), (580, 76, near), (718, 42, near)]
    ):
        phase = r.random() * 6
        line = [
            (
                x,
                floor
                + amp
                * (
                    0.76 * math.sin(x / 255 + phase)
                    + 0.3 * math.sin(x / 130 + phase)
                    + 0.2 * math.cos(x / 78)
                ),
            )
            for x in range(-4, W + 8, 4)
        ]
        d.polygon(
            line + [(W, H), (0, H)],
            fill=(*color(shade).astype(int), [75, 52, 43][layer]),
        )
        for k in range(1, 5):
            d.line([(x, z + k * 9) for x, z in line], fill=(249, 239, 210, 29), width=1)
    # Raked sand curves at the gallery's edge; low contrast behind the board.
    for i in range(25):
        d.arc(
            (-1240 - i * 22, 570 - i * 11, 900 + i * 22, 1348 + i * 12),
            5,
            140,
            fill=(245, 235, 204, 62),
            width=2,
        )
    a = np.asarray(img).astype(float) + rng.normal(0, 1.9, (H, W, 1))
    Image.fromarray(np.uint8(a.clip(0, 255))).save(
        OUT / f"sky-{ch}.webp", quality=79, method=4
    )
N = 1024
noise = rng.normal(0, 1, (N, N))
yp, xp = np.mgrid[:N, :N]
grain = np.clip(
    250 + noise * 2.7 + 1.6 * np.sin(xp * 0.081 + np.sin(yp * 0.035)), 232, 255
)
grain[rng.random((N, N)) > 0.998] = 190
Image.fromarray(grain.astype("uint8"), "L").save(OUT / "slip.png", optimize=True)
height = np.asarray(
    Image.fromarray(grain.astype("uint8")).filter(ImageFilter.GaussianBlur(0.7)), float
)
ny, nx = np.gradient(height * 0.022)
normal = np.stack((-nx, -ny, np.ones_like(nx)), axis=-1)
normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
Image.fromarray(np.uint8(127.5 + 127.5 * normal)).save(
    OUT / "normal.png", optimize=True
)
rough = np.clip(210 + noise * 2, 195, 225).astype("uint8")
Image.fromarray(
    np.stack((np.full_like(rough, 255), rough, np.zeros_like(rough)), axis=-1)
).save(OUT / "rough.png", optimize=True)
icons = {
    "tree": '<path d="M9 21h7m-4-1 1-7m0 4 4-3m-4 0-5-3"/><path d="M2 10q0-3 3-3 1-3 4-2 2 0 3 3 4 0 3 3-3 2-6 0-5 2-7-1Zm10-5q0-3 3-3 2-2 4 1 3 0 3 3-3 2-5 0-3 2-5-1Zm3 8q1-3 4-2 3-1 4 2-2 3-5 1-2 2-3-1Z" fill="currentColor"/>',
    "seed": '<path d="M12 21C2 16 6 8 15 3c6 8 4 16-3 18Z" fill="currentColor"/><path d="m11 17 4-8" stroke="#fff0d4"/>',
    "home": '<path d="M3 13q1 7 9 7t9-7Z"/><ellipse cx="12" cy="12" rx="9" ry="3"/>',
    "inlet": '<path d="M4 20V11a8 8 0 0 1 16 0v9m-12-8h8m-3-3 3 3-3 3"/>',
    "landing": '<path d="M4 20V11a8 8 0 0 1 16 0v9m-12-8h8m-5-3-3 3 3 3"/>',
    "rune": '<path d="m12 2 7 9-7 11-7-11Zm0 4v11"/>',
    "gate": '<path d="M4 21V8l8-5 8 5v13M8 9v8m4-10v10m4-8v8"/>',
    "hinge": '<path d="m5 17 4-4m6-2 4-4"/><circle cx="7" cy="15" r="4"/><circle cx="17" cy="8" r="4"/>',
    "lift": '<path d="M3 19h8v-4h5v-4h5M8 13V3m-4 4 4-4 4 4"/>',
    "plain": '<path d="m3 13 9-6 9 6-9 5Zm0 4 9 5 9-5"/>',
    "arrow": '<path d="M12 21V4m-6 6 6-6 6 6"/>',
    "seal": '<circle cx="12" cy="12" r="9"/><path d="M8 15c0-6 3-8 9-8-1 6-4 8-9 8Zm-1 2 6-6"/>',
}
symbols = "".join(
    f'<symbol id="{k}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">{v}</g></symbol>'
    for k, v in icons.items()
)
(OUT / "marks.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg">' + symbols + "</svg>"
)
atlas = Image.new("RGBA", (64 * 5, 64 * 4))
r = random.Random(117)
for kind in range(4):
    for f in range(5):
        im = Image.new("RGBA", (128, 128))
        d = ImageDraw.Draw(im)
        p = f / 4
        if kind == 0:
            d.ellipse((34, 34, 94, 94), fill="#e98b45", outline="#fff2bf", width=7)
            d.arc((43, 42, 85, 87), 120, 260, fill="#ffdb83", width=6)
        elif kind == 1:
            for j in range(6):
                a = j * math.tau / 6
                radius = 14 + p * 33
                x = 64 + math.cos(a) * radius
                y = 64 + math.sin(a) * radius
                d.ellipse(
                    (x - 3, y - 3, x + 3, y + 3),
                    fill=(253, 215, 128, int(230 - 105 * p)),
                )
        else:
            rx = 15 + p * 36
            ry = rx * (0.52 if kind == 3 else 0.85)
            d.ellipse(
                (64 - rx, 64 - ry, 64 + rx, 64 + ry),
                outline=("#f7ebbb" if kind == 3 else "#a6ede1"),
                width=5,
            )
        atlas.paste(im.resize((64, 64), Image.Resampling.LANCZOS), (f * 64, kind * 64))
atlas.save(OUT / "glaze-fx.png")
if len(sys.argv) > 1:
    for family, weight in [("montagu-slab", 600), ("nunito", 600), ("nunito", 800)]:
        with tarfile.open(
            Path(sys.argv[1]) / f"fontsource-{family}-5.3.1.tgz"
        ) as archive:
            for origin, target in [
                (
                    f"files/{family}-latin-{weight}-normal.woff2",
                    f"{family}-{weight}.woff2",
                ),
                ("LICENSE", f"{family}-OFL.txt"),
            ]:
                (OUT / target).write_bytes(
                    archive.extractfile("package/" + origin).read()
                )
