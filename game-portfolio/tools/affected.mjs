import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const games = JSON.parse(fs.readFileSync(path.join(root, 'games.json')));
const all = games.map((g) => g.slug);
export const affected = (files) =>
  files.some((f) => !f.startsWith('game-portfolio/games/'))
    ? all
    : all.filter((s) => files.some((f) => f.startsWith(`game-portfolio/games/${s}/`)));
if (import.meta.main) {
  const [base = 'HEAD~1', head = 'HEAD'] = process.argv.slice(2);
  let files;
  try {
    files = execFileSync('git', ['diff', '--name-only', base, head], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .filter(Boolean);
  } catch {
    files = all.map((s) => `game-portfolio/games/${s}/`);
  }
  console.log(JSON.stringify(affected(files)));
}
