import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5182', trace: 'off', viewport: { width: 960, height: 540 } },
  webServer: {
    command: 'npx vite build && npx vite preview',
    url: 'http://localhost:5182',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
