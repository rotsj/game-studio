import { defineConfig } from 'vitest/config';

// Babylon imports these GLSL shaders while preparing its environment lookup texture.
// Keep them with their importers so navigating away cannot interrupt a module request.
const brdfModules = [
  'Misc/rgbdTextureTools',
  'Materials/effectRenderer.pure',
  'PostProcesses/postProcess.pure',
  'Shaders/postprocess.vertex',
  'Shaders/rgbdDecode.fragment',
].map((name) => `/@babylonjs/core/${name}.js`);

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'brdf-process',
              test: (id) => brdfModules.some((suffix) => id.endsWith(suffix)),
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
