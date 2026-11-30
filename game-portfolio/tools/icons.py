"""Render original app-specific icons and synchronize standalone launch colors."""
from pathlib import Path
import json
import re
import subprocess
ROOT=Path(__file__).resolve().parents[1]
ART={
'01-tideglass':('#ffffff','#1672dc','<rect x="12" y="12" width="76" height="76" rx="14" fill="#cae9f7"/><path d="M28 71V31H68V66" fill="none" stroke="#1672dc" stroke-width="13" stroke-linecap="round"/><circle cx="28" cy="71" r="11" fill="#1672dc" stroke="white" stroke-width="4"/><rect x="58" y="57" width="21" height="21" rx="4" fill="#ee4253" stroke="white" stroke-width="4"/><circle cx="48" cy="31" r="9" fill="#ffcf32" stroke="white" stroke-width="3"/>'),
'02-kilnkeeper':('#245cb5','#ffcc55','<path d="M0 79Q50 60 100 79V100H0Z" fill="#56ac43"/><path d="M26 78V42Q26 12 50 12Q74 12 74 42V78Z" fill="#e86e37" stroke="#ffcf5c" stroke-width="5"/><path d="M37 77V54Q50 35 63 54V77Z" fill="#26385f"/><path d="M42 57H58L56 71H44Z" fill="#ffcf5c"/><path d="M27 35H72M26 45H73M38 25V35M57 35V45" stroke="#b4442d" stroke-width="3"/>'),
'03-rookwake':('#10275f','#ff513d','<g fill="#2e7dd6"><path d="M12 16H34V38H12ZM39 16H61V38H39ZM66 16H88V38H66ZM12 43H34V65H12ZM66 43H88V65H66ZM12 70H34V92H12ZM39 70H61V92H39ZM66 70H88V92H66Z"/></g><path d="M34 23H43V35H48V23H57V35H62V23H71V47L62 54V72H71V81H29V72H38V54L29 47V23Z" fill="#ff513d" stroke="#fff3d7" stroke-width="3"/>'),
'04-bramble-atlas':('#c6eff7','#e54482','<rect x="23" y="18" width="52" height="68" rx="8" fill="#f3b825" stroke="#142e58" stroke-width="4" transform="rotate(-12 50 50)"/><rect x="25" y="14" width="52" height="68" rx="8" fill="white" stroke="#142e58" stroke-width="4" transform="rotate(7 50 50)"/><path d="M37 65Q25 31 66 27Q76 65 37 65Z" fill="#e54482"/><path d="M38 67L61 36M49 51L43 42" fill="none" stroke="#142e58" stroke-width="3"/><circle cx="67" cy="71" r="8" fill="#ffd347" stroke="#142e58" stroke-width="3"/>'),
'05-countercurrent':('#073c6c','#ff742a','<path d="M0 28Q30 10 65 25T110 20M-10 76Q20 62 59 72T110 66" fill="none" stroke="#1cb6e1" stroke-width="14"/><path d="M15 63L85 38 55 74H22Z" fill="#ff742a" stroke="#fff5dc" stroke-width="3"/><path d="M47 47L57 26 68 39" fill="#11315d" stroke="#fff5dc" stroke-width="3"/><path d="M16 76L4 82M25 83L9 89" stroke="white" stroke-width="4" stroke-linecap="round"/>'),
'06-bellwether':('#0b0f1e','#f638a5','<circle cx="50" cy="48" r="33" fill="none" stroke="#f638a5" stroke-width="10"/><path d="M16 48H84" stroke="#2ce6f2" stroke-width="3"/><path d="M27 76V61M42 82V56M57 82V62M72 76V50" stroke="#fff4c9" stroke-width="7"/><circle cx="35" cy="34" r="6" fill="#2ce6f2"/><circle cx="65" cy="34" r="6" fill="#ffde35"/>'),
'07-mothline':('#39c5ec','#f34ab2','<path d="M0 66Q50 35 100 67V100H0Z" fill="#67c848"/><path d="M49 47Q13 6 14 43Q15 67 43 62Q19 87 42 84L50 64L58 84Q81 87 57 62Q85 67 86 43Q87 6 51 47Z" fill="#f34ab2" stroke="#fff3ba" stroke-width="4"/><path d="M50 40V70M50 43L41 31M50 43L59 31" stroke="#1e3e76" stroke-width="5" stroke-linecap="round"/><circle cx="29" cy="44" r="8" fill="#ffd53d"/><circle cx="71" cy="44" r="8" fill="#ffd53d"/>'),
'08-cairnfall':('#e8edf0','#f67c24','<path d="M12 83H88" stroke="#25384c" stroke-width="8"/><path d="M20 62L70 55 76 76 26 81Z" fill="#35475b"/><path d="M35 38L81 44 78 61 32 55Z" fill="#64798c"/><path d="M26 20H66V39H26Z" fill="#f67c24" stroke="white" stroke-width="3"/><path d="M16 16V82M87 16V82" stroke="#16a7d8" stroke-width="2" stroke-dasharray="4 5"/>'),
'09-the-ninth-seal':('#14273f','#ddaf4a','<path d="M20 15H68L80 27V84H20Z" fill="#e6bd62"/><path d="M68 15V29H80M29 34H60M29 43H68M29 52H54" fill="none" stroke="#283e57" stroke-width="4"/><path d="M7 61L41 41 56 67 22 87Z" fill="#278e8a" stroke="#a1e0c6" stroke-width="3"/><circle cx="65" cy="70" r="17" fill="#c8483f" stroke="#14273f" stroke-width="3"/><path d="M60 60H65V80M71 60V80" stroke="#ffdc83" stroke-width="3"/>'),
'10-foldgarden':('#f4a8ba','#8044ba','<path d="M18 51L50 35 82 51V75L50 91 18 75Z" fill="#8044ba"/><path d="M50 67L82 51V75L50 91Z" fill="#632a9f"/><path d="M18 51L50 35 82 51 50 67Z" fill="#fff0da"/><path d="M40 45V23Q50 6 60 23V45" fill="none" stroke="#ffe9b5" stroke-width="7"/><path d="M69 49V35" stroke="#683694" stroke-width="4"/><path d="M69 17L81 32 69 45 57 32Z" fill="#ffd448"/><circle cx="32" cy="51" r="5" fill="#ef4775"/>'),
}
registry=json.loads((ROOT/'games.json').read_text())
for game in registry:
 slug=game['slug'];bg,fg,shapes=ART[slug];public=ROOT/'games'/slug/'public'
 svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="{bg}"/>{shapes}</svg>'
 (public/'icon.svg').write_text(svg)
 for name,n in [('icon-192.png',192),('icon-512.png',512),('apple-touch-icon.png',180)]:
  subprocess.run(['magick','-density','384','-background',bg,str(public/'icon.svg'),'-resize',f'{n}x{n}','-strip','-depth','8','-colors','256','PNG8:'+str(public/name)],check=True)
 manifest=json.loads((public/'manifest.webmanifest').read_text());manifest.update(background_color=bg,theme_color=bg);(public/'manifest.webmanifest').write_text(json.dumps(manifest,indent=2)+'\n')
 index=ROOT/'games'/slug/'index.html';html=index.read_text();html=re.sub(r'(<meta name="theme-color" content=")[^"]+',lambda m:m.group(1)+bg,html);index.write_text(html)
 game.update(background=bg,foreground=fg)
(ROOT/'games.json').write_text(json.dumps(registry,indent=2)+'\n')
