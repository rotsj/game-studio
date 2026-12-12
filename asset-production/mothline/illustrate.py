"""Generate registered original vector illustrations for the nocturnal conservatory."""
from pathlib import Path
import math
import random
import json
import subprocess
import sys
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'asset-production'/'tools'))
from art import svg, path, rect, circ, group
HERE = Path(__file__).parent
OUT = ROOT/'game-portfolio/games/07-mothline/public/nocturne'
OUT.mkdir(exist_ok=True)
jobs = []
def export(file,w,h,body,view=None):
    markup = svg(w,h,body,view)
    if file.endswith('.svg'): (OUT/file).write_text(markup)
    else: jobs.append(dict(file=file,svg=markup))
def grad(name, colors, radial=False):
    tag='radialGradient' if radial else 'linearGradient'
    opts='' if radial else 'x1="0" x2="0.85" y1="0" y2="1"'
    return f'<{tag} id="{name}" {opts}>'+''.join(f'<stop offset="{i/(len(colors)-1):.2f}" stop-color="{c}"/>' for i,c in enumerate(colors))+f'</{tag}>'
def use(name, transform,opacity=1):
    return f'<use href="#{name}" xlink:href="#{name}" transform="{transform}" opacity="{opacity}"/>'
def leaf(style,clr):
    a,b,c=clr
    shapes=[
        'M0 0Q-14-19 -3-40Q10-29 0 0Z',
        'M0 0C-16-9-24-25-16-33L-10-28 -8-45C3-35 12-24 0 0Z',
        'M0 0C-13-17-10-23-8-28L-4-25 -5-36 -1-34 2-47 7-35 6-14 0 0Z',
    ]
    blade=path(shapes[style],a,b,.65)+path('M0 0Q-5-23 -2-39Q3-19 0 0Z',b)
    for i in range(1,6):
        y=-5*i
        blade+=path(f'M-1 {y}l{-5+i%2} -6m5 4 5 -7','none',c,.5)
    return blade
def flower(palette):
    petal=path('M0 0C-16-2-29-19-20-26C-8-34 0-15 0 0Z',palette[0],palette[2],.6)+path('M-3-4Q-9-16-20-24Q-12-10-3-4Z',palette[1])
    return ''.join(group([petal],f'rotate({i*72+24})') for i in range(5))+circ(0,0,4,'#e5ad5d')+circ(-1,-1,1.4,'#fff0bf')
palettes=[('#0d2928','#285257','#599182','#d69496','#985776'),('#0c2531','#235469','#5e9fa8','#b4cfe4','#707dba'),('#102d32','#285c5a','#73a287','#b782b7','#815888'),('#182b24','#405b3d','#81a273','#d0b266','#9c744b')]
routes=['meadow','switchback','crosswind','split']
def planting(rng, palette, count, foreground=False):
    shapes=[]
    for i in range(count):
        left=i%2==0
        x=(rng.uniform(-14,27) if left else rng.uniform(741,786))
        y=rng.uniform(-25,590)
        angle=rng.uniform(27,71)*(1 if left else -1)
        size=rng.uniform(.65,1.4) if not foreground else rng.uniform(.7,1.55)
        frond=[path('M0 0Q-4-45 0-95','none',palette[2],1.6)]
        for j in range(6):
            scale=.91-j*.10
            for sign in (-1,1):
                frond.append(use('leaf'+str(i%3),f'translate(0 {-j*14}) rotate({sign*(55-j*4)}) scale({scale:.3f})'))
        if i%5==0: frond.append(use('flower', 'translate(0 -93) scale(.60)'))
        shapes.append(group(frond,f'translate({x:.1f} {y:.1f}) rotate({angle:.1f}) scale({size:.2f})'))
    return ''.join(shapes)
def defs(p):
    ink = [('#17463e','#38705a','#79a17b'),(p[1],p[2],'#94b599'),('#173e45','#396d72','#7ea59b')]
    return '<defs>'+grad('floor',[p[1],p[0],'#071c20'],True)+grad('reed',[p[2],p[1],p[0]])+''.join(f'<g id="leaf{i}">{leaf(i,col)}</g>' for i,col in enumerate(ink))+f'<g id="flower">{flower([p[3],p[4],"#edc3a8"])}</g></defs>'
def border_vines(p,seed):
    rng=random.Random(seed)
    pieces=[]
    for side in [0,1]:
        fronds=[path('M-3 145Q8 112 6 76T9 0','none',p[2],1.7)]
        for j in range(10):
            y=j*15
            fronds.append(use('leaf'+str(j%3),f'translate(9 {y}) rotate({rng.uniform(25,75):.1f}) scale({rng.uniform(.32,.68):.2f})'))
        if seed%3==side:fronds.append(use('flower','translate(15 97) scale(.43)'))
        pieces.append(group(fronds,'translate(768 0) scale(-1 1)' if side else ''))
    return defs(p)+''.join(pieces)
