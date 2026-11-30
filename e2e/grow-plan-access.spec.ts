import { expect, test } from '@playwright/test';

async function authenticate(page: import('@playwright/test').Page) {
  const response = await page.request.post('/api/auth/test/session', { data: { label: 'a' } });
  expect(response.status()).toBe(204);
}

async function dismissOnboarding(page: import('@playwright/test').Page) {
  const skip = page.getByRole('button', { name: 'Skip for now' });
  if (await skip.isVisible()) await skip.click();
}

test('Grow exposes only Investments and Savings with one contextual action', async ({ page }) => {
  await authenticate(page);
  await page.route('**/api/cfo/wealth-allocation', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ totalIncome: 0, allocations: [], aiRecommendation: '' }),
  }));
  await page.goto('/#wealth');
  await dismissOnboarding(page);
  await expect(page.getByRole('button', { name: 'Add Investment' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('grow-investments.png'), fullPage: true });
  await expect(page.getByRole('button', { name: 'Overview' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Allocation' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Assets' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Liabilities' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Investments' }).click();
  await page.getByRole('button', { name: 'Savings' }).click();
  await expect(page.getByRole('button', { name: 'Add savings' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('grow-savings.png'), fullPage: true });
});

test('Plan exposes recurring bill and reminder actions', async ({ page }) => {
  await authenticate(page);
  await page.goto('/#planner');
  await dismissOnboarding(page);
  await expect(page.getByRole('button', { name: 'Add recurring bill' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add reminder' })).toBeVisible();
});
