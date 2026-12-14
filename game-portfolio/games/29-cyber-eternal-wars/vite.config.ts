import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { prepareWorker } from './scripts/offline.ts';

export default defineConfig({
  base: './',
  build: { target: 'es2022', license: { fileName: 'licenses.txt' } },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
  plugins: [
    VitePWA({
      injectRegister: false,
      manifest: {
        name: 'Cyber Eternal Wars',
        short_name: 'Cyber Wars',
        description: 'Command three transforming mecha in turn-based tactical card battles.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#060911',
        theme_color: '#060911',
        icons: [
          { src: './icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      strategies: 'injectManifest',
      srcDir: 'build',
      includeManifestIcons: false,
      injectManifest: {
        rollupFormat: 'iife',
        // Include all shipped assets, including optional models and sound files.
        globPatterns: ['**/*'],
        globIgnores: ['_headers', 'build-info.json'],
        maximumFileSizeToCacheInBytes: 25 * 1024 * 1024,
      },
      integration: { beforeBuildServiceWorker: prepareWorker },
    }),
  ],
});
