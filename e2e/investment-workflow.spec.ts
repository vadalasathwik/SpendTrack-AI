import { expect, test } from '@playwright/test';

async function authenticate(page: import('@playwright/test').Page) {
  const response = await page.request.post('/api/auth/test/session', { data: { label: 'a' } });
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

test('investment uses a standalone Grow form and persists through create, edit and delete', async ({ page }) => {
  await authenticate(page);
  await page.goto('/#wealth');
  await expect(page.getByRole('heading', { name: 'Grow' })).toBeVisible();
  await page.waitForTimeout(1500);
  await dismissOnboarding(page);

  const title = `E2E SIP ${Date.now()}`;
  await page.getByRole('button', { name: 'Add Investment' }).click();
  await expect(page.getByRole('heading', { name: 'Add investment' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath('mobile-investment-form.png'), fullPage: true });
  await expect(page.getByRole('heading', { name: /Financial Notebook/ })).toHaveCount(0);
  await expect(page.getByText('Monthly income')).toHaveCount(0);
  await expect(page.getByText('Loan EMIs')).toHaveCount(0);
  await expect(page.getByText('Financial diary')).toHaveCount(0);

  await page.getByLabel('Investment name').fill(title);
  await page.getByLabel('Investment provider').fill('E2E Provider');
  await page.getByLabel('Investment amount').fill('1000');
  await page.getByRole('button', { name: 'Save investment' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Add investment' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Investments' })).toHaveAttribute('aria-current', 'page');

  await page.reload();
  await dismissOnboarding(page);
  await page.goto('/#wealth');
  await expect(page.getByRole('heading', { name: 'Grow' })).toBeVisible();
  await page.getByRole('button', { name: 'Investments' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: `Edit investment ${title}` }).click();
  await page.getByLabel('Investment amount').fill('1250');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText(/₹1,250\s*\/mo/).first()).toBeVisible();

  page.on('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: `Delete investment ${title}` }).click();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});

test('investment cancel leaves Grow unchanged', async ({ page }) => {
  await authenticate(page);
  await page.goto('/#wealth');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: 'Add Investment' }).click();
  await page.getByLabel('Investment name').fill(`Cancelled ${Date.now()}`);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Add investment' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Grow' })).toBeVisible();
});
