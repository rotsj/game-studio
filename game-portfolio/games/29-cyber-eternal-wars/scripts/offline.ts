import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ResolvedVitePWAOptions } from 'vite-plugin-pwa';

const digest = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex');

// Standalone builds use the arcade's verified CacheFirst installer and navigation
// handler too. The combined build regenerates the worker after adding arcade controls.
export async function prepareWorker({ swSrc, swDest, injectManifest }: ResolvedVitePWAOptions) {
  const template = await readFile('../../arcade/game-service-worker.js', 'utf8');
  const constants = `
    const INTEGRITY = Object.fromEntries(self.__WB_MANIFEST.map(({ url, revision }) => ['./' + url, revision]));
    const ASSETS = Object.keys(INTEGRITY);
    const PREFIX = 'cyber-eternal-wars-';
    const CACHE = PREFIX + INTEGRITY['./build-info.json'].slice(0, 16);
  `;
  await mkdir(dirname(swSrc), { recursive: true });
  await writeFile(swSrc, template.replace('/* BUILD_CONSTANTS */', constants));

  // Glob the emitted manifest alongside the bundles. The plugin's extra entry
  // would otherwise overwrite its SHA-256 digest with a Workbox revision.
  injectManifest.additionalManifestEntries = [];
  injectManifest.manifestTransforms = [
    async (entries) => {
      const root = dirname(swDest);
      const hash = createHash('sha256').update(await readFile(swDest));
      for (const entry of entries.sort((a, b) => a.url.localeCompare(b.url))) {
        entry.revision = digest(await readFile(join(root, entry.url)));
        hash.update(entry.url).update(entry.revision);
      }
      const version = hash.digest('hex').slice(0, 16);
      const info = JSON.stringify({
        game: 'cyber-eternal-wars',
        version,
        assets: entries.length + 1,
      });
      await writeFile(join(root, 'build-info.json'), info);
      entries.push({
        url: 'build-info.json',
        revision: digest(info),
        size: Buffer.byteLength(info),
      });
      return { manifest: entries };
    },
  ];
}
