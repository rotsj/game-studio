// The same master paths produce the install icon and the three UI inspection sheets.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import renderer from '../image.cjs';
import { icons } from '../../game-portfolio/games/01-tideglass/src/art.ts';
const here=fileURLToPath(new URL('./',import.meta.url));
const dest=fileURLToPath(new URL('../../game-portfolio/games/01-tideglass/public/',import.meta.url));
const ticks=Array.from({length:60},(_,i)=>
  `<path transform="rotate(${i*6} 256 256)" d="M256 71v${i%5===0?13:5}" stroke="#c6a579" stroke-width="${i%5===0?3:2}"/>`).join('');
const icon=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><linearGradient id="night" x2="0" y2="1"><stop stop-color="#293b4b"/><stop offset="1" stop-color="#122530"/></linearGradient><clipPath id="glass"><circle cx="256" cy="256" r="165"/></clipPath></defs>
<rect width="512" height="512" fill="#162532"/><circle cx="256" cy="256" r="195" fill="url(#night)" stroke="#d3b184" stroke-width="5"/><circle cx="256" cy="256" r="171" fill="none" stroke="#88785f" stroke-width="2"/>${ticks}
<g clip-path="url(#glass)">
<circle cx="240" cy="179" r="55" fill="#e2bb8a"/><circle cx="240" cy="179" r="60" fill="none" stroke="#e2bb8a"/>
<path d="M90 321q105-29 171-12t164-12v125H89Z" fill="#315665"/>
<path d="m140 347 36-16 20-2 18-12 15 1 11-7 11 1 13-9 13-1 18 2 13-7 13 3 28-11 24 6 55-17v43l-60-6-94 15-63 2Z" fill="#142932" stroke="#a59983" stroke-width="2"/>
<path d="m230 314 12-132h31l17 128Z" fill="#e2cfad" stroke="#25343c" stroke-width="3"/><path d="m238 216 39-12 2 15-43 14Zm-4 49 48-15 2 17-52 15Z" fill="#9d6253"/>
<path d="m271 182 18 128h-12l-17-128Z" fill="#6a6761" opacity=".36"/>
<path d="M237 180h42v-9h-42Z" fill="#bba681" stroke="#23333a" stroke-width="2"/><path d="M240 171v-28h33v28Z" fill="#f3dba4" stroke="#3d4242" stroke-width="4"/><path d="M250 145v25m12-25v25" stroke="#6b695e" stroke-width="3"/>
<path d="m233 143 23-19 24 19Z" fill="#a96c55" stroke="#443f3d" stroke-width="3"/><path d="M256 124v-10m-26 56v-8h52v8" fill="none" stroke="#574d45" stroke-width="2"/>
<path d="M251 312v-20q6-10 12 0v19Zm1-111v-9h5v9Z" fill="#26353b"/>
<path d="M87 353q34-4 57-1t46-4m-59 24q43-8 66-3t50-4m-20-17q48-8 94-7m-65 29q55-12 97-10m-205 34q72-11 106-8m47-1 52-6" fill="none" stroke="#95b5ad" stroke-width="3" stroke-linecap="round"/>
</g></svg>`;
await writeFile(join(dest,'icon.svg'),icon+'\n');
for(const [size,name] of [[192,'icon-192'],[512,'icon-512'],[180,'apple-touch-icon']]){
  await renderer.writeImage({svg:icon,width:size,height:size,out:join(dest,name+'.png')});
}
const out=join(here,'interface');
await mkdir(out,{recursive:true});
for(const size of [24,32,48]){
  const body=Object.entries(icons).map(([name,paths],i)=>
    `<svg id="${name}" x="${i*size}" width="${size}" height="${size}" viewBox="0 0 24 24"><g fill="none" stroke="#f0e2c6" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${paths}</g></svg>`).join('');
  await writeFile(join(out,`icons-${size}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" width="${Object.keys(icons).length*size}" height="${size}">${body}</svg>\n`);
}
