"""Fingerprint the shipped art and record production mappings, outside the PWA."""
from pathlib import Path
import hashlib,json
game=Path(__file__).resolve().parents[2]
families=['First friends','Stay a while','Glass gardens','Wild company','Rush hour','Turntables']
assets=[]
for path in sorted([*(game/'public').rglob('*'),game/'src/symbols.svg',game/'src/workbench.svg']):
    if not path.is_file() or path.name in ['_headers','manifest.webmanifest','credits.txt']:continue
    stem=path.stem
    if path.suffix=='.ogg':
        if stem.startswith(('paper-','music-')):
            paper=stem.startswith('paper-')
            role=('Brush and paper ambience' if paper else 'Plucked strings and glass score')+' / '+families[int(stem[-1])]
            duration=45 if paper else 35
        else:
            role={'brush':'Legal slide','mix':'1 + 2 merge','double':'Equal or wild doubling','glass':'Pane fractured','gate':'Lane shutter advances','turn':'Direction rotates','blocked':'Refused slide','undo':'Revision','hint':'Worker hint returned','star':'Cleared table','dry':'No further move','select':'Sound setting'}[stem.split('-')[0]]
            duration=.86 if stem=='star' else .5
        extra={'codec':'Ogg/Opus','channels':1,'rateHz':48000,'seconds':duration}
    elif stem.startswith('book-'):role='Monoprint surface and stencil / '+families[int(stem[-1])];extra={'width':1600,'height':920}
    elif path.suffix=='.woff2' or path.suffix=='.txt':role='Nunito Latin font or license';extra={'license':'SIL OFL 1.1'}
    else:role={'workbench':'Paint tubes, brush and glass mixing palette','symbols':'48-unit editable inline masters'}.get(stem,'Installation mark');extra={}
    assets.append({'file':str(path.relative_to(game)),'use':role,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),**extra})
out={'provenance':'ASSET-LICENSES.md','families':families,'inlineMaster':'src/plates.ts binds live values and stamped level marks to src/symbols.svg.','files':assets}
(game/'scripts/production/inventory.json').write_text(json.dumps(out,indent=2)+'\n')
