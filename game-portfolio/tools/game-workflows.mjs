import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const games = JSON.parse(readFileSync(path.join(root, 'game-portfolio/games.json'), 'utf8'));
export const manualTriggerFor = (entries) => `  workflow_dispatch:
    inputs:
      game:
        description: 'Select the game to verify'
        type: choice
        required: true
        options:
${entries.map((g) => `          - ${g.slug}`).join('\n')}
`;
if (import.meta.main) {
  const write = process.argv.includes('--write');
  const workflowDir = path.join(root, '.github/workflows');
  const sharedFile = path.join(workflowDir, '_game-ci.yml');
  const shared = readFileSync(sharedFile, 'utf8');
  const generated = shared
    .replace(/\n  workflow_dispatch:[\s\S]*?(?=\n  workflow_call:)/, '')
    .replace('on:\n', 'on:\n' + manualTriggerFor(games));
  if (write) writeFileSync(sharedFile, generated);
  else if (shared !== generated) throw new Error('Manual game dropdown drift');
  for (const file of readdirSync(workflowDir)) {
    if (/^\d\d-.*\.yml$/.test(file)) {
      if (write) rmSync(path.join(workflowDir, file));
      else throw new Error(`Redundant per-game workflow: ${file}`);
    }
  }
  console.log(
    `${write ? 'Updated' : 'Verified'} shared game workflow dropdown for ${games.length} games.`,
  );
}
