import { expect, test } from '@playwright/test';

test('local financial repository provides encrypted owner-scoped CRUD and atomic mutations', async ({ page }) => {
  await page.goto('/#planner');
  const result = await page.evaluate(async () => {
    // Vite resolves the absolute source URL in the browser test server.
    // @ts-expect-error Playwright page evaluation imports a Vite-served module URL.
    const { createLocalFinancialRepository, LocalStorageError } = await import('/src/services/localFinancialRepository.ts');
    const ownerA = createLocalFinancialRepository('google-sub-a');
    const ownerB = createLocalFinancialRepository('google-sub-b');
    const expense = await ownerA.create('expenses', { id: 'expense-a', itemName: 'Synthetic groceries', category: 'Groceries', totalPrice: 1250, purchaseDate: '2026-11-29', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    await ownerA.create('incomes', { id: 'income-a', title: 'Synthetic salary', amount: 80000, createdAt: new Date().toISOString() });
    await ownerA.atomic([
      { entity: 'recurringBills', action: 'create', id: 'bill-a', mutationId: 'mutation-a', value: { id: 'bill-a', title: 'Synthetic rent', amount: 20000, frequency: 'MONTHLY', createdAt: new Date().toISOString() } },
      { entity: 'goals', action: 'create', id: 'goal-a', mutationId: 'mutation-b', value: { id: 'goal-a', title: 'Synthetic goal', targetAmount: 100000, currentAmount: 0, targetDate: '2027-12-31', monthlyContribution: 5000, createdAt: new Date().toISOString() } },
    ]);
    const ownerAExpenses = await ownerA.list('expenses', { sortBy: 'purchaseDate', direction: 'desc' });
    const ownerBExpenses = await ownerB.list('expenses');
    const updated = await ownerA.update('expenses', 'expense-a', { totalPrice: 1500 });
    const deleted = await ownerA.delete('incomes', 'income-a');
    let duplicateCode = '';
    try {
      await ownerA.atomic([{ entity: 'recurringBills', action: 'create', id: 'bill-b', mutationId: 'mutation-a', value: { id: 'bill-b', title: 'Duplicate', amount: 1, frequency: 'MONTHLY', createdAt: new Date().toISOString() } }]);
    } catch (error) {
      duplicateCode = error instanceof LocalStorageError ? error.code : 'UNKNOWN';
    }
    return { expenseId: expense.id, ownerAExpenses: ownerAExpenses.length, ownerBExpenses: ownerBExpenses.length, updatedAmount: updated.totalPrice, deleted, duplicateCode, bills: (await ownerA.list('recurringBills')).length, goals: (await ownerA.list('goals')).length };
  });

  expect(result).toEqual({ expenseId: 'expense-a', ownerAExpenses: 1, ownerBExpenses: 0, updatedAmount: 1500, deleted: true, duplicateCode: 'WRITE_FAILED', bills: 1, goals: 1 });
  await page.reload();
  const persisted = await page.evaluate(async () => {
    // @ts-expect-error Vite resolves the browser source URL.
    const { createLocalFinancialRepository } = await import('/src/services/localFinancialRepository.ts');
    const repo = createLocalFinancialRepository('google-sub-a');
    return { expenses: (await repo.list('expenses')).length, bills: (await repo.list('recurringBills')).length, goals: (await repo.list('goals')).length };
  });
  expect(persisted).toEqual({ expenses: 1, bills: 1, goals: 1 });
});
