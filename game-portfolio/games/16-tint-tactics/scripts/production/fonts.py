"""Install Latin WOFF2 subsets and upstream license from @fontsource/nunito 5.3.1."""
from pathlib import Path
import sys
import tarfile
dest=Path(__file__).resolve().parents[2]/'public/type'
dest.mkdir(exist_ok=True,parents=True)
with tarfile.open(sys.argv[1]) as archive:
    for weight in (500,700,900):
        name=f'nunito-latin-{weight}-normal.woff2'
        (dest/name).write_bytes(archive.extractfile('package/files/'+name).read())
    (dest/'Nunito-OFL.txt').write_bytes(archive.extractfile('package/LICENSE').read())
