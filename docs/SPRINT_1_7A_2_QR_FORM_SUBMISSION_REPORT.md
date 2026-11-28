# Sprint 1.7A.2 QR Form Submission Report

## Confirmed root cause

The QR Save button was not failing because of React, encryption, or IndexedDB. The UPI input invokes asynchronous QR preview generation on blur. A normal click on Save first blurs that input; the preview image was then inserted above the footer between `pointerdown` and `pointerup`. That layout shift moved the Save button away from the pointer, so the pointer release landed on the form/input rather than the button.

The native trace from the failing Chromium run recorded pointer-down on the Save label span but pointer-up on an input/form, followed by no Save-button click and no native submit. This is why the handler, loading state, validation, QR generation, and `onSave` callback did not run.

## Implementation fix

Changed `src/components/qrVault/AddQRModal.tsx`:

- The UPI preview now always reserves 160px of layout height, preventing asynchronous preview rendering from moving the footer under an active pointer.
- Restored one native `type="submit"` path. No duplicate click/save handler remains.
- Retained the explicit accessible label/input associations added in Sprint 1.7A.1.

Changed `server.ts`:

- Non-production test servers use current Vite source; production alone uses static `dist` assets.
- HMR is disabled only for `NODE_ENV=test`, removing test-only Vite websocket failures from browser error collection. Local development HMR remains enabled.

## Verified workflow

The normal visible Save button was exercised, not `requestSubmit`, forced click, or a mocked callback:

1. Authenticate fixture user in `spendtrack_test`.
2. Open Vault and dismiss first-time onboarding.
3. Open Add QR Pass; fill dummy payee and valid dummy UPI handle.
4. Click normal Save.
5. Confirm the dialog closes and the pass appears.
6. Reload and confirm the same encrypted QR pass is read back from IndexedDB.
7. Delete the dummy pass through its accessible Delete Pass control.
8. Reload and confirm deletion persists.
9. Verify malformed UPI validation keeps the dialog open and shows an error.

The real existing save chain ran: QR image generation, `WalletPage.handleSaveQR`, AES-GCM payload encryption, user-scoped IndexedDB write, state refresh, and decrypted retrieval after reload. No plaintext fallback or scope bypass was introduced.

## Actual results

| Command | Result |
| --- | --- |
| `npx playwright test e2e/qr-vault.spec.ts --project=chromium` | 2/2 passed |
| `npx playwright test e2e/qr-vault.spec.ts --project=webkit` | 2/2 passed |
| `npm run test:e2e:chromium` | 8/8 passed |
| `npm run test:e2e:webkit` | 8/8 passed |
| `npm test` | 10/10 passed |
| `npm run lint` | Passed |
| `npm run build` | Passed; existing large-chunk warning remains |
| `git diff --check` | Passed |

No browser console errors occurred during the final test-server runs. Failure artifacts from earlier diagnosis remain under `test-results/`; final passing tests do not generate screenshots/traces by default.

## Remaining limitations

This resolves QR create/reload/delete and malformed UPI validation only. Image-upload validation, controlled IndexedDB write failure, duplicate-submit assertions, account-switch isolation, and broader Daily/Plan/Grow CRUD workflows remain outside this focused fix.
