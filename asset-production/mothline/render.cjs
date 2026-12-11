// SVG authored at logical size, rasterized at export size so wing veins remain crisp.
const fs = require('node:fs');
const path = require('node:path');
let sharp;
try {
  sharp = require('../../game-portfolio/arcade/node_modules/sharp');
} catch {
  sharp = require('sharp');
}
const dest = path.resolve(__dirname, '../../game-portfolio/games/07-mothline/public/nocturne');
(async () => {
  for (const { file, svg } of JSON.parse(fs.readFileSync(0, 'utf8'))) {
    const folder = file.startsWith('master-') ? path.join(__dirname, 'masters') : dest;
    fs.mkdirSync(folder, { recursive: true });
    const input = sharp(Buffer.from(svg), { limitInputPixels: 36e6 });
    if (file.endsWith('.avif'))
      await input.avif({ quality: 62, effort: 3 }).toFile(path.join(folder, file));
    else
      await input
        .webp({ quality: 90, alphaQuality: 100, effort: 3 })
        .toFile(path.join(folder, file));
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
