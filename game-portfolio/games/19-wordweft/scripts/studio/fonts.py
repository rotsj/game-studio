"""Install unmodified Latin WOFF2 and OFL notices from the Fontsource 5.3.1 tarballs."""
from pathlib import Path
import sys, tarfile
root=Path(__file__).resolve().parents[2]/'public/studio/fonts'
root.mkdir(parents=True,exist_ok=True)
for font,weights in [('montagu-slab',[400,600]),('work-sans',[400,600])]:
    with tarfile.open(Path(sys.argv[1])/f'fontsource-{font}-5.3.1.tgz') as archive:
        for weight in weights:
            name=f'{font}-latin-{weight}-normal.woff2'
            (root/name).write_bytes(archive.extractfile('package/files/'+name).read())
        (root/(font+'-OFL.txt')).write_bytes(archive.extractfile('package/LICENSE').read())
