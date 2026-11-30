import { expect, test } from '@playwright/test';

async function signIn(page: import('@playwright/test').Page, label: string) {
  const response = await page.request.post('/api/auth/test/session', { data: { label } });
  expect(response.status()).toBe(204);
  await page.goto('/#dashboard');
  await page.locator('#budget-onboarding-modal-dialog').getByRole('button', { name: 'Skip for now' }).click({ timeout: 10_000 }).catch(() => {});
}

test('synthetic receipt review saves one encrypted local expense and remains visible after refresh', async ({ page }) => {
  await page.route('**/api/receipt/scan', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    merchant: 'Synthetic Market', title: 'Synthetic Grocery Receipt', amount: 118.8, taxAmount: 18.8, discount: 10, currency: 'INR', invoiceNumber: 'SYN-001', paymentMethod: 'UPI', purchaseDate: '2026-11-30', category: 'Groceries',
    items: [{ name: 'Synthetic item', quantity: 1, price: 100 }],
  }) }));
  await signIn(page, 'receipt-owner');
  await page.goto('/#receipt-scanner');
  await page.locator('#receipt-scanner-page input[type=file]').first().setInputFiles({ name: 'synthetic-receipt.png', mimeType: 'image/png', buffer: Buffer.from('synthetic-receipt') });
  await page.getByRole('button', { name: 'Extract with Gemini Vision' }).click();
  await expect(page.getByText('Review Extracted Expense')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Confirm & Save Expense' }).click();
  await expect(page.getByText(/saved securely|Recorded/)).toBeVisible({ timeout: 10_000 });
  const raw = await page.evaluate(async () => new Promise<unknown>((resolve, reject) => {
    const request = indexedDB.open('SpendTrackLocalFinancialDB');
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('IndexedDB request was blocked.'));
    request.onsuccess = () => { const db = request.result; const tx = db.transaction('expenses', 'readonly'); const all = tx.objectStore('expenses').getAll(); all.onsuccess = () => { const result = all.result; db.close(); resolve(result); }; all.onerror = () => { db.close(); reject(all.error); }; };
  }));
  expect(JSON.stringify(raw)).not.toContain('Synthetic Market');
  expect(JSON.stringify(raw)).not.toContain('118.8');
  await page.goto('/#expenses');
  await expect(page.getByText('Synthetic Market', { exact: false })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('₹118.80', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Synthetic Market', { exact: false })).toBeVisible({ timeout: 15_000 });
});

test('dark-only appearance is immediate, persistent and independent of legacy preferences', async ({ page }) => {
  await signIn(page, 'theme-owner');
  await page.goto('/#settings');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Light' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Dark' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'AMOLED' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'System' })).toHaveCount(0);
  await expect(page.getByText('Appearance', { exact: true })).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('spendtrack_theme_mode', 'light'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('spendtrack_theme_mode'))).toBe('dark');
  await page.locator('#budget-onboarding-modal-dialog').getByRole('button', { name: 'Skip for now' }).click({ timeout: 10_000 }).catch(() => {});
  await page.goto('/#dashboard');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
