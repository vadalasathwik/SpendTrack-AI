import { expect, test } from '@playwright/test';

async function signIn(page: import('@playwright/test').Page) {
  const response = await page.request.post('/api/auth/test/session', { data: { label: 'final-ui-synthetic-owner' } });
  expect(response.status()).toBe(204);
  await page.goto('/#home');
  const splash = page.locator('div.fixed').filter({ hasText: 'Smart personal finance' });
  await expect.poll(async () => (await splash.count()) === 0 || ((await splash.first().getAttribute('class')) || '').includes('pointer-events-none'), { timeout: 15_000 }).toBe(true);
  await page.waitForTimeout(500);
  const skip = page.locator('#budget-onboarding-modal-dialog').getByRole('button', { name: 'Skip for now' });
  if (await skip.count()) await skip.click({ force: true });
}

test('AI CFO launcher drags, persists, resets and stays distinct from bottom navigation', async ({ page }) => {
  await signIn(page);
  const launcher = page.getByRole('button', { name: 'Open AI CFO Copilot' });
  await expect(launcher).toBeVisible();
  const first = await launcher.boundingBox();
  expect(first).not.toBeNull();
  await page.screenshot({ path: `docs/assets/theme/final-ui/${test.info().project.name}-ai-cfo-default.png`, fullPage: false });
  await page.mouse.move((first?.x || 0) + 20, (first?.y || 0) + 20);
  await page.mouse.down();
  await page.mouse.move((first?.x || 0) - 80, (first?.y || 0) - 55, { steps: 5 });
  await page.mouse.up();
  const moved = await launcher.boundingBox();
  expect(moved?.x).toBeLessThan((first?.x || 0) - 20);
  expect(moved?.y).toBeLessThan((first?.y || 0) - 15);
  await page.screenshot({ path: `docs/assets/theme/final-ui/${test.info().project.name}-ai-cfo-left.png`, fullPage: false });
  const saved = await page.evaluate(() => localStorage.getItem('spendtrack_ai_cfo_position'));
  expect(saved).toContain('left');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Open AI CFO Copilot' })).toBeVisible();
  const afterReload = await page.getByRole('button', { name: 'Open AI CFO Copilot' }).boundingBox();
  expect(afterReload?.x).toBeLessThan((first?.x || 0) - 20);
  await page.evaluate(() => { localStorage.removeItem('spendtrack_ai_cfo_position'); window.dispatchEvent(new CustomEvent('spendtrack-ai-cfo-reset')); });
  const reset = await page.getByRole('button', { name: 'Open AI CFO Copilot' }).boundingBox();
  expect(reset?.x).toBeGreaterThan(afterReload?.x || 0);
  await page.mouse.move((reset?.x || 0) + 20, (reset?.y || 0) + 20);
  await page.mouse.down();
  await page.mouse.move((reset?.x || 0) + 70, (reset?.y || 0) + 50, { steps: 4 });
  await page.mouse.up();
  await page.screenshot({ path: `docs/assets/theme/final-ui/${test.info().project.name}-ai-cfo-repositioned.png`, fullPage: false });
  const navItems = page.locator('.glass-dock > button');
  await expect(navItems).toHaveCount(5);
  const widths = await navItems.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().width)));
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(2);
});

test('authenticated Back navigation remains inside workspace history', async ({ page }) => {
  await signIn(page);
  const workspaceNav = test.info().project.name.includes('mobile') ? page.locator('.glass-dock') : page.locator('aside.theme-nav');
  for (const [label, hash] of [['Daily', '#transactions'], ['Plan', '#plan'], ['Grow', '#wealth'], ['Vault', '#vault']] as const) {
    await workspaceNav.getByRole('button', { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${hash.slice(1)}$`));
    await page.goBack();
    await expect(page.locator('#spendtrack-root')).toBeVisible();
    await expect(page).not.toHaveURL(/login|welcome/);
  }
});
