import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', workers: 1, retries: 0,
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 1180, height: 820 }, hasTouch: true, browserName: 'chromium', channel: 'msedge', screenshot: 'only-on-failure' },
  webServer: [
    { command: 'node tools/preview.mjs', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
    { command: 'node tools/preview.mjs 4174 /physics-lab/', url: 'http://127.0.0.1:4174/physics-lab/', reuseExistingServer: !process.env.CI }
  ],
  reporter: [['list'], ['html', { open: 'never' }]]
});