for idx,p in enumerate(palettes):
    rng=random.Random(107+idx)
    base=defs(p)+rect(0,0,768,576,'url(#floor)')
    ground=[]
    for j in range(-10,26):
        ground.extend([path(f'M{j*56} 0l570 576','none',p[1],.8),path(f'M{j*56} 0l-570 576','none',p[1],.8)])
    for i in range(680):
        x,y=rng.uniform(0,768),rng.uniform(0,576)
        ground.append(path(f'M{x:.1f} {y:.1f}l{rng.uniform(1,5):.1f} -.7','none',p[2],rng.uniform(.3,.8)))
    base+=group(ground,'','opacity=".46"')
    for s in [0,1]:
        base+=group([path('M2-20V600H21V-20Z','#0a1c20'),path('M9-20V590M16-20V590','none','#779079',1.2)],'translate(768 0) scale(-1 1)' if s else '')
    # A curtained iron arch is visible at each corner beyond the planting.
    for side in [0,1]:
        iron=path('M0 164Q15 16 177 0M0 180Q25 23 189 0','none','#788976',1.8)
        for j in range(8): iron+=path(f'M{j*13} {81-j*8}l7 10','none','#9b9c7d',1.2)
        base+=group([iron], 'translate(768 0) scale(-1 1)' if side else '')
    base+=planting(rng,p,38)
    export(routes[idx]+'.avif',2048,1536,base,'768 576')
    export('foliage-'+str(idx)+'.webp',2048,384,border_vines(p,idx+18), '768 144')
for i,name in enumerate(['canopy','bloom']):
    export('foliage-'+name+'.webp',2048,384,border_vines(palettes[i],48+i),'768 144')

# Wings orient nose-up in the specimen cabinet, nose-down in flight.
kinds=['scout','tank','fast','shade','armored']
wings=[
'M-4-4C-19-13-43-32-53-27C-57-12-42 6-18 10L-6 7Z',
'M-4-4C-23-22-49-33-52-19C-52-4-47 9-35 13L-20 13-7 6Z',
'M-4-3C-18-15-39-37-53-43L-43-16-29 0-10 9Z',
'M-3-5C-21-9-30-28-55-29Q-49-16-49-5L-40-7-41 0-34-1-32 6-22 8-7 5Z',
'M-5-5L-28-25-47-28-55-17-49-7-46 6-35 12-10 9Z']
colors=[('#adcb92','#5d977f','#ecdb9a','#2e6968'),('#c2a678','#946654','#f3d9a6','#74504d'),('#87bcc9','#3a8298','#e3e1a3','#215d75'),('#b793c3','#74588a','#edcbdc','#503e68'),('#cc9264','#946448','#f3c58a','#68474c')]
def moth(k, flap=1, hit=False, elite=False):
    i=kinds.index(k);a,b,c,d=colors[i]
    wing=[]
    hind='M-5 0Q-22-1-33 10Q-39 26-23 27L-20 37-16 27Q-7 23-5 9Z'
    wing.append(path(hind,b,c,.8))
    wing.append(path('M-7 4Q-24 8-28 25M-11 8Q-21 17-21 27','none',d,1.6))
    wing.append(path(wings[i],a,c,1))
    wing.append(path('M-6 2Q-22-3-45-21Q-31-4-17 4Z',c))
    wing.append(path('M-11 5Q-28 3-44-11M-8 4Q-22-2-38-16','none',d,1.2))
    wing.append(path('M-12 5Q-21-1-29-11Q-26 1-33 4L-27 4-24 7Z',b))
    wing.append(path('M-8 4Q-25-3-47-21Q-42-10-37-4Q-30 2-23 4Q-15 6-8 4Z',b))
    for j in range(8):
        x=-12-j*4
        wing.append(path(f'M{x} {4-j*.85:.1f}q-2.8 -4.5-2.3 -7.5','none',c,.55))
        wing.append(circ(x,-3-j*2.35,.8+(j%3)*.2,d))
    wing.append(path('M-7 9Q-14 19-25 23Q-32 23-32 17Q-24 23-7 9Z',c))
    wing+= [circ(-32,-8,6.6,d,c,1.15),circ(-32,-8,3.8,b),circ(-33,-9,2.1,'#f8eabd')]
    for j in range(6):wing.append(circ(-14-j*5,-1-j*2.7,.88,c))
    if elite:wing.append(path('M-38-11l4-4 4 4-4 4Z','#fff2c6'))
    body=group(wing,f'scale({flap} 1)')+group(wing,f'scale({-flap} 1)')
    body+=path('M0-14C-8-12-6 14 0 28C6 13 8-11 0-14Z','#594845','#e8c99a',1)
    for j in range(4):body+=path(f'M-3 {j*4+1}q3 2 6 0','none','#d7bb88',1.4)
    body+=circ(0,-12,5,'#c2af87','#735c52',1)+path('M-2-16Q-8-26-16-24M2-16Q8-26 16-24','none','#dfcca6',1.3)
    if hit:body+=path('M0-20l3 5-3 5-3-5Z','#fff7db')
    return body
