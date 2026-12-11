"""Engraved trial profiles, compass stamp and launcher family in the journal palette."""
from pathlib import Path
import math
import subprocess
ROOT=Path(__file__).resolve().parents[2]/'public'
shapes=['stack','stack','offset','span','lean','stack','shelter','span','offset','lean','shelter','span','stack','span','offset','lean','shelter','shelter','span','offset','shelter','span','lean','shelter']
for i,objective in enumerate(shapes):
    curve=[]
    for row in range(8):
        pts=[(x,round(16+4*row + (.17*x)+math.sin(x*.076+row*.16+i)*5 + math.cos(x*.027+i*.27)*6,2)) for x in range(0,193,3)]
        curve.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in pts)+'"/>')
    mark={'stack':'M66 49h32m-28-5h23m-18-5h14','span':'M61 49v-13h6v13m28 0v-13h6v13M60 33h42','shelter':'M64 49V37h6v12m24 0V37h6v12M62 36l18-12 22 12','lean':'m65 47 29-8m-27 4 22-6m-20 1 17-5','offset':'M60 49h33m-36-5h28m-31-5h23'}[objective]
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 64"><rect width="192" height="64" fill="#e6dfc9"/><g fill="none" stroke="#bcbba1" stroke-width=".8">{"".join(curve)}</g><path d="{mark}" fill="none" stroke="#4e604a" stroke-width="2.6"/><path d="M136 12v40m-4-36h8m-8 32h8" stroke="#9c674b" fill="none"/><circle cx="136" cy="{17+i%8*4}" r="2.5" fill="#a65c38"/></svg>'
    (ROOT/f'field/trial-{i+1}.svg').write_text(svg)
icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="8" fill="#354c43"/><circle cx="68" cy="27" r="13" fill="#e6be83"/><path d="M7 72 26 44l8 9 15-24 34 40 10-10v29H7Z" fill="#77867a"/><path d="m22 74 9-9 33-1 13 7-5 5H25Z" fill="#d2bd97"/><path d="m33 58 8-7 19 1 8 6-4 5-27-1Z" fill="#a97756"/><path d="m40 48 3-8 12-1 8 6-3 5Z" fill="#e3d4b8"/></svg>'
(ROOT/'icon.svg').write_text(icon)
for name,size in [('icon-192.png',192),('icon-512.png',512),('apple-touch-icon.png',180)]:
    subprocess.run(['inkscape',str(ROOT/'icon.svg'),'-o',str(ROOT/name),'-w',str(size),'-h',str(size)],check=True)
