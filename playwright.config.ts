import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:4300/scrollwise/',
    channel: 'chrome',
    viewport: { width: 360, height: 740 },
  },
  webServer: { command: 'node e2e/pages-server.mjs', url: 'http://localhost:4300/scrollwise/', reuseExistingServer: true },
});