def lamp(kind,branch,level,phase):
    i=['amber','moon','prism'].index(kind)
    base='#655647';metal='#d3b77b';tint=['#efaf50','#bfdcde','#dea4db'][i]
    lampbase=path('M-16 17L-11 10H11L16 17 10 23H-10Z',base,metal,1.1)+path('M-9 12H9L7 5H-7Z','#3d4949',metal,1.1)
    for s in [-1,1]:
        lampbase+=group([path('M2 13Q18 7 19-9Q13 1 4 2Q12 4 2 10Z',metal,'#564c46',.8)],f'scale({s} 1)')
    if kind=='amber':
        head=path('M-11-18L-8 1 0 8 8 1 11-18Z','#ac713e',metal,1.3)+path('M0-20L-6-4 0 3 6-4Z','#ffe3a0')+path('M-15-18L-6-24H6L15-18 10-15H-10Z','#72604b',metal,1.1)+path('M-3-25l3-6 3 6Z',metal)+path('M-7-16l3 16M7-16 4 0','none','#6d5443',1.5)
    elif kind=='moon':
        head=path('M8-26C-16-23-20 1-3 5Q12 9 18-11Q6-2-2-12Q-7-19 8-26Z',tint,metal,1.2)+path('M-10-5Q-18-17-1-27','none','#507f88',2)+circ(7,-14,4,'#f9f1bd')
    else:
        head=path('M0-30L13-12 8 1 0 7-8 0-13-12Z','#946990',metal,1)+path('M0-30L-4-11 0 6 6-13Z',tint)+path('M0-30L13-12 6-13Z','#f5d6e8')+path('M-12-12H13M-7 2L8 0','none',metal,1)
    if level>1:
        for s in [-1,1]:
            head+=group([path('M11 7Q28-1 24-19L19-9 19-19 14-7Z' if branch in ['wide','pull','burst'] else 'M10 6L14-16 21-27 17-2Z',base,metal,1.4),circ(21,-17,2,tint)],f'scale({s} 1)')
    if level==3:head+=path('M-10-26L-8-33 0-29 8-33 10-26','none',metal,2)
    if phase>=4: head+=circ(0,-11,2+(phase%4), '#fff3cb')
    for j in range(level):lampbase+=circ((j-(level-1)/2)*5,17,1.6,tint)
    return lampbase+head
def row_frame(content,x,y,scale,rotate=0):
    return group([content],f'translate({x} {y}) rotate({rotate}) scale({scale})')
frames={}
rows=[]
def strip(name,poses,size):
    row=len(rows)
    for n,body in enumerate(poses):
        frames[f'{name}/{n}']={'frame':{'x':n*128,'y':row*128,'w':128,'h':128},'anchor':{'x':.5,'y':.5},'sourceSize':{'w':384,'h':384}}
    rows.append(''.join(row_frame(body,n*128+64,row*128+64,size) for n,body in enumerate(poses)))
for k in kinds:
    for state in ['fly','elite','hit']:
        strip(f'{k}/{state}',[moth(k,.8+.17*math.cos(n*math.pi/4),state=='hit',state=='elite') for n in range(8)],1.08)
for k,bs in [('amber',['wide','hot']),('moon',['pull','slow']),('prism',['beam','burst'])]:
    for lvl,branch in [(1,bs[0])]+[(l,b) for l in [2,3] for b in bs]:
        strip(f'{k}/{branch}/{lvl}',[lamp(k,branch,lvl,n) for n in range(8)],1.6)
    export(k+'-icon.webp',64,64,row_frame(lamp(k,bs[0],1,1),32,35,.89))
