"""Engraved exhibit copperplates. The coordinates refer to a 300 × 230 print bed."""
import math
from xml.sax.saxutils import escape

INK, CREAM, GOLD, MID, RED = "#252e41", "#eedbb2", "#c5a26c", "#8c795f", "#9d4537"

def path(d, fill=CREAM, stroke=INK, width=2):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"/>'

def line(x,y,a,b,color=INK,w=1):
    return path(f"M{x} {y}L{a} {b}","none",color,w)

def ellipse(x,y,rx,ry,fill="none",stroke=INK,w=2):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>'

def rect(x,y,w,h,fill="none",stroke=INK,sw=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'

def text(x,y,value,size=12,color=INK,anchor="middle",family="serif",spacing=0):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-family="{family}" font-size="{size}" letter-spacing="{spacing}" fill="{color}">{escape(value)}</text>'

def group(body,transform):
    return f'<g transform="{transform}">{body}</g>'

def hatch(d,fill=CREAM,pattern="fine"):
    return path(d,fill)+path(d,f"url(#{pattern})",INK,1)

DEFS='<defs><pattern id="fine" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 4L4 0M3 5L5 3" fill="none" stroke="#434552" stroke-width=".75"/></pattern><pattern id="dark" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 3L3 0M2 4L4 2" stroke="#303449" stroke-width="1.25"/></pattern></defs>'

def rays(cx,cy,inner,outer,count,col):
    return ''.join(line(cx+math.cos(a)*inner,cy+math.sin(a)*inner,cx+math.cos(a)*outer,cy+math.sin(a)*outer,col,.8) for a in [2*math.pi*i/count for i in range(count)])

def wax(cx,cy,r,ink=RED):
    pts=[(cx+r*(1+.055*math.sin(5*a)+.035*math.cos(9*a))*math.cos(a),cy+r*(1+.04*math.sin(3*a))*math.sin(a)) for a in [i*math.pi/48 for i in range(96)]]
    return path('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in pts)+'Z',ink,INK,2)+ellipse(cx,cy,r*.78,r*.78,'none',CREAM,1)+ellipse(cx,cy,r*.69,r*.69,'none',CREAM,.7)+text(cx,cy+r*.22,"IX",r*.78,CREAM)

def pen():
    return group(hatch('M85 180Q82 157 125 121Q156 80 239 34Q227 69 190 96L198 85Q163 122 128 145L136 132Q102 165 85 180Z')+path('M65 199Q116 154 211 64','none',INK,2)+''.join(path(f'M{89+i*7} {169-i*6}q11 -20 17 -31','none',INK,.9) for i in range(14)),'rotate(-4 150 115)')

def document(kind,rng):
    body=hatch('M69 34L227 26L241 186L83 200Z',GOLD)+path('M61 27L219 20L233 178L75 191Z')
    body+=group(''.join(line(83,y,198 if y<140 else 164,y, MID,1) for y in range(62,157,13))+
                line(85,48,199,48,INK,2)+line(85,52,199,52)+
                (''.join(line(x,61,x,155,MID,.8) for x in (93,157,179)) if kind in ('ledger','calendar','register') else '')+
                ''.join(path(f'M83 {y}q11 -3 13 0t15 -1t11 1t9 -2t11 0','none',INK,.9) for y in range(73,134,26)), 'rotate(-4 145 100)')
    if kind=='telegram':
        body+=group(rect(45,98,190,40,CREAM,INK,2)+text(140,126,'TELEGRAPH',19,INK,spacing=2),'rotate(-12 135 118)')
    elif kind=='carbon':
        body+=hatch('M108 64L228 82L209 189L91 171Z',MID,'dark')
    elif kind in ('testimony','memo'):
        body+=group(pen(),'translate(102 8) scale(.63 .85)')
    elif kind=='calendar':
        body+=group(rect(112,86,75,60,CREAM)+''.join(line(112,y,187,y) for y in range(96,145,10))+''.join(line(x,86,x,146) for x in range(123,186,11)),'rotate(-4 150 100)')
    elif kind=='label':
        body+=group(hatch('M109 87H207L222 109L207 131H109Z')+ellipse(207,109,4,4)+line(120,105,192,105)+line(120,113,177,113),'rotate(-14 150 110)')
    else: body+=wax(190,148,15)
    return body

def book(rng):
    body=hatch('M39 59Q96 29 142 54Q190 25 245 48L263 163Q207 152 156 190Q104 163 56 184Z',MID,'dark')
    for s in range(4,-1,-1):
        body+=group(path('M38 52Q92 29 141 51L154 170Q98 150 53 174Z')+path('M141 51Q188 19 245 40L257 157Q201 145 154 170Z'),f'translate(0 {s*2})')
    body+=path('M140 53Q153 114 154 170','none',GOLD,3)
    for i in range(10):
        y=65+i*9
        body+=path(f'M{52+i*.85} {y}q31 -12 66 -4m39 -5q30 -14 70 -11','none',MID,.9)
    body+=path('M204 34l9 0 12 86 -8 -5 -5 5Z',RED)+group(pen(),'translate(93 63) scale(.62 .63)')
    # Thin, broken impressions follow the curved leaf. They are pen strokes, never a second transcript.
    for i in range(7):
        y=75+i*11
        for side in range(2):
            x=(59 if not side else 160)+i
            for j in range(6):
                xx=x+j*8
                body+=path(f'M{xx} {y-2*math.sin(j*.6)-side*10}q1 -3 2 -1t3 -1l1 1','none',INK,.65)
    body+=path('M55 170q41 -19 94 -2m-90 4q40 -17 85 -3m23 -3q45 -24 85 -17','none',MID,.8)
    return body

def envelope():
    return group(hatch('M40 56H248V172H40Z',GOLD)+path('M44 50H249V166H44Z')+path('M45 164l81 -75 33 -1 88 76','none')+path('M43 52l98 79q5 3 12 -2l96 -78Z')+''.join(path(f'M{47+i*3} {59+i*2.5}l89 66','none',MID,.6) for i in range(3))+wax(146,127,22),'rotate(-8 145 115)')

def bottle():
    b=hatch('M104 79L117 68V42H180V69L198 83L209 168Q207 183 192 187L109 188Q94 183 94 170Z',GOLD)
    b+=path('M114 75q30 10 69 -2l10 13q-44 13 -85 0Z',CREAM,INK,1)
    b+=ellipse(148,42,32,8,CREAM)+hatch('M116 33Q147 24 181 33V53Q150 60 116 53Z',MID,'dark')
    b+=ellipse(149,33,32,8,GOLD)+ellipse(147,32,26,4,'none',MID,1)
    for y in (55,59,64,69):
        b+=path(f'M117 {y}q30 8 63 0','none',INK,1.3)
    b+=path('M95 127Q150 113 207 124V170Q151 186 96 173Z',INK)
    b+=path('M114 91Q149 86 187 91L191 157Q152 167 109 160Z',CREAM)
    b+=path('M117 95Q149 91 184 95l4 59q-33 10 -76 3Z','none',MID,.8)
    b+=ellipse(150,124,27,24)+ellipse(150,124,22,19,'none',MID,1)
    b+=text(150,129,'IX',18)+text(151,153,'B U R E A U',5,INK)
    for i in range(5):b+=path(f'M{101+i*2} 94l-4 40m{91+i} -45l5 57','none',CREAM,.7)
    for y in [170,174,179,183]:b+=path(f'M102 {y}q46 10 100 -2','none',GOLD,.8)
    return b

def clock():
    body=ellipse(152,29,17,14,CREAM,INK,3)+ellipse(152,29,10,9)+rect(144,36,16,15,GOLD)+ellipse(151,119,72,73,GOLD,INK,3)+ellipse(151,116,65,66,CREAM)+ellipse(151,116,60,61)+rays(151,116,55,59,60,INK)+ellipse(151,116,44,44,'none',MID,.8)
    for i,n in enumerate(['XII','III','VI','IX']):
        a=i*math.pi/2;body+=text(151+math.sin(a)*48,120-math.cos(a)*48,n,11)
    # Catalogued clockwork viewed from its reverse. No invented dial time.
    body+=ellipse(151,117,25,25,GOLD)+rays(151,117,21,26,26,INK)+ellipse(151,117,15,15,CREAM)+ellipse(151,117,4,4,INK)
    return body

def key():
    return group(ellipse(93,92,34,32,GOLD,INK,3)+ellipse(93,92,23,21,CREAM)+ellipse(93,92,16,15,GOLD)+hatch('M119 84H231V95H219V114H210V104H203V116H193V95H119Z',GOLD)+line(130,87,224,87,CREAM,2),'rotate(-28 150 110)')

def hand():
    return hatch('M39 168Q55 144 78 136Q93 128 106 108L129 73Q135 62 142 69Q147 76 139 87L130 106L169 66Q178 53 184 61Q189 67 178 79L151 111L195 79Q205 71 209 80Q213 86 203 93L166 122L206 103Q218 100 217 109Q216 115 205 120L165 141Q141 165 115 173L93 195Z')+path('M62 181L94 141M99 142Q126 134 141 109M108 156Q134 151 151 133','none',INK,1.7)+hatch('M31 175L58 148L98 186L78 214Z',MID,'dark')+ellipse(75,193,4,4,GOLD)

def tube():
    return group(hatch('M66 70Q76 52 93 58L218 118Q235 130 224 145Q216 158 200 151L72 92Q61 86 66 70Z',GOLD)+ellipse(80,76,15,21,CREAM)+ellipse(80,76,9,15,MID)+path('M83 58l127 60m-132 -29l126 59','none')+path('M193 110q18 23 -6 33m12 -30q16 21 -4 33','none'), 'rotate(-22 148 110)')

def rosette(x,y,r,n=9):
    return ''.join(ellipse(x+r*.36*math.cos(i*2*math.pi/n),y+r*.36*math.sin(i*2*math.pi/n),r*.59,r*.59,'none',MID,.8) for i in range(n))+ellipse(x,y,r,r,'none',INK,2)+ellipse(x,y,r*.84,r*.84,'none',INK,.8)

def mapplate():
    b=path('M45 64L106 39L160 59L235 39L253 156L185 188L123 159L57 181Z')+path('M106 39L123 159M160 59L185 188','none',MID)
    for i in range(12):
        b+=path(f'M{60+i*1.1} {75+i*7}q25 -25 45 -14t57 8t69 -6','none',MID,.75)
    return b+rosette(193,109,27,6)+rays(193,109,24,29,24,INK)+path('M193 72l6 33 -6 4 -6 -4Z',INK)

def objectplate(kind,rng):
    if kind in ['ledger','register','testimony','memo','telegram','calendar','carbon','label','invoice']:return document(kind,rng)
    if kind=='book':return book(rng)
    if kind=='letter':return envelope()
    if kind=='ink':return bottle()
    if kind=='clock':return clock()
    if kind=='key':return key()
    if kind=='hand':return hand()
    if kind=='tube':return tube()
    if kind=='map':return mapplate()
    if kind=='seal':return group(wax(150,115,68),'rotate(-13 150 115)')+path('M100 153l-13 30 19 -3 9 10 12 -27Z',RED)
    if kind=='ash':return ellipse(149,144,91,36,MID)+ellipse(148,134,90,35,GOLD)+ellipse(148,134,70,23,INK)+''.join(ellipse(rng.randrange(106,185),rng.randrange(124,147),rng.randrange(2,7),2,MID,MID,.4) for _ in range(45))+group(rect(114,118,98,5,CREAM)+ellipse(116,120,7,5,RED),'rotate(-23 146 121)')
    if kind=='hearth':return hatch('M62 57H238V174H61Z',MID)+hatch('M54 46H244V61H54Z',GOLD)+path('M97 174V99Q149 57 204 99V174Z',INK)+''.join(line(x,119,x,165,GOLD,3) for x in range(103,201,11))+line(88,153,213,153,GOLD,4)
    if kind=='phone':return hatch('M68 165L99 123H206L235 167V178H67Z',MID)+ellipse(152,135,37,19,CREAM)+rays(152,135,13,22,10,INK)+hatch('M78 80Q112 32 187 46Q204 50 215 68L199 87Q186 84 179 69Q130 61 107 85L106 98L82 107Z',INK)+path('M207 74q31 8 15 35t-7 32','none',INK,4)
    if kind=='ladder':return group(hatch('M99 28h9v164h-9ZM173 28h9v164h-9Z',GOLD)+''.join(rect(104,y,74,7,GOLD) for y in range(48,180,21)),'rotate(17 145 111)')
    if kind=='glass':return hatch('M69 158L82 81L150 40L149 108L206 74L219 137L161 171L128 154L98 183Z',CREAM)+path('M82 81l46 73 21 -46m-21 46 78 -80m-57 34 12 63','none',MID,2)
    if kind=='press':return hatch('M75 163H221V182H75Z',MID)+hatch('M90 164V53Q91 39 105 40H168V55H113V163Z',GOLD)+rect(155,35,13,77,GOLD)+ellipse(162,122,31,9,GOLD)+rect(150,111,24,9,GOLD)+path('M120 32L210 17','none',INK,7)+ellipse(210,17,6,6,GOLD)+ellipse(120,32,6,6,GOLD)
    if kind=='typewriter':return hatch('M53 145L79 90H211L242 147V168H53Z',MID)+rect(76,80,143,17,INK)+rect(91,39,109,43,CREAM)+ellipse(149,147,72,7,GOLD)+''.join(ellipse(x+(y%3)*2,y,7,5,CREAM) for y in (105,117,129) for x in range(85,218,16))
    if kind=='fern':
        b=path('M81 182Q155 139 198 43','none',INK,3)
        for i in range(12):
            x=95+i*8;y=173-i*10
            b+=hatch(f'M{x} {y}q-30 -16 -22 -39q17 7 22 39Z',GOLD)+hatch(f'M{x} {y}q24 -24 42 -20q-4 18 -42 20Z',GOLD)
        return b
    if kind=='bell':return hatch('M87 153Q113 133 119 83Q122 54 150 49Q180 56 184 86Q188 127 214 153Z',GOLD)+ellipse(151,153,66,14,CREAM)+ellipse(151,161,13,14,MID)+ellipse(151,49,9,12,GOLD)+path('M120 109q21 13 61 0m-78 32q38 14 92 0','none',INK)
    if kind=='radio':return hatch('M67 70Q68 58 79 58H224L235 174H61Z',MID)+rect(82,76,119,65,CREAM)+''.join(line(90,y,193,y,INK,2) for y in range(84,135,6))+ellipse(96,156,9,9,GOLD)+ellipse(198,156,9,9,GOLD)+line(209,57,183,16,INK,2)
    if kind=='lens':return group(hatch('M154 139L221 182L228 170L163 127Z',GOLD)+ellipse(126,99,47,50,GOLD,INK,3)+ellipse(126,99,39,41,CREAM)+ellipse(126,99,34,37,'none',MID)+path('M96 98Q99 77 119 71','none',MID,2),'rotate(7 150 115)')
    if kind=='ring':return ellipse(151,126,56,46,GOLD,INK,3)+ellipse(151,128,42,31,CREAM)+hatch('M102 97L118 65L165 54L188 77L179 100L136 112Z',GOLD)+ellipse(146,84,24,14,MID)+text(147,88,'IX',13,CREAM)
    if kind=='portrait':return hatch('M78 34H217V184H78Z',GOLD)+rect(85,41,125,136,CREAM)+ellipse(147,110,49,58,INK)+path('M109 144Q114 124 134 123L137 116Q126 104 129 88Q126 62 153 68Q169 68 170 88L174 96L168 98Q168 113 155 116L156 124Q177 128 184 147Q151 174 109 144Z',GOLD)
    if kind=='waves':
        b=path('M41 168H255L255 122Q207 150 178 104Q155 122 137 107Q97 148 41 130Z',MID)
        for i in range(9):b+=path(f'M48 {137+i*3}q21 9 46 0t47 -7t47 5t58 -3','none',CREAM,.9)
        return b+path('M150 123V61L195 116Z',GOLD)+path('M146 117V75L113 117Z',CREAM)+path('M105 125H202L186 137H119Z',INK)
    raise ValueError(kind)

# Case rows follow the six authored record IDs in order, never their shuffled display order.
MOTIFS=[
 ['letter','register','book','ink','testimony','clock'],
 ['telegram','ash','calendar','hearth','ledger','lens'],
 ['ledger','tube','memo','seal','phone','key'],
 ['map','map','lens','ledger','clock','ladder'],
 ['carbon','register','typewriter','calendar','ledger','memo'],
 ['seal','book','map','letter','press','register'],
 ['map','fern','key','glass','ladder','memo'],
 ['bell','clock','key','radio','bell','memo'],
 ['invoice','carbon','waves','hand','lens','testimony'],
 ['label','invoice','portrait','ring','register','ink'],
 ['tube','lens','register','telegram','testimony','tube'],
 ['letter','ledger','map','seal','memo','register']]
