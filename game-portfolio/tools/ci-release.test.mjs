import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkCurrent, deploy, ReleaseError, releaseGame, verify } from './ci-release.mjs';

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ci-release-'));
  const game = path.join(root, 'game-portfolio', 'games', '01-demo');
  await fs.mkdir(path.join(game, 'dist'), { recursive: true });
  await fs.writeFile(path.join(root, 'game-portfolio', 'games.json'), JSON.stringify([{ slug: '01-demo' }]));
  await fs.writeFile(path.join(game, 'wrangler.jsonc'), '{ "name": "demo-pages" }');
  await fs.writeFile(path.join(game, 'dist', 'build-info.json'), '{"version":"abc"}');
  await fs.writeFile(path.join(game, 'dist', 'sw.js'), 'worker bytes');
  return { root, game };
}

async function withFixture(run) {
  const value = await fixture();
  try {
    return await run(value);
  } finally {
    await fs.rm(value.root, { recursive: true, force: true });
  }
}

test('rejects unsafe and unlisted slugs', async () =>
  withFixture(async ({ root }) => {
    await assert.rejects(() => releaseGame({ root, env: { GAME_SLUG: '../01-demo' } }), ReleaseError);
    await assert.rejects(() => releaseGame({ root, env: { GAME_SLUG: '02-other' } }), /Unknown GAME_SLUG/);
  }));

test('current gate writes false when main moved and rejects bad GitHub responses', async () => {
  const output = [];
  const env = {
    RELEASE_SHA: 'expected',
    GITHUB_REPOSITORY: 'org/repo',
    GH_TOKEN: 'token',
    GITHUB_OUTPUT: 'output',
    GITHUB_API_URL: 'https://github.example/api/v3',
  };
  const io = { appendFile: async (_file, line) => output.push(line) };
  let requested;
  assert.equal(
    await checkCurrent({
      env,
      io,
      fetch: async (url, init) => {
        requested = url;
        assert.ok(init.signal);
        return new Response(JSON.stringify({ object: { sha: 'newer' } }));
      },
    }),
    false,
  );
  assert.equal(requested, 'https://github.example/api/v3/repos/org/repo/git/ref/heads/main');
  assert.deepEqual(output, ['current=false\n']);
  await assert.rejects(
    () => checkCurrent({ env, io, fetch: async () => new Response('nope', { status: 503 }) }),
    /HTTP 503/,
  );
  assert.equal(output.at(-1), 'current=false\n');
});

