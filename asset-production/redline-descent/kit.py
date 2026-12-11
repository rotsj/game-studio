"""Equipment stamps, shelf castings, fluids and in-flight signs."""

from figures import *

WEAPONS = "burst arc pierce scatter siphon coil flare rail shred nova hook pulse".split()
MODULES = "reserve magnet stabilizer interest overclock plating saver fracture anchor vault shock scavenge echo tension cascade focus afterburn repair lucky coolant lure ledger recycler spike".split()
# Each stencil describes the actual module. These are also the tiny HUD signs.
STAMPS = [
    "M6 5h4v14H6zM14 5h4v14h-4z",
    "M5 5v8a7 7 0 0 0 14 0V5h-4v8a3 3 0 0 1-6 0V5z",
    "M3 7l9 4 9-4v4l-9 5-9-5z",
    "M4 17h4v3H4zm6-5h4v8h-4zm6-7h4v15h-4z",
    "M3 6l7 6-7 6h5l7-6-7-6zm9 0l7 6-7 6h5l6-6-6-6z",
    "M4 5l8-2 8 2-1 9-7 7-7-7z",
    "M4 4h16v16H4zm4 2v5h9V6zm0 9v3h8v-3z",
    "M4 3l9 2-4 7 3 2-7 7zm12 2l5 2-3 13-6 1 4-9-3-1z",
    "M10 7h4v8h4l-6 6-6-6h4zM8 5a4 4 0 1 1 8 0 4 4 0 1 1-8 0z",
    "M3 5h18v15H3zm3 3v9h12V8zm3 2h6v5H9z",
    "M13 2l-9 13h7l-2 8 12-15h-8z",
    "M3 5l7 2 4 7-5-3-4 5-3-2 5-6zM20 5l2 5-5 8-4 1 5-9z",
    "M3 9h4v6H3zm6-3h3v12H9zm5-2h3v16h-3zm5-2h2v20h-2z",
    "M3 4h18v3H3zm0 13h18v3H3zm2-8l13 3-13 3v-2l6-1-6-1z",
    "M3 6l5-3 6 3-6 4zm5 6l5-3 6 3-6 4zm6 6l4-3 5 3-5 4z",
    "M3 4h7v3H6v4H3zm11 0h7v7h-3V7h-4zM8 12l4-4 4 4-4 4zM3 14h3v4h4v3H3zm15 0h3v7h-7v-3h4z",
    "M13 2l2 7 4-3 1 8-7 8-8-4 1-8 3 3z",
    "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
    "M12 10C2-2-1 14 9 13c-9 7 2 14 4 3 5 11 15-1 5-4 11-2 1-13-6-2z",
    "M12 2l7 10a8 8 0 1 1-14 0z",
    "M3 5l9 5 9-5v4l-9 6-9-6zm6 10l3 2 3-2-3 7z",
    "M4 3h16v18H4zm3 4v2h10V7zm0 5v2h10v-2z",
    "M4 11l5-8 4 6H9l-3 5zm9-7l7 6-4 4v-3l-5-5zm7 10l-2 7H8v-3h7l1-4z",
    "M3 19l4-13 4 8 3-12 3 12 3-7 2 12z",
]


def sign(i):
    return f'<path d="{STAMPS[i]}" fill-rule="evenodd" fill="currentColor"/>'


def equipment(i):
    out = defs("#a4b7a5")
    if i >= 12:
        j = i - 12
        out += plate("M19 18l74-6 16 15 0 69-14 15-70-2-11-15z", M) + plate(
            "M27 27l62-5 10 10-1 56-10 11-56-1-10-10z", D
        )
        out += f'<g transform="translate(32 31) scale(2.6)" color="{[GOLD,LAMP,IVORY][j//8]}">{sign(j)}</g>'
        return out + bolt(23, 26) + bolt(98, 97)
    muzzle = [
        "M78 48h29v11H78zM78 65h29v9H78z",
        "M77 46l29-6-10 14-16 5zM77 68l24 8-4-10-17-7z",
        "M77 50l41-3-9 9-29 5z",
        "M76 45l33-6 5 36-35-5z",
        "M80 48l19-9 10 5 1 25-11 5-17-4z",
        "M79 46h24v30H79z",
        "M77 49l14-10 18 2-4 9 8 8-6 10-15 5-13-6z",
        "M76 47l43-8v7l-37 11zM79 62l39-7v8l-37 8z",
        "M76 49l29-6 8 7-11 20-23 4z",
        "M77 46l17-10 18 11 1 18-15 12-21-5z",
        "M75 48l30-8 9 5-1 13-11 8 2-12-8-1-19 9z",
        "M76 46l28-3 10 11-7 17-28 3z",
    ][i]
    out += plate("M12 55l20-13 40-3 14 9-5 25-25 5-7 22-15 4 3-27-15 5-9-9z", M) + plate(muzzle, C)
    out += (
        plate("M24 53l40-8 10 5-2 11-42 9-9-8z", D)
        + stroke("M29 56l28-6", GOLD, 3)
        + joint(65, 55, 5)
    )
    for k in range(3 + i % 3):
        out += stroke(f"M{79+k*4} 51l2 13", IRON, 1.8)
    return out + bolt(44, 76)


