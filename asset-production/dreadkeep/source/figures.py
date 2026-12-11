"""Small articulated cut-paper figures. Faces, props and outer contours are drawn per role."""

from art import circ, group, path, rect

INK = "#201728"


def cut(d, fill, sw=2.2):
    return path(d, fill, INK, sw, 'stroke-linejoin="round" stroke-linecap="round"')


def hero(kind, state, frame):
    runner = kind == "runner"
    step = [-1, -0.38, 0.8, 0.25][frame] if state == "walk" else 0
    bob = (
        [1, -2][frame]
        if state == "idle"
        else [0, -4, 0, -3][frame]
        if state == "walk"
        else [2, -3, 0][frame]
    )
    pitch = (7 if runner else 3) + ([-14, -8, 0][frame] if state == "hit" else step * 4)
    # Art is inside a 128px cell. Both boots meet the fixed ground pivot (62,116).
    backfoot = 44 - step * 14
    frontfoot = 76 + step * 15
    a = [
        cut(
            f"M52 84L70 85 60 100 {backfoot + 3} 110 {backfoot + 9} 114 {backfoot - 8} 115 {backfoot - 9} 109 45 93Z",
            "#645363",
        ),
        path(f"M{backfoot - 8} 110l10-2 7 6-16 1Z", "#bb947d"),
        cut(
            f"M62 85L79 83 78 94 {frontfoot - 3} 107 {frontfoot + 7} 111 {frontfoot + 9} 115 {frontfoot - 7} 115 62 98Z",
            "#b18875",
        ),
        path(f"M{frontfoot - 6} 105l8-1 1 4 9 4v3h-18Z", "#423d50", "#e4bf99", 1),
    ]
    body = []
    if runner:
        body.extend(
            [
                cut("M59 55Q43 60 26 52L10 56 18 63 8 67Q34 74 53 66Z", "#b95153"),
                path("M17 59Q39 65 55 58", "none", "#f8a16c", 2),
                cut("M58 54Q46 56 45 67L41 84 54 89 78 84 75 58Z", "#e7ad52"),
                path("M53 62L59 60 56 84 44 85Z", "#bc723e"),
                cut("M47 61L72 78 69 83 45 67Z", "#61434b"),
                cut("M57 77L75 73 79 86 65 93 55 88Z", "#995842"),
                path("M57 79L68 83 76 77", "none", "#f9cd83", 1.8),
                cut("M68 61Q76 59 77 68L83 75 97 70 98 77 82 85 69 77Z", "#f3c079"),
                cut("M87 72l9-12 5 2-7 14Z", "#eee5b6"),
                circ(99, 61, 3.8, "#e1cf9d", INK, 1.3),
            ]
        )
    else:
        body.extend(
            [
                cut("M43 54L62 47 76 56 79 75 84 87 69 92 44 87 47 73Z", "#c7aa91"),
                path("M47 64L55 59 59 75 55 86 47 84Z", "#8a7a7c"),
                cut("M60 54L72 55 73 83 62 87 56 82Z", "#a94558"),
                path("M64 60l3 3-2 5-3-4Z", "#f7d58d"),
                cut("M43 77L77 74 79 81 43 84Z", "#5d4a47"),
                rect(61, 76, 6, 6, "#ebc98a"),
                cut("M47 60Q36 60 37 72L43 81 51 77 46 69 52 65Z", "#ddc9ae"),
                cut("M76 58Q83 57 84 66L83 73 94 70 96 76 80 82 72 73Z", "#b8a59a"),
                cut("M85 70l5-3 6 2 3 6-8 3Z", "#efd2a7"),
            ]
        )
    body.extend(
        [
            cut(
                "M53 35Q52 21 68 19 83 19 84 36L90 43 83 46Q82 55 71 57L58 52 55 45 50 42Z",
                "#f1c295",
            ),
            path("M78 40q0-3 3-3v5h-3Z", INK),
            path("M76 49l5-1", "none", "#935e50", 1.5),
        ]
    )
    if runner:
        body.extend(
            [
                cut("M45 37Q48 12 70 16L84 26 90 31 64 32 54 43Z", "#dfaa45"),
                cut("M49 29Q39 22 29 23 43 15 56 21L65 23 59 28Z", "#edc376"),
                path("M48 34Q61 24 83 27L86 31 55 38Z", "#724a3f"),
                path("M56 44q4 2 6 0l-2 8-7-2Z", "#714634"),
            ]
        )
    else:
        body.extend(
            [
                cut(
                    "M46 35Q47 15 62 13L69 10 76 14Q86 18 85 32L90 35 87 40 77 39 71 45 64 40 55 50 47 46Z",
                    "#9b9ba0",
                ),
                path("M50 31Q53 17 67 15L65 28Z", "#dbd1bd"),
                path("M70 15Q79 17 82 30L73 29Z", "#777887"),
                cut("M44 34Q63 27 88 32L90 37 70 36 49 41Z", "#dfb985", 1.4),
                path("M48 41l7-1 2 6-5 5-5-2Z", "#6e6777"),
            ]
        )
    a.append(group(body, f"translate(0 {bob}) rotate({pitch:.2f} 58 85)"))
    return "".join(a)


