"""Install pinned Fontsource packages supplied in a local directory."""

from pathlib import Path
from sys import argv
import tarfile

DEST = Path(__file__).resolve().parents[2] / "public/type"
for family, version, weight in [
    ("archivo-black", "5.3.1", 400),
    ("archivo-narrow", "5.3.1", 600),
    ("ibm-plex-mono", "5.3.2", 500),
]:
    with tarfile.open(Path(argv[1]) / f"fontsource-{family}-{version}.tgz") as archive:
        face = f"{family}-latin-{weight}-normal.woff2"
        for source, target in [
            ("package/files/" + face, face),
            ("package/LICENSE", family + "-OFL.txt"),
        ]:
            (DEST / target).write_bytes(archive.extractfile(source).read())
