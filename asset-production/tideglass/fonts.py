"""Install the five pinned Fontsource Latin subsets and upstream license notices.

Pass a directory containing the three original @fontsource tarballs at 5.3.1.
The build and game use the already bundled files and never fetch remote fonts.
"""
import argparse
import tarfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / 'game-portfolio/games/01-tideglass/public/type'
FAMILIES = {'barlow-condensed': [600, 700], 'spectral': [500], 'barlow': [400, 600]}


def install(packages):
    DEST.mkdir(parents=True, exist_ok=True)
    for family, weights in FAMILIES.items():
        name = f'fontsource-{family}-5.3.1.tgz'
        with tarfile.open(packages / name) as archive:
            for weight in weights:
                file = f'{family}-latin-{weight}-normal.woff2'
                (DEST / file).write_bytes(archive.extractfile(f'package/files/{file}').read())
            (DEST / f'{family}-OFL.txt').write_bytes(archive.extractfile('package/LICENSE').read())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('packages', type=Path)
    install(parser.parse_args().packages)
