import { execFileSync } from 'node:child_process';
for (const [size, name] of [
  [192, 'icon-192'],
  [512, 'icon-512'],
  [180, 'apple-touch-icon'],
]) {
  execFileSync('inkscape', [
    'public/icon.svg',
    '--export-width=' + size,
    '--export-height=' + size,
    '--export-filename=public/' + name + '.png',
  ]);
}
