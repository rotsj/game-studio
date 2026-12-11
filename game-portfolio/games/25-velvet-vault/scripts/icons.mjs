// The maskable icon shares the title case's editable geometry and lighting.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cwd = fileURLToPath(
  new URL('../../../../asset-production/velvet-vault/', import.meta.url),
);
execFileSync('python3', ['-c', 'from workshop import plates; plates()'], {
  cwd,
  stdio: 'inherit',
});
