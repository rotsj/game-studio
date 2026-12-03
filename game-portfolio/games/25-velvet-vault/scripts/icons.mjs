import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const directory = mkdtempSync(join(tmpdir(), 'velvet-icon-'));
const palette = join(directory, 'palette.png');
try {
  execFileSync('magick', [
    '-size',
    '1x1',
    'xc:#0d241c',
    'xc:#16382c',
    'xc:#f6eedc',
    'xc:#e6b84c',
    'xc:#e63946',
    '+append',
    palette,
  ]);
  for (const [size, name] of [
    [192, 'icon-192'],
    [512, 'icon-512'],
    [180, 'apple-touch-icon'],
  ])
    execFileSync('magick', [
      '-background',
      '#0d241c',
      'public/icon.svg',
      '-resize',
      `${size}x${size}`,
      '-dither',
      'None',
      '-remap',
      palette,
      `PNG8:public/${name}.png`,
    ]);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
