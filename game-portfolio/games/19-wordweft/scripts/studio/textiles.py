"""Wordweft's original counted-thread samplers and illustrated dyer's table.
Coordinates are in cross-stitch units. Render with Pillow and NumPy.
"""
from pathlib import Path
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / "public" / "studio"
OUT.mkdir(exist_ok=True, parents=True)
PALETTES = [
    ("#263d55","#dc865e","#edc174","#a1b3a5"),
    ("#573d46","#ecb36d","#e3d6af","#92b6a7"),
    ("#354b4a","#cfa176","#eddfb3","#b5c2c7"),
    ("#35394f","#d69199","#dcb978","#adb2c7"),
    ("#455149","#e8a77a","#eed695","#b5c9a1"),
    ("#443447","#d7a375","#e1cc91","#aab8c5"),
]
BIRD = [
"         bb        ","        bbbbk      ","        bcbbyyy    ","    c  bbcb        ",
"d  dcdbbbbbb       ","ddccbbaabbbbb      ","dcdbaaddabb b      "," cdbadddaabbb      ",
"  ccabbacbbb       ","   cbbaaabb        ","     bbbb          ","      y y          ",
"     yy yy         "]
FLOWER = [
" b   y   b ","bbb yyy bbb"," bbbyyybbb ","  bbbabbb  ","   bbbbb   ","     d     ",
" dd  d  dd ","  dddd dd  ","   ddddd   ","     d     "]
MOTH = [
"b         b","bb   y   bb","bda  y  adb","bcda y adcb","bccdayadccb"," bbbyyybbb ",
"  cdbybdc  "," bccbybccb "," bbc y cbb ","  b     b  "]
HOUSE = [
"     y     ","    yby    ","   ybbby   ","  ybbcbby  "," ybbbbbbby ","yyyyyyyyyyy",
"  aaaaaaa  ","  accacca  ","  accacca  ","  aaabaaa  ","  aaabaaa  "," ddddddddd "]
LEAF = [
"       dd","      ddd","     dccd","   ddccdd","  ddccdd "," ddcddd  ","dccdd    "," dd      "]
ROSE = [
"   bb bb   ","  bccbccb  "," bbcyyycbb ","  bcybycb  "," bbcyyycbb ","  bccbccb  ",
"   bb bb   ","     d     "," dd  d  dd ","  dddd dd  ","     dd    "]

def rgb(s):
    return tuple(bytes.fromhex(s.lstrip("#")))

def shade(c,k):
    return tuple(max(0,min(255,round(a*k))) for a in c)

def cloth(w,h,base,seed,contrast=1):
    rng=np.random.default_rng(seed)
    y,x=np.ogrid[:h,:w]
    slub=rng.normal(0,1.3,(h,1))+rng.normal(0,1.2,(1,w))
    grain=(1.9*np.sin(x*np.pi/2)+1.4*np.sin(y*np.pi/2)+1.1*np.cos((x+y)*np.pi/3)+slub+rng.normal(0,1,(h,w)))*contrast
    return Image.fromarray(np.uint8(np.clip(np.array(base)+grain[:,:,None],0,255)))

