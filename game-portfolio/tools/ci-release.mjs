import { execFile as nodeExecFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';

const execFile = promisify(nodeExecFile);
const ROOT = path.resolve(import.meta.dirname, '../..');
const MAX_VERIFY_ATTEMPTS = 12;
const VERIFY_DELAY_MS = 5000;
const FETCH_TIMEOUT_MS = 10000;

export class ReleaseError extends Error {}

function requireEnv(env, name) {
  if (!env[name]) throw new ReleaseError(`${name} is required`);
  return env[name];
}

function jsonc(text) {
  return JSON.parse(text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''));
}

export async function releaseGame(options = {}) {
  const env = options.env ?? process.env;
  const root = options.root ?? ROOT;
  const slug = requireEnv(env, 'GAME_SLUG');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.includes('..'))
    throw new ReleaseError(`Unsafe GAME_SLUG: ${slug}`);
  const games = JSON.parse(await fs.readFile(path.join(root, 'game-portfolio', 'games.json'), 'utf8'));
  if (!games.some((game) => game.slug === slug)) throw new ReleaseError(`Unknown GAME_SLUG: ${slug}`);
  const directory = path.join(root, 'game-portfolio', 'games', slug);
  const relative = path.relative(path.join(root, 'game-portfolio', 'games'), directory);
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new ReleaseError(`Unsafe game directory: ${slug}`);
  const config = jsonc(await fs.readFile(path.join(directory, 'wrangler.jsonc'), 'utf8'));
  if (typeof config.name !== 'string' || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(config.name))
    throw new ReleaseError(`Invalid Pages project name in ${slug}/wrangler.jsonc`);
  return { slug, directory, projectName: config.name };
}

function appendGithubFile(file, line, io = fs) {
  return file ? io.appendFile(file, `${line}\n`) : Promise.resolve();
}

