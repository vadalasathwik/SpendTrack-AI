# Sprint 1.6 Runtime Bug Fix Report

## Fixed reported bugs

### Grow workspace render failure

**Original error:** `null is not an object (evaluating 'item.recommendedAmount.toLocaleString')`.

**Root cause:** `src/pages/WealthAllocationPage.tsx` accepted an untyped API response and called numeric instance methods directly on its allocation fields. The server normally computes numeric fields in `server/services/wealthAllocation.service.ts`, but an incomplete/stale/partial response remains a valid client boundary condition.

**Fix:** Added `src/utils/financialDisplay.ts`. `asFiniteNumber` keeps a genuine `0` distinct from null, undefined, `NaN`, `Infinity`, or invalid strings. The Grow cards and comparison table now render `Unavailable` for absent fields rather than crashing or substituting made-up values. The existing no-allocation empty state remains honest.

### Vault QR creation failure

**Original error:** `onSave is not a function`.

**Root cause:** `src/components/qrVault/AddQRModal.tsx` declares required `onSave`, but its only parent, `src/pages/WalletPage.tsx`, supplied a nonexistent `onSaveSuccess` property. Runtime JavaScript consequently invoked `undefined`.

**Fix:** `WalletPage` now passes `handleSaveQR` to `onSave`. That handler calls the existing user-scoped `QRVaultStore.saveQRCode`, then reloads the list. The modal already awaits the callback, remains open on error, and closes only after the transaction and refresh succeed. Its loading state disables submit, preventing duplicate clicks. `src/utils/qrValidation.ts` adds a basic UPI handle and supported non-empty image validation before a save attempt.

## Files changed

- `src/pages/WealthAllocationPage.tsx`
- `src/pages/WalletPage.tsx`
- `src/components/qrVault/AddQRModal.tsx`
- `src/utils/financialDisplay.ts`
- `src/utils/qrValidation.ts`
- `tests/runtime-regressions.test.ts`

## Regression coverage

- Null, undefined and invalid Grow financial values show `Unavailable`.
- Numeric zero stays zero.
- Valid and invalid UPI identifiers are distinguished.
- Supported/non-empty and invalid image-file metadata are distinguished.

The test runner has no DOM/IndexedDB browser fixture configured. Therefore the QR persistence transaction, duplicate-click behavior and account switching are fixed by source inspection and TypeScript contract, but still await authenticated browser verification.

## Actual verification results

| Command | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm test` | Passed: 10/10 |
| `npm run build` | Passed; existing Vite large-chunk warning remains |
| `git diff --check` | Passed |
| `curl http://localhost:3000/api/health` | Blocked: no process was listening on port 3000 during verification |

No Playwright/browser test was executed in this increment. No development database records were created, modified, reset or deleted. No authenticated API, receipt, restore, backup, or destructive vault flow was exercised.

## Workspace audit status

| Workspace | Status | Evidence / limitation |
| --- | --- | --- |
| Home | Not tested | No authenticated browser fixture. |
| Daily | Not tested | Static build succeeds; create/edit/delete require browser/API exercise. |
| Plan | Fixed but awaiting browser verification | Scheduled labels were already corrected in Sprint 1.5; forms not exercised here. |
| Grow | Fixed and verified | Null-safe numeric rendering has focused regression tests; browser render still pending. |
| Vault | Fixed but awaiting browser verification | Callback wiring and validation are fixed; IndexedDB persistence requires a browser fixture. |

## Security UI claims

The QR vault encrypts its `qrDataUrl` through `encryptQRPayload` before IndexedDB storage. The UI claim should be read as applying to QR payloads, not every Vault/localStorage record: UPI and bank records in `WalletPage` are user-scoped localStorage records and are not encrypted by this flow. The broad storage-encryption wording requires a later Sprint 1.3C review; it was not strengthened or misrepresented here.

## Manual verification

1. Start locally with `npm run dev`, then authenticate normally.
2. Open **Vault → QR Vault → Save QR**. Create a UPI QR such as `name@okaxis`; verify it appears only after save completes.
3. Repeat with an uploaded PNG/JPEG/WEBP QR image; reject an empty/unsupported file and a malformed UPI ID.
4. Reload the page, preview the QR, then delete it after confirming the delete dialog. Test with a different account to verify the first account’s QR does not appear.
5. Open **Grow** with no income/allocation data and with partial data. Confirm no render error and no fabricated amount; valid zero must display as `0`.

## Readiness recommendation

**Not ready for Sprint 1.7 approval yet.** The two reported runtime defects are fixed and locally verified through regression tests, but authenticated Playwright/IndexedDB workflows and the broader two-user authorization suite remain required before progressing.
