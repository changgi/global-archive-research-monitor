import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  retries: 1,
  use: {
    baseURL: process.env.TEST_BASE_URL || 'http://localhost:3200',
    extraHTTPHeaders: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
  },
  webServer: {
    command: 'npx tsx src/index.ts',
    url: 'http://localhost:3200/health',
    reuseExistingServer: true,
    timeout: 15000,
  },
});
