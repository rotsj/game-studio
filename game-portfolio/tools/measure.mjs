import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const catalog = JSON.parse(await readFile(path.join(root, 'catalog.json'), 'utf8'));
async function files(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    result.push(...(entry.isDirectory() ? await files(target) : [target]));
  }
  return result.sort();
}
async function json(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}
const measurements = [];
for (const game of catalog) {
  const directory = path.join(root, 'games', game.slug);
  const unit = await json(path.join(directory, 'evidence/unit-results.json'));
  const browser = await json(path.join(directory, 'evidence/browser-results.json'));
  if (
    !unit.success ||
    browser.stats.unexpected ||
    browser.stats.flaky ||
    browser.stats.skipped ||
    !browser.stats.expected
  ) {
    throw new Error(`${game.slug}: final evidence is not fully passing`);
  }
  const source = createHash('sha256');
  const areas = ['src', 'public', 'scripts'];
  try {
    if ((await stat(path.join(directory, 'functions'))).isDirectory()) areas.push('functions');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  for (const area of areas) {
    for (const file of await files(path.join(directory, area))) {
      source.update(path.relative(directory, file));
      source.update(await readFile(file));
    }
  }
  source.update(await readFile(path.join(directory, 'package-lock.json')));
  let rawBytes = 0,
    gzipBytes = 0;
  for (const file of await files(path.join(directory, 'dist'))) {
    if (path.basename(file) === '_headers') continue;
    const bytes = await readFile(file);
    rawBytes += bytes.length;
    gzipBytes += gzipSync(bytes, { level: 9 }).length;
  }
  const performance = {};
  for (const engine of ['chromium', 'webkit'])
    performance[engine] = await json(path.join(directory, `evidence/${engine}-performance.json`));
  measurements.push({
    slug: game.slug,
    name: game.name,
    unitTests: unit.numPassedTests,
    browserTests: browser.stats.expected,
    browserResults: browser.stats,
    sourceSha256: source.digest('hex'),
    build: await json(path.join(directory, 'dist/build-info.json')),
    rawBytes,
    gzipBytes,
    rawKiB: +(rawBytes / 1024).toFixed(1),
    gzipKiB: +(gzipBytes / 1024).toFixed(1),
    compressionNote:
      'Sum of gzip level-9 file sizes; excludes hosting _headers. Includes the full distribution, not a measured network transfer.',
    performance,
  });
}
await writeFile(
  path.join(root, 'evidence/build-measurements.json'),
  JSON.stringify(measurements, null, 2) + '\n',
);
console.log(`Measured ${measurements.length} independently built games.`);
