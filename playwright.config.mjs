import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/functional',
  workers: 1,
  timeout: 45000,
  retries: 0,
  reporter: 'list',
  expect: { timeout: 6500 },
  forbidOnly: !!process.env.CI,
  use: {
    actionTimeout: 8000,
    browserName: 'chromium',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
});
