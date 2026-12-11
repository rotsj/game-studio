// Run after npm ci in the game. Sharp comes from its locked build dependencies.
const sharp = require('../../../game-portfolio/games/20-dreadkeep/node_modules/sharp');
(async () => {
  for (const task of JSON.parse(require('node:fs').readFileSync(0, 'utf8')))
    await sharp(Buffer.from(task.svg), { limitInputPixels: 30e6 })
      .webp({ quality: 90, alphaQuality: 100 })
      .toFile(task.path);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
