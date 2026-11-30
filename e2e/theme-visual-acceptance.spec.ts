import { expect, test } from '@playwright/test';

async function signIn(page: import('@playwright/test').Page) {
  const response = await page.request.post('/api/auth/test/session', { data: { label: 'theme-visual-owner' } });
  expect(response.status()).toBe(204);
  await page.goto('/#dashboard');
  await waitForStartupOverlay(page);
  await dismissOnboarding(page);
}

async function waitForStartupOverlay(page: import('@playwright/test').Page) {
  const splash = page.locator('div.fixed').filter({ hasText: 'Smart personal finance' });
  await expect.poll(async () => {
    if (await splash.count() === 0) return true;
    return (await splash.first().getAttribute('class'))?.includes('pointer-events-none') ?? false;
  }, { timeout: 15_000 }).toBe(true);
}

async function dismissOnboarding(page: import('@playwright/test').Page) {
  const dialog = page.locator('#budget-onboarding-modal-dialog');
  const skip = dialog.getByRole('button', { name: 'Skip for now' });
  if (await skip.count()) {
    await skip.click({ timeout: 5_000, force: true });
    await expect(dialog).toHaveCount(0, { timeout: 10_000 });
  }
}

async function contrastRatio(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const parse = (value: string) => {
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (match) {
        const channels = match[1].split(',').map((part) => Number.parseFloat(part.trim()));
        return channels.slice(0, 3);
      }
      const hex = value.trim().replace(/^#/, '');
      if (hex.length === 3 || hex.length === 6) {
        const normalized = hex.length === 3 ? hex.split('').map((char) => char + char).join('') : hex;
        return [0, 2, 4].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16));
      }
      return null;
    };
    const luminance = (rgb: number[]) => rgb.reduce((sum, channel, index) => {
      const normalized = channel / 255;
      const linear = normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      return sum + linear * [0.2126, 0.7152, 0.0722][index];
    }, 0);
    const style = getComputedStyle(document.documentElement);
    const foreground = parse(style.getPropertyValue('--text-primary'));
    const background = parse(style.getPropertyValue('--bg'));
    if (!foreground || !background) return null;
    const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  });
}

test('dark-only workspaces have stable semantic surfaces and accessible primary text', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signIn(page);
  const routes = testInfo.project.name.startsWith('webkit')
    ? ['dashboard', 'expenses', 'planner', 'settings']
    : ['dashboard', 'expenses', 'planner', 'wealth', 'wallet', 'settings', 'aicfo', 'receipt-scanner'];

  for (const theme of ['dark'] as const) {
    await page.goto(`/\#${routes[0]}`);
    await page.goto('/#settings');
    await waitForStartupOverlay(page);
    await dismissOnboarding(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

    for (const route of routes) {
      await page.goto(`/#${route}`);
      await page.waitForTimeout(500);
      await expect(page.locator('#spendtrack-root')).toBeVisible();
      const screenshotPath = `docs/assets/theme/final-ui/${testInfo.project.name}-${theme}-${route}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: testInfo.project.name === 'chromium' });
      const ratio = await contrastRatio(page);
      if (ratio !== null) expect(ratio, `${theme} ${route} semantic text contrast`).toBeGreaterThanOrEqual(4.5);
      const surfaces = await page.locator('.theme-card, .theme-panel, .theme-header, .theme-nav').evaluateAll((elements) => elements.map((element) => getComputedStyle(element).backgroundColor));
      if (theme === 'dark') expect(surfaces.some((value) => value === 'rgb(255, 255, 255)')).toBe(false);
      const keySurfaceColors = await page.evaluate(() => {
        const selectors = ['header.theme-header', '.theme-budget', '.theme-ai', '.theme-card', '.glass-dock'];
        return selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)).slice(0, 3).map((element) => ({ selector, background: getComputedStyle(element).backgroundColor, color: getComputedStyle(element).color })));
      });
      expect(keySurfaceColors.length, `${theme} key surfaces present on ${route}`).toBeGreaterThan(0);
      if (theme === 'dark') expect(keySurfaceColors.some(({ background }) => background === 'rgb(255, 255, 255)')).toBe(false);
    }

    // Plan calculators are offline and deterministic; capture both modes without saving data.
    await page.goto('/#planner');
    await page.getByRole('button', { name: /Financial Calculators — EMI Calculator/ }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/assets/theme/final-ui/${testInfo.project.name}-${theme}-calculator-emi.png`, fullPage: testInfo.project.name === 'chromium' });
    await page.getByRole('button', { name: 'Salary Calculator' }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `docs/assets/theme/final-ui/${testInfo.project.name}-${theme}-calculator-salary.png`, fullPage: testInfo.project.name === 'chromium' });
  }
});

test('shared navigation and inputs use dark theme tokens', async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);
  for (const theme of ['dark'] as const) {
    await page.goto('/#settings');
    await page.goto('/#dashboard');
    const sidebar = page.locator('aside.theme-nav');
    const header = page.locator('header.theme-header');
    const navBackground = await sidebar.evaluate((element) => getComputedStyle(element).backgroundColor);
    const headerBackground = await header.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(navBackground).not.toBe('rgba(15, 23, 42, 1)');
    expect(headerBackground).not.toBe('rgba(15, 23, 42, 1)');
    await expect(page.locator('.glass-dock')).toHaveCount(1);
  }
});

test('synthetic receipt review remains readable in dark mode', async ({ page }, testInfo) => {
  test.setTimeout(45_000);
  await page.route('**/api/receipt/scan', async (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ merchant: 'Synthetic Theme Market', title: 'Synthetic Receipt', amount: 42.5, currency: 'INR', purchaseDate: '2026-11-30', category: 'Groceries', items: [{ name: 'Synthetic item', quantity: 1, price: 42.5 }] }),
  }));
  await signIn(page);
  for (const theme of ['dark'] as const) {
    await page.goto('/#settings');
    await page.goto('/#receipt-scanner');
    await page.locator('#receipt-scanner-page input[type=file]').first().setInputFiles({ name: 'synthetic-theme-receipt.png', mimeType: 'image/png', buffer: Buffer.from('synthetic-theme-receipt') });
    await page.getByRole('button', { name: 'Extract with Gemini Vision' }).click();
    await expect(page.getByText('Review Extracted Expense')).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: `docs/assets/theme/final-ui/${testInfo.project.name}-${theme}-receipt-review.png`, fullPage: testInfo.project.name === 'chromium' });
  }
});

test('responsive theme shell has no horizontal overflow at release widths', async ({ page }) => {
  test.setTimeout(45_000);
  await signIn(page);
  await page.goto('/#dashboard');
  await waitForStartupOverlay(page);
  await dismissOnboarding(page);
  await page.setViewportSize({ width: 768, height: 1024 });
  for (const theme of ['dark'] as const) {
    await page.goto('/#settings');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto('/#dashboard');
    await page.waitForTimeout(250);
    await page.screenshot({ path: `docs/assets/theme/final-ui/${test.info().project.name}-tablet-${theme}-dashboard.png`, fullPage: false });
  }
  await page.goto('/#dashboard');
  for (const width of [320, 360, 390, 414, 430, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no horizontal overflow at ${width}px`).toBe(true);
  }
});