export('specimens.webp',1024,len(rows)*128,''.join(rows))
export('specimens-64.webp',512,len(rows)*64,''.join(rows),f'1024 {len(rows)*128}')
(OUT/'specimens.json').write_text(json.dumps({'frames':frames,'meta':{'image':'specimens.webp','size':{'w':1024,'h':len(rows)*128},'scale':1/3}},separators=(',',':')))
# Four strips of 32 frames. Each strip wraps on an 8-column grid.
effects=[]
for kind in ['beam','pollen','glow','leak']:
    for n in range(32):
        i=len(effects);pos=n/32
        if kind=='pollen': effect=''.join(circ(math.cos(j*2.39)*(3+pos*(16+j)),math.sin(j*2.39)*(3+pos*(16+j)),1.8*(1-pos)+.2,'#ead69b') for j in range(10))
        elif kind=='leak': effect=''.join(group([path(f'M0 {-4-pos*12}l3 -7-3 -5-3 5Z','#e58b7a')],f'rotate({j*45})') for j in range(8))
        elif kind=='glow':effect=''.join(circ(0,0,r*(.95+.05*math.cos(pos*6.28)),'none',c,sw) for r,c,sw in [(13,'#edc981',1),(17,'#ddaa6d',.5)])+circ(0,0,9,'url(#halo)')
        else:effect=path(f'M-28 0L-9 {-3*math.sin(pos*6.28):.2f} 5 1 28 0 2 3Z','#f3d9a8')
        effects.append(row_frame(effect,32+(i%8)*64,32+(i//8)*64,1))
export('effects.webp',512,1024,'<defs>'+grad('halo',['#f2d394','#6d9677','#27473d'],True)+'</defs>'+''.join(effects))
# Plate medallions function as engraved chapter seals.
for i in range(20):
    k=kinds[i//4]
    ring=circ(128,128,105,'#15322f','#b99e72',2)+circ(128,128,98,'none','#799582',.9)
    ticks=''.join(group([path('M128 27v6','none','#b99e72',1.3)],f'rotate({j*7.5} 128 128)') for j in range(48))
    frond=defs(palettes[i%4])+use('leaf1','translate(107 163) rotate(-68) scale(1.1)')+use('leaf1','translate(150 165) rotate(72) scale(1.1)')
    export(f'plaque-{i:02}.webp',1024,1024,ring+ticks+frond+row_frame(moth(k,1,False,i>=12),128,122,1.52),'256 256')
# Taxonomic marks: dot, double bar, chevrons, hollow eye and plated shield.
marks=['M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6Z','M7 9h10M7 15h10','M5 8l5 4-5 4m7-8 5 4-5 4','M3 12q9-12 18 0-9 12-18 0Z','M5 5h14v8l-7 6-7-6Z']
for kind,d in zip(kinds,marks):
    export(kind+'-mark.svg',24,24,path(d,'none','#f8eaca',2))
for name,d in [('entry','M4 5l8 7 8-7m-16 7 8 7 8-7'),('fork','M12 22v-9L5 4m7 9 7-9'),('turn','M3 6h13v9h-5m1-4-4 4 4 4'),('bend','M3 16q4-14 9-4t9-4'),('exit','M5 4h14v9l-7 7-7-7Z')]:
    export('path-'+name+'.svg',24,24,path(d,'none','#ecd39f',1.8))
for name,body in [('socket',circ(16,16,12,'none','#b5bb93',1)+circ(16,16,8,'none','#647f70',1)),('range',circ(16,16,13,'none','#d8cc99',1.5))]:
    export(name+'.svg',32,32,body)
# Engraved crescent disk and flowering branches behind the opening specimen.
p=palettes[0]; hero=defs(p)+rect(0,0,768,550,'url(#floor)')
for i in range(5): hero+=circ(384,255,194+i*7,'none','#82907a',.6 if i%2 else 1)
for i in range(72):hero+=group([path('M384 35v8','none','#b3ac7f',1.1)],f'rotate({i*5} 384 255)')
hero+=planting(random.Random(49),p,92)
hero+=row_frame(moth('scout',1.0,False,True),384,249,3.8)
export('frontispiece.avif',1280,920,hero,'768 550')
mask=rect(0,0,256,192,'#000')+rect(2,2,252,188,'#b1b1b1',4)+rect(5,5,246,182,'white',4)
export('light-mask.webp',256,192,mask,'256 192')
# Archive full-resolution sheets alongside the editable generator. Runtime display
# exports preserve the same indices and registration at mobile sampling density.
for row,(name,count) in enumerate([(k,3) for k in kinds]+[(k,5) for k in ['amber','moon','prism']]):
    start=row*3 if row<5 else 15+(row-5)*5
    export('master-'+name+'.webp',3072,384*count,group(rows[start:start+count],f'translate(0 {-128*start})'),f'1024 {128*count}')
for i,name in enumerate(['beam','pollen','glow','leak']):
    content='<defs>'+grad('halo',['#f2d394','#6d9677','#27473d'],True)+'</defs>'+group(effects[i*32:(i+1)*32],f'translate(0 {-256*i})')
    export('master-'+name+'.webp',4096,2048,content,'512 256')
subprocess.run(['node',str(HERE/'render.cjs')],input=json.dumps(jobs),text=True,check=True)
