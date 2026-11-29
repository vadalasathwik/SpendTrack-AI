import { expect, test } from '@playwright/test';

test('AI CFO browser conversation uses PostgreSQL amounts, dates, categories and merchants', async ({ page }) => {
  const session = await page.request.post('/api/auth/test/session', { data: { label: 'cfo-regression' } });
  expect(session.status()).toBe(204);
  const refreshed = await page.request.post('/api/auth/refresh');
  expect(refreshed.ok()).toBeTruthy();
  const accessToken = (await refreshed.json()).accessToken as string;
  const created: string[] = [];
  const fixtures = [
    ['Swiggy', 240, '2026-11-29', 'Food & Dining'], ['Groceries', 350, '2026-11-28', 'Groceries'], ['Food', 150, '2026-11-28', 'Food & Dining'],
    ['Groceries', 1748.26, '2026-11-26', 'Groceries'], ['Groceries', 500, '2026-11-20', 'Groceries'], ['Groceries', 800, '2026-10-15', 'Groceries'],
  ] as const;
  try {
    for (const [title, amount, purchaseDate, category] of fixtures) {
      const response = await page.request.post('/api/expenses', { headers: { authorization: `Bearer ${accessToken}` }, data: { title: `CFO Fixture ${title}`, amount, purchaseDate, category } });
      if (!response.ok()) throw new Error(`fixture create failed: ${response.status()} ${await response.text()}`);
      created.push((await response.json()).id);
    }
    await page.goto('/#ai');
    const skipOnboarding = page.getByRole('button', { name: 'Skip for now' });
    if (await skipOnboarding.isVisible().catch(() => false)) await skipOnboarding.click();
    await expect(page.getByRole('heading', { name: /AI Financial Copilot/i })).toBeVisible();
    const input = page.getByPlaceholder('Ask questions about your finances...');
    const send = async (question: string, expected: RegExp) => {
      const skip = page.getByRole('button', { name: 'Skip for now' });
      if (await skip.isVisible().catch(() => false)) await skip.click();
      await input.fill(question);
      await input.press('Enter');
      await expect(page.getByText(expected).last()).toBeVisible({ timeout: 15_000 });
    };
    await send('How much did I spend today?', /₹240\s+across\s+1 recorded transaction/);
    await send('Only groceries', /₹0\s+across\s+0 recorded transactions/);
    await send('What about yesterday?', /₹350\s+across\s+1 recorded transaction/);
    await send('Show all categories', /₹500\s+across\s+2 recorded transactions/);
    await send('How much did I spend at Swiggy this month?', /₹240\s+across\s+1 recorded transaction/);
    await page.reload();
    await expect(page.getByRole('heading', { name: /AI Financial Copilot/i })).toBeVisible();
  } finally {
    for (const id of created) await page.request.delete(`/api/expenses/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${accessToken}` } });
  }
});
