import { expect, test } from '@playwright/test';

const viewports: Array<[string, number, number]> = [['mobile-320', 320, 760], ['mobile-390', 390, 844], ['tablet-768', 768, 1024], ['desktop-1440', 1440, 900]];
for (const [name, width, height] of viewports) {
  test(`minimal dark login renders at ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/login');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expect(page.getByText('Your money. Your control.')).toBeVisible();
    await expect(page.getByText('Illustrative Product Preview')).toHaveCount(0);
    await expect(page.getByText('Smart Personal Finance')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `docs/assets/theme/final-login/${test.info().project.name}-${name}.png`, fullPage: true });
  });
}

test('login preserves loading and error UI without duplicate CTA', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
