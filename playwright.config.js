import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  workers: 2,
  use: { baseURL: 'http://localhost:4173' },
  webServer: { command: 'node tests/server.js', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: [
    { name: 'desktop', testMatch: /(desktop|floors)\.spec\.js/, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testMatch: /mobile\.spec\.js/, use: { ...devices['Pixel 7'] } },
  ],
});
