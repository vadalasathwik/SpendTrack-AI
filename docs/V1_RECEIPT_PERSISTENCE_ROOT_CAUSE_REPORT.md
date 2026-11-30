# SpendTrack AI V1 Receipt Persistence Root Cause

## Root cause

The local-first receipt page called `handleSaveScannedExpense`, which ultimately used `SpendTrackApi.createExpense` and the canonical `LocalFinancialRepository`. When secure storage metadata existed but the in-memory key was locked, `encryptLocalDataStrict` called `getUnlockedStorageKey()`, which threw `Local financial storage is locked...`. `encryptValue` deliberately converted that failure to `LocalStorageError('WRITE_FAILED', 'Unable to protect the local financial record.')`.

The modal path also attempted `AttachmentStorage.save` before the financial mutation. That path requires the unlocked secure key and could fail before the authoritative expense write. It was removed from V1 receipt confirmation; attachment storage and backup helpers remain preserved but disabled for V1 execution.

## Fix

- Receipt confirmation uses the canonical encrypted local repository only.
- Local-first offline receipts are not duplicated into the legacy mutation queue.
- Final payable amount is retained; receipt review now carries tax, discount metadata, currency, invoice and payment method where supplied.
- On lock/encryption failure, the review remains mounted and now exposes an inline passphrase field and `Unlock & retry` action; extraction is not repeated.
- No plaintext fallback or partial attachment/expense write is introduced.

## Regression evidence

Synthetic Gemini responses are mocked in `e2e/receipt-theme-local-first.spec.ts`. Chromium and WebKit verify review, save, encrypted IndexedDB content, visible Daily/Expenses state, refresh persistence, and duplicate-free single submission.
