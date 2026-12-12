"""Print the studio hardware, seasonal props and ink stamps on the shared pixel grid."""

from workshop import (
    OUT,
    svg,
    path,
    rect,
    circ,
    line,
    group,
    branch,
    jar,
    ellipse,
    raster,
    math,
)

ICONS = {
    "heat": "M12 2c1 6 7 8 6 14a6 6 0 0 1-12-1c0-4 3-6 4-9q0 4 2 6 3-4 0-10Z",
    "vent": "M3 7q4-3 9 0t9 0M3 12q4-3 9 0t9 0M3 17q4-3 9 0t9 0",
    "stoke": "M3 15 15 4l5 4-9 13Zm13-5 5 7m-13-3 3 3",
    "latch": "M2 19V11a10 9 0 0 1 20 0v8Zm4-3v-4a6 6 0 0 1 12 0v4Zm3 0q-1-3 3-7 0 3 2 4l1-1q2 4-2 4",
    "seal": "M12 2 15 6l5 1-1 5 2 4-5 2-4 4-3-4-6-2 2-5-1-4 5-1Zm0 6 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z",
    "exact": "m4 12 5 5L21 5",
    "near": "M2 10q5-6 10 0t10 0M2 16q5-6 10 0t10 0",
    "cracked": "m14 2-6 8 6 2-5 10",
    "synergy": "m3 16 6-7q4-4 7 0l5 5m-18-4 6 7q4 4 7 0l5-6",
    "pause": "M9 5v14m6-14v14",
    "play": "m7 4 12 8-12 8Z",
    "retry": "M3 11a9 9 0 1 1 3 8M3 4v7h7",
    "arrow": "M3 12h17m-6-6 6 6-6 6",
    "shelf": "M2 18h20M4 15V8h5v7Zm10 0V6h5v9Z",
    "ledger": "M3 4q5-2 9 1 5-3 9-1v15q-5-2-9 1-5-3-9-1Zm9 1v15",
    "brush": "m7 14 9-12 4 3-9 11Zm0 0q-4 0-4 7 8-1 8-5",
    "rain": "m8 3-4 8m12-8-4 8m9-1-4 8M9 15l-3 6",
    "sun": "M12 2v3m0 14v3M2 12h3m14 0h3m-17-7 2 2m10 10 2 2M5 19l2-2M17 7l2-2M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
    "leaf": "M4 19Q3 3 21 3q0 15-17 16Zm0 0L16 8",
    "diamond": "m12 2 8 10-8 10-8-10Z",
    "bowl": "M2 9h20q-2 10-10 10T2 9Zm5 12h10",
    "vase": "M9 3h6v4q0 2 3 5 3 6-4 9h-5q-7-4-3-10l3-4Z",
    "cup": "M4 5h13l-2 15H6Zm13 2q9-2 4 7l-5 2",
    "sound": "M2 9h4l5-5v16l-5-5H2Zm13-2q5 4 0 9m3-12q8 8 0 15",
    "music": "M7 17V6l12-3v11M7 16q-7-2-5 3t5-3Zm12-3q-7-1-5 4t5-4Z",
    "lock": "M5 11h14v10H5Zm3 0V8a4 4 0 0 1 8 0v3",
    "record": "M4 5h16v11H4Zm5 11-2 6 5-3 5 3-2-6",
    "door": "M4 21h16V8q-8-12-16 0Zm4-1V9q4-7 8 0v11",
}
if __name__ == "__main__":
    symbols = "".join(
        f'<symbol id="{name}" viewBox="0 0 24 24">{line(d,"currentColor",1.7)}</symbol>'
        for name, d in ICONS.items()
    )
    (OUT / "tools.svg").write_text(svg(24, 24, symbols))
    for n, color in enumerate(["#a36744", "#617a63", "#a78540", "#6f8995"]):
        items = [
            branch(24, 45, 0.54, color),
            branch(20, 46, 0.40, color),
            jar(22, 59, 0.42, 35, "#c09865"),
        ]
        if n == 0:
            for x, y in [(28, 7), (33, 15), (16, 19), (11, 24)]:
                items += [circ(x, y, 3, "#e4b7a0"), circ(x + 0.7, y, 1, "#a46b44")]
        elif n == 2:
            for x, y in [(15, 15), (23, 8), (31, 17)]:
                items += [
                    line(f"M22 44L{x} {y}", color, 1.1),
                    ellipse(x, y, 2, 6, "#ad824c"),
                ]
        elif n == 3:
            for x, y in [(24, 16), (32, 13), (15, 19), (12, 26)]:
                items.append(circ(x, y, 2.4, "#a04732"))
        (OUT / f"cuttings-{n}.svg").write_text(svg(48, 64, "".join(items)))
    cut = "M3 87V44A59 41 0 0 1 121 44V87Z"
    for name in ["closed", "open"]:
        parts = [path(cut, "#607369" if name == "closed" else "none", "#323c34", 2)]
        if name == "closed":
            parts += [
                path("M10 80V44a52 33 0 0 1 104 0v36Z", "#4a6056", "#a3ac94", 1.8),
                rect(22, 43, 78, 16, "#303f37", 2),
                rect(22, 41, 78, 8, "#b59f76", 2),
            ]
            for x in range(25, 101, 6):
                parts.append(line(f"M{x} 65v7", "#2f423b", 2.4))
        (OUT / f"door-{name}.svg").write_text(svg(124, 90, "".join(parts)))
    from PIL import Image

    atlas = Image.new("RGBA", (64 * 16, 24))
    for frame in range(16):
        shapes = []
        for k in range(17):
            t = (frame + k * 3) % 16 / 16
            x = (k * 43 % 61) + math.sin(t * math.pi) * 2
            y = 23 - t * (6 + k % 14)
            shapes.append(
                ellipse(
                    round(x, 1),
                    round(y, 1),
                    1.2 - t * 0.5,
                    0.9 - t * 0.45,
                    ["#ffc681", "#a58c77", "#f1a05c"][k % 3],
                )
            )
        atlas.paste(raster(svg(64, 24, "".join(shapes)), 64, 24), (frame * 64, 0))
    atlas.save(OUT / "cinders.webp", lossless=True)

    # One printed studio seal, including the illustrated celadon urn, for every installed icon size.
    from vessels import vessel

    form = vessel("urn", 1, "jade", "exact").split(">", 1)[1].rsplit("</svg>", 1)[0]
    icon = svg(
        512,
        512,
        "".join(
            [
                rect(0, 0, 512, 512, "#294c41"),
                circ(256, 256, 207, "#e3cf9d"),
                path("M82 372V244a174 161 0 0 1 348 0v128Z", "#b0774e", "#564934", 8),
                path("M106 353V246a150 134 0 0 1 300 0v107Z", "#684b3e", "#453c33", 6),
                path("M101 353h309l14 23H87Z", "#d4a976"),
                group([form], "translate(102 88) scale(2.40)"),
                rect(94, 370, 324, 9, "#35483d"),
                rect(150, 391, 212, 7, "#ad8052"),
            ]
        ),
    )
    (OUT.parent / "icon.svg").write_text(icon)
    for size, name in [(192, "icon-192"), (512, "icon-512"), (180, "apple-touch-icon")]:
        raster(icon, size, size).save(OUT.parent / f"{name}.png", optimize=True)
