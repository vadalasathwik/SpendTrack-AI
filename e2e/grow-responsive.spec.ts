import { expect, test } from '@playwright/test';

const widths = [320, 375, 390, 430, 768, 1024, 1440];

for (const width of widths) {
  test(`Grow remains usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.request.post('/api/auth/test/session', { data: { label: 'a' } });
    expect(response.status()).toBe(204);
    await page.goto('/#wealth');
    await expect(page.getByRole('heading', { name: 'Grow' })).toBeVisible();
    await page.waitForTimeout(1200);
    await expect(page.getByRole('button', { name: 'Add Investment' })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    if ([390, 1440].includes(width)) await page.screenshot({ path: `test-results/grow-${width}.png`, fullPage: true });
  });
}