export async function checkCurrent(options = {}) {
  const env = options.env ?? process.env;
  const fetcher = options.fetch ?? fetch;
  const releaseSha = requireEnv(env, 'RELEASE_SHA');
  const repository = requireEnv(env, 'GITHUB_REPOSITORY');
  const token = requireEnv(env, 'GH_TOKEN');
  const api = (env.GITHUB_API_URL ?? 'https://api.github.com').replace(/\/$/, '');
  let response;
  try {
    response = await fetcher(`${api}/repos/${repository}/git/ref/heads/main`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    await appendGithubFile(env.GITHUB_OUTPUT, 'current=false', options.io);
    throw new ReleaseError(`Cannot read main ref: ${error.message}`);
  }
  if (!response.ok) {
    await appendGithubFile(env.GITHUB_OUTPUT, 'current=false', options.io);
    throw new ReleaseError(`Cannot read main ref: GitHub returned HTTP ${response.status}`);
  }
  const mainSha = (await response.json())?.object?.sha;
  const current = typeof mainSha === 'string' && mainSha === releaseSha;
  await appendGithubFile(env.GITHUB_OUTPUT, `current=${current}`, options.io);
  return current;
}

function parseJsonOutput(output) {
  const start = output.indexOf('[');
  const end = output.lastIndexOf(']');
  if (start < 0 || end < start) throw new ReleaseError('Wrangler did not return a Pages project list');
  return JSON.parse(output.slice(start, end + 1));
}

function projectOrigin(project) {
  if (typeof project['Project Domains'] !== 'string')
    throw new ReleaseError('Wrangler did not return project domains');
  const domain = project['Project Domains']
    .split(',')
    .map((entry) => entry.trim())
    .find((entry) => /^[a-z0-9][a-z0-9-]{0,62}\.pages\.dev$/.test(entry));
  if (!domain) throw new ReleaseError('Wrangler did not return a valid pages.dev domain');
  return `https://${domain}`;
}

export async function deploy(options = {}) {
  const env = options.env ?? process.env;
  const game = options.game ?? (await releaseGame(options));
  if (env.GITHUB_EVENT_NAME !== 'workflow_dispatch')
    throw new ReleaseError('Deployment is limited to workflow_dispatch');
  if (env.GITHUB_REF !== 'refs/heads/main') throw new ReleaseError('Deployment is limited to refs/heads/main');
  const sha = requireEnv(env, 'GITHUB_SHA');
  if (requireEnv(env, 'RELEASE_SHA') !== sha) throw new ReleaseError('RELEASE_SHA must exactly match GITHUB_SHA');
  requireEnv(env, 'CLOUDFLARE_API_TOKEN');
  requireEnv(env, 'CLOUDFLARE_ACCOUNT_ID');
  const run = options.execFile ?? execFile;
  const wrangler = path.join(game.directory, 'node_modules', '.bin', 'wrangler');
  const list = async () => parseJsonOutput((await run(wrangler, ['pages', 'project', 'list', '--json'], { cwd: game.directory })).stdout);
  let projects = await list();
  let project = projects.find((entry) => entry['Project Name'] === game.projectName);
  if (!project) {
    await run(
      wrangler,
      ['pages', 'project', 'create', game.projectName, '--force', '--production-branch', 'main'],
      { cwd: game.directory },
    );
    projects = await list();
    project = projects.find((entry) => entry['Project Name'] === game.projectName);
    if (!project) throw new ReleaseError(`Pages project ${game.projectName} was not listed after creation`);
  }
  await run(
    wrangler,
    ['pages', 'deploy', 'dist', '--project-name', game.projectName, '--branch', 'main', '--commit-hash', sha],
    { cwd: game.directory },
  );
  const origin = projectOrigin(project);
  await appendGithubFile(env.GITHUB_ENV, `PRODUCTION_ORIGIN=${origin}`, options.io);
  return { origin, project };
}

async function responseBytes(fetcher, url) {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  const response = await fetcher(url, { signal, headers: { 'cache-control': 'no-cache' } });
  if (!response.ok) throw new ReleaseError(`${url} returned HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

export async function verify(options = {}) {
  const env = options.env ?? process.env;
  const game = options.game ?? (await releaseGame(options));
  const origin = requireEnv(env, 'PRODUCTION_ORIGIN').replace(/\/$/, '');
  if (!/^https:\/\/[a-z0-9][a-z0-9-]*\.pages\.dev$/.test(origin))
    throw new ReleaseError('PRODUCTION_ORIGIN must be an HTTPS pages.dev origin');
  const local = await Promise.all([
    fs.readFile(path.join(game.directory, 'dist', 'build-info.json')),
    fs.readFile(path.join(game.directory, 'dist', 'sw.js')),
  ]);
  const fetcher = options.fetch ?? fetch;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  let lastError;
  for (let attempt = 1; attempt <= MAX_VERIFY_ATTEMPTS; attempt++) {
    try {
      const [buildInfo, worker] = await Promise.all([
        responseBytes(fetcher, `${origin}/build-info.json`),
        responseBytes(fetcher, `${origin}/sw.js`),
      ]);
      if (!buildInfo.equals(local[0]) || !worker.equals(local[1]))
        throw new ReleaseError('Production bytes do not match the verified build');
      const line = `✅ [${game.projectName} production verified](${origin})`;
      await appendGithubFile(env.GITHUB_STEP_SUMMARY, line, options.io);
      return { origin, attempts: attempt };
    } catch (error) {
      lastError = error;
      if (attempt < MAX_VERIFY_ATTEMPTS) await sleep(VERIFY_DELAY_MS);
    }
  }
  throw new ReleaseError(`Production verification failed after ${MAX_VERIFY_ATTEMPTS} attempts: ${lastError.message}`);
}

export async function main(command, options = {}) {
  if (command === 'validate') return releaseGame(options);
  if (command === 'current') return checkCurrent(options);
  if (command === 'deploy') return deploy(options);
  if (command === 'verify') return verify(options);
  throw new ReleaseError('Usage: ci-release.mjs <validate|current|deploy|verify>');
}

if (import.meta.main) {
  try {
    await main(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
