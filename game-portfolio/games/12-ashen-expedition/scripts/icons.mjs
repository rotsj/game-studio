import { execFileSync } from 'node:child_process';
execFileSync('python', ['scripts/art/icon.py'], { stdio: 'inherit' });
