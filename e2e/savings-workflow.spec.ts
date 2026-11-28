import { expect, test } from '@playwright/test';

test('savings uses a standalone Grow form and persists through create, edit and delete', async ({ page }) => {
  const session = await page.request.post('/api/auth/test/session', { data: { label: 'b' } });
  expect(session.status()).toBe(204);
  await page.goto('/#wealth');
  await expect(page.getByRole('heading', { name: 'Grow' })).toBeVisible();
  await page.waitForTimeout(1200);
  const close = page.getByRole('button', { name: 'Close budget setup' });
  if (await close.isVisible({ timeout: 5000 }).catch(() => false)) {
    await page.getByLabel('Monthly Household Budget').fill('50000');
    await page.getByLabel('Budget Start Day').fill('1');
    await page.getByRole('button', { name: /Save & Initialize Dashboard/ }).click();
    await expect(close).toBeHidden();
  }
  await page.getByRole('button', { name: 'Savings' }).click();
  const title = `E2E Savings ${Date.now()}`;
  await page.getByRole('button', { name: 'Add savings' }).click();
  await expect(page.getByRole('heading', { name: 'Add savings plan' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath('mobile-savings-form.png'), fullPage: true });
  await expect(page.getByRole('heading', { name: /Financial Notebook/ })).toHaveCount(0);
  await expect(page.getByText('Monthly income')).toHaveCount(0);
  await expect(page.getByText('Loan EMIs')).toHaveCount(0);
  await page.getByLabel('Savings plan name').fill(title);
  await page.getByLabel('Monthly savings contribution').fill('500');
  await page.getByLabel('Current savings balance').fill('1000');
  await page.getByLabel('Savings target amount').fill('5000');
  await page.getByRole('button', { name: 'Save savings plan' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Savings' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Edit savings plan ${title}` }).click();
  await page.getByLabel('Current savings balance').fill('1500');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('₹1,500')).toBeVisible();

  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: `Delete savings plan ${title}` }).click();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});
