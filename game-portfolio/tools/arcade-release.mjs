import { execFile as nodeExecFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';

const execFile = promisify(nodeExecFile);
const ROOT = path.resolve(import.meta.dirname, '../..');
const MAX_VERIFY_ATTEMPTS = 12;
const VERIFY_DELAY_MS = 5000;
const FETCH_TIMEOUT_MS = 10000;

export class ArcadeReleaseError extends Error {}

function requireEnv(env, name) {
  if (!env[name]) throw new ArcadeReleaseError(`${name} is required`);
  return env[name];
}

function appendGithubFile(file, line, io = fs) {
  return file ? io.appendFile(file, `${line}\n`) : Promise.resolve();
}

function jsonc(text) {
  // Match strings first so route globs and URLs cannot be mistaken for comments.
  const uncommented = text.replace(/"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\n\r]*/g, (token) =>
    token.startsWith('"') ? token : '',
  );
  return JSON.parse(
    uncommented.replace(/"(?:\\.|[^"\\])*"|,\s*(?=[}\]])/g, (token) =>
      token.startsWith('"') ? token : '',
    ),
  );
}

export function routeFor(slug) {
  const route = slug.replace(/^\d\d-/, '');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route))
    throw new ArcadeReleaseError(`Invalid game slug: ${slug}`);
  return route;
}

export async function releaseArcade(options = {}) {
  const root = options.root ?? ROOT;
  const directory = path.join(root, 'game-portfolio', 'arcade');
  const config = jsonc(await fs.readFile(path.join(directory, 'wrangler.jsonc'), 'utf8'));
  if (config.name !== 'small-worlds-arcade')
    throw new ArcadeReleaseError('arcade Wrangler name must be small-worlds-arcade');
  if (
    config.main !== 'worker.ts' ||
    config.assets?.directory !== './dist' ||
    config.assets?.binding !== 'ASSETS'
  )
    throw new ArcadeReleaseError('arcade Wrangler config must serve dist with the ASSETS binding');
  if (
    !Array.isArray(config.kv_namespaces) ||
    !config.kv_namespaces.some((entry) => entry.binding === 'LEADERBOARD')
  )
    throw new ArcadeReleaseError('arcade Wrangler config must bind LEADERBOARD');
  const games = JSON.parse(
    await fs.readFile(path.join(root, 'game-portfolio', 'games.json'), 'utf8'),
  );
  if (!Array.isArray(games) || games.length === 0)
    throw new ArcadeReleaseError('games.json must contain games');
  for (const game of games) routeFor(game.slug);
  return { root, directory, config, games };
}

export async function validatedBuild(arcade) {
  let site;
  try {
    site = JSON.parse(
      await fs.readFile(path.join(arcade.directory, 'dist', 'site-build.json'), 'utf8'),
    );
  } catch (error) {
    throw new ArcadeReleaseError(`Cannot read verified site-build.json: ${error.message}`);
  }
  if (
    !site ||
    typeof site !== 'object' ||
    site.verifiedGames !== true ||
    !Array.isArray(site.games)
  )
    throw new ArcadeReleaseError('site-build.json must record verifiedGames: true and every game');
  if (site.games.length !== arcade.games.length)
    throw new ArcadeReleaseError('site-build.json must contain every registered game exactly once');
  const expected = new Map(arcade.games.map((game) => [game.slug, game]));
  const seen = new Set();
  for (const entry of site.games) {
    if (
      !entry ||
      typeof entry.slug !== 'string' ||
      typeof entry.path !== 'string' ||
      typeof entry.version !== 'string'
    )
      throw new ArcadeReleaseError('site-build.json contains an invalid game entry');
    if (
      !expected.has(entry.slug) ||
      seen.has(entry.slug) ||
      entry.path !== `/games/${routeFor(entry.slug)}/`
    )
      throw new ArcadeReleaseError('site-build.json games do not exactly match games.json');
    seen.add(entry.slug);
    let info;
    try {
      info = JSON.parse(
        await fs.readFile(
          path.join(arcade.directory, 'dist', 'games', routeFor(entry.slug), 'build-info.json'),
          'utf8',
        ),
      );
    } catch (error) {
      throw new ArcadeReleaseError(`Cannot read ${entry.slug} build-info.json: ${error.message}`);
    }
    if (!info || info.version !== entry.version)
      throw new ArcadeReleaseError(`${entry.slug} build-info.json does not match site-build.json`);
  }
  if (seen.size !== expected.size)
    throw new ArcadeReleaseError('site-build.json must contain every registered game exactly once');
  return site;
}

function workerOrigin(output) {
  const urls = [
    ...String(output).matchAll(/https:\/\/[a-z0-9][a-z0-9-]*\.[a-z0-9-]+\.workers\.dev\/?/gi),
  ].map((match) => match[0].replace(/\/$/, ''));
  if (urls.length !== 1)
    throw new ArcadeReleaseError('Wrangler did not report exactly one workers.dev production URL');
  return urls[0];
}

async function executeDeploy(arcade, run, options = {}) {
  const wrangler = path.join(arcade.directory, 'node_modules', '.bin', 'wrangler');
  const args = ['deploy'];
  if (options.message) args.push('--message', options.message);
  if (options.dryRun) args.push('--dry-run');
  let result;
  try {
    result = await run(wrangler, args, { cwd: arcade.directory });
  } catch (error) {
    throw new ArcadeReleaseError(`Cloudflare Worker deploy failed: ${error.message}`);
  }
  if (options.dryRun) return { dryRun: true };
  return { origin: workerOrigin(`${result.stdout ?? ''}\n${result.stderr ?? ''}`) };
}