def tile(n, i):
    colors = ["#d0a05d", "#86b7ba", "#ca866d", "#b9ac58", "#aa9db9", "#dc7950"]
    out = defs(colors[n])
    if i == 0:
        out += plate("M4 46l11-6 99 0 11 6-5 19-16 11-81 0-17-10z", M) + plate(
            "M6 48h115l-2 9H8z", C
        )
        for k in range(7):
            out += path(f"M{11+k*15} 49h6l-5 7h-6z", IRON)
        out += stroke("M14 61h97", EDGE, 3) + bolt(16, 66) + bolt(109, 65)
        variants = [
            stroke("M22 69l10 5 10-6m22 0l11 6 11-7", RUST, 3),
            stroke("M19 67h89", LAMP, 2) + stroke("M29 70v7m9-7v8m9-8v7m33-7v8m8-8v6", STEEL, 3),
            stroke("M47 58l-5 5 8 3-3 8m32-16l-3 5 7 4", RED, 2),
            "".join(circ(30 + j * 13, 67, 3, GOLD, IRON, 1) for j in range(6)),
            plate("M42 61h42l-8 12H49z", D, 1) + bolt(55, 67) + bolt(71, 67),
            stroke("M18 65h91m-78 3h54", RED, 2),
        ]
        out += variants[n]
    if i == 1:
        out += (
            plate("M61 18l19 8 17 31-37 43-28-39 9-29z", C, 5)
            + plate("M59 30l13 7 12 20-23 29-19-28z", D, 2)
            + path("M61 36l11 8 5 13-16 20-10-19z", GOLD)
            + stroke("M51 53l9-13", IVORY, 3)
        )
    if i == 2:
        out += plate("M5 91l16-15 7-44 17 33 11-55 18 50 17-41 7 52 15-16 8 34z", M, 3)
        out += path("M29 39l7 36-12 3zm28-17l6 47-13 4zm34 8l2 43-10 0z", RED) + stroke(
            "M15 82l94-6", IVORY, 3
        )
        out += [
            stroke("M28 43l9 23m18-42l8 29", IVORY, 2),
            "".join(circ(px, 73, 4, LAMP, IRON, 1.5) for px in (30, 60, 90)),
            stroke("M33 59l6-3 4 9m14-25l6 8-3 5m31-2l-5 8", IVORY, 2),
            "".join(plate(f"M{px} 63l5 4-2 6-7-2z", GOLD, 1) for px in (27, 56, 86)),
            stroke("M23 70l12-10m14 4l12-12m19 13l9-10", LAMP, 2),
            stroke("M26 73l3-24m24 17l5-30m30 30l4-21", GOLD, 3),
        ][n]
    if i == 3:
        out += path("M37 9l24 16 28-17-10 44 14-10-27 79-10-47-10 11 2-38z", GOLD) + path(
            "M53 16l11 16 13-13-12 67z", IVORY
        )
    if i == 4:
        for x, y, r in [(48, 62, 18), (72, 74, 21), (62, 51, 24), (41, 41, 12)]:
            out += '<g opacity=".32">' + circ(x, y, r, "#718482") + "</g>"
    if i == 5:
        out += path("M52 91L69 19l4 4-12 53z", GOLD) + path("M58 78l13-55-8 49z", IVORY)
    if i == 6:
        out += plate("M24 46l51-15 23 10-32 48-30 4z", C) + path("M26 46l47-11-31 16z", IVORY)
    if i == 7:
        out += stroke("M22-1c4 41 80 46 76 130", D, 11) + stroke("M20-1c4 41 80 46 76 130", M, 3)
    return out
