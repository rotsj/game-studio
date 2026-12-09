import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  ArcadeReleaseError,
  deploy,
  publishLocal,
  releaseArcade,
  routeFor,
  validatedBuild,
  verify,
} from './arcade-release.mjs';

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'arcade-release-'));
  const arcade = path.join(root, 'game-portfolio', 'arcade');
  await fs.mkdir(path.join(arcade, 'dist', 'games', 'demo'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'game-portfolio', 'games.json'),
    JSON.stringify([{ slug: '01-demo' }]),
  );
  await fs.writeFile(
    path.join(arcade, 'wrangler.jsonc'),
    JSON.stringify({
      name: 'small-worlds-arcade',
      main: 'worker.ts',
      assets: { directory: './dist', binding: 'ASSETS' },
      kv_namespaces: [{ binding: 'LEADERBOARD' }],
    }),
  );
  await fs.writeFile(
    path.join(arcade, 'dist', 'site-build.json'),
    JSON.stringify({
      version: 'site',
      verifiedGames: true,
      games: [{ slug: '01-demo', path: '/games/demo/', version: 'game-version' }],
    }),
  );
  await fs.writeFile(
    path.join(arcade, 'dist', 'games', 'demo', 'build-info.json'),
    '{"game":"demo","version":"game-version"}',
  );
  await fs.writeFile(path.join(arcade, 'dist', 'games', 'demo', 'sw.js'), 'worker bytes');
  return { root, arcade };
}

async function withFixture(run) {
  const value = await fixture();
  try {
    return await run(value);
  } finally {
    await fs.rm(value.root, { recursive: true, force: true });
  }
}

test('routes remove only the numeric game prefix', () => {
  assert.equal(routeFor('01-demo'), 'demo');
  assert.throws(() => routeFor('../demo'), ArcadeReleaseError);
});

test('checked-in JSONC config accepts trailing commas without corrupting route globs', async () => {
  const arcade = await releaseArcade();
  assert.deepEqual(arcade.config.assets.run_worker_first, ['/games/dreadkeep/api/*']);
  assert.equal(arcade.config.assets.html_handling, 'auto-trailing-slash');
});

test('combined workflow publishes tested output only for main pushes and opted-in manual runs', async () => {
  const workflow = await fs.readFile(
    new URL('../../.github/workflows/arcade.yml', import.meta.url),
    'utf8',
  );
  const registryJob = workflow.split('\n  registry:\n')[1]?.split('\n  games:\n')[0];
  const arcadeJob = workflow.split('\n  arcade:\n')[1]?.split('\n  verify:\n')[0];
  assert.ok(registryJob, 'workflow has a registry job');
  assert.ok(arcadeJob, 'workflow has a combined-site job');
  assert.doesNotMatch(workflow, /^  deploy:/m);
  const expression = registryJob.match(/deploy: \$\{\{ (.+) \}\}/)?.[1];
  assert.ok(expression, 'registry has an explicit event and branch guard');
  const permitted = new Function('github', 'inputs', `return (${expression});`);
  for (const [event, ref, requested, expected] of [
    ['push', 'refs/heads/main', false, true],
    ['push', 'refs/heads/feature', false, false],
    ['pull_request', 'refs/heads/main', true, false],
    ['pull_request_target', 'refs/heads/main', true, false],
    ['workflow_dispatch', 'refs/heads/main', false, false],
    ['workflow_dispatch', 'refs/heads/main', true, true],
    ['workflow_dispatch', 'refs/heads/feature', true, false],
  ])
    assert.equal(
      Boolean(permitted({ event_name: event, ref }, { deploy: requested })),
      expected,
      `${event} ${ref} deploy=${requested}`,
    );
  assert.match(arcadeJob, /ref: \$\{\{ env\.RELEASE_SHA \}\}/);
  assert.match(
    arcadeJob,
    /if: env\.DEPLOY_ARCADE == 'true'\n\s+id: current[\s\S]*?ci-release\.mjs current[\s\S]*?Deploy to Cloudflare Workers\n\s+if: env\.DEPLOY_ARCADE == 'true' && steps\.current\.outputs\.current == 'true'/,
  );
  assert.match(arcadeJob, /cancel-in-progress: false/);
});

