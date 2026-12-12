import { test, expect } from './browser';
import { createServer } from 'node:http';
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { finalizeGame } from '../../tools/arcade-build.mjs';

test('the open library checks automatically and offers a refresh without reloading itself', async ({
  page,
}) => {
  let changed = false;
  await page.route('**/site-build.json', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (changed) body.version = 'a-new-deployment';
    await route.fulfill({ response, json: body });
  });
  await page.clock.install();
  await page.goto('/');
  await expect(page.locator('#update-status')).toContainText('You’re up to date');
  const loaded = await page.locator('meta[name="small-worlds-version"]').getAttribute('content');
  changed = true;
  await page.clock.runFor(5 * 60 * 1000);
  await expect(page.locator('#update-status')).toContainText('A new arcade version is ready');
  await expect(page.getByRole('button', { name: 'Refresh arcade', exact: true })).toBeVisible();
  await expect(page.locator('meta[name="small-worlds-version"]')).toHaveAttribute(
    'content',
    loaded!,
  );
});

test('a real downloaded update waits for every game window to close and preserves saved progress', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const directory = await mkdtemp(path.join(os.tmpdir(), 'arcade-update-'));
  const publicDir = new URL('../public/', import.meta.url);
  const [template, navigation, updates, libraryHtml] = await Promise.all([
    readFile(new URL('../game-service-worker.js', import.meta.url), 'utf8'),
    readFile(new URL('../game-navigation.js', import.meta.url), 'utf8'),
    readFile(new URL('updates.js', publicDir), 'utf8'),
    readFile(new URL('index.html', publicDir), 'utf8'),
  ]);
  const game = { slug: '01-demo', name: 'Demo' };
  for (const version of ['one', 'two']) {
    const output = path.join(directory, version);
    await mkdir(output);
    await writeFile(
      path.join(output, 'index.html'),
      `<html><head><title>Update fixture</title></head><body><h1>Version ${version}</h1><button id="move">Make a move</button><p id="saved"></p><script src="./game.js"></script></body></html>`,
    );
    await writeFile(
      path.join(output, 'game.js'),
      `let moves=Number(localStorage.getItem('moves')||0);const saved=document.querySelector('#saved');const show=()=>saved.textContent='Saved moves: '+moves;show();document.querySelector('#move').onclick=()=>{localStorage.setItem('moves',String(++moves));show()};navigator.serviceWorker.register('./sw.js');`,
    );
    await finalizeGame(output, game, template, navigation, updates);
  }
  let deployed = 'one';
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url!, 'http://localhost');
      let body: string | Buffer;
      if (url.pathname === '/site-build.json') body = JSON.stringify({ version: deployed });
      else if (url.pathname === '/library.json')
        body = JSON.stringify([
          {
            ...game,
            url: '/games/demo/',
            genre: 'Test',
            category: 'Think',
            description: 'Make a move.',
          },
        ]);
      else if (url.pathname === '/' || url.pathname === '/index.html')
        body = libraryHtml.replace('__ARCADE_VERSION__', 'one');
      else if (url.pathname.startsWith('/games/demo/'))
        body = await readFile(
          path.join(directory, deployed, url.pathname.slice('/games/demo/'.length) || 'index.html'),
        );
      else body = await readFile(new URL(url.pathname.slice(1), publicDir));
      response.setHeader('Cache-Control', 'no-store');
      if (url.pathname === '/games/demo/game.js') response.setHeader('Vary', 'Origin, Accept');
      response.setHeader(
        'Content-Type',
        url.pathname.endsWith('.js')
          ? 'text/javascript'
          : url.pathname.endsWith('.json')
            ? 'application/json'
            : url.pathname.endsWith('.css')
              ? 'text/css'
              : 'text/html',
      );
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No fixture server');
  const origin = `http://127.0.0.1:${address.port}`;
  const context = await browser.newContext();
  try {
    const first = await context.newPage();
    await first.goto(origin + '/games/demo/');
    await first.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await first.reload();
    await first.getByRole('button', { name: 'Make a move' }).click();
    await expect(first.locator('#saved')).toHaveText('Saved moves: 1');
    await context.setOffline(true);
    const offlineScript = await first.evaluate(async () => {
      const response = await fetch('./game.js', { headers: { Accept: 'text/javascript' } });
      return { status: response.status, text: await response.text() };
    });
    expect(offlineScript.status).toBe(200);
    expect(offlineScript.text).toContain("navigator.serviceWorker.register('./sw.js')");
    await context.setOffline(false);
    const second = await context.newPage();
    await second.goto(origin + '/games/demo/');
    const library = await context.newPage();
    await library.goto(origin + '/');
    await expect(library.locator('#update-status')).toContainText('You’re up to date');
    deployed = 'two';
    await library.getByRole('button', { name: 'Check for updates', exact: true }).click();
    await expect(library.locator('#update-status')).toContainText('1 game update is ready');
    await expect(first.locator('h1')).toHaveText('Version one');
    await expect(second.locator('h1')).toHaveText('Version one');
    await expect(first.locator('#saved')).toHaveText('Saved moves: 1');
    await first.close();
    await expect(second.locator('h1')).toHaveText('Version one');
    await second.close();
    await expect
      .poll(() =>
        library.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration('/games/demo/');
          return registration?.active?.state === 'activated' && !registration.waiting;
        }),
      )
      .toBe(true);
    const updated = await context.newPage();
    await updated.goto(origin + '/games/demo/');
    await expect(updated.locator('h1')).toHaveText('Version two');
    await expect(updated.locator('#saved')).toHaveText('Saved moves: 1');
  } finally {
    await context.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
});
