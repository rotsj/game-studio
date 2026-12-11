"""Engrave six original harbour plates. The SVG paint masters are generated in memory.
Run with system Python, Node and the repository's asset-production/image.cjs renderer.
All plate geometry is expressed on a 1024 x 512 press bed, then printed at 2x.
"""
import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'tools'))
from art import path, circ, rect, group, svg, job, render

DEST = HERE.parents[1] / 'game-portfolio/games/01-tideglass/public/harbours'
# Sky, horizon, distance, wave face, reflected light, moon, cliff hatching.
PALETTES = [
    ('#192b42','#a78b78','#756f75','#335767','#86aa9c','#edc99a','#ad9578'),
    ('#142e40','#819a91','#677e80','#255c62','#91bcad','#e6d7b1','#b2ac84'),
    ('#202b48','#9794a5','#74778f','#3d566e','#a6bbba','#e3c7ac','#ad9da2'),
    ('#332e43','#d59d79','#99818a','#3e5962','#b9bca1','#f6d5aa','#c49777'),
    ('#202c39','#ac947d','#807f7d','#3b5860','#99b6ab','#efc699','#c09e7d'),
    ('#15243a','#9b8987','#696981','#344d66','#8aaeb9','#f4c597','#ac92a1'),
]
INK = '#182a35'

def stroke(d, c, w=1, opacity=1):
    return path(d, 'none', c, w, f'opacity="{opacity}" stroke-linecap="round" stroke-linejoin="round"')

def polygon(points):
    return 'M' + ' '.join(f'{x:.2f},{y:.2f}' for x,y in points) + 'Z'

def lighthouse(x,y,s, stripe):
    parts = [path('M-25 0l8-142h25L25 0Z','#e7d3b1',INK,2),
             path('M7-142h3L25 0H5Z','#9a9486'),
             path('M-21-46l40-13 2 17-44 15ZM-18-95l32-9 2 15-35 11Z',stripe),
             path('M-17-138h29v-7h-29Z','#293c41'),
             rect(-18,-171,31,26,'#e2af6a',1),rect(-11,-167,17,17,'#ffe7aa',1),
             stroke('M-17-169v23m7-24v25m8-25v25m8-25v25m7-25v25',INK,1.8),
             path('M-23-170l20-15 22 15Z',stripe,INK,2),
             stroke('M-3-186v-8M-26-144h48m-45 0v-8h43v8M-19-151v7m9-7v7m9-7v7m9-7v7',INK,1.6),
             path('M-6 0v-19q5-10 11 0V0Z',INK),
             path('M-5-117v-8h5v8Zm0 47v-8h6v8Z',INK)]
    for j in range(24):
        yy=-133+j*5.4
        parts.append(stroke(f'M{9+j*.27:.1f} {yy:.1f}l{2+j*.2:.1f} -1.5', '#615c59',.8,.78))
    return group(parts,f'translate({x} {y}) scale({s})')

def cottages(x,y,s, rng, count):
    parts=[]
    for j in range(count):
        xx=j*19+rng.randrange(-3,4); yy=rng.randrange(-3,4)
        parts += [path(f'M{xx},{yy}v-11l7-7 9 7v11Z','#bea88b',INK,1),
                  path(f'M{xx-2},{yy-11}l8-9 12 3 6 8-11-2-7-6Z','#8e5d50',INK,.8),
                  rect(xx+3,yy-7,2,3,'#f5cb91'),rect(xx+10,yy-6,3,6,INK),
                  stroke(f'M{xx+12} {yy-16}v-6',INK,2)]
    return group(parts,f'translate({x} {y}) scale({s})')

def cutter(x,y,s):
    return group([path('M-29 0q28 4 56-3l-9 10q-24 4-41-1Z','#203742','#b89879',1.3),
                 stroke('M0 0v-63m-24 61L0-56l22 54','#273841',1.3),
                 path('M-2-57Q-3-28-21-6l20 1Z','#d4c3a7','#434b4c',.8),
                 path('M3-51 20-6 4-5Z','#a96f58','#434b4c',.8),
                 stroke('M-15-10q10 3 13-27m7 20 9 9','#937e6d',.8),
                 path('M0-63l13 3-13 3Z','#d3ac74'),
                 stroke('M-35 9q20 3 35 1m5 1 31-4','#a8b8ac',1.5)],
                 f'translate({x} {y}) scale({s})')

