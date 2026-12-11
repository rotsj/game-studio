"""48 kHz mono room recordings and bureau Foley, synthesized from project recipes."""
import hashlib, json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT.parents[2]/'asset-production/tools'))
from audio import RATE, TAU, band, burst, clock, master, modes, page

CUES={
 'paper-1':('paper',.34,()),'paper-2':('paper',.40,()),'paper-3':('paper',.43,()),
 'record-pin':('brass',.26,(690,)),'relation-found':('glass',.88,(349,523)),
 'relation-absent':('felt',.34,(185,)),'unavailable':('felt',.40,(220,165)),
 'bank':('brass',.62,(294,440)),'wager':('wax',.58,(185,233)),
 'withdraw':('wax',.38,(208,165)),'correct-seal':('glass',1.0,(330,415,494)),
 'false-theory':('tear',.65,(156,123)),'integrity-zero':('tear',1.18,(174,131,87)),
 'case-clear':('glass',1.40,(262,330,392,523)),'dossier-unlock':('brass',.93,(349,415,523)),
 'archive-closed':('glass',1.64,(262,330,392,494,523)),'open-drawer':('wood',.40,(146,)),
 'close-drawer':('wood',.34,(116,))}
ROOMS=('rain-window','clock-office','night-stacks')

def room(index,seed):
    # All modulation completes whole cycles over the 75 second period. Nearby clock
    # attacks are kept away from the boundary while the background air wraps.
    t=clock(75);n=len(t);rng=np.random.default_rng(seed)
    air=band(n,rng,[695,415,310][index],[340,190,154][index])*(.09+.025*np.cos(TAU*t/75))
    rain=band(n,rng,2800,1240)*(.035+.01*np.sin(TAU*t/25))
    result=air+rain*[1,.48,.25][index]
    ticks=clock(.13)
    for k in range(75):
        k0=round((k+.31)*RATE)
        tone=modes(ticks,[(930+130*(k%2),.20),(1825,.06)])*burst(ticks,.002,.013)
        result[k0:k0+len(ticks)]+=tone*[.4,1,.65][index]
    for k in range(18):
        t0=round(rng.uniform(.25,74.55)*RATE);p=clock(.35)
        result[t0:t0+len(p)]+=np.sin(TAU*rng.uniform(310,680)*p)*burst(p,.002,.032)*rng.uniform(.02,.07)
    return result

def foley(kind,t,notes,seed):
    rng=np.random.default_rng(seed)
    if kind=='paper': return page(t*(.87+.09*(seed%3)),rng)+.1*band(len(t),rng,3600,600)*burst(t,.067,.028)
    decay={'brass':.088,'glass':.19,'felt':.046,'wax':.075,'tear':.082,'wood':.069}[kind]
    noise=band(len(t),rng,{'brass':1720,'glass':2650,'felt':320,'wax':540,'tear':2400,'wood':430}[kind],480)
    result=noise*burst(t,.003,.022)*(.68 if kind=='tear' else .23)
    for k,note in enumerate(notes):
        at=.008+k*(t[-1]*.46/max(1,len(notes)-1));p=t-at
        result+=modes(p,[(note,.55),(note*2.013,.185),(note*3.47,.07)])*burst(t,at,decay)
    if kind=='tear':result+=noise*burst(t,.081,.088)*.41
    return result

out=ROOT/'public/archive/sound';out.mkdir(parents=True,exist_ok=True)
manifest=[]
with tempfile.TemporaryDirectory() as work:
    for i,name in enumerate([*CUES,*ROOMS]):
        loop=name in ROOMS;seed=192609+i;db=-16 if loop else -7
        if loop:s=room(ROOMS.index(name),seed);kind='rain, clock, archive air'
        else:
            kind,duration,notes=CUES[name]
            s=foley(kind,clock(duration),notes,seed)
            s[:96]*=np.linspace(0,1,96);s[-960:]*=np.linspace(1,0,960)
        s-=s.mean();s*=10**(db/20)/max(abs(s.min()),s.max())
        wav=Path(work)/'source.wav';master(wav,s);target=out/(name+'.ogg')
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(wav),'-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1','-c:a','libopus','-b:a','32k' if loop else '64k',str(target)],check=True)
        manifest.append(dict(id=name,role=kind,kind='original-programmatic',seed=seed,rate=RATE,channels=1,duration=len(s)/RATE,
                             loop=[0,len(s)] if loop else None,peakDbFS=db,sha256=hashlib.sha256(target.read_bytes()).hexdigest()))
(ROOT/'scripts/production/cues.json').write_text(json.dumps(manifest,indent=2)+'\n')
