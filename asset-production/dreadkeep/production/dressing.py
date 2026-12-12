"""Drawn mounts, housings and costume props, registered in a 128 px print cell."""

from art import path, circ, group
from figures import cut


def housing(id):
    brass = "#aa8266"
    steel = "#8b8693"
    dark = "#4d4355"
    gold = "#e6c692"
    pieces = {
        "frost": [
            cut("M23 90l6-15 17-8 9-27 13-7 12 10 5 36 17 10-10 8Z", steel),
            cut("M30 79l-9-24 13-15 7 28 11 8Z", "#83adb6"),
        ],
        "ember": [
            cut("M28 91l2-30 12-10 4 14 14-9 28 9 10 17-7 13Z", brass),
            cut("M35 83l3-14 40 4 10 10-12 9Z", dark),
        ],
        "chain": [cut("M43 18h36l-9 9 1 11-7 8-7-8 1-13Z", steel)]
        + [path(f"M47 {27 + y}q16 4 28 0", "none", gold, 3) for y in range(0, 16, 5)],
        "magnet": [
            cut(
                "M24 91V53l10-8 8 4 1 30 10 9 23-5 8-8V47l11-6 7 5-2 37-19 14-35 5Z",
                brass,
            )
        ],
        "web": [
            cut("M46 15q14-10 31 1l5 8-10 9-17 1-12-10Z", dark),
            circ(52, 21, 3, gold),
            circ(67, 21, 3, gold),
        ],
        "rock": [
            path("M39 15l-9 41 16 21 41-4 9-16-9-41", "none", brass, 5),
            path("M34 58q25 16 58 2", "none", gold, 3),
        ],
        "arrow": [
            cut("M33 95l-7-14 15-12 10-20 9 5-7 23 23 1 17 14-3 6Z", brass),
            path("M17 33q25 33 12 58l19-30Z", steel, "#312b39", 2),
        ],
        "lure": [
            cut("M22 76l15-19 60-2 9 13-5 24-64 8-14-10Z", "#9a6857"),
            path("M37 73l3 22m44-27 2 22", "none", gold, 4),
        ],
        "trapdoor": [
            cut("M12 87l19-22 64-9 20 24-14 12-65 9Z", brass),
            path("M27 86l18-15 47-6 8 12-16 9Z", dark),
        ],
        "spring": [
            cut("M20 43l18-11 60-3 15 9-15 10-68 5Z", steel),
            path("M31 47l67-6", "none", gold, 3),
        ],
        "fan": [
            cut("M21 88l21-20 6-24 27 1 11 28 20 13-24 10-45 3Z", brass),
            circ(63, 58, 27, dark, steel, 4),
        ],
        "tar": [
            cut("M13 85q3-16 23-13 12-17 27-6 28-8 41 13l6 12-23 8-59-1Z", "#62586e"),
            circ(34, 77, 5, "#a49aae"),
        ],
        "prism": [
            cut("M25 92l6-25 16-11-3 19 18 7 17-7 6-24 13 13 7 24-21 11-41 2Z", brass)
        ],
        "cage": [
            cut("M23 91l11-12 58-2 14 11-9 12-60 2Z", "#a99d88"),
            path("M36 83l7-37 14-14m34 50-7-33-10-12", "none", "#dacaa7", 5),
        ],
        "alarm": [
            cut("M26 16l2 13 18 1 10 13 13-2 8-15 17-4 4-11Z", brass),
            path("M49 17l26-1", "none", gold, 3),
        ],
        "extractor": [
            cut("M26 93l4-16 16-8 4-18 25-1 6 22 17 7 1 16-28 4Z", brass),
            circ(37, 85, 10, dark, gold, 2),
        ],
        "crusher": [
            cut("M19 97l2-60 11-10 12 7-1 48 42-4 2-48 12-7 9 8-5 59-15 9Z", steel),
            path("M26 48l10-4m-10 17 10-5m57-15 8-4m-8 16 8-4", "none", gold, 2),
        ],
    }
    return "".join(pieces.get(id, []))


def guest(kind, color):
    a = [
        cut("M29 112l9-38 7-19 11-6h16l14 7 7 19 9 37-34 5Z", color),
        cut("M41 63l12-10 9 12-9 37-16 7Z", "#8d5265"),
        path("M63 63l11-9 11 8-14 33-6 11-5-13Z", "#e7c7a6"),
        cut("M49 56l10-9 14 1 7 7-11 8-7-5-8 3Z", "#f3d9b7"),
        cut("M46 32q0-12 16-14 20-1 21 16l-3 14-9 8-15-4-7-10Z", "#e7b894"),
        path("M46 32q-4 9 2 16l-7 5-5-7 5-19 15-10 17 1 8 9-14-4-9 5-5 11Z", "#69505b"),
        path("M61 35l5-2m6 1 4-1", "none", "#372a37", 2),
        path("M68 43l5-1", "none", "#a06867", 1.8),
        cut("M43 68l7 14 13 3 2 6-20-2-10-14Z", color),
        path("M48 101l8-10 1 2-4 14Zm25 3 5-16 2-2-1 18Z", "#e0a59c"),
    ]
    hats = {
        "regal": cut("M45 27l-6-19 13 8 9-13 10 12 14-9-4 20Z", "#ddbb77"),
        "astral": cut("M42 29l14-17 14-11 5 11-7-1 9 13 10 3Z", "#907ba4")
        + path("M64 13l2 4 4 1-4 3-4-1Z", "#f8df98"),
        "crimson": cut("M39 29l11-11 27-1 11 9-18 3Z", "#a95769")
        + cut("M60 20Q53 6 78 1l-6 12Z", "#f3b77f"),
        "verdant": cut("M39 27l4-13 11 7 4-18 11 16 11-13-2 16 13-4-7 11Z", "#a6b27a"),
        "solar": circ(64, 20, 19, "#e1ac68", "#fecf80", 2)
        + cut("M43 30l9-9 20-1 11 8-15 3Z", "#c18762"),
        "spectral": path("M42 14q15-15 39-5-12 7-39 5Z", "none", "#d5d8e6", 3)
        + cut("M40 43l3-18 12-7 21 2 7 7-19-4-12 9-4 14Z", "#bbb1c7"),
    }
    a.append(hats[kind])
    return "".join(a)
