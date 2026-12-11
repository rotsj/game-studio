import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { cases, fresh } from '../src/sim/cases';

const slug = '09-the-ninth-seal';
const route = '/games/the-ninth-seal/';
const mime: Record<string, string> = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html',
  '.json':'application/json', '.webmanifest':'application/manifest+json', '.webp':'image/webp',
  '.svg':'image/svg+xml', '.png':'image/png', '.ogg':'audio/ogg', '.woff2':'font/woff2' };

test('assembled archive installs every folio and sound, migrates v4, and revisits twelve cases offline', async ({ page, context }, info) => {
  test.setTimeout(240000);
  const root = await mkdtemp(join(tmpdir(), 'seal-scope-'));
  const directory = resolve(root, 'games', 'the-ninth-seal');
  const [worker, nav, updates] = await Promise.all(['game-service-worker.js', 'game-navigation.js','public/updates.js'].map(file => readFile(join('../../arcade',file),'utf8')));
  await cp('dist', directory, { recursive:true });
  await finalizeGame(directory, { slug }, worker, nav, updates);
  const csp = (await readFile('public/_headers','utf8')).split('Content-Security-Policy: ')[1].split('\n')[0];
  const misses: string[] = [], violations: string[] = [], errors: string[] = [];
  let transferred = 0;
  const server = createServer(async (req,res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    if (path === '/library.json') {res.setHeader('content-type','application/json'); res.end('[]'); return;}
    if (!path.startsWith(route)) { misses.push(path);res.writeHead(404).end();return;}
    try {
      const file = resolve(directory, path.slice(route.length) || 'index.html');
      if (!file.startsWith(directory + '/')) throw Error('Invalid path');
      const body = await readFile(file);
      res.setHeader('content-security-policy',csp); res.setHeader('x-content-type-options','nosniff');
      res.setHeader('content-type',mime[extname(file)] || 'text/plain');
      transferred += body.byteLength;res.end(body);
    } catch {misses.push(path);res.writeHead(404).end();}
  });
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const address = server.address();
  if (!address || typeof address==='string') throw Error('Missing fixture address');
  const url = 'http://127.0.0.1:' + address.port + route;
  try {
    page.on('pageerror', e => errors.push(e.message));
    await page.exposeFunction('captureCsp', (text: string) => violations.push(text));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', event => (window as any).captureCsp(event.violatedDirective + ' ' + event.blockedURI)));
    await page.goto(url);
    await page.getByTestId('new-game').waitFor();
    const atControl = transferred;
    await page.getByTestId('new-game').click();
    await page.getByTestId('record-c').click();
    const atFirstAction = transferred;
    await page.evaluate(async () => {await navigator.serviceWorker.ready;});
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const cached = await page.evaluate(async () => {
      const store = await caches.open((await caches.keys()).find(n=>n.includes('09-the-ninth-seal'))!);
      return (await store.keys()).map(req=>new URL(req.url).pathname);
    });
    expect(cached.every(p=>p.startsWith(route))).toBe(true);
    expect(cached.filter(p=>p.includes('/records/'))).toHaveLength(72);
    expect(cached.filter(p=>p.includes('/covers/'))).toHaveLength(12);
    expect(cached.filter(p=>p.endsWith('.ogg'))).toHaveLength(21);
    const offlineReady = transferred;
    const migrated = { ...fresh(89,11), started:true, found:['c','d'], version:4 };
    await page.evaluate(save => {
      localStorage.setItem('ninth-seal-save',JSON.stringify(save));
      localStorage.removeItem('ninth-seal-checkpoint'); localStorage.removeItem('ninth-seal-desk');
    }, migrated);
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('deduct-c1')).toHaveCount(3);
    await expect(page.locator('.open-sheet.front h3')).toHaveText('Ink assay');
    const restored = await page.evaluate(()=>JSON.parse(localStorage.getItem('ninth-seal-save')!));
    expect(restored).toMatchObject({ version:6, best:89, unlocked:11 });
    const sounds = await page.evaluate(async files => {
      const ctx = new OfflineAudioContext(1,1,48000);
      const measured: Record<string,number> = {};
      for (const file of files) {
        const response = await fetch(file);if (!response.ok) throw Error(file);
        const pcm = await ctx.decodeAudioData(await response.arrayBuffer());
        measured[file.split('/').at(-1)!] = pcm.duration;
      }
      return measured;
    },cached.filter(p=>p.endsWith('.ogg')));
    expect(Object.values(sounds).filter(n=>Math.abs(n-75)<.02)).toHaveLength(3);
    expect(Object.values(sounds).every(n=>n>.1)).toBe(true);
    for (let i=0;i<cases.length;i++) {
      await page.reload();
      await page.getByRole('button',{name:'Revisit dossier '+(i+1),exact:true}).click();
      await expect(page.locator('.case-heading h2')).toHaveText(cases[i].title);
      await page.getByTestId('record-c').click();
      await expect(page.locator('#transcript-c p')).toHaveText(cases[i].clues[2].text);
      const image = await page.locator('#enlarge-c img').evaluate(async img=>{
        await (img as HTMLImageElement).decode();return [(img as HTMLImageElement).naturalWidth,(img as HTMLImageElement).naturalHeight];
      });
      expect(image).toEqual([1200,1600]);
    }
    await mkdir('evidence',{recursive:true});
    await writeFile('evidence/scope-'+info.project.name+'.json',JSON.stringify({ atControl,atFirstAction,offlineReady,cached:cached.length,sounds },null,2));
    expect(misses.filter(p=>p!=='/favicon.ico')).toEqual([]);
    expect(violations).toEqual([]);expect(errors).toEqual([]);
  } finally {
    await context.setOffline(false);
    await new Promise<void>(done=>server.close(()=>done()));
    await rm(root,{recursive:true,force:true});
  }
});