def sky_lines(rng,moonx):
    strokes=[]
    # Gusts break up into long, tapered parallel cuts, with clear air round the lamp.
    for band in range(21):
        x=rng.randint(-140,1000); y=rng.randint(9,220); w=rng.randint(55,225)
        lift=rng.randint(-22,5)
        for j in range(rng.randint(3,10)):
            shift=rng.randrange(5,15)*j
            if shift>w*.8: break
            end=rng.randrange(0,39)
            strokes.append(stroke(f'M{x+shift} {y+j*2.7:.1f}q{w*.32:.1f} {lift-j*.6:.1f} {max(1,w-shift-end)} {-6-j*.3:.1f}', '#d3c4ad',.75,.22))

    return ''.join(strokes)

def cliff(rng,points,tone, ybottom=526):
    outline=polygon(points+[(points[-1][0],ybottom),(points[0][0],ybottom)])
    parts=[path(outline,INK)]
    for (x,y),(xx,yy) in zip(points,points[1:]):
        if xx<=x: continue
        for k in range(max(1,round((xx-x)/3))):
            a=rng.random(); px=x+(xx-x)*a; py=y+(yy-y)*a+2
            length=rng.uniform(3,29); skew=rng.uniform(-7,10)
            parts.append(stroke(f'M{px:.1f} {py:.1f}q{skew+4:.1f} {length*.35:.1f} {skew:.1f} {length:.1f}',tone,rng.choice([.7,1,1.5]),rng.uniform(.32,.68)))
    parts.append(stroke('M'+' '.join(f'{x},{y}' for x,y in points),tone,1.5,.9))
    return ''.join(parts)

