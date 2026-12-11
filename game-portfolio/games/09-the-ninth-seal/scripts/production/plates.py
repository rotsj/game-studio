"""Run in the game directory with Pillow, NumPy, CairoSVG, Node 22.12+ and installed dependencies."""
import hashlib, io, json, math, random, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
import cairosvg
from engravings import (INK, CREAM, GOLD, MID, RED, DEFS, MOTIFS, ellipse, group, hand,
                        line, objectplate, path, rays, rect, rosette, text, wax)
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'public/archive'
data=json.loads(subprocess.check_output(['node','--disable-warning=ExperimentalWarning','--input-type=module','-e',
    "import {cases} from './src/sim/cases.ts';console.log(JSON.stringify(cases))"],cwd=ROOT))
assets=[]

def svg(w,h,body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{DEFS}{body}</svg>'

def render(xml,w,h):
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=xml.encode(),output_width=w,output_height=h))).convert('RGB')

def finish(im,file,identity,details,quality=76):
    target=OUT/file
    target.parent.mkdir(parents=True,exist_ok=True)
    im.save(target,'WEBP',method=4,quality=quality)
    assets.append(dict(file=file,id=identity,kind='original-programmatic',source=details,width=im.width,height=im.height,
                       bytes=target.stat().st_size,sha256=hashlib.sha256(target.read_bytes()).hexdigest()))

def lattice(x,y,rx,ry,col):
    return ''.join(ellipse(x,y,rx-i*2.9,ry-i*1.5,'none',col,.35) for i in range(13))

def field(seed):
    r=random.Random(seed)
    field=rect(41,58,218,162,'#dbcaac',INK,1)
    for i in range(46):
        y=60+i*3.4
        field+=path(f'M43 {y}Q80 {y+6*math.sin(i*.22)} 129 {y-2}T257 {y+2}','none','#ac9d84',.55)
    for x,y in ((48,65),(252,65),(48,213),(252,213)):
        field+=line(x-4,y,x+4,y,MID)+line(x,y-4,x,y+4,MID)
    for i in range(34):
        x=r.randrange(52,249);y=r.randrange(73,201)
        field+=line(x,y,x+r.randrange(2,7),y-1,MID,.5)
    return field

def paper(im,seed):
    # The grain is coarse enough to survive WebP and soft enough for the fine etched lines.
    r=np.random.default_rng(seed)
    sheet=r.normal(125,29,(110,85)).clip(0,255).astype('uint8')
    cloud=np.asarray(Image.fromarray(sheet).resize(im.size,Image.Resampling.BICUBIC)).astype('float32')
    y,x=np.ogrid[-1:1:im.height*1j,-1:1:im.width*1j]
    cast=(cloud-125)*.19-2.7*(x*x+y*y)
    ink=np.asarray(im).astype('float32')
    return Image.fromarray(np.clip(ink+cast[:,:,None],0,255).astype('uint8'))

def plate(d,i,j):
    n=i*6+j; c=d['clues'][j];r=random.Random(926+n);kind=MOTIFS[i][j]
    stock=['#e9dcbf','#e9d6ad','#e3daca','#d9cdb8'][n%4]
    b=rect(0,0,300,400,stock,'none')+rect(9,8,282,384,'none',MID,.8)
    b+=text(23,28,'P. A. B.',12,INK,'start','serif',2)+text(278,26,f'FOLIO {i+1:02d}/{c["id"].upper()}',8,INK,'end','monospace',.8)
    b+=line(22,35,278,35,INK,1)+line(22,38,278,38,MID,.6)
    b+=field(n)+group(objectplate(kind,r),'translate(15 50) scale(.9 .82)')
    b+=text(150,236,'EXHIBIT  •  '+c['id'].upper(),8,RED,spacing=2)+line(37,231,96,231,MID,.6)+line(204,231,263,231,MID,.6)
    b+=text(150,269,c['title'],min(23,283/max(1,len(c['title']))*1.65),INK)+text(150,291,d['date'],8,INK,spacing=1.6)
    # The full transcription lives in the DOM. These marks are accession ruling, not imitation evidence.
    for y in [314,328,342]: b+=line(34,y,266,y,MID,.6)
    b+=text(34,367,'POSTAL ANOMALIES BUREAU',7,MID,'start','monospace',.6)+text(268,368,'1926',11,INK,'end')
    return svg(300,400,b)

