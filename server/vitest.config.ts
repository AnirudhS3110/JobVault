import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Integration suites need real Redis/Chromium/Gemini; run them with `npm run test:integration`.
    exclude: [...configDefaults.exclude, '**/*.integration.test.ts'],
    setupFiles: ['./src/test/setup-env.ts'],
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120_000,
  },
});
