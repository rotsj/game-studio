"""Bake the stone margin and transmitted nave into one opaque backdrop."""

from pathlib import Path
import numpy as np
from PIL import Image


def paint(out):
    img = Image.open(out / "nave.webp").convert("RGB")
    source = np.asarray(img).astype(float)
    x = np.linspace(0, 1, img.width)
    stops = [0, 0.30, 0.65, 1.0]
    colors = np.array([[22, 18, 26], [33, 25, 34], [27, 23, 31], [20, 17, 24]])
    shadow = np.stack([np.interp(x, stops, colors[:, c]) for c in range(3)], axis=-1)
    opacity = np.interp(x, stops, [0.92, 0.855, 0.84, 0.92])[:, None]
    pixels = source * (1 - opacity) + shadow * opacity
    Image.fromarray(pixels.astype("uint8")).save(
        out / "stone-nave.webp", quality=85, method=6
    )


if __name__ == "__main__":
    paint(Path(__file__).resolve().parents[1] / "public/glass")
