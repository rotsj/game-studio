"""Orthographic relief with CanvasRiver's depth-dependent lateral scale.

The z-buffer resolves intersection of the waterline, rock cuts and vegetation.
The bake interpolates decoded sRGB pigment across each triangle.
"""

import numpy as np


def projection(points, w, h):
    x, y, z = points.T
    gy = h * (0.79 - z * 11 * (0.79 - 0.055) / 112)
    scale = w * (0.12 + gy / h * 0.07)
    return np.stack((w * 0.5 + x * scale, gy - y * scale * 0.72), axis=1)


def raster(scene, w, h, shift=(0, 0, 0)):
    canvas = np.zeros((h, w, 4), dtype=np.uint8)
    zbuffer = np.full((h, w), -np.inf, dtype=np.float32)
    for name, (verts, colors) in scene.items():
        vertices = verts + shift
        xy = projection(vertices.reshape(-1, 3), w, h).reshape(-1, 3, 2)
        lo = np.maximum(np.floor(xy.min(axis=1)).astype(int), [0, 0])
        hi = np.minimum(np.ceil(xy.max(axis=1)).astype(int), [w - 1, h - 1])
        for i in np.flatnonzero(np.all(hi >= lo, axis=1)):
            begin, end = lo[i], hi[i]
            a, b, c = xy[i]
            x1, y1 = b - a
            x2, y2 = c - a
            det = x1 * y2 - x2 * y1
            if abs(det) < 0.01:
                continue
            x = np.arange(begin[0], end[0] + 1)[None, :] + 0.5 - a[0]
            y = np.arange(begin[1], end[1] + 1)[:, None] + 0.5 - a[1]
            u = (x * y2 - x2 * y) / det
            v = (x1 * y - x * y1) / det
            # At equal projected water Y, taller relief is nearer to the camera.
            depth = vertices[i, :, 1] - 0.12 * vertices[i, :, 2]
            z = depth[0] + u * (depth[1] - depth[0]) + v * (depth[2] - depth[0])
            region = np.s_[begin[1] : end[1] + 1, begin[0] : end[0] + 1]
            old = zbuffer[region]
            mask = (u >= -1.0e-6) & (v >= -1.0e-6) & (u + v <= 1.000001) & (z >= old)
            if np.any(mask):
                old[mask] = z[mask]
                col = colors[i].astype(float)
                pixels = canvas[region]
                if np.all(col[0] == col[1:]):
                    pixels[mask, :3] = col[0]
                else:
                    pixels[mask, :3] = (
                        col[0]
                        + u[mask, None] * (col[1] - col[0])
                        + v[mask, None] * (col[2] - col[0])
                    )
                pixels[mask, 3] = 255
    return canvas


def save_png(file, array):
    import struct
    import zlib

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data))
        )

    h, w, _ = array.shape
    raw = np.pad(array.reshape(h, w * 4), ((0, 0), (1, 0))).tobytes()
    file.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">2I5B", w, h, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 6))
        + chunk(b"IEND", b"")
    )
