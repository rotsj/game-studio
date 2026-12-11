import sharp from 'sharp';
for (const [size, name] of [
  [192, 'icon-192'],
  [512, 'icon-512'],
  [180, 'apple-touch-icon'],
]) {
  await sharp('public/icon.svg', { density: 144 })
    .resize(size, size)
    .png()
    .toFile('public/' + name + '.png');
}
