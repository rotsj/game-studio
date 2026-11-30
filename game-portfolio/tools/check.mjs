import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  games = JSON.parse(fs.readFileSync(path.join(root, 'games.json'))),
  arg = process.argv[2] || 'all',
  chosen = arg === 'all' ? games : games.filter((g) => g.slug === arg);
if (!chosen.length) throw Error(`Unknown game: ${arg}`);
for (const g of chosen)
  for (const s of ['lint', 'typecheck', 'test', 'build']) {
    const r = spawnSync('npm', ['run', s], {
      cwd: path.join(root, 'games', g.slug),
      stdio: 'inherit',
    });
    if (r.status) process.exit(r.status);
  }