def plate(n):
    rng=random.Random(58291+n*7919)
    sky,horizon,distant,sea,foam,moon,hatch=PALETTES[n]
    mx,my = [(650,119),(608,103),(697,105),(608,124),(662,106),(628,122)][n]
    defs=f'''<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="{sky}"/><stop offset="1" stop-color="{horizon}"/></linearGradient>
    <linearGradient id="water" x2=".15" y2="1"><stop stop-color="{horizon}"/><stop offset=".23" stop-color="{sea}"/><stop offset="1" stop-color="#152e41"/></linearGradient>
    <clipPath id="moon"><circle cx="{mx}" cy="{my}" r="62"/></clipPath></defs>'''
    parts=[defs,rect(0,0,1024,322,'url(#sky)'),circ(mx,my,62,moon),circ(mx,my,66,'none',moon,.6)]
    scrapes=[]
    for _ in range(235):
        x=mx+rng.uniform(-66,65); y=my+rng.uniform(-65,66); w=rng.uniform(.8,8)
        scrapes.append(stroke(f'M{x:.1f} {y:.1f}l{w:.1f} -1',horizon,.7,.56))
    parts.extend(['<g clip-path="url(#moon)">'+''.join(scrapes)+'</g>',sky_lines(rng,mx)])
    for i in range(70):
        x,y=rng.randint(0,1023),rng.randint(0,160)
        if (x-mx)**2+(y-my)**2>77**2: parts.append(circ(x,y,rng.choice([.4,.65,1]),'#e3d1b3','none',0))
    for i in range(3):
        far=[(x,275+8*i+14*math.sin(x/111+n+i)+7*math.sin(x/26+n)+rng.uniform(-4,4)) for x in range(-10,1046,10)]
        parts.append(path(polygon(far+[(1046,330),(-10,330)]),[distant,'#586974','#485e67'][i]))
    parts.append(rect(0,300,1024,212,'url(#water)'))
    # Tide lines: perspective-compressed in the distance, open broken foam closer in.
    for j in range(1160):
        v=rng.random()**1.5; y=300+212*v; x=rng.uniform(-50,1040)
        w=rng.uniform(2,20)*(1+2*v); amp=(.4+3.4*v)*rng.uniform(.5,1.5)
        c=moon if abs(x-mx)<24+v*80 and rng.random()<.57 else foam if j%3 else INK
        parts.append(stroke(f'M{x:.1f} {y:.1f}q{w*.24:.1f} {-amp:.1f} {w*.48:.1f} 0t{w*.52:.1f} {-amp*.45:.1f}',c,.45+v*.74,rng.uniform(.26,.65)))
    # An inhabited promontory with a separate silhouette and works in each district.
    top=[(492,326),(515,319),(537,321),(549,310),(569,308),(573,299),(604,297),(618,288),(642,291),(652,277),(679,272),(688,279),(704,272),(729,274),(750,264),(770,270),(782,261),(813,264),(826,252),(855,256),(872,246),(897,249),(921,231),(947,238),(976,222),(1000,218),(1030,210)]
    top=[(x,y+(int(8*math.sin(x/49+n)) if n else 0)) for x,y in top]
    # District silhouettes are tied to the same occupations as the mechanism atlas.
    # Place distant works before the headland so stone piers fall behind the near shore.
    if n==1:
        parts.append(path('M163 306q18-17 42-19l22-12 38 1 19 10 39 5 31 15Z','#48595c',hatch,1))
        parts.append(cottages(219,280,.60,rng,3))
        parts.append(lighthouse(258,277,.30,'#617678'))
        parts.append(cutter(568,322,.28))
    if n in [2,5]:
        # A masonry aqueduct and an iron drawbridge cast recognizably different spans.
        if n==5:
            for j in range(7):
                x=337+j*29
                parts.append(path(f'M{x} 306v-30h30v30h-5v-12q-10-19-20 0v12Z','#6b6d67',INK,.9))
                parts.append(stroke(f'M{x-1} 276h32m-28 1v6m4-7v4',hatch,1))
        else:
            parts.extend([stroke('M355 302h132m-121-3v-27l28-28m-28 28 26 20m45 7 28-17v-39m-20 5 20-5 13 48','#3b484e',3),
                          stroke('M367 269l41 18m0 4 54-44m-108 53v12m109-19v19',hatch,1.3)])
    if n==3:
        for j in range(5):
            x=518-j*31; y=306+j*7; size=.3+j*.08
            parts.append(group([path('M-8 2h16l-3 7H-5Z','#8d665a',INK,1),stroke('M0 2v-14m-5 9 5-9 5 9',INK,2),
                                stroke('M-12 11h29',foam,1)],f'translate({x} {y}) scale({size})'))
    if n==4:
        parts.extend([path('M750 271v-41l21-12 8 8 21-10 8 10 20-12v58Z','#6d6960',INK,2),
          stroke('M760 241v11m8-11v11m12-11v11m8-11v11m11-11v11m10-11v11',moon,2)])
        for i in range(3):
            parts.extend([rect(778+i*17,195-i*8,6,75+i*7,'#41494b'),rect(776+i*17,192-i*8,10,5,'#625852')])
    lx=[701,673,730,640,695,733][n];ly=[275,282,271,289,275,273][n];scale=[.9,.63,.78,.70,.78,.94][n]
    parts.append(path(f'M{lx} {ly-157*scale:.1f}l-428 -32 0 58Z',moon,'none',0,'opacity=".075"'))
    parts.append(lighthouse(lx,ly,scale,'#a3634e'))
    if n==5: parts.append(lighthouse(833,258,.41,'#805e61'))
    parts.extend([cottages(738,272,.80,rng,4),cottages(878,245,.74,rng,3)])
    # Wind-bent pines. Foliage and fine edge cuts follow one seaward direction.
    for j in range(34):
        k=rng.randrange(15,len(top)-1); ax,ay=top[k]; bx,by=top[k+1]
        a=rng.random(); px=ax+(bx-ax)*a; py=ay+(by-ay)*a; sz=rng.uniform(.27,.75)
        pine = [stroke('M0 3q2-15 0-30',INK,2),
                path('M0-29q0 8-7 12l6-2q-2 7-11 12l11-3q-3 6-14 10 12-1 16-5 5 4 11 3L4-12l6 1-9-9 5 1Z',INK)]
        parts.append(group(pine, f'translate({px:.1f} {py:.1f}) scale({sz:.2f})'))
    parts.append(cliff(rng,top,hatch,340))
    # Cut the shore off at an irregular sea edge receding from the lighthouse.
    parts.append(path('M488 325q28 3 55 2t58-3q21 4 43-1t58 0q25 4 41-1t68 0q65 2 103-2t113-4v30H488Z',sea))
    for i in range(210):
        x=rng.randint(510,1030); y=rng.randint(325,347); w=rng.randint(2,34)
        parts.append(stroke(f'M{x} {y}q{w*.3:.1f} -2 {w} -1',foam,.75,rng.uniform(.27,.6)))
    parts.append(cutter(410+(n%3)*26,350+n%2*8,.79))
    for flock in range(7):
        x=450+rng.randint(-84,128); y=178+rng.randint(-42,26); s=rng.uniform(.55,1.2)
        parts.append(group([path('M-8 2q5-5 9 0 4-7 10-6-6 2-10 9-4-4-9-3Z',INK)],f'translate({x} {y}) scale({s:.2f})'))
    # Longshore swells. Each breaker has an undercut lip, a foamy crest and
    # parallel burin cuts climbing its face; their shapes vary with the district.
    for j in range(16):
        x=(j%6)*200+rng.randrange(-125,82); y=388+(j//6)*52+rng.randrange(-13,15)
        size=rng.uniform(.36,1.05); high=rng.uniform(8,28); w=rng.randrange(70,174)
        shape=f'M{-w} 7Q{-w*.36:.1f} 2 -12 {-high*.65:.1f}Q6 {-high*1.35:.1f} 24 {-high:.1f}q-18 2-8 10Q38 3 {w*.83:.1f} -1Q36 15 0 9T{-w} 7Z'
        lip=f'M{-w*.76:.1f} 4Q-35 2 -12 {-high*.66:.1f}Q8 {-high*1.4:.1f} 24 {-high:.1f}q-15 2-13 9q-5-8 1-9Q-4 {-high:.1f} -15 {-high*.46:.1f}Q-45 5 {-w*.76:.1f} 4Z'
        cuts=[path(shape,'#2c4958'),path(lip,'#abb8a6')]
        for v in range(7):
            xx=-w*.68+v*w*.10
            cuts.append(stroke(f'M{xx:.1f} 7q19 -2 32 {-7-v*.75:.1f}',foam,.75,.56))
        for v in range(5):
            xx=13+rng.randrange(-6,11); yy=-high-rng.uniform(1,4)
            cuts.append(circ(xx,yy,rng.uniform(.4,1.3),'#d0cead'))
        parts.append(group(cuts,f'translate({x} {y}) scale({size:.2f})'))
    parts.append(cliff(rng,[(-12,418),(18,422),(37,435),(59,433),(74,442),(91,444),(105,458),(129,460),(141,469),(169,466),(182,474),(195,471),(223,485),(241,483),(274,496),(302,498),(322,508),(347,512)],hatch))
    return svg(2048,1024,''.join(parts),'1024 512')

def overlays():
    for name in ['spindrift','rain','fog']:
        rng=random.Random(name)
        marks=[]
        if name=='rain':
            for _ in range(95):
                x,y=rng.randrange(540),rng.randrange(270)
                marks.append(stroke(f'M{x} {y}l-4 8','#b9d1ce',.8,rng.uniform(.12,.34)))
        else:
            for i in range(32):
                x,y=rng.randrange(-50,530),rng.randrange(235); w=rng.randrange(25,145)
                marks.append(stroke(f'M{x} {y}q{w*.33} -4 {w} -2','#ccddcc',1 if name=='spindrift' else 3,rng.uniform(.06,.18)))
        (DEST/(name+'.svg')).write_text(svg(540,270,''.join(marks))+'\n')

if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    render([job(plate(n),2048,1024,DEST/f'harbour-{n+1}.avif') for n in range(6)])
    overlays()
