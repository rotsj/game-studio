"""Build the six original linocut tourism plates, ticket stamps and clock leaves."""

from pathlib import Path
import random, sys, subprocess


ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT.parents[2] / "asset-production/tools"))
from art import svg, path, rect, circ, group

OUT = ROOT / "public/plates"
PAPER, INK, BLUE, RED = "#fafaf7", "#121212", "#0066cc", "#ee352e"
FAMILIES = ["crossing", "order", "bridge", "depot", "branch", "turns"]


def line(d, c, w=2):
    return path(d, "none", c, w)


def flower(x, y, s, petals):
    p = [
        path("M-2 3 Q-9 39 -13 81 L-10 81 Q-5 40 2 3", INK),
        path("M-8 48Q-31 45 -32 26 Q-17 24 -8 48M-6 37Q4 13 21 17Q17 32 -6 37", INK),
    ]
    for k in range(petals):
        p.append(
            path(
                "M-2 0Q-13 -8 -9 -19 Q-5 -26 1 -25 Q9 -18 3 -4Z",
                PAPER,
                INK,
                1.8,
                f'transform="rotate({360 * k / petals})"',
            )
        )
    p += [circ(0, 0, 6, INK), circ(-1, -1, 2, PAPER)]
    return group(p, f"translate({x} {y}) scale({s})")


def poplar(x, y, h):
    return group(
        [
            path(
                "M0 0Q-14 -8 -7 -22Q-12 -30 -4 -43L0 -67Q4 -37 8 -31Q15 -13 5 -4L3 0Z",
                INK,
            ),
            line("M-2 -18L1 -40", PAPER, 1),
        ],
        f"translate({x} {y}) scale({h / 67})",
    )


def train():
    # Perspective follows the two rails from the far viaduct to the rounded leading cab.
    a = [
        path(
            "M64 330L290 258Q302 254 313 257L331 264Q347 271 357 300L370 339Q375 365 349 378L321 388Q307 393 284 388L67 346Q60 344 64 330Z",
            INK,
        ),
        path("M70 331L292 261Q303 259 312 262L327 268L121 335Z", PAPER),
        path("M72 334L289 272Q305 267 312 274L319 284L112 340Z", BLUE),
        path("M75 338L302 292L308 297L81 341Z", PAPER),
        path("M93 342L313 314L318 337L111 346Z", PAPER),
        path("M316 276Q326 268 337 284L348 302L326 313Z", PAPER),
        path("M340 282Q344 286 355 304L350 304Z", PAPER),
        path("M321 319L355 310L360 318L325 331Z", BLUE),
        path("M325 340L364 327L366 338Q368 356 351 364L331 371Z", PAPER),
        path("M331 375L359 363L356 367L333 379Z", PAPER),
        circ(347, 342, 5, INK),
        circ(347, 342, 2, PAPER),
        path("M134 348L306 356L308 361L115 347Z", PAPER),
    ]
    for k in range(13):
        t = k / 13
        x = 91 + 212 * t**1.5
        y = 333 - (x - 91) * 0.245
        a.append(
            path(
                f"M{x:.1f} {y:.1f}l{3 + t * 9:.1f} {-1 - 2 * t:.1f}l{2 + 3 * t:.1f} {4 + 3 * t:.1f}l{-5 - 8 * t:.1f} {1 + 2 * t:.1f}Z",
                INK,
            )
        )
        a.append(
            line(
                f"M{x:.1f} {344 - ((x - 91) / 212) * 8:.1f}l2 {-4 - t * 7:.1f}", INK, 1
            )
        )
    return "".join(a)


