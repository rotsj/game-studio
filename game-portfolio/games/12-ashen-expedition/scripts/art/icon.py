"""Install icon. A lantern in a pointed arch stays inside the maskable safe area."""

from common import *


def icons():
    lamps = path(
        "M14 54V28Q15 16 32 6Q49 16 50 28v26Z", "#39443a", "#ae9a6f", 1.8
    ) + path("M18 53V28q1 -9 14 -17q14 9 14 17v25Z", "#1d2824", "#777c64", 1.5)
    lamps += (
        circle(32, 34, 11, "#5b573b")
        + path(
            "M26 27v-3q1 -6 6 -6q6 0 6 6v3m-16 0h20l-1 4H23Z", "#9a855e", "#e4c384", 1.5
        )
        + path("M24 33l2 12 6 4 6 -4 2 -12Z", "#f0c170", "#534b35", 2)
        + path("M27 33l4 10 -1 -9 4 -4 3 12 -5 5 -4 -3Z", "#ffde95", "#9d784a", 1)
    )
    body = svg('<rect width="64" height="64" fill="#222c26"/>' + lamps, 64, 64)
    (GAME / "public/icon.svg").write_text(body)
    im = render(body, None, 512)
    for name, sz in [("icon-512", 512), ("icon-192", 192), ("apple-touch-icon", 180)]:
        im.resize((sz, sz), Image.Resampling.LANCZOS).save(
            GAME / "public" / (name + ".png"), optimize=True
        )


if __name__ == "__main__":
    icons()
