// Pinned Sharp is supplied by the game's lockfile. Rasterize at the export resolution.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('../../../game-portfolio/games/04-bramble-atlas/node_modules/sharp');
sharp.concurrency(1);
(async () => {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const jobs = JSON.parse(Buffer.concat(chunks).toString());
  for (const {markup, out} of jobs) {
    await fs.mkdir(path.dirname(out), {recursive:true});
    const img = sharp(Buffer.from(markup));
    if (out.endsWith('.avif')) await img.avif({quality:58, effort:3}).toFile(out);
    else await img.webp({quality:82, alphaQuality:95, effort:4}).toFile(out);
  }
})().catch(err => {console.error(err); process.exitCode = 1;});