def cover(i,d):
    r=random.Random(920+i);night=['#26364b','#38424c','#363a50','#294b4e'][i%4];copper=['#cda967','#d2a27d','#d5ba84'][i%3]
    b=rect(0,0,360,360,night,'none')+rect(8,8,344,344,'none',copper,.8)+rect(13,13,334,334,'none',copper,.5)
    cx,cy=180,159
    for j in range(120):
        x=r.uniform(17,342);y=r.uniform(22,279)
        b+=ellipse(x,y,r.uniform(.22,.95),.65,copper,'none')
    for radius in (117,120,125,133):
        b+=ellipse(cx,cy,radius,radius,'none',copper,.6)
    b+=rays(cx,cy,119,124,120,copper)
    for j in range(24):
        a=math.pi*2*j/24;b+=group(path('M180 31l-2 5h4Z',copper,'none'),'rotate('+str(j*15)+' 180 159)')
    for edge in [0,1]:
        flourish=path('M19 97V28Q19 20 31 20H90M25 92V37Q25 26 37 26H84M30 78Q44 48 69 36Q53 51 43 65Q37 79 30 78Z','none',copper,.9)
        for k in range(5): flourish+=path(f'M{32+k*5} {68-k*6}q-11 -7 -8 -21q8 6 8 21m1 -2q10 3 19 -8q-8 0 -19 8','none',copper,.7)
        b+=group(flourish,'translate(360 0) scale(-1 1)' if edge else '')
        b+=group(flourish,'translate(360 360) scale(-1 -1)' if edge else 'translate(0 360) scale(1 -1)')
    b+=lattice(180,161,96,96,copper)+ellipse(180,159,83,83,night,copper,1)
    b+=rays(180,159,77,80,54,copper)
    motif=['letter','hearth','phone','map','typewriter','press','fern','bell','waves','portrait','tube','seal'][i]
    b+=group(objectplate(motif,r),'translate(44 49) scale(.93 .91)')
    if i==0: b+=group(hand(),'translate(36 118) scale(.78 .67) rotate(-8 80 165)')
    for x,flip in [(37,1),(323,-1)]:
        sprig=path('M0 0Q35 -38 29 -83','none',copper,1.3)
        for k in range(6):
            dx=8+k*3.8;dy=-13*k-4
            sprig+=path(f'M{dx} {dy}q-14 -4 -16 -18q12 4 16 18m0 -1q14 -10 17 -25q-13 8 -17 25','none',copper,.8)
        b+=group(sprig,f'translate({x} 287) scale({flip} 1)')
    b+=text(180,304,'BUREAU OF POSTAL ANOMALIES',8,copper,spacing=1.9)+line(84,314,276,314,copper,.75)+text(180,331,'DOSSIER   '+str(i+1).zfill(2),9,CREAM,spacing=2.4)
    return svg(360,360,b)

def desk():
    w,h=2048,1365;r=np.random.default_rng(1926)
    y,x=np.mgrid[:h,:w];bend=x*.003+np.sin(y*.009)*.025
    grain=2*np.sin(x*.29+np.sin(y*.005)*2)+2*np.sin(78*bend)+2*np.sin(x*.073+y*.0004)+1.4*np.sin(x*.003)
    shadow=np.minimum(1,np.maximum(.52,1-((x-960)/2200)**2-((y-450)/2000)**2))
    t=(grain+r.normal(0,.95,(h,w)))*shadow
    rgb=np.stack([base*shadow+t for base in (63,47,40)],axis=-1).clip(0,255).astype('uint8')
    return Image.fromarray(rgb)

def folder():
    # Fixed window light, bottom falloff, upper-left reflected light and the binder gutter.
    h,w=768,1024
    y,x=np.mgrid[0:1:complex(h),0:1:complex(w)]
    rgb=np.broadcast_to(np.array([188,159,116],dtype=float),(h,w,3)).copy()
    layers=[
      ((1-np.clip(x+.38*y,0,1))*.10,(252,232,174)),
      (np.clip((y-.88)/.12,0,1)*.14,(68,45,21)),
      (np.clip(1-((x-.09)**2+(y-.01)**2)**.5/.55,0,1)*.14,(255,230,174)),
      (np.clip(1-np.minimum(x,1-x)/.06,0,1)*.10,(28,27,34))]
    for alpha,color in layers:
        rgb=rgb*(1-alpha[:,:,None])+np.array(color)*alpha[:,:,None]
    return Image.fromarray(rgb.clip(0,255).astype('uint8'))

def print_seals():
    seals=''
    for i,d in enumerate(data):
        for j,c in enumerate(d['components']):
            b=rosette(48,48,42,5+(i+j)%7)+rays(48,48,33,37,48,INK)+ellipse(48,48,25,25,RED,INK,1)
            b+=text(48,55,['I','II','III'][j],21,CREAM)+text(48,86,str(i+1).zfill(2),6,INK,spacing=1)
            seals+=group(b,f'translate({j*96} {i*96})')
            assets.append(dict(id=f'{d["title"]} / {c["label"]}',file='seals.webp',rect=[j*192,i*192,192,192],kind='original-programmatic',source='plates / rosette & register'))
    png=cairosvg.svg2png(bytestring=svg(288,1152,seals).encode(),output_width=576,output_height=2304)
    Image.open(io.BytesIO(png)).save(OUT/'seals.webp','WEBP',method=4,quality=88)

if __name__=='__main__':
    thumbs=Image.new('RGB',(6*144,12*112),CREAM)
    for i,d in enumerate(data):
        finish(paper(render(cover(i,d),720,720),1926+i),f'covers/{i+1:02d}.webp',d['title'],'plates.cover')
        for j,c in enumerate(d['clues']):
            im=paper(render(plate(d,i,j),1200,1600),192600+i*6+j)
            thumb=im.crop((160,224,1040,888)).resize((144,112),Image.Resampling.LANCZOS)
            thumbs.paste(thumb,(j*144,i*112))
            finish(im,f'records/{i+1:02d}-{c["id"]}.webp',f'{d["title"]} / {c["title"]}',f'plates.plate / engravings.{MOTIFS[i][j]}')
    finish(thumbs,'contact.webp','72 accession thumbnails','plates.plate / centre crops',80)
    finish(desk(),'desk.webp','Tobacco wood underlay','plates.desk',66)
    finish(folder(),'folder.webp','Lit tobacco folder','plates.folder / four stationary light layers',76)
    print_seals()
    (ROOT/'scripts/production/plates.json').write_text(json.dumps(assets,indent=2)+'\n')
