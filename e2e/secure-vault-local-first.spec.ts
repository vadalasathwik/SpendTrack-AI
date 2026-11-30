import { expect, test } from '@playwright/test';

async function openLocalVault(page: import('@playwright/test').Page, label = 'vault-a') {
  const response = await page.request.post('/api/auth/test/session', { data: { label } });
  expect(response.status()).toBe(204);
  await page.goto('/#wallet');
  const skip = page.getByRole('button', { name: 'Skip for now' });
  await skip.click({ timeout: 5_000 }).catch(() => {});
}

async function setupVault(page: import('@playwright/test').Page) {
  const budgetSkip = page.locator('#budget-onboarding-modal-dialog').getByRole('button', { name: 'Skip for now' });
  await budgetSkip.click({ timeout: 10_000 }).catch(() => {});
  await page.getByLabel('Vault passphrase', { exact: true }).fill('synthetic-vault-passphrase');
  await page.getByLabel('Confirm Vault passphrase').fill('synthetic-vault-passphrase');
  await page.getByRole('button', { name: 'Create encrypted Vault' }).click();
  await expect(page.getByRole('heading', { name: 'Financial Vault' })).toBeVisible();
}

test('local-first UPI and bank records persist encrypted and isolate account owners', async ({ page }) => {
  await openLocalVault(page);
  await setupVault(page);
  await page.getByLabel('Vault record name').fill('Synthetic UPI');
  await page.getByLabel('Vault UPI ID').fill('synthetic@okaxis');
  await page.getByRole('button', { name: 'Save securely' }).click();
  await expect(page.getByText('Synthetic UPI')).toBeVisible();

  await page.getByRole('tab', { name: 'QR Passes' }).click();
  await page.getByLabel('Vault record name').fill('Synthetic QR');
  await page.getByLabel('Vault UPI ID').fill('synthetic-qr@okaxis');
  await page.getByRole('button', { name: 'Save securely' }).click();
  await expect(page.getByText('Synthetic QR')).toBeVisible();

  await page.getByRole('tab', { name: 'Bank Accounts' }).click();
  await page.getByLabel('Vault bank name').fill('Synthetic Bank');
  await page.getByLabel('Vault account holder').fill('Synthetic Holder');
  await page.getByLabel('Vault account number').fill('123456789012');
  await page.getByRole('button', { name: 'Save securely' }).click();
  await expect(page.getByText('•••• •••• 9012')).toBeVisible();
  await expect(page.getByText('123456789012')).toBeHidden();

  const raw = await page.evaluate(async () => new Promise<unknown>((resolve, reject) => {
    const request = indexedDB.open('SpendTrackSecureVaultDB');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { const tx = request.result.transaction('records', 'readonly'); const all = tx.objectStore('records').getAll(); all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error); };
  }));
  expect(JSON.stringify(raw)).not.toContain('123456789012');
  expect(JSON.stringify(raw)).not.toContain('synthetic@okaxis');

  await page.request.post('/api/auth/test/session', { data: { label: 'vault-b' } });
  await page.reload();
  const reloadSkip = page.locator('#budget-onboarding-modal-dialog').getByRole('button', { name: 'Skip for now' });
  await reloadSkip.click({ timeout: 10_000 }).catch(() => {});
  const unlockField = page.getByLabel('Vault passphrase', { exact: true });
  if (await unlockField.isVisible().catch(() => false)) {
    await unlockField.fill('synthetic-vault-passphrase');
    await page.getByRole('button', { name: 'Unlock Vault' }).click();
  }
  await expect(page.getByText('No secure records yet.')).toBeVisible();
});

test('local-first Vault rejects incorrect passphrase and supports manual lock', async ({ page }) => {
  await openLocalVault(page, 'vault-lock');
  await setupVault(page);
  await page.getByRole('button', { name: 'Lock' }).click();
  await expect(page.getByRole('heading', { name: 'Financial Vault' })).toBeVisible();
  await page.getByLabel('Vault passphrase', { exact: true }).fill('wrong-passphrase');
  await page.getByRole('button', { name: 'Unlock Vault' }).click();
  await expect(page.getByRole('alert')).toContainText('Incorrect passphrase');
});