def panorama(f):
    rng = random.Random(808 + f)
    # 360 × 480 original print coordinates.
    colour = [BLUE, RED, BLUE, RED, BLUE, RED][f]
    a = [rect(0, 0, 360, 480, PAPER), rect(0, 0, 360, 334, colour)]
    sunx = [241, 86, 254, 210, 82, 291][f]
    suny = [143, 166, 155, 164, 145, 198][f]
    a.append(circ(sunx, suny, 55, PAPER))
    for k in range(11):
        x = rng.randint(-70, 338)
        y = 69 + k * 10 + rng.randrange(6)
        a.append(
            path(f"M{x} {y}q29 -1 49 -5q8 -6 26 -5q-12 3 -9 5q-12 4 -66 7Z", PAPER)
        )
    # Distant folded hill silhouettes and cut contours.
    a.append(
        path(
            f"M-15 246Q38 234 100 {205 + 3 * f}T216 208Q248 208 310 178Q345 166 380 181V320H-15Z",
            PAPER,
        )
    )
    for k in range(17):
        x = rng.randrange(-20, 350)
        y = 224 + rng.randint(0, 24)
        a.append(line(f"M{x} {y}q20 -2 45 -13", colour, 1.2))
    a.append(
        path("M-10 290Q57 247 132 261Q226 260 289 227Q334 206 379 216V354H-10Z", INK)
    )
    for k in range(29):
        x = rng.randrange(-28, 350)
        y = 272 + rng.randrange(19)
        a.append(line(f"M{x} {y}q19 -3 39 -10", PAPER, 1.3))
    if f in (0, 1, 5):
        # Raked roofs, tall platform clock and village chimneys.
        for k in range(8):
            x = 110 + k * 17
            y = 252 - abs(k - 3) * 2
            a.extend(
                [
                    rect(x, y - 13, 17, 16, PAPER),
                    path(f"M{x - 3} {y - 13}l11 -11 13 11Z", INK),
                    rect(x + 6, y - 8, 3, 5, INK),
                ]
            )
        a += [
            rect(159, 207, 10, 37, INK),
            path("M155 208L164 184L173 208Z", INK),
            circ(164, 215, 3, PAPER),
        ]
    if f in (2, 4):
        for k in range(9):
            a.append(poplar(36 + k * 24, 260 - (k % 3) * 4, rng.randrange(30, 59)))
    if f == 3:
        for x in [54, 72, 90, 108]:
            a.extend(
                [
                    rect(x, 225, 18, 39, PAPER),
                    path(f"M{x} 225l9 -9 10 9Z", INK),
                    line(f"M{x + 5} 232v23", INK, 1),
                ]
            )
        a.extend(
            [
                rect(116, 206, 17, 52, INK),
                path("M111 206L126 193L140 206Z", INK),
                rect(120, 211, 3, 7, PAPER),
            ]
        )
    # Viaduct with separate arch soffits; tracks sweep from the far bank.
    a.append(path("M-8 291Q115 288 369 239L370 273Q115 312 -8 312Z", colour))
    for k in range(11):
        x = k * 37 - 8
        y = 295 - (k / 10) ** 1.55 * 42
        a += [
            path(f"M{x} {y}h38v44h-7v-23q-12 -24 -23 0v25h-8Z", INK),
            line(f"M{x + 6} {y + 24}q13 -26 27 -6", PAPER, 1.3),
        ]
    for k in range(14):
        x = k * 29
        y = 290 - (k / 13) ** 1.6 * 54
        a.append(line(f"M{x} {y}v-5", INK, 2))
    a.append(line("M-8 285Q112 283 368 233", INK, 2))
    a.append(path("M0 315Q128 304 213 280Q95 316 96 330Q109 357 380 389V480H0Z", PAPER))
    a.append(path("M-8 346Q118 345 370 444V480H-8Z", colour))
    a.append(path("M67 333Q62 349 377 405L376 420Q70 355 63 342Z", INK))
    a.append(path("M66 340Q72 355 365 445L365 451Q70 358 63 342Z", INK))
    for k in range(17):
        t = (k / 16) ** 1.8
        x = 67 + t * 318
        y = 345 + t * 64
        a.append(line(f"M{x} {y}l{-2 - 12 * t} {2 + 24 * t}", INK, 1 + 4 * t))
    a.append(train().replace(BLUE, colour))
    # Foreground crops, garden heads, pennant bunting, navigation lights.
    if f in (0, 4):
        for x, y, s in [
            (-3, 356, 1.3),
            (30, 385, 0.94),
            (54, 371, 0.83),
            (7, 416, 1.1),
            (79, 405, 0.69),
            (103, 432, 0.68),
            (281, 465, 0.55),
        ]:
            a.append(flower(x, y, s, 7 if f == 0 else 5))
    elif f == 1:
        for x, h in [(13, 240), (105, 277)]:
            a.append(line(f"M{x} {h}v115", INK, 4))
        a.append(line("M13 241Q61 286 105 277", INK, 2))
        for k in range(8):
            x = 16 + 11 * k
            y = 245 + 35 * (1 - (1 - k / 8) ** 2)
            a.append(path(f"M{x} {y}l9 5 -5 12Z", PAPER, INK, 1))
    elif f in (2, 5):
        a.extend(
            [
                rect(18, 198, 6, 182, INK),
                path("M8 195q13 -7 27 0v48H8Z", INK),
                circ(21, 207, 7, PAPER),
                circ(21, 229, 7, colour),
                line("M28 255v102m-9 -79h9m-9 14h9m-9 14h9m-9 14h9", INK, 2),
            ]
        )
    else:
        for k in range(13):
            x = k * 7 - 11
            y = 371 + rng.randrange(-18, 15)
            a.append(line(f"M{x} 453Q{x + 4} 402 {x + 9} {y}", INK, 2))
            for j in range(6):
                a.append(
                    path(
                        f"M{x + 8} {y + j * 3}q-7 -4 -7 -8q7 1 8 6q4 -9 8 -10q-1 7 -8 12Z",
                        INK,
                    )
                )
    for k in range(600):
        x = rng.randint(0, 360)
        y = rng.randrange(480)
        a.append(rect(x, y, rng.choice([0.35, 0.55, 0.8]), 0.55, PAPER))
    return svg(720, 960, "".join(a), "360 480")


