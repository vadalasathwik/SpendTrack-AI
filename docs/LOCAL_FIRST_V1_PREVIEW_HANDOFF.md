# SpendTrack AI — Local-First V1 Preview Handoff

Date: 2026-11-29
Branch: `feature/local-first-v1`

## Handoff decision

**SAFE FOR AN ISOLATED SYNTHETIC-DATA PREVIEW, WITH FEATURES GATED.** The local-first runtime, secure-key primitives, encrypted attachment staging, local AI draft flow, mobile history fix, and fail-closed sensitive-workflow gates are implemented. Physical-device OAuth and offline checks still require the preview deployment. Public production remains blocked.

No push, merge, deploy, database change, credential rotation, or production access occurred. A local checkpoint may be created after the final staged-diff review.

## Blocker status

| Area | Status |
|---|---|
| Database-free runtime | YES |
| Secure local financial storage | YES for configured passphrase-wrapped storage; legacy compatibility migration remains |
| Secure Vault workflows | NO — legacy QR/Wallet/financial document workflows are not fully migrated |
| Receipt attachment persistence | PARTIAL — encrypted staged receipt save is wired; complete viewer/deleter and recovery journal remain |
| AI CFO mutation confirmation | YES for local expense/income drafts; query accuracy remains covered by existing tests |
| Complete supported backup packaging | NO — attachment/Vault packaging remains incomplete |
| Validated restore | YES for repository records; attachment restore remains incomplete |
| Negative security tests | NO — focused browser matrix is not complete |
| Local application regression tests | YES for existing unit and focused local-first browser suites |
| Ready for isolated Vercel preview | YES, restricted synthetic-data preview only; incomplete sensitive workflows are disabled |
| Ready for public production release | NO |

## Implemented in this closure pass

- `src/services/localCfoDrafts.ts`: owner-bound local drafts, explicit confirm/cancel, stable mutation IDs, duplicate prevention through repository atomic writes, and account-switch invalidation.
- `src/services/localAiParser.ts`: expense and income requests now produce reviewable drafts instead of writing immediately.
- `src/components/FloatingAiCopilot.tsx`: local confirm/cancel wiring and device-local labeling.
- `src/components/ReceiptScannerModal.tsx`: local receipt images are staged through encrypted attachment storage before expense save; failed expense writes compensate by deleting the staged attachment.
- `src/App.tsx`: canonical mobile Back behavior, OAuth/login history replacement, secure logout history cleanup, and explicit local-first disabling of unmigrated sensitive Vault workflows.
- Existing secure key, attachment, backup, and Settings implementations remain in place.

## Verification completed

- `npm test`: 36 passed, 1 intentional skip.
- Focused local-first Playwright suite: Chromium/WebKit 4/4 passed.
- `npm run lint`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.
- Development local-first startup with `DATABASE_URL` unset: passed.
- Production-like local-first startup with HTTPS placeholder `APP_URL` and no database: passed.

The following were not claimed as passed: physical iPhone/Android testing, real Vercel OAuth callbacks, full attachment backup/restore, and the complete negative security browser matrix.

## Required Vercel preview configuration

Server environment:

```text
LOCAL_FIRST_MODE=true
JWT_SECRET=<rotated high-entropy secret>
GOOGLE_CLIENT_ID=<Google OAuth client ID>
GOOGLE_CLIENT_SECRET=<Google OAuth client secret>
APP_URL=https://<preview-origin>
GEMINI_API_KEY=<server-side secret>
GEMINI_TEXT_MODEL=<approved model>
GEMINI_VISION_MODEL=<approved vision model>
DATABASE_URL=<unset>
```

Vite build environment:

```text
VITE_LOCAL_FIRST_MODE=true
VITE_API_URL=<same-origin or approved API origin>
```

Never place Gemini, OAuth client secrets, JWT secrets, or database URLs in `VITE_*` variables.

Google OAuth must allow the exact preview callback:

```text
https://<preview-origin>/api/auth/google/callback
```

The callback must use HTTPS so the Secure HTTP-only cookie is sent. Validate state and PKCE on every login and test replay/expired-state rejection.

## Physical-device acceptance checklist

- iPhone Safari and installed PWA at 320/375/390/430 logical widths.
- Android Chrome and installed PWA at the same widths.
- First-time passphrase setup, lock, unlock, inactivity lock, and account switch.
- Offline expense/income CRUD and reload persistence.
- Receipt image save, view, delete, and quota failure behavior.
- Backup export/share, restore preview, wrong passphrase, tampered file, duplicate import, and interrupted restore.
- Google OAuth callback and stateless refresh on preview origin.
- Gemini receipt scanning with synthetic receipts only.
- Service-worker shell startup while offline.

## Rollback strategy

For preview, disable `LOCAL_FIRST_MODE`/`VITE_LOCAL_FIRST_MODE` only in a disposable preview environment and redeploy the prior artifact. Do not point local-first preview at a production database. Preserve browser stores and backup files. If a client-side storage migration fails, stop migration, retain the original store/key metadata, and restore from a validated `.stbackup` file; never regenerate keys or delete legacy data.
