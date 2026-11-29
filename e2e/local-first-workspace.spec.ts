import { expect, test } from '@playwright/test';

async function authenticate(page: import('@playwright/test').Page) {
  const response = await page.request.post('/api/auth/test/session', { data: { label: `local-first-${Date.now()}` } });
  expect(response.status()).toBe(204);
}

test('local-first workspace reads and writes financial records without financial API persistence calls', async ({ page }) => {
  await authenticate(page);
  const ownerKey = `local-first-test-owner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await page.addInitScript((owner) => {
    localStorage.setItem('spendtrack_local_first_mode', 'true');
    localStorage.setItem('trackpay_user_profile', JSON.stringify({ id: owner, googleId: owner, email: 'synthetic@example.invalid', name: 'Synthetic Local User' }));
  }, ownerKey);
  const financialApiCalls: string[] = [];
  await page.route('**/api/expenses**', (route) => { financialApiCalls.push(route.request().url()); return route.abort(); });
  await page.route('**/api/income**', (route) => { financialApiCalls.push(route.request().url()); return route.abort(); });
  await page.goto('/#expenses');
  await page.waitForLoadState('domcontentloaded');

  const created = await page.evaluate(async (owner) => {
    // @ts-expect-error Vite resolves the browser source URL.
    const { SpendTrackApi } = await import('/src/services/api.ts');
    localStorage.setItem('trackpay_user_profile', JSON.stringify({ id: owner, googleId: owner, email: 'synthetic@example.invalid', name: 'Synthetic Local User' }));
    const expense = await SpendTrackApi.createExpense({ itemName: 'Local synthetic expense', category: 'Food', totalPrice: 450, purchaseDate: '2026-11-29', source: 'manual' });
    localStorage.setItem('trackpay_user_profile', JSON.stringify({ id: owner, googleId: owner, email: 'synthetic@example.invalid', name: 'Synthetic Local User' }));
    const income = await SpendTrackApi.createIncome({ title: 'Local synthetic income', amount: 80000 });
    return { expenseId: expense.id, incomeId: income.id };
  }, ownerKey);
  await expect(page.getByRole('heading', { name: 'Transactions', exact: true })).toBeVisible();

  const totals = await page.evaluate(async (owner) => {
    // @ts-expect-error Vite resolves the browser source URL.
    const { createLocalFinancialRepository } = await import('/src/services/localFinancialRepository.ts');
    const repo = createLocalFinancialRepository(owner);
    const [expenses, incomes] = await Promise.all([repo.list('expenses'), repo.list('incomes')]);
    const expenseAmount = expenses.reduce((sum: number, item: any) => sum + Number(item.totalPrice || 0), 0);
    const incomeAmount = incomes.reduce((sum: number, item: any) => sum + Number(item.amount || 0), 0);
    return { expenses: expenses.length, incomes: incomes.length, expenseAmount: expenses.find((item: any) => item.itemName === 'Local synthetic expense')?.totalPrice, incomeAmount: incomes.find((item: any) => item.title === 'Local synthetic income')?.amount, cashflow: incomeAmount - expenseAmount };
  }, ownerKey);
  expect(totals).toMatchObject({ expenses: 1, incomes: 1, expenseAmount: 450, incomeAmount: 80000, cashflow: 79550 });
  expect(financialApiCalls).toEqual([]);
  expect(created.expenseId).toBeTruthy();
  expect(created.incomeId).toBeTruthy();
});
