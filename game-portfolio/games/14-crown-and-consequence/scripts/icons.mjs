import { execFileSync } from 'node:child_process';
for (const [size,name] of [[192,'icon-192'],[512,'icon-512'],[180,'apple-touch-icon']]) execFileSync('magick',['-background','none','public/icon.svg','-resize',`${size}x${size}`,`PNG8:public/${name}.png`]);
