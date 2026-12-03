import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const directory = mkdtempSync(join(tmpdir(), 'redline-icon-'));
const palette = join(directory, 'palette.png');
try {
  execFileSync('magick', [
    '-size',
    '1x1',
    'xc:#12131a',
    'xc:#1f222e',
    'xc:#f2f5f7',
    'xc:#feae34',
    'xc:#e43b44',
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
      'none',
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
