import { expect, test } from '@playwright/test';

const widths = [320, 375, 390, 430, 768, 1024, 1440];

async function authenticate(page: import('@playwright/test').Page, label: string) {
  const response = await page.request.post('/api/auth/test/session', { data: { label } });
  expect(response.status()).toBe(204);
}

async function dismissOnboarding(page: import('@playwright/test').Page) {
  const close = page.getByRole('button', { name: 'Close budget setup' });
  if (await close.isVisible({ timeout: 5000 }).catch(() => false)) {
    await page.getByLabel('Monthly Household Budget').fill('50000');
    await page.getByLabel('Budget Start Day').fill('1');
    await page.getByRole('button', { name: /Save & Initialize Dashboard/ }).click();
    await expect(close).toBeHidden({ timeout: 5000 });
  }
}

test('Daily remains usable at required viewport widths', async ({ page }) => {
  await authenticate(page, 'daily-responsive');
  await page.goto('/#expenses');
  await dismissOnboarding(page);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole('heading', { name: 'Transactions', exact: true })).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath('daily-390.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: test.info().outputPath('daily-1440.png'), fullPage: true });
});

test('Plan remains usable at required viewport widths', async ({ page }) => {
  await authenticate(page, 'plan-responsive');
  await page.goto('/#planner');
  await dismissOnboarding(page);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole('heading', { name: 'Financial Planner', exact: true })).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath('plan-390.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: test.info().outputPath('plan-1440.png'), fullPage: true });
});