export async function deploy(options = {}) {
  const env = options.env ?? process.env;
  if (!['push', 'workflow_dispatch'].includes(env.GITHUB_EVENT_NAME))
    throw new ArcadeReleaseError('Deployment is limited to push or workflow_dispatch');
  if (env.GITHUB_REF !== 'refs/heads/main')
    throw new ArcadeReleaseError('Deployment is limited to refs/heads/main');
  const sha = requireEnv(env, 'GITHUB_SHA');
  if (requireEnv(env, 'RELEASE_SHA') !== sha)
    throw new ArcadeReleaseError('RELEASE_SHA must exactly match GITHUB_SHA');
  requireEnv(env, 'CLOUDFLARE_API_TOKEN');
  requireEnv(env, 'CLOUDFLARE_ACCOUNT_ID');
  const arcade = options.arcade ?? (await releaseArcade(options));
  await validatedBuild(arcade);
  const run = options.execFile ?? execFile;
  const { origin } = await executeDeploy(arcade, run, { message: `game-studio ${sha}` });
  await appendGithubFile(env.GITHUB_ENV, `PRODUCTION_ORIGIN=${origin}`, options.io);
  return { origin };
}

export async function publishLocal(options = {}) {
  const env = options.env ?? process.env;
  const arcade = options.arcade ?? (await releaseArcade(options));
  const run = options.execFile ?? execFile;
  const node = options.node ?? process.execPath;
  const log = options.log ?? console.log;
  const gate = async (label, command, args) => {
    log(label);
    const result = await run(command, args, { cwd: arcade.directory });
    if (result?.stdout?.trim()) log(result.stdout.trim());
  };
  try {
    await gate('Verifying and building all registered games…', node, [
      '../tools/arcade-build.mjs',
      '--check',
    ]);
    await gate('Checking arcade code and release gates…', 'npm', ['run', 'check']);
    await gate('Testing the combined site in Chromium and WebKit…', 'npm', ['run', 'test:e2e']);
  } catch (error) {
    throw new ArcadeReleaseError(`Local release verification failed: ${error.message}`);
  }
  log('Validating the Cloudflare upload…');
  await executeDeploy(arcade, run, { dryRun: true });
  await validatedBuild(arcade);
  log('Publishing the verified arcade…');
  const { origin } = await executeDeploy(arcade, run, { message: 'local verified release' });
  log(`Checking deployed bytes at ${origin}…`);
  await verify({ ...options, arcade, env: { ...env, PRODUCTION_ORIGIN: origin } });
  return { origin };
}

async function responseBytes(fetcher, url) {
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'cache-control': 'no-cache' },
  });
  if (!response.ok) throw new ArcadeReleaseError(`${url} returned HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

export async function verify(options = {}) {
  const env = options.env ?? process.env;
  const arcade = options.arcade ?? (await releaseArcade(options));
  await validatedBuild(arcade);
  const origin = requireEnv(env, 'PRODUCTION_ORIGIN').replace(/\/$/, '');
  if (!/^https:\/\/[a-z0-9][a-z0-9-]*\.[a-z0-9-]+\.workers\.dev$/.test(origin))
    throw new ArcadeReleaseError('PRODUCTION_ORIGIN must be an HTTPS workers.dev origin');
  const expected = [
    {
      publicPath: '/site-build.json',
      file: path.join(arcade.directory, 'dist', 'site-build.json'),
    },
    ...arcade.games.flatMap((game) => {
      const route = routeFor(game.slug);
      return ['build-info.json', 'sw.js'].map((file) => ({
        publicPath: `/games/${route}/${file}`,
        file: path.join(arcade.directory, 'dist', 'games', route, file),
      }));
    }),
  ];
  const local = await Promise.all(expected.map((entry) => fs.readFile(entry.file)));
  const fetcher = options.fetch ?? fetch;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  let lastError;
  for (let attempt = 1; attempt <= MAX_VERIFY_ATTEMPTS; attempt++) {
    try {
      const remote = await Promise.all(
        expected.map((entry) => responseBytes(fetcher, `${origin}${entry.publicPath}`)),
      );
      const mismatch = remote.findIndex((value, index) => !value.equals(local[index]));
      if (mismatch >= 0)
        throw new ArcadeReleaseError(
          `Production bytes do not match ${expected[mismatch].publicPath}`,
        );
      await appendGithubFile(
        env.GITHUB_STEP_SUMMARY,
        `✅ [Small Worlds arcade production verified](${origin})`,
        options.io,
      );
      return { origin, attempts: attempt, files: expected.length };
    } catch (error) {
      lastError = error;
      if (attempt < MAX_VERIFY_ATTEMPTS) await sleep(VERIFY_DELAY_MS);
    }
  }
  throw new ArcadeReleaseError(
    `Production verification failed after ${MAX_VERIFY_ATTEMPTS} attempts: ${lastError.message}`,
  );
}

export async function main(command, options = {}) {
  if (command === 'validate') return releaseArcade(options);
  if (command === 'deploy') return deploy(options);
  if (command === 'publish-local') return publishLocal(options);
  if (command === 'verify') return verify(options);
  throw new ArcadeReleaseError('Usage: arcade-release.mjs <validate|deploy|publish-local|verify>');
}

if (import.meta.main) {
  try {
    const result = await main(process.argv[2]);
    if (result?.origin) console.log(`Small Worlds verified: ${result.origin}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
