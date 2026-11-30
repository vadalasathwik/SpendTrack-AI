import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const response = await page.request.post('/api/auth/test/session', { data: { label: 'a' } });
  expect(response.status()).toBe(204);
});

test('QR pass saves to IndexedDB, survives reload, and deletes', async ({ page }) => {
  const name = `E2E QR ${Date.now()}`;
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/#wallet');
  const skipOnboarding = page.getByRole('button', { name: 'Skip for now' });
  if (await skipOnboarding.isVisible().catch(() => false)) await skipOnboarding.click();
  await page.getByRole('button', { name: 'Save QR' }).click();
  await expect(page.getByRole('heading', { name: 'Add QR Pass to Vault' })).toBeVisible();
  await page.getByLabel('Pass / Payee Name').fill(name);
  await page.getByLabel('UPI VPA / Handle').fill('e2e@okaxis');
  await page.getByRole('button', { name: 'Save Pass to Vault' }).click();
  await expect(page.getByRole('heading', { name: 'Add QR Pass to Vault' })).toBeHidden();
  await expect(page.getByText(name)).toBeVisible();
  await page.reload();
  await expect(page.getByText(name)).toBeVisible();
  const skipAfterReload = page.getByRole('button', { name: 'Skip for now' });
  if (await skipAfterReload.isVisible()) await skipAfterReload.click();
  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete Pass' }).click();
  await expect(page.getByText(name)).toBeHidden();
  await page.reload();
  await expect(page.getByText(name)).toBeHidden();
  expect(errors).toEqual([]);
});

test('QR form rejects malformed UPI without saving', async ({ page }) => {
  await page.goto('/#wallet');
  const skipOnboarding = page.getByRole('button', { name: 'Skip for now' });
  if (await skipOnboarding.isVisible().catch(() => false)) await skipOnboarding.click();
  await page.getByRole('button', { name: 'Save QR' }).click();
  await page.getByLabel('Pass / Payee Name').fill('Invalid E2E QR');
  await page.getByLabel('UPI VPA / Handle').fill('invalid-handle');
  await page.getByRole('button', { name: 'Save Pass to Vault' }).click();
  await expect(page.getByText(/Please enter a valid UPI ID/i)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Add QR Pass to Vault' })).toBeVisible();
});
