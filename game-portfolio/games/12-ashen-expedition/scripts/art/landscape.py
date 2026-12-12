"""An original architectural etching. All skyline, observer and masonry are authored here."""

from common import *


def landscape():
    rng = random.Random(12025)
    defs = '<defs><linearGradient id="sky" x2=".14" y2="1"><stop stop-color="#293b3b"/><stop offset=".64" stop-color="#979075"/><stop offset="1" stop-color="#c5a376"/></linearGradient><radialGradient id="halo"><stop stop-color="#ffda87"/><stop offset=".15" stop-color="#d3964d" stop-opacity=".85"/><stop offset="1" stop-color="#d3964d" stop-opacity="0"/></radialGradient></defs>'
    art = [defs, '<rect width="800" height="510" fill="url(#sky)"/>']
    # Waning sun and fine engraved atmospheric striations.
    art += [
        circle(492, 152, 60, "#beb392"),
        circle(492, 152, 66, "none", "#a9a58b", 0.8),
    ]
    for i in range(330):
        x = rng.randrange(800)
        y = rng.randrange(315)
        art.append(
            path(
                f"M{x} {y}q15 -1 {rng.randrange(5,70)} -1",
                stroke="#c8c0a3",
                width=0.7,
                extra='opacity=".24"',
            )
        )
    for depth in range(3):
        y = 248 + depth * 27
        pts = " ".join(
            f"{x},{int(y-12*math.sin(x/64)-13*math.cos(x/53)-rng.randrange(18))}"
            for x in range(-10, 820, 12)
        )
        art.append(
            path(
                "M" + pts + " L820 510 H0Z",
                ["#79867a", "#626e62", "#414f49"][depth],
                "none",
            )
        )
    # Broken abbey skyline and its distant, ribbed rose window.
    for x, base, h, w in [
        (250, 279, 116, 40),
        (299, 270, 156, 58),
        (357, 271, 102, 40),
        (396, 272, 153, 67),
        (458, 270, 92, 34),
        (191, 284, 78, 40),
        (525, 293, 64, 28),
    ]:
        top = base - h
        art.append(
            path(
                f"M{x} {base}v-{h}l4 -8v-9l3 5v8l{w*.36} -19 3 -22 3 21 {w*.39} 20v-12l3 -4 2 22v{h}Z",
                "#575f54",
                "#4b564f",
                1,
            )
        )
        for i in range(3):
            wx = x + 6 + i * (w - 8) / 3
            art.append(
                path(f"M{wx} {top+53}v-25q0 -8 3 -11q4 4 4 11v25Z", "#999b80", "none")
            )
        for i in range(10):
            art.append(
                path(
                    f"M{x+rng.randrange(w)} {top+22+rng.randrange(h-22)}h{rng.randrange(3,12)}",
                    stroke="#8d907b",
                    width=0.8,
                )
            )
    for cx, cy, r in [(330, 160, 17), (426, 157, 12), (265, 195, 9)]:
        art.append(circle(cx, cy, r, "#909581", "#474f48", 2))
        for k in range(8):
            art.append(
                group(
                    path(f"M0 0Q-5 -3 0 {-r+2}Q5 -3 0 0Z", "#686f61", "#50594d", 1.2),
                    f"translate({cx} {cy}) rotate({k*45})",
                )
            )
        art.append(circle(cx, cy, r * 0.22, "#acaa85", "#575d51", 1.4))
    # Monumental pointed arch built from irregular carved voussoirs.
    arch = "M75 515V245Q77 119 365 -31Q525 54 644 181Q700 238 700 322V515"
    art += [
        path(arch, stroke="#1c2727", width=93),
        path(arch, stroke="#625e4f", width=78),
        path(arch, stroke="#282f2b", width=65),
        path(arch, stroke="#57594c", width=52),
        path(arch, stroke="#343c35", width=41),
        path(arch, stroke="#55584b", width=32),
    ]
    for side in [0, 1]:
        a = []
        for i in range(8):
            x = 41 + i * 9
            a.append(
                path(
                    f"M{x} 510V265q0 -107 {152-i*3} -207",
                    stroke=["#242d29", "#78735d", "#333b33"][i % 3],
                    width=2.2,
                )
            )
        for i in range(16):
            y = 234 + i * 18
            a.append(path(f"M37 {y}l73 {-3-i%4}", stroke="#1f2825", width=2.4))
        for x, y, ang in [
            (91, 174, 31),
            (117, 139, 41),
            (145, 107, 49),
            (177, 79, 56),
            (211, 51, 60),
            (246, 28, 66),
            (282, 8, 66),
        ]:
            a.append(
                group(
                    path("M-34 0L34 0M-32 3L34 3", stroke="#222b27", width=2),
                    f"translate({x} {y}) rotate({ang})",
                )
            )
        art.append(group("".join(a), "translate(765 8) scale(-1 1)" if side else ""))
    for j in range(2):
        ink = ["#3c463d", "#252e29"][j]
        for i in range(45):
            x = (
                rng.choice([rng.randrange(-25, 171), rng.randrange(649, 830)])
                if j
                else rng.randrange(-8, 821)
            )
            y = 327 + j * 67 + rng.randrange(30)
            h = rng.randrange(23, 105) if j == 0 else rng.randrange(100, 270)
            p = [(x, y - h)]
            for k in range(1, 13):
                p.extend(
                    [
                        (x - h * 0.115 * k / 12, y - h + int(h * k / 12)),
                        (x - h * 0.047 * k / 12, y - h + int(h * k / 12) - 4),
                    ]
                )
            p.extend([(2 * x - a, b) for a, b in reversed(p[1:])])
            art.append(
                path("M" + " ".join(f"{a:.1f},{b}" for a, b in p) + "Z", ink, "none")
            )
    art += [
        path(
            "M0 348Q115 322 215 344L316 320Q431 305 499 315Q599 333 800 295V510H0Z",
            "#333c32",
            "none",
        ),
        path(
            "M450 310C397 333 489 333 406 359S288 393 364 417Q420 441 287 510H604Q591 459 465 423Q409 402 453 373T470 338Q433 323 450 310Z",
            "#929078",
            "#545e4f",
            1,
        ),
    ]
    for i in range(320):
        x = rng.randrange(800)
        y = rng.randrange(354, 510)
        art.append(
            path(
                f"M{x} {y}l{rng.randrange(3,21)} {-rng.randrange(1,5)}",
                stroke="#a2a082",
                width=0.9,
                extra='opacity=".33"',
            )
        )
    # Foreground pilgrim and the only warm light in the valley.
    art += [
        path(
            "M0 416Q116 401 212 433T403 456Q530 458 607 411T800 390V510H0Z",
            "#212c27",
            "none",
        ),
        circle(328, 421, 48, "url(#halo)"),
        path(
            "M266 480l7 -41 5 -40q-3 -18 13 -24q15 0 17 20l-4 7 11 22 13 -8 3 6 -17 12 -12 -6 8 44 -15 -3 -9 -6 -11 15Z",
            "#6e5340",
            "#171f1d",
            3,
        ),
        path("M279 398q1 -16 13 -20l12 11 -15 3 -6 11Z", "#927154"),
        path("M287 403q-7 22 -12 54l14 -9m8 -43 6 46", stroke="#ac8d61", width=1.6),
        path("M269 418l-7 65", stroke="#b79f70", width=2.6),
        path("M323 422l4 -8 5 8v9l-5 3 -4 -3Z", "#fbd08a", "#523d29", 1.8),
    ]
    for i in range(110):
        x = rng.choice([rng.randrange(215), rng.randrange(560, 810)])
        y = 450 + rng.randrange(65)
        art.append(
            path(f"M{x} {y}q-2 -18 -9 -25m9 25 4 -19", stroke="#131e1a", width=2)
        )
    texture(render(svg("".join(art), 800, 510), None), 121, 2.4).save(
        OUT / "frontispiece.webp", quality=90
    )


if __name__ == "__main__":
    landscape()