test('deployment rejects PR events, non-main branches, and mismatched SHAs before Wrangler', async () =>
  withFixture(async ({ root }) => {
    let called = false;
    const execFile = async () => {
      called = true;
    };
    await assert.rejects(
      () => deploy({ root, env: { GITHUB_EVENT_NAME: 'pull_request' }, execFile }),
      /workflow_dispatch/,
    );
    await assert.rejects(
      () =>
        deploy({
          root,
          env: { GITHUB_EVENT_NAME: 'pull_request_target', GITHUB_REF: 'refs/heads/main' },
          execFile,
        }),
      /push or workflow_dispatch/,
    );
    await assert.rejects(
      () =>
        deploy({
          root,
          env: { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/preview' },
          execFile,
        }),
      /refs\/heads\/main/,
    );
    await assert.rejects(
      () =>
        deploy({
          root,
          env: { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/preview' },
          execFile,
        }),
      /refs\/heads\/main/,
    );
    await assert.rejects(
      () =>
        deploy({
          root,
          env: {
            GITHUB_EVENT_NAME: 'workflow_dispatch',
            GITHUB_REF: 'refs/heads/main',
            GITHUB_SHA: 'a',
            RELEASE_SHA: 'b',
          },
          execFile,
        }),
      /exactly match/,
    );
    assert.equal(called, false);
  }));

for (const event of ['push', 'workflow_dispatch']) {
  test(`${event} on main deploys the verified SHA and records its workers.dev URL`, async () =>
    withFixture(async ({ root }) => {
      const output = [];
      const result = await deploy({
        root,
        env: {
          GITHUB_EVENT_NAME: event,
          GITHUB_REF: 'refs/heads/main',
          GITHUB_SHA: 'abc',
          RELEASE_SHA: 'abc',
          CLOUDFLARE_API_TOKEN: 'token',
          CLOUDFLARE_ACCOUNT_ID: 'account',
          GITHUB_ENV: 'env',
        },
        io: { appendFile: async (_file, line) => output.push(line) },
        execFile: async (_bin, args) => {
          assert.deepEqual(args, ['deploy', '--message', 'game-studio abc']);
          return {
            stdout:
              'Published small-worlds-arcade (1.2 kB)\nhttps://small-worlds-arcade.user.workers.dev',
          };
        },
      });
      assert.equal(result.origin, 'https://small-worlds-arcade.user.workers.dev');
      assert.deepEqual(output, [
        'PRODUCTION_ORIGIN=https://small-worlds-arcade.user.workers.dev\n',
      ]);
    }));
}

test('validated build requires an exact checked registry and matching game versions', async () =>
  withFixture(async ({ root, arcade: directory }) => {
    const arcade = await releaseArcade({ root });
    await validatedBuild(arcade);
    await fs.writeFile(
      path.join(directory, 'dist', 'site-build.json'),
      JSON.stringify({ verifiedGames: false, games: [] }),
    );
    await assert.rejects(() => validatedBuild(arcade), /verifiedGames/);
    await fs.writeFile(
      path.join(directory, 'dist', 'site-build.json'),
      JSON.stringify({
        verifiedGames: true,
        games: [{ slug: '01-demo', path: '/games/demo/', version: 'wrong' }],
      }),
    );
    await assert.rejects(() => validatedBuild(arcade), /does not match/);
  }));

test('local publication runs every gate in order and deploys only after a validated build', async () =>
  withFixture(async ({ root, arcade: directory }) => {
    const calls = [];
    const run = async (bin, args) => {
      calls.push([path.basename(bin), ...args]);
      if (args[0] === 'deploy' && !args.includes('--dry-run'))
        return { stdout: 'https://small-worlds-arcade.user.workers.dev' };
      return { stdout: '' };
    };
    const result = await publishLocal({
      root,
      node: 'node',
      execFile: run,
      fetch: async (url) => {
        const pathname = new URL(url).pathname;
        const file =
          pathname === '/site-build.json'
            ? path.join(directory, 'dist', 'site-build.json')
            : path.join(directory, 'dist', pathname.slice(1));
        return new Response(await fs.readFile(file));
      },
    });
    assert.equal(result.origin, 'https://small-worlds-arcade.user.workers.dev');
    assert.deepEqual(calls, [
      ['node', '../tools/arcade-build.mjs', '--check'],
      ['npm', 'run', 'check'],
      ['npm', 'run', 'test:e2e'],
      ['wrangler', 'deploy', '--dry-run'],
      ['wrangler', 'deploy', '--message', 'local verified release'],
    ]);
  }));

test('a failed local gate prevents both dry-run and production deployment', async () =>
  withFixture(async ({ root }) => {
    const calls = [];
    await assert.rejects(
      () =>
        publishLocal({
          root,
          node: 'node',
          execFile: async (bin, args) => {
            calls.push([path.basename(bin), ...args]);
            if (args.join(' ') === 'run check') throw new Error('check failed');
            return { stdout: '' };
          },
        }),
      /Local release verification failed/,
    );
    assert.deepEqual(calls, [
      ['node', '../tools/arcade-build.mjs', '--check'],
      ['npm', 'run', 'check'],
    ]);
  }));

test('verification rejects one mismatched game file and only succeeds for matching bytes', async () =>
  withFixture(async ({ root, arcade: directory }) => {
    const arcade = await releaseArcade({ root });
    await assert.rejects(
      () =>
        verify({
          arcade,
          env: { PRODUCTION_ORIGIN: 'https://small-worlds-arcade.user.workers.dev' },
          fetch: async () => new Response('wrong'),
          sleep: async () => {},
        }),
      /Production verification failed/,
    );
    const result = await verify({
      arcade,
      env: { PRODUCTION_ORIGIN: 'https://small-worlds-arcade.user.workers.dev' },
      fetch: async (url) => {
        const name = new URL(url).pathname;
        const file =
          name === '/site-build.json'
            ? path.join(directory, 'dist', 'site-build.json')
            : path.join(directory, 'dist', name.slice(1));
        return new Response(await fs.readFile(file));
      },
    });
    assert.equal(result.files, 3);
  }));
