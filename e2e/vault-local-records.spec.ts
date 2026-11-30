import { expect, test } from '@playwright/test';

async function openVault(page: import('@playwright/test').Page) {
  const response = await page.request.post('/api/auth/test/session', { data: { label: 'a' } });
  expect(response.status()).toBe(204);
  await page.goto('/#wallet');
  const skip = page.getByRole('button', { name: 'Skip for now' });
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

async function dismissOnboardingAfterReload(page: import('@playwright/test').Page) {
  const skip = page.getByRole('button', { name: 'Skip for now' });
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

test('UPI record persists locally across reload and can be deleted', async ({ page }) => {
  const name = `E2E UPI ${Date.now()}`;
  await openVault(page);
  await page.getByRole('button', { name: /UPI IDs/ }).click();
  await page.getByRole('button', { name: 'Add UPI ID' }).click();
  await page.getByLabel('Name / Label').fill(name);
  await page.getByLabel('UPI ID (VPA)').fill('e2e-vault@okaxis');
  await page.getByRole('button', { name: 'Save UPI', exact: true }).click();
  await expect(page.getByText(name)).toBeVisible();
  await page.reload();
  await dismissOnboardingAfterReload(page);
  await page.getByRole('button', { name: /UPI IDs/ }).click();
  await expect(page.getByText(name)).toBeVisible();
  page.on('dialog', dialog => dialog.accept());
  await page.getByTitle('Delete UPI ID').click();
  await expect(page.getByText(name)).toBeHidden();
});

test('bank account is masked by default and persists locally', async ({ page }) => {
  const bank = `E2E Bank ${Date.now()}`;
  const account = '123456789012';
  await openVault(page);
  await page.getByRole('button', { name: /Bank Details/ }).click();
  await page.getByRole('button', { name: 'Add Bank Record' }).click();
  await page.getByLabel('Account Holder Name').fill('E2E Holder');
  await page.getByLabel('Bank Name').fill(bank);
  await page.getByLabel('Account Number').fill(account);
  await page.getByRole('button', { name: /Save Record/ }).click();
  await expect(page.getByText(bank)).toBeVisible();
  await expect(page.getByText(account)).toBeHidden();
  await page.getByRole('button', { name: 'Reveal' }).click();
  await expect(page.getByText(account)).toBeVisible();
  await page.reload();
  await dismissOnboardingAfterReload(page);
  await page.getByRole('button', { name: /Bank Details/ }).click();
  await expect(page.getByText(bank)).toBeVisible();
});
