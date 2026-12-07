import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outputPath =
  /(^|\/)(node_modules|dist|build|evidence|coverage|\.nyc_output|test-results|playwright-report|blob-report|audit-screenshots|\.cache|\.vite|\.vitest|\.wrangler)(\/|$)|\.(?:log|tsbuildinfo)$/;
const artifactAction = /\bactions\/(?:upload|download)-artifact@/;

export class HygieneError extends Error {
  constructor(errors) {
    super(errors.join('\n'));
    this.errors = errors;
  }
}

const repositoryRoot = (root) => path.resolve(root ?? path.resolve(import.meta.dirname, '../..'));

function readGames(root) {
  const file = path.join(root, 'game-portfolio', 'games.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function trackedFiles(root) {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
}

function workflowFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return workflowFiles(file);
    return /\.ya?ml$/.test(entry.name) ? [file] : [];
  });
}

function ignored(root, candidate) {
  const result = spawnSync('git', ['check-ignore', '--no-index', '--quiet', '--', candidate], {
    cwd: root,
    stdio: 'ignore',
  });
  if (result.error) throw result.error;
  return result.status === 0;
}

function samples(slug) {
  const base = `game-portfolio/games/${slug}`;
  return {
    ignored: [
      `${base}/evidence/ci-result.json`,
      `${base}/evidence/fail.json`,
      `${base}/dist/assets/index.js`,
      `${base}/build/manifest.json`,
      `${base}/coverage/lcov.info`,
      `${base}/.nyc_output/out.json`,
      `${base}/test-results/failure.png`,
      `${base}/playwright-report/index.html`,
      `${base}/blob-report/report.zip`,
      `${base}/node_modules/vite/index.js`,
      `${base}/.cache/result.json`,
      `${base}/.vite/deps/chunk.js`,
      `${base}/.vitest/cache.json`,
      `${base}/.wrangler/state/v3.json`,
      `${base}/runtime.log`,
      `${base}/tsconfig.tsbuildinfo`,
    ],
    allowed: [
      `${base}/src/main.ts`,
      `${base}/src/levels/generated.ts`,
      `${base}/public/icon.svg`,
      `${base}/package.json`,
    ],
  };
}

export function runHygiene(options = {}) {
  const root = repositoryRoot(options.root);
  const errors = [];
  const tracked = trackedFiles(root);
  const generated = tracked.filter((file) => outputPath.test(file));
  if (generated.length)
    errors.push(
      `Tracked generated output is forbidden:\n${generated.map((file) => `  ${file}`).join('\n')}`,
    );

  for (const file of workflowFiles(path.join(root, '.github', 'workflows'))) {
    if (artifactAction.test(fs.readFileSync(file, 'utf8')))
      errors.push(`Workflow artifact action is forbidden: ${path.relative(root, file)}`);
  }

  for (const { slug } of readGames(root)) {
    const checks = samples(slug);
    for (const candidate of checks.ignored)
      if (!ignored(root, candidate)) errors.push(`${candidate} must be ignored`);
    for (const candidate of checks.allowed)
      if (ignored(root, candidate)) errors.push(`${candidate} must remain trackable`);
  }

  if (errors.length) throw new HygieneError(errors);
  return { games: readGames(root).length, tracked: tracked.length };
}

if (import.meta.main) {
  try {
    const result = runHygiene();
    console.log(
      `Repository hygiene passed: ${result.games} games, ${result.tracked} tracked files.`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
