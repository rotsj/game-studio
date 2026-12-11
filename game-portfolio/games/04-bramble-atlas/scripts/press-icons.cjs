const sharp = require('sharp');
const path = require('node:path');
const publicDir = path.resolve(__dirname, '../public');
const icons = [
  [192, 'icon-192.png'],
  [512, 'icon-512.png'],
  [180, 'apple-touch-icon.png'],
].map(([size, file]) =>
  sharp(path.join(publicDir, 'icon.svg')).resize(size, size).png().toFile(path.join(publicDir, file)),
);
// A small bitmap tile avoids repeatedly rasterizing SVG grain as each journal page opens.
const paper = path.resolve(__dirname, '../src/paper');
Promise.all([...icons, sharp(paper + '.svg').png().toFile(paper + '.png')]).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
