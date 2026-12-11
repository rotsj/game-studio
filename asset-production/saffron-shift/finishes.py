"""Service rail at dusk, four-frame steam/wipe/plate strips and launcher artwork."""

from paint import *


def drying_rail():
    rng = random.Random(421)
    c = [rect(0, 0, 800, 140, paint("tile"))]
    for y in range(0, 140, 20):
        c.append(line(f"M0 {y}h800", "#29453f", 1))
        for x in range(y % 40, 800, 43):
            c.append(line(f"M{x} {y}v20", "#28483f", 1))
    # The lane remains calm behind the paper; dusk appears beyond the end of the order rail.
    for x in [375, 504, 633]:
        c += [
            rect(x, 1, 122, 120, paint("shade"), 4),
            rect(x + 4, 5, 114, 111, paint("sky"), 2),
        ]
        for b in range(0, 109, 9):
            h = rng.randint(8, 36)
            c.extend(
                [
                    rect(x + 5 + b, 111 - h, 11, h, "#374c4b"),
                    rect(x + 7 + b, 113 - h, 1.7, 3, "#d6ac72"),
                ]
            )
        c += [line(f"M{x + 5} 74h112 M{x + 60} 5v110", "#855c45", 3)]
    c.extend(
        [path("M0 119H800V140H0Z", paint("shade")), line("M0 120h800", "#ddaf73", 2)]
    )
    for x, l in [(300, 43), (326, 32), (766, 59)]:
        c.append(line(f"M{x} 7v{l}", "#c3a579", 1.7))
        for j in range(6):
            c.append(leaf(x, l + j * 6, 130 if j % 2 else 65, 0.34))
    c.append(rect(0, 0, 800, 140, "#1a2822", extra='opacity=".34"'))
    return "".join(c)


def strip():
    sheet = Image.new("RGBA", (512, 384))
    for i in range(4):
        for j in range(3):
            if j == 0:
                a = (i - 1.5) * 2
                art = line(
                    f"M53 {87 - i * 4}c14 -19 -16 -24 {a} -41 M73 {93 - i * 3}c-10 -13 9 -24 0 -36",
                    "#f5e2be",
                    3,
                )
            elif j == 1:
                art = group(
                    [
                        el(0, 10, 30, 5, "#f5d897"),
                        line("M-23 10q23 9 46 0 M-17 6q17 5 34 0", "#dfbd82", 2),
                        line("M-18 0l-5 -5 M0 -3v-7 M18 0l4 -6", "#ffebbd", 2),
                    ],
                    f"translate(64 {75 - i * 9})",
                )
            else:
                art = group(
                    [
                        path("M-23 3l19 -19 28 12 -17 19Z", "#e0ca93", "#8e7955", 2),
                        line("M-12 -4l27 10 M-8 -9l26 10", "#9f5e48", 2),
                        line("M-23 11l-8 2 M-16 17l-9 3", "#e5d6ab", 2),
                    ],
                    f"translate({15 + i * 30} {85 - i * 6})",
                )
            frame = raster(art, (128, 128), (128, 128))
            sheet.paste(frame, (i * 128, j * 128))
    sheet.save(OUT / "motions.webp", quality=92, method=6)


def icons():
    artwork = (
        rect(0, 0, 200, 200, paint("tile"))
        + circ(100, 100, 74, paint("dark"), "#d5a270", 2.5)
        + circ(100, 100, 67, "none", "#879780", 1)
        + food(5)
        + leaf(137, 139, -20, 0.5)
    )
    image = raster(artwork, (200, 200), (512, 512))
    for s, n in [(192, "icon-192"), (512, "icon-512"), (180, "apple-touch-icon")]:
        icon = (
            image.resize((s, s), Image.Resampling.LANCZOS)
            .convert("RGB")
            .quantize(colors=192)
        )
        icon.save(OUT.parent / (n + ".png"), optimize=True)
    (OUT.parent / "icon.svg").write_text(svg(200, 200, DEFS + artwork))


if __name__ == "__main__":
    raster(drying_rail(), (800, 140), (960, 168)).save(
        OUT / "order-rail.webp", quality=83, method=6
    )
    strip()
    icons()
