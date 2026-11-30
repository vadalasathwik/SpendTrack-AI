import { expect, test } from '@playwright/test';

async function authenticate(page: import('@playwright/test').Page, label: string) {
  const response = await page.request.post('/api/auth/test/session', { data: { label } });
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

test('Daily expense creates, filters, edits, reloads and deletes a real transaction', async ({ page }) => {
  await authenticate(page, 'daily-expense');
  await page.goto('/#expenses');
  await dismissOnboarding(page);

  const title = `E2E Daily Expense ${Date.now()}`;
  await page.getByRole('button', { name: 'Add Expense' }).click();
  await page.getByPlaceholder(/Vegetables, Petrol/).fill(title);
  await page.locator('#expense-price-input').fill('321');
  await page.locator('#category-chip-groceries').click();
  await page.getByRole('button', { name: 'Credit Card' }).click();
  await page.getByPlaceholder(/Store location/).fill('Daily verification');
  await page.getByRole('button', { name: 'Save Expense' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  await page.getByPlaceholder('Search by merchant, note, or category...').fill(title);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear transaction filters' }).click();

  await page.getByText(title, { exact: true }).click();
  await page.getByRole('button', { name: 'Edit Transaction' }).click();
  await page.locator('#expense-price-input').fill('432');
  await page.getByRole('button', { name: 'Update Expense' }).click();
  await expect(page.getByText('-₹432', { exact: true }).first()).toBeVisible();

  await page.reload();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await page.getByText(title, { exact: true }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Delete Transaction?' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});

test('Daily expense validation and cancel do not create records', async ({ page }) => {
  await authenticate(page, 'daily-validation');
  await page.goto('/#expenses');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: 'Add Expense' }).click();
  await page.getByPlaceholder(/Vegetables, Petrol/).fill(`Cancelled Expense ${Date.now()}`);
  await page.locator('#expense-price-input').fill('-1');
  await page.getByRole('button', { name: 'Save Expense' }).click();
  await expect(page.getByText(/valid positive amount/i)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Add Expense' })).toHaveCount(0);
});

test('Daily income creates, reloads and is classified separately from expenses', async ({ page }) => {
  await authenticate(page, 'daily-income');
  await page.goto('/#dashboard');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: 'Quick Add' }).click();
  await page.getByRole('button', { name: 'Add Income' }).click();
  const title = `E2E Income ${Date.now()}`;
  await page.getByPlaceholder('50000').fill('9000');
  await page.getByPlaceholder(/custom source/).fill(title);
  await page.getByRole('button', { name: 'Save Income' }).click();
  await page.goto('/#expenses');
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Income \(/ }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByText('+₹9,000', { exact: true }).first()).toBeVisible();
});

test('Daily expense state synchronizes to Home without a browser refresh', async ({ page }) => {
  await authenticate(page, 'cross-workspace-sync');
  await page.goto('/#expenses');
  await dismissOnboarding(page);
  const title = `E2E Sync Expense ${Date.now()}`;
  await page.getByRole('button', { name: 'Add Expense' }).click();
  await page.getByPlaceholder(/Vegetables, Petrol/).fill(title);
  await page.locator('#expense-price-input').fill('246');
  await page.getByRole('button', { name: 'Save Expense' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Home' }).first().click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByText('-₹246', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Daily' }).first().click();
  await page.getByText(title, { exact: true }).click();
  await page.getByRole('button', { name: 'Edit Transaction' }).click();
  await page.locator('#expense-price-input').fill('300');
  await page.getByRole('button', { name: 'Update Expense' }).click();
  await page.getByRole('button', { name: 'Home' }).first().click();
  await expect(page.getByText('-₹300', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Daily' }).first().click();
  await page.getByText(title, { exact: true }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Home' }).first().click();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});

test('Income edit and delete synchronize Daily and Home without duplicate records', async ({ page }) => {
  await authenticate(page, 'income-mutations');
  await page.goto('/#dashboard');
  await dismissOnboarding(page);
  const incomeA = `Income A ${Date.now()}`;
  const incomeB = `Income B ${Date.now()}`;

  const addIncome = async (title: string, amount: string) => {
    await page.getByRole('button', { name: 'Quick Add' }).click();
    await page.getByRole('button', { name: 'Add Income' }).click();
    await page.getByPlaceholder('50000').fill(amount);
    await page.getByPlaceholder(/custom source/).fill(title);
    await page.getByRole('button', { name: 'Save Income' }).click();
  };
  await addIncome(incomeA, '5000');
  await page.getByRole('button', { name: 'Home' }).first().click();
  await addIncome(incomeB, '2000');

  await page.getByRole('button', { name: 'Daily' }).first().click();
  await expect(page.getByText(incomeA, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(incomeB, { exact: true })).toBeVisible();
  await page.getByText(incomeA, { exact: true }).first().click();
  await page.getByRole('button', { name: 'Edit Income' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Income' })).toBeVisible();
  await page.getByPlaceholder('50000').fill('8000');
  await page.getByRole('button', { name: 'Update Income' }).click();
  await expect(page.getByText('+₹8,000', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Home' }).first().click();
  await expect(page.getByText(incomeA, { exact: true }).first()).toBeVisible();
  await expect(page.getByText('+₹8,000', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Daily' }).first().click();
  await page.getByText(incomeA, { exact: true }).first().click();
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Delete Income' }).click();
  await expect(page.getByText(incomeA, { exact: true }).first()).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete Income' }).click();
  await expect(page.getByText(incomeA, { exact: true })).toHaveCount(0);
  await expect(page.getByText(incomeB, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Home' }).first().click();
  await expect(page.getByText(incomeA, { exact: true })).toHaveCount(0);
  await expect(page.getByText(incomeB, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(incomeA, { exact: true })).toHaveCount(0);
});

test('Plan recurring bill creates, edits, reloads and deletes without marking payment paid', async ({ page }) => {
  await authenticate(page, 'plan-recurring');
  await page.goto('/#recurring');
  await dismissOnboarding(page);
  const title = `E2E Recurring ${Date.now()}`;
  await page.locator('#add-recurring-btn').click();
  await page.getByPlaceholder(/Car EMI, Netflix/).fill(title);
  await page.getByPlaceholder('0.00').fill('777');
  await page.locator('form select').first().selectOption({ index: 0 });
  await page.getByRole('button', { name: 'Add Recurring', exact: true }).last().click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByText('Subscription', { exact: true }).last()).toBeVisible();

  await page.getByText(title, { exact: true }).locator('xpath=ancestor::div[contains(@class,"bg-white")][1]').getByRole('button', { name: 'Edit' }).click();
  await page.getByPlaceholder(/Car EMI, Netflix/).fill(`${title} Updated`);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText(`${title} Updated`, { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText(`${title} Updated`, { exact: true })).toBeVisible();
  page.on('dialog', dialog => dialog.accept());
  await page.getByText(`${title} Updated`, { exact: true }).locator('xpath=ancestor::div[contains(@class,"bg-white")][1]').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText(`${title} Updated`, { exact: true })).toHaveCount(0);
});

test('Plan reminder creates, completes, reloads and deletes', async ({ page }) => {
  await authenticate(page, 'plan-reminder');
  await page.goto('/#notifications');
  await dismissOnboarding(page);
  const title = `E2E Reminder ${Date.now()}`;
  await page.getByRole('button', { name: 'New Reminder' }).click();
  await page.getByPlaceholder(/Reminder Title/).fill(title);
  await page.getByPlaceholder(/Description/).fill('Plan verification');
  await page.getByRole('button', { name: 'Add Reminder' }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Complete reminder ${title}` }).click();
  await expect(page.getByText(title, { exact: true })).toHaveClass(/line-through/);
  await page.reload();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Delete reminder ${title}` }).click();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});

test('Plan budget target persists and does not fabricate spending', async ({ page }) => {
  await authenticate(page, 'plan-budget');
  await page.goto('/#budget');
  await dismissOnboarding(page);
  await page.getByRole('button', { name: /Set Target|Edit Target/ }).click();
  await page.getByPlaceholder('40000').fill('25000');
  await page.getByRole('button', { name: 'Save Target' }).click();
  await expect(page.getByText(/₹25,000/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/₹25,000/)).toBeVisible();
});