def sampler(book):
    base,red,gold,sage=map(rgb,PALETTES[book])
    cream=rgb("#eee1bf")
    im=cloth(512,512,base,177+book); d=ImageDraw.Draw(im)
    palette={"b":red,"a":base,"c":cream,"y":gold,"d":sage,"k":(28,27,34)}
    grid={}
    def point(x,y,c):grid[int(x),int(y)]=c
    def motif(design,x,y,flip=False):
        width=max(map(len,design))
        for row,line in enumerate(design):
            for col,c in enumerate(line):
                if c!=" ":point(x+(width-1-col if flip else col),y+row,c)
    # Counted borders reproduce the symmetry of a hand-sewn sampler.
    for i in range(3,60):
        for j in (3,59):
            if i%2: point(i,j,"y");point(j,i,"y")
        wave=abs((i-3)%8-4)
        for k in (0,1):
            point(i,6+wave+k,"d" if k else "c");point(i,56-wave-k,"d" if k else "c")
        if i%8==3:point(i,6,"b");point(i,56,"b")
    for x in (4,58):
        for y in range(13,50,3):point(x,y,"b")
    # Two facing birds flank one botanical / architectural device per chapter.
    crest=(FLOWER, MOTH, HOUSE, ROSE, LEAF, FLOWER)[book]
    motif(crest,31-max(map(len,crest))//2,13)
    motif(BIRD,7,28);motif(BIRD,37,28,True)
    for x,flip in ((11,False),(41,True)):
        motif(LEAF,x,42,flip)
    for x in (14,48,31):
        for y in ((18,24) if x!=31 else (35,41,47)):
            point(x,y,"y")
            for dx,dy in ((-1,0),(1,0),(0,1),(0,-1)):point(x+dx,y+dy,"b")
    rng=random.Random(44+book)
    for (x,y),key in sorted(grid.items(),key=lambda e:(e[0][1],e[0][0])):
        X=x*8+4;Y=y*8+3;c=palette[key];n=rng.choice([0,0,1,-1])
        d.line((X-3,Y-3,X+3,Y+3),fill=shade(c,.52),width=4)
        d.line((X-3,Y-4,X+3,Y+2),fill=shade(c,.9),width=2)
        d.line((X-3,Y+4,X+3,Y-2),fill=shade(c,.5),width=5)
        d.line((X-3,Y+2,X+3,Y-4),fill=c,width=3)
        d.line((X-2,Y+2+n,X+1,Y-1+n),fill=shade(c,1.14),width=1)
    return im

def table(book,plate):
    base,red,gold,sage=map(rgb,PALETTES[book])
    w,h=1600,960
    rng=np.random.default_rng(book+480)
    y,x=np.ogrid[:h,:w]
    grain=rng.normal(0,2,(h,w))+np.sin(y*.14+np.sin(x/135)*2)*1.5+np.sin(y/16+x/390)*2.1
    light=12-14*(x/w+y/h)
    arr=np.array((152,111,76))+(grain+light)[:,:,None]
    im=Image.fromarray(np.uint8(np.clip(arr,0,255))).convert("RGBA")
    d=ImageDraw.Draw(im)
    rand=random.Random(974+book)
    for k in range(118):
        a,b=rand.randrange(-120,1520),rand.randrange(h)
        pts=[(a+i*10,b+1.6*math.sin(i*.27+k)+i*.04) for i in range(rand.randrange(9,43))]
        col=shade((154,115,81),rand.uniform(.91,1.06));d.line(pts,fill=col,width=1)
    # Angled cut lengths at opposite corners, finished with a cast shadow.
    def swatch(pic,x,y,angle):
        pic=pic.convert("RGBA").rotate(angle,Image.Resampling.BICUBIC,expand=True)
        layer=Image.new("RGBA",im.size)
        shadow=Image.new("RGBA",pic.size,(45,31,22,0));shadow.putalpha(pic.getchannel("A").point(lambda n:n*.35))
        layer.paste(shadow,(x+6,y+9));im.alpha_composite(layer.filter(ImageFilter.GaussianBlur(6)))
        im.alpha_composite(pic,(x,y))
    swatch(plate.resize((540,540)),-275,-245,-16)
    corner=cloth(510,600,shade(base,1.35),book+85)
    cd=ImageDraw.Draw(corner)
    for xx in range(20,510,53):
        cd.line((xx,0,xx,600),fill=shade(sage,.59),width=3)
        cd.line((xx+6,0,xx+6,600),fill=shade(sage,.57),width=1)
    for yy in range(9,600,25): cd.line((0,yy,510,yy),fill=shade(sage,.56))
    swatch(corner,1345,570,19)
    def bobbin(x,y,color,angle):
        pic=Image.new("RGBA",(145,208));p=ImageDraw.Draw(pic)
        p.rounded_rectangle((14,10,131,197),radius=8,fill=(91,59,39))
        p.rounded_rectangle((12,8,129,192),radius=8,fill=(190,143,93),outline=(98,71,48),width=3)
        for xx in range(20,128,9):
            p.line((xx,13,xx-2,185),fill=(160,114,77))
        p.rounded_rectangle((6,34,136,166),radius=12,fill=shade(color,.74))
        for j in range(36,163,3):
            off=rand.randrange(-4,6);p.line((10,j,132,j+off),fill=shade(color,rand.uniform(.82,1.1)),width=2)
        p.line((14,151,134,97),fill=shade(color,1.25),width=3)
        p.ellipse((63,16,76,23),fill=(81,53,36))
        swatch(pic,x,y,angle)
    # Loose thread and long tapered needle follow the bobbin at upper right.
    pts=[(1305+t*276,210+45*math.sin(t*7)+30*t) for t in np.linspace(0,1,160)]
    d.line(pts,fill=shade(red,.72),width=4);d.line([(x,y-1) for x,y in pts],fill=red,width=2)
    d.polygon([(1430,207),(1409,204),(1215,353),(1420,216)],fill=(102,95,83))
    d.line((1215,353,1425,208),fill=(227,218,191),width=2)
    d.line((1415,212,1426,205),fill=(116,83,60),width=3)
    bobbin(1442,70,red,-17);bobbin(-43,675,sage,26)
    im.convert("RGB").save(OUT/f"table-{book+1}.webp",quality=66,method=5)

if __name__=="__main__":
    for book in range(6):
        plate=sampler(book);plate.save(OUT/f"book-{book+1}.webp",quality=86,method=5)
        table(book,plate)
    cloth(112,112,(239,228,204),95,1.3).save(OUT/"linen.webp",quality=83)
