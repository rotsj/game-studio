"""Orthographic sprite plates from the actual GLB. The scene camera and ground pivots
are identical to Babylon. Four figure poses share each socket and eight turn angles.
"""

from pathlib import Path
import math, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
out = ROOT / "public/atelier"
sys.path.insert(0, str(ROOT.parents[2] / "asset-production/tools"))
from glb import read_glb

models = read_glb(out / "cabinet.glb")
actors = ["courier", "patrol", "sentry", "listener", "lantern", "hunter"]
names = actors + ["crate", "gate", "key", "memory", "lever", "door", "door-open"]
camera = np.array([5, 14.42, 16.12])
camera /= np.linalg.norm(camera)
right = np.cross([0, 1, 0], camera)
right /= np.linalg.norm(right)
up = np.cross(camera, right)
sun = np.array([-0.45, 1, 0.5])
sun /= np.linalg.norm(sun)
size = 128
source = 256
scale = 77
ground = 94
rows = []
for name in names:
    verts, colors = models[name]
    poses = ["rest", "step", "alarm", "capture"] if name in actors else ["rest"]
    for pose in poses:
        row = Image.new("RGBA", (size * 8, size))
        for i in range(8):
            world = verts.copy()
            if pose == "step":
                foot = world[:, :, 1] < 0.26
                world[:, :, 2] += foot * np.sign(world[:, :, 0]) * 0.073
                world[:, :, 1] += foot * (world[:, :, 0] > 0) * 0.037
            if pose == "alarm":
                shoulder = world[:, :, 1] > 0.58
                world[:, :, 1] += shoulder * 0.046
                world[:, :, 2] += shoulder * 0.045
            if pose == "capture":
                h = world[:, :, 1].copy()
                world[:, :, 0] += h * 0.29
                world[:, :, 1] *= 0.91
            a = i * math.tau / 8
            x = world[:, :, 0].copy()
            z = world[:, :, 2].copy()
            world[:, :, 0] = x * math.cos(a) + z * math.sin(a)
            world[:, :, 2] = -x * math.sin(a) + z * math.cos(a)
            normal = np.cross(world[:, 1] - world[:, 0], world[:, 2] - world[:, 0])
            normal /= np.linalg.norm(normal, axis=1)[:, None]
            lighting = (
                0.57
                + 0.32 * np.maximum(0, normal[:, 1])
                + 0.34 * np.maximum(0, normal @ sun)
            )[:, None]
            rgb = np.uint8(np.clip(colors[:, 0] * lighting, 0, 255))
            xx = 2 * (64 + (world @ right) * scale)
            yy = 2 * (ground - (world @ up) * scale)
            xy = np.stack((xx, yy), axis=2)
            depth = world @ camera
            zbuffer = np.full((source, source), -np.inf)
            pixels = np.zeros((source, source, 4), dtype="uint8")
            for k, polygon in enumerate(xy):
                x0, y0 = np.maximum(0, np.floor(polygon.min(axis=0)).astype(int))
                x1, y1 = np.minimum(
                    source - 1, np.ceil(polygon.max(axis=0)).astype(int)
                )
                if x0 > x1 or y0 > y1:
                    continue
                a, b, c = polygon
                dx1, dy1 = b - a
                dx2, dy2 = c - a
                det = dx1 * dy2 - dx2 * dy1
                if abs(det) < 0.01:
                    continue
                x = np.arange(x0, x1 + 1)[None, :] + 0.5 - a[0]
                y = np.arange(y0, y1 + 1)[:, None] + 0.5 - a[1]
                u = (x * dy2 - y * dx2) / det
                v = (dx1 * y - dy1 * x) / det
                z = (
                    depth[k, 0]
                    + (depth[k, 1] - depth[k, 0]) * u
                    + (depth[k, 2] - depth[k, 0]) * v
                )
                region = np.s_[y0 : y1 + 1, x0 : x1 + 1]
                mask = (u >= 0) & (v >= 0) & (u + v <= 1) & (z >= zbuffer[region])
                zbuffer[region][mask] = z[mask]
                pixels[region][mask, :3] = rgb[k]
                pixels[region][mask, 3] = 255
            img = Image.fromarray(pixels)
            row.paste(img.resize((size, size), Image.Resampling.LANCZOS), (i * size, 0))
        rows.append(row)
atlas = Image.new("RGBA", (size * 8, len(rows) * size))
for i, row in enumerate(rows):
    atlas.paste(row, (0, i * size))
atlas.save(out / "porcelain.webp", lossless=True, method=5)
