import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3100';

export default defineConfig({
  testDir: './e2e',
  testIgnore: ['**/secure-vault-local-first.spec.ts', '**/receipt-theme-local-first.spec.ts'],
  // Test sessions rotate refresh tokens, so a shared fixture user must not be
  // consumed concurrently by independent workers.
  workers: 1,
  timeout: 30_000,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'NODE_ENV=test E2E_TEST_MODE=true PORT=3100 APP_URL=http://127.0.0.1:3100 DATABASE_URL=postgresql://$USER@127.0.0.1:5432/spendtrack_test?schema=public JWT_SECRET=playwright-test-only-secret GEMINI_API_KEY= npm run dev',
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
