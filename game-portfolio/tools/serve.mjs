import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  g = JSON.parse(fs.readFileSync(path.join(root, 'games.json'))).find(
    (x) => x.slug === process.argv[2],
  );
if (!g) throw Error('Usage: node tools/serve.mjs <game slug>');
spawn('npm', ['run', 'dev', '--', '--port', String(g.port)], {
  cwd: path.join(root, 'games', g.slug),
  stdio: 'inherit',
}).on('exit', (c) => process.exit(c || 0));
