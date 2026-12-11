import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { CARDS, ARCS, ENDINGS, TRAITS } from '../../src/content.ts';

const files = [];
for (const directory of [
  'public/court',
  'public/court/cast',
  'public/sound',
  'public/type',
  'src/plates',
]) {
  for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (entry.isFile()) files.push(directory + '/' + entry.name);
  }
}
files.push(
  'public/apple-touch-icon.png',
  'public/icon-192.png',
  'public/icon-512.png',
  'public/icon.svg',
);
const assets = await Promise.all(
  files.map(async (path) => {
    const bytes = await readFile(path);
    return { path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  }),
);
const cards = CARDS.map((c) => ({
  id: c.id,
  speaker: c.character,
  court: ARCS.find((a) => a.id === c.arc).era,
  ...(c.conditional ? { favour: 'variant-' + c.id, revealedBy: c.conditional.flag } : {}),
  ...(c.left.delay || c.right.delay ? { promiseSeal: c.id } : {}),
}));
const index = {
  source: 'See ASSET-LICENSES.md for original artwork, score and OFL font records.',
  imageGeometry: {
    portrait: [768, 819],
    court: [1920, 1080],
    waxRegister: [2560, 1280],
    waxCell: [256, 256],
  },
  waxOrder: [...TRAITS, ...ENDINGS, ...CARDS.filter((c) => c.left.delay || c.right.delay)].map(
    (c) => c.id,
  ),
  cards,
  assets,
};
await writeFile('scripts/court/inventory.json', JSON.stringify(index, null, 2) + '\n');
