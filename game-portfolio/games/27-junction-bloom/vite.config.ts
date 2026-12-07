import { defineConfig } from 'vitest/config';
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  test: { include: ['tests/**/*.test.ts', 'tests/determinism.spec.ts'], environment: 'node' },
});
