import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const response = await page.request.post('/api/auth/test/session', { data: { label: 'a' } });
  expect(response.status()).toBe(204);
});

for (const route of [
  { hash: '#dashboard', title: 'Home', heading: 'Hello,' },
  { hash: '#expenses', title: 'Transactions', heading: 'Transactions' },
  { hash: '#planner', title: 'Financial Planner', heading: 'Financial Planner' },
  { hash: '#wealth', title: 'Grow', heading: 'Grow' },
  { hash: '#wallet', title: 'Financial Vault', heading: 'Financial Vault' },
]) {
  test(`authenticated primary route renders: ${route.title}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`/${route.hash}`);
    await expect(page.getByRole('heading', { name: new RegExp(route.heading, 'i') }).first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Workspace Render Safeguard');
    expect(errors).toEqual([]);
  });
}

test('Grow omits secondary allocation tools from primary navigation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/#wealth');
  await expect(page.getByRole('button', { name: 'Allocation' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add Investment' })).toBeVisible();
  expect(errors).toEqual([]);
});