def tool(kind, acted=False):
    if kind == "teeth":
        items = [
            cut("M10 80L25 63 101 60 119 74 112 102 29 108 11 98Z", "#635267"),
            cut("M15 81L32 71 104 69 112 78 99 92 29 96Z", "#302536"),
            path("M16 89l16 10 76-8", "none", "#ccab8c", 3),
        ]
        for i in range(5):
            x = 22 + 18 * i
            h = (35 if acted else 20) + (i % 2) * 8
            items.append(cut(f"M{x} 86q4-9 4-{h} 12 11 11 {h - 1}Z", "#f4ddaf"))
            items.append(path(f"M{x + 7} {89 - h}l7 {h - 8}-4 2Z", "#b79786"))
        for x in (22, 105):
            items.append(circ(x, 95, 3.3, "#e3b279", INK, 1))
        return "".join(items)
    if kind == "scythe":
        return (
            group(
                [
                    cut("M54 19L65 21 76 78 66 83Z", "#8d7180"),
                    path("M61 24l12 51", "none", "#dabb91", 2),
                    cut(
                        "M68 69Q110 70 115 51 110 102 44 107 65 98 68 84L57 80Z",
                        "#b0c5c6",
                    ),
                    path("M50 104Q88 95 108 68 99 96 50 104Z", "#f6e5c4"),
                ],
                f"rotate({-24 if acted else 12} 57 20)",
            )
            + cut("M30 7H83L78 15 64 17 60 24 49 24 44 15 32 14Z", "#76596b")
            + circ(56, 19, 6, "#d7ad72", INK, 2)
        )
    return (
        cut(
            "M15 16L34 21 33 12 53 21 80 16 101 5 100 31 112 49 108 70 86 69 77 85 49 78 41 59 24 64 28 45Z",
            "#839080",
        )
        + path("M34 22l16 8-3 13-13-8Zm56 0 7-11-2 27-9 4Z", "#bcb595")
        + cut("M47 39L65 48 78 37 97 38 93 57 83 68 66 75 50 65Z", "#acb098")
        + path("M48 41l17 7-3 6-10-4Zm29 5 15-6-4 9-12 5Z", "#26372c")
        + path("M55 48l6 2-1 2Zm24 2 8-5-2 5Z", "#ddf68b")
        + cut("M56 59L67 65 86 55 83 68 67 76 58 69Z", "#383437", 1.4)
        + path("M58 60l4 4-2 5Zm20 1 4-3-3 8Z", "#f1ddad")
        + cut("M69 70Q63 78 66 84 72 90 76 80L76 69Z", "#addb5b", 1.3)
        + (path("M68 91q-12 13-4 17 10 3 4-17Z", "#cbf97c") if acted else "")
    )