def raster(markup, name, size):
    args = [
        "node",
        "-e",
        """const s=require('sharp');let a=[];process.stdin.on('data',x=>a.push(x));process.stdin.on('end',async()=>{await s(Buffer.concat(a)).resize(...JSON.parse(process.argv[2])).webp({quality:89}).toFile(process.argv[1])})""",
        str(OUT / name),
        str(list(size)),
    ]
    subprocess.run(args, input=markup.encode(), cwd=ROOT, check=True)


def stamps():
    for i, f in enumerate(FAMILIES):
        motif = [
            flower(0, 0, 0.44, 7),
            path("M-8 11v-25l20 5 -20 6", INK),
            path(
                "M-16 8v-11l7 -6L0 -2l8 -7 8 6v11h-5v-7l-4 -4 -5 5v6h-5v-6l-5 -4 -4 4v6Z",
                INK,
            ),
            path("M0 13Q-20 7 -15 -9Q0 -10 1 6Q3 -15 17 -14Q21 2 0 13Z", INK),
            path("M-13 14Q2 9 0 -12L-4 -8 -1 -19 8 -13 2 -12Q8 12 -13 14Z", INK),
            path("M-16 6a16 16 0 0 1 32 0ZM-17 10h34v3h-34Z", INK),
        ][i]
        ticks = "".join(
            line("M0 -26v3", INK, 1.6).replace("/>", f' transform="rotate({a})"/>')
            for a in range(0, 360, 12)
        )
        stamp = svg(
            128,
            128,
            group(
                [
                    circ(0, 0, 30, PAPER, INK, 2),
                    circ(0, 0, 21, PAPER, INK, 1),
                    ticks,
                    motif,
                ],
                "translate(32 32)",
            ),
            "64 64",
        )
        (OUT / (f + "-stamp.svg")).write_text(stamp)


def flaps():
    digits = [
        "M7 0H14Q19 0 19 5V16Q19 21 14 21H6Q2 21 2 16V5Q2 0 7 0Z",
        "M4 5L11 0V21M4 21H18",
        "M2 5Q3 0 8 0H14Q19 0 19 5Q19 9 13 12L3 18 2 21H19",
        "M2 2Q6 0 13 0Q20 0 18 6Q17 10 10 10Q20 10 19 16Q17 24 2 20",
        "M15 21V0L2 14V15H20",
        "M18 0H4L3 10Q20 5 19 15Q18 24 2 20",
        "M17 0Q1 -1 2 15Q2 21 10 21Q20 22 18 14Q17 7 7 10L2 13",
        "M2 0H19L8 21",
        "M11 10Q0 9 3 3Q6 -2 14 0Q25 4 13 10Q21 13 18 19Q14 24 5 20Q-2 16 8 11Z",
        "M4 21Q20 22 18 6Q17 0 11 0Q1 -1 2 7Q3 15 13 11L18 9",
    ]
    frames = []
    for digit, outline in enumerate(digits):
        for frame in range(4):
            x = digit % 5 * 50
            y = (digit // 5 * 4 + frame) * 32
            frames += [
                rect(x, y, 48, 31, PAPER, 2),
                group(
                    [
                        path(
                            outline,
                            "none",
                            INK,
                            3.1,
                            'stroke-linejoin="round" stroke-linecap="round"',
                        )
                    ],
                    f"translate({x + 13} {y + 5})",
                ),
                rect(x, y + 13 + frame, 48, 1.5, INK),
            ]
    markup = svg(256, 256, "".join(frames))
    subprocess.run(
        [
            "node",
            "-e",
            """const s=require('sharp');let a=[];process.stdin.on('data',x=>a.push(x));process.stdin.on('end',()=>s(Buffer.concat(a)).png().toFile(process.argv[1]))""",
            str(OUT / "flip.png"),
        ],
        input=markup.encode(),
        cwd=ROOT,
        check=True,
    )


def timetable_strips():
    # Print the selection index at display scale without decoding six master plates.
    from PIL import Image

    sheet = Image.new("RGB", (384, 96 * len(FAMILIES)))
    for row, family in enumerate(FAMILIES):
        with Image.open(OUT / (family + ".webp")) as plate:
            cut = plate.crop((0, 520, 720, 700)).resize(
                (384, 96), Image.Resampling.LANCZOS
            )
            sheet.paste(cut, (0, row * 96))
    sheet.save(OUT / "timetables.webp", quality=87, method=5)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for i, f in enumerate(FAMILIES):
        raster(panorama(i), f + ".webp", (720, 960))
    stamps()
    flaps()
    timetable_strips()
