import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const local = createRequire(import.meta.url);
let sharp;
try {
  sharp = local('../../../arcade/node_modules/sharp');
} catch {
  sharp = local('sharp');
}
const source = await readFile('public/icon.svg');
for (const [size, name] of [
  [192, 'icon-192'],
  [512, 'icon-512'],
  [180, 'apple-touch-icon'],
]) {
  await sharp(source, { density: 400 })
    .resize(size, size)
    .png()
    .toFile('public/' + name + '.png');
}
