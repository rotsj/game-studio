"""Read the pinned Fontsource tarballs. No font downloads happen during play or build."""

from pathlib import Path
import argparse, tarfile, hashlib

ROOT = Path(__file__).resolve().parents[2]
out = ROOT / "public/atelier/fonts"
parser = argparse.ArgumentParser()
parser.add_argument("tarball_dir", type=Path)
sources = parser.parse_args().tarball_dir
for family, weight, digest in [
    (
        "atkinson-hyperlegible-next",
        400,
        "f26ec24e8a77d1b9dae5d73a6c178928d7b234ea9e111a6794f0f69e6430f0b8",
    ),
    (
        "cormorant-garamond",
        600,
        "f0f6189f44a98c0ed9ff1c818fa51773035715818700bc48d7805bbf0afcc8e6",
    ),
]:
    path = sources / f"fontsource-{family}-5.3.1.tgz"
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected Fontsource archive for {family}")
    with tarfile.open(path) as a:
        for member, dest in [
            (f"package/files/{family}-latin-{weight}-normal.woff2", family + ".woff2"),
            ("package/LICENSE", family + "-OFL.txt"),
        ]:
            (out / dest).write_bytes(a.extractfile(member).read())
