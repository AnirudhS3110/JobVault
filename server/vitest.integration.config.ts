import { defineConfig } from 'vitest/config';

// Opt-in: `npm run test:integration`. These need real services (Redis, Chromium, Gemini) and are
// never part of `npm test`. Each suite skips itself, and says why, when its service is missing.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.integration.test.ts'],
    setupFiles: ['./src/test/setup-env.ts'],
    hookTimeout: 120_000,
    testTimeout: 60_000,
    fileParallelism: false,
  },
});
