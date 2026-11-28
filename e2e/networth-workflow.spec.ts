import { expect, test } from '@playwright/test';

test('assets and liabilities use real Net Worth persistence without seeded demo records', async ({ page }) => {
  const session = await page.request.post('/api/auth/test/session', { data: { label: 'b' } });
  expect(session.status()).toBe(204);
  await page.goto('/#networth');
  await expect(page.getByRole('heading', { name: /Net Worth/ })).toBeVisible();
  await expect(page.getByText('Prime Residency Apartment 3BHK')).toHaveCount(0);
  await expect(page.getByText('Hyundai Creta SX')).toHaveCount(0);

  const asset = `E2E Asset ${Date.now()}`;
  await page.getByRole('button', { name: 'Add Asset' }).first().click();
  await page.getByPlaceholder(/HDFC Fixed Deposit/).fill(asset);
  await page.getByPlaceholder(/150000/).fill('250000');
  await page.getByRole('button', { name: 'Save Asset' }).click();
  await expect(page.getByText(asset, { exact: true })).toBeVisible();

  const liability = `E2E Liability ${Date.now()}`;
  await page.getByRole('button', { name: 'Add Liability' }).first().click();
  await page.getByPlaceholder(/Credit Card Balance/).fill(liability);
  await page.getByPlaceholder(/45000/).fill('45000');
  await page.getByRole('button', { name: 'Save Liability' }).click();
  await expect(page.getByText(liability, { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText(asset, { exact: true })).toBeVisible();
  await expect(page.getByText(liability, { exact: true })).toBeVisible();
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: /Delete asset/i }).last().click();
  await page.getByRole('button', { name: /Delete liability/i }).last().click();
});
