import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3200';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 30_000,
  reporter: [['line']],
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], serviceWorkers: 'block' } },
    { name: 'chromium-mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'webkit-mobile', use: { ...devices['iPhone 13'], browserName: 'webkit', serviceWorkers: 'block' } },
  ],
  webServer: {
    command: 'NODE_ENV=test E2E_TEST_MODE=true LOCAL_FIRST_MODE=true VITE_LOCAL_FIRST_MODE=true PORT=3200 APP_URL=http://127.0.0.1:3200 DATABASE_URL= JWT_SECRET=playwright-test-only-secret GEMINI_API_KEY= npm run dev',
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
