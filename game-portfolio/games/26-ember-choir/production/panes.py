"""Bake the hammered-glass fields once, with four cut orientations per voice."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw


def paint(out):
    grain = np.asarray(Image.open(out / "grain.webp").convert("L")).astype(float) - 127
    side = 128
    plate = Image.new("RGB", (side * 4, side * 4))
    y, x = np.mgrid[0:side, 0:side] / side
    for row, (bright, dim) in enumerate(
        [
            ((190, 118, 134), (105, 53, 75)),
            ((152, 173, 131), (69, 89, 75)),
            ((202, 161, 104), (111, 77, 60)),
            ((150, 177, 184), (70, 85, 103)),
        ]
    ):
        for col in range(4):
            xx = np.rot90(x, col)
            yy = np.rot90(y, col)
            fall = (
                0.19
                + 0.57 * (xx * 0.65 + yy * 0.35)
                - 0.20 * np.exp(-((xx - 0.24) ** 2 + (yy - 0.21) ** 2) / 0.07)
            )
            noise = (
                grain[row * side : (row + 1) * side, col * side : (col + 1) * side]
                * 0.18
            )
            arr = (
                np.array(bright) * (1 - fall[:, :, None])
                + np.array(dim) * fall[:, :, None]
                + noise[:, :, None]
            )
            im = Image.fromarray(np.clip(arr, 0, 255).astype("uint8"))
            cast = ImageDraw.Draw(im, "RGBA")
            cast.polygon([(0, 5), (34, 0), (0, 36)], fill=(244, 220, 184, 20))
            cast.line([(0, 37), (17, 18), (35, 0)], fill=(49, 39, 49, 82), width=2)
            cast.line([(0, 35), (16, 17), (34, 0)], fill=(234, 218, 190, 85), width=1)
            cast.line(
                [(97, 127), (111, 111), (126, 96)], fill=(65, 46, 51, 45), width=2
            )
            cast.rectangle((0, 0, 127, 127), outline=(241, 219, 188, 65), width=2)
            plate.paste(im.rotate(col * 90), (col * side, row * side))
    plate.save(out / "panes.webp", quality=90, method=6)


if __name__ == "__main__":
    paint(Path(__file__).resolve().parents[1] / "public/glass")