test('manual deploy gate rejects non-manual, moved-ref, and mismatched-SHA runs before invoking Wrangler', async () =>
  withFixture(async ({ root }) => {
    let called = false;
    const execFile = async () => {
      called = true;
    };
    await assert.rejects(
      () =>
        deploy({
          root,
          env: { GAME_SLUG: '01-demo', GITHUB_EVENT_NAME: 'push' },
          execFile,
        }),
      /workflow_dispatch/,
    );
    await assert.rejects(
      () =>
        deploy({
          root,
          env: { GAME_SLUG: '01-demo', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/release' },
          execFile,
        }),
      /refs\/heads\/main/,
    );
    await assert.rejects(
      () =>
        deploy({
          root,
          env: {
            GAME_SLUG: '01-demo',
            GITHUB_EVENT_NAME: 'workflow_dispatch',
            GITHUB_REF: 'refs/heads/main',
            GITHUB_SHA: 'current',
            RELEASE_SHA: 'verified',
          },
          execFile,
        }),
      /exactly match/,
    );
    assert.equal(called, false);
  }));

test('deploy creates only a missing project and publishes the configured main SHA', async () =>
  withFixture(async ({ root }) => {
    const calls = [];
    const output = [];
    let listed = 0;
    const execFile = async (_bin, args) => {
      calls.push(args);
      if (args.join(' ') === 'pages project list --json') {
        listed++;
        return {
          stdout:
            listed === 1
              ? '[]'
              : '[{"Project Name":"demo-pages","Project Domains":"demo.example.com, demo-pages-7.pages.dev", "Git Provider":"No", "Last Modified":"just now"}]',
        };
      }
      return { stdout: '' };
    };
    const result = await deploy({
      root,
      env: {
        GAME_SLUG: '01-demo',
        GITHUB_EVENT_NAME: 'workflow_dispatch',
        GITHUB_REF: 'refs/heads/main',
        GITHUB_SHA: 'abc123',
        RELEASE_SHA: 'abc123',
        CLOUDFLARE_API_TOKEN: 'token',
        CLOUDFLARE_ACCOUNT_ID: 'account',
        GITHUB_ENV: 'env',
      },
      io: { appendFile: async (_file, line) => output.push(line) },
      execFile,
    });
    assert.equal(result.origin, 'https://demo-pages-7.pages.dev');
    assert.deepEqual(calls[1], ['pages', 'project', 'create', 'demo-pages', '--force', '--production-branch', 'main']);
    assert.deepEqual(calls.at(-1), ['pages', 'deploy', 'dist', '--project-name', 'demo-pages', '--branch', 'main', '--commit-hash', 'abc123']);
    assert.deepEqual(output, ['PRODUCTION_ORIGIN=https://demo-pages-7.pages.dev\n']);
  }));

test('deploy recognizes Wrangler project-list schema and does not recreate an existing project', async () =>
  withFixture(async ({ root }) => {
    const calls = [];
    await deploy({
      root,
      env: {
        GAME_SLUG: '01-demo',
        GITHUB_EVENT_NAME: 'workflow_dispatch',
        GITHUB_REF: 'refs/heads/main',
        GITHUB_SHA: 'abc123',
        RELEASE_SHA: 'abc123',
        CLOUDFLARE_API_TOKEN: 'token',
        CLOUDFLARE_ACCOUNT_ID: 'account',
      },
      execFile: async (_bin, args) => {
        calls.push(args);
        if (args.join(' ') === 'pages project list --json')
          return {
            stdout:
              '[{"Project Name":"demo-pages","Project Domains":"demo-pages-staging.pages.dev, demo.example.com", "Git Provider":"No", "Last Modified":"just now"}]',
          };
        return { stdout: '' };
      },
    });
    assert.equal(calls.some((args) => args.slice(0, 4).join(' ') === 'pages project create demo-pages'), false);
  }));

test('verification rejects a production byte mismatch instead of accepting matching labels', async () =>
  withFixture(async ({ root }) => {
    const game = await releaseGame({ root, env: { GAME_SLUG: '01-demo' } });
    let calls = 0;
    await assert.rejects(
      () =>
        verify({
          game,
          env: { PRODUCTION_ORIGIN: 'https://demo-pages.pages.dev' },
          fetch: async (url) => new Response(url.endsWith('sw.js') ? 'wrong worker' : '{"version":"abc"}'),
          sleep: async () => {
            calls++;
          },
        }),
      /Production verification failed/,
    );
    assert.equal(calls, 11);
  }));

test('verification writes a summary link only after both deployed files match', async () =>
  withFixture(async ({ root }) => {
    const game = await releaseGame({ root, env: { GAME_SLUG: '01-demo' } });
    const output = [];
    const result = await verify({
      game,
      env: { PRODUCTION_ORIGIN: 'https://demo-pages.pages.dev', GITHUB_STEP_SUMMARY: 'summary' },
      io: { appendFile: async (_file, line) => output.push(line) },
      fetch: async (url) => new Response(await fs.readFile(path.join(game.directory, 'dist', url.endsWith('sw.js') ? 'sw.js' : 'build-info.json'))),
    });
    assert.equal(result.attempts, 1);
    assert.match(output[0], /\[demo-pages production verified\]\(https:\/\/demo-pages\.pages\.dev\)/);
  }));
