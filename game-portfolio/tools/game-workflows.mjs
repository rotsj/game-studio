import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const games = JSON.parse(readFileSync(path.join(root, 'game-portfolio/games.json'), 'utf8'));
export const workflowFor = (game) => `# Maintained by game-portfolio/tools/game-workflows.mjs
name: ${game.slug.slice(0, 2)} - ${game.name}

on:
  push:
    branches: [main]
    paths: ['game-portfolio/games/${game.slug}/**']
  pull_request:
    branches: [main]
    paths: ['game-portfolio/games/${game.slug}/**']
  workflow_dispatch:
    inputs:
      deploy:
        description: 'Deploy this game to Cloudflare after verification (main only)'
        type: boolean
        required: false
        default: false

permissions:
  contents: read

concurrency:
  group: ${game.slug}-\${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: \${{ github.event_name != 'workflow_dispatch' || !inputs.deploy }}

jobs:
  game:
    uses: ./.github/workflows/_game-ci.yml
    with:
      game: ${game.slug}
      deploy: \${{ github.event_name == 'workflow_dispatch' && inputs.deploy == true }}
    secrets:
      CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
      CLOUDFLARE_ACCOUNT_ID: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
`;
export const manualTriggerFor = (entries) => `  workflow_dispatch:
    inputs:
      game:
        description: 'Select the game to verify or deploy'
        type: choice
        required: true
        options:
${entries.map((g) => `          - ${g.slug}`).join('\n')}
      deploy:
        description: 'Deploy to Cloudflare after verification (main only)'
        type: boolean
        required: false
        default: false
`;
if (import.meta.main) {
  const write = process.argv.includes('--write');
  for (const game of games) {
    const file = path.join(root, '.github/workflows', `${game.slug}.yml`);
    const expected = workflowFor(game);
    if (write) writeFileSync(file, expected);
    else if (readFileSync(file, 'utf8') !== expected) throw new Error(`Workflow drift: ${game.slug}`);
  }
  const sharedFile = path.join(root, '.github/workflows/_game-ci.yml');
  const shared = readFileSync(sharedFile, 'utf8');
  const generated = shared.replace(/\n  workflow_dispatch:[\s\S]*?(?=\n  workflow_call:)/, '').replace('on:\n', 'on:\n' + manualTriggerFor(games));
  if (write) writeFileSync(sharedFile, generated);
  else if (shared !== generated) throw new Error('Manual game dropdown drift');
  const known = new Set(games.map(g => `${g.slug}.yml`));
  for (const file of readdirSync(path.join(root, '.github/workflows')))
    if (/^\d\d-.*\.yml$/.test(file) && !known.has(file)) throw new Error(`Unregistered game workflow: ${file}`);
  console.log(`${write ? 'Wrote' : 'Verified'} ${games.length} isolated, manual-deployment game workflows.`);
}
