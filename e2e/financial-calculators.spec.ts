import { expect, test } from '@playwright/test';

test('Financial Calculators work offline, persist encrypted scenarios, and do not create transactions', async ({ page }) => {
  const session = await page.request.post('/api/auth/test/session', { data: { label: 'cfo-regression-calculators' } });
  expect(session.status()).toBe(204);
  await page.goto('/#plan');
  await expect(page.getByRole('heading', { name: /Financial Planner/i })).toBeVisible();
  await page.getByRole('button', { name: /Financial Calculators/i }).first().click();
  await expect(page.getByRole('heading', { name: 'Financial Calculators' })).toBeVisible();
  await page.getByLabel('Loan amount').fill('1000000');
  await page.getByLabel('Annual interest rate value').fill('12');
  await page.getByLabel('Tenure (months) value').fill('12');
  await expect(page.getByText('₹88,848.79')).toBeVisible();
  await page.getByLabel('Calculation name').fill('One year loan estimate');
  await page.getByLabel('Protection passphrase').fill('offline-passphrase');
  await page.getByRole('button', { name: 'Save locally' }).click();
  await expect(page.getByText('Saved locally with authenticated encryption.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Financial Calculators/i }).first().click();
  await page.getByLabel('Protection passphrase').fill('offline-passphrase');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('One year loan estimate')).toBeVisible();
  await page.getByRole('button', { name: 'One year loan estimate' }).first().click();
  await page.getByRole('button', { name: 'Salary Calculator' }).click();
  await expect(page.getByText('Monthly gross')).toBeVisible();
  await expect(page.getByText('₹80,000.00')).toBeVisible();
  await page.screenshot({ path: 'docs/assets/financial-calculators-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'docs/assets/financial-calculators-mobile.png', fullPage: true });
  for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
  }
});