test('local-first encrypted backup restores supported Vault records in a clean context', async ({ page, browser }) => {
  await openLocalVault(page, 'backup-owner');
  await setupVault(page);
  await page.getByLabel('Vault record name').fill('Backup UPI');
  await page.getByLabel('Vault UPI ID').fill('backup@okaxis');
  await page.getByRole('button', { name: 'Save securely' }).click();
  await page.getByLabel('Backup passphrase').fill('synthetic-backup-passphrase');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Create encrypted backup' }).click();
  const download = await downloadPromise;
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();

  const cleanContext = await browser.newContext();
  const cleanPage = await cleanContext.newPage();
  await openLocalVault(cleanPage, 'backup-owner');
  await setupVault(cleanPage);
  await cleanPage.getByLabel('Backup passphrase').fill('synthetic-backup-passphrase');
  const confirmPromise = cleanPage.waitForEvent('dialog').then((dialog) => dialog.accept());
  await cleanPage.locator('input[type="file"]').setInputFiles(backupPath!);
  await confirmPromise;
  await expect(cleanPage.getByText(/Restore verified:/)).toBeVisible({ timeout: 10_000 });
  await expect(cleanPage.getByText('Backup UPI')).toBeVisible();
  await cleanContext.close();
});

test('calculator scenarios are included and restored with an independent calculator passphrase', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await openLocalVault(page, 'calculator-owner');
  await setupVault(page);
  await page.goto('/#planner');
  const skip = page.locator('#budget-onboarding-modal-dialog').getByRole('button', { name: 'Skip for now' });
  await skip.click({ timeout: 10_000 }).catch(() => {});
  await page.getByRole('button', { name: /Calculators/ }).click();
  await page.getByLabel('Protection passphrase').fill('calculator-passphrase');
  await page.getByLabel('Calculation name').fill('Synthetic EMI scenario');
  await page.getByRole('button', { name: 'Save locally' }).click();
  await expect(page.getByText('Synthetic EMI scenario')).toBeVisible();
  await page.getByRole('button', { name: 'Salary Calculator', exact: true }).click();
  await page.getByLabel('Calculation name').fill('Synthetic salary scenario');
  await page.getByRole('button', { name: 'Save locally' }).click();
  await expect(page.getByText('Synthetic salary scenario')).toBeVisible();

  await page.goto('/#wallet');
  await page.getByLabel('Backup passphrase').fill('backup-passphrase');
  await page.getByLabel('Calculator passphrase').fill('calculator-passphrase');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Create encrypted backup' }).click();
  const backupPath = await (await downloadPromise).path();
  expect(backupPath).toBeTruthy();

  const cleanContext = await browser.newContext();
  const cleanPage = await cleanContext.newPage();
  await openLocalVault(cleanPage, 'calculator-owner');
  await setupVault(cleanPage);
  await cleanPage.getByLabel('Backup passphrase').fill('backup-passphrase');
  await cleanPage.getByLabel('Calculator passphrase').fill('calculator-passphrase');
  const confirmPromise = cleanPage.waitForEvent('dialog').then((dialog) => dialog.accept());
  await cleanPage.locator('input[type="file"]').setInputFiles(backupPath!);
  await confirmPromise;
  await expect(cleanPage.getByText(/Restore verified:/)).toBeVisible({ timeout: 10_000 });
  await cleanPage.goto('/#planner');
  await cleanPage.locator('#budget-onboarding-modal-dialog').getByRole('button', { name: 'Skip for now' }).click({ timeout: 10_000 }).catch(() => {});
  await cleanPage.getByRole('button', { name: /Calculators/ }).click();
  await cleanPage.getByLabel('Protection passphrase').fill('calculator-passphrase');
  await cleanPage.getByRole('button', { name: 'Unlock' }).click();
  await expect(cleanPage.getByText('Synthetic EMI scenario')).toBeVisible();
  await expect(cleanPage.getByText('Synthetic salary scenario')).toBeVisible();
  await cleanContext.close();
});
