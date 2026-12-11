"""One extendable Crooked Keep floor and its removable stage dressing."""

import random
from art import circ, group, path, rect


def band():
    rng = random.Random(125)
    body = [rect(0, 0, 320, 87, "#211d30")]
    palette = ["#393446", "#403749", "#433b4b", "#373142", "#3d3549"]
    for row, y in enumerate(range(1, 82, 11)):
        for i in range(-1, 15):
            x = i * 26 + (row % 2) * 13
            c = rng.choice(palette)
            body.append(path(f"M{x + 1} {y + 1}l23 -.6 1.5 2-1 7-22 .6-2-2Z", c))
            body.append(path(f"M{x + 2} {y + 2}l20 -.6", "none", "#69576a", 0.6))
            for _ in range(3):
                px, py = x + rng.randint(2, 22), y + rng.randint(3, 8)
                body.append(path(f"M{px} {py}l3 -.8", "none", "#4e4352", 0.5))
    # Three groined vaults. Pointed archivolts and rib joints carry the stage light.
    for x in (4, 108, 212):
        items = [
            path(
                "M0 74V42Q4 17 49 1Q94 17 100 42V74H88V47Q83 24 49 12Q16 25 12 47V74Z",
                "#252233",
                "#493b4e",
                1,
            ),
            path("M7 68V44Q13 19 49 7Q87 19 94 44V67", "none", "#766075", 1.8),
            path("M2 68V42Q7 17 49 2", "none", "#aa887f", 1.4),
            path("M47 13L44 4 49 .8 54 4 52 13Z", "#846e76", "#453849", 1),
        ]
        for px, py, angle in [
            (11, 33, 23),
            (24, 17, 42),
            (36, 10, 57),
            (62, 10, -57),
            (76, 17, -42),
            (89, 31, -23),
        ]:
            items.append(
                path(
                    "M0 0l6 3",
                    "none",
                    "#241f32",
                    1.3,
                    f'transform="translate({px} {py}) rotate({angle})"',
                )
            )
        # Unlit trefoil recess; thin rim keeps the active sprites brighter.
        items.extend(
            [
                path(
                    "M34 65V42Q34 34 41 34Q39 26 49 20Q59 26 57 34Q65 34 65 42V65Z",
                    "#211e2c",
                    "#605065",
                    1.9,
                ),
                path("M38 61V43q0-5 5-6l6-10 6 10q5 1 5 6v18Z", "#363248"),
                path("M49 28v34m-11-17 11 5 11-5", "none", "#211e30", 2),
                path("M4 50h10v22H4Zm84 0h9v22h-9Z", "#514557"),
                path("M3 47h13v4H3Zm83 0h13v4H86Z", "#7e6974"),
            ]
        )
        body.append(group(items, f"translate({x} 0)"))
    body.extend(
        [
            rect(0, 72, 320, 4, "#282637"),
            rect(0, 77, 320, 9, "#342c3c"),
            path("M0 76H320", "none", "#a58a89", 2),
        ]
    )
    for x in range(0, 320, 20):
        body.append(
            path(f"M{x} 78l6 7h12l-2-6Z", rng.choice(["#554855", "#625260", "#4c4053"]))
        )
    return "".join(body)


def captive():
    return (
        path("M-12 0l3-23 5-5 8 1 6 5 4 22Z", "#9e4358", "#211926", 1.5)
        + path("M-8-20l4 14 4 5 4-6-2-14Z", "#ce6971")
        + circ(0, -29, 5.5, "#eed0a6")
        + path("M-6-32l-2-7 5 3 3-5 3 5 6-4-3 9Z", "#e7c475", "#35283b", 1)
    )
