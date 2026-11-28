# Sprint 1.7 Browser Test Report

## Infrastructure implemented

- `playwright.config.ts` starts an isolated server on port 3100, bound to `spendtrack_test`.
- Chromium and WebKit projects run through the same test suite, with HTML report, trace, video and screenshot artifacts retained on failures.
- `POST /api/auth/test/session` establishes a normal refresh-token session only when all of these are true: `NODE_ENV=test`, `E2E_TEST_MODE=true`, and the database name is exactly `spendtrack_test`. It responds as not found in all other environments.
- The browser then uses the existing refresh-token/JWT flow; it does not bypass normal protected API authorization.

## Actual browser execution

| Command | Result |
| --- | --- |
| `npm run test:e2e:chromium` | Passed: 6/6 |
| `npm run test:e2e:webkit` | Passed: 6/6 |

Both runs authenticated an isolated dummy user and verified Home, Daily, Plan, Grow and Vault load without the workspace error boundary or uncaught browser exception. Grow was also tested with an intercepted partial response containing `recommendedAmount: null`; it rendered `Unavailable` without crashing.

The initial Chromium run had one failed Home assertion because it expected a nonexistent `Home` heading. Captured accessibility state showed the real personalized dashboard heading. The assertion was corrected and Chromium was rerun successfully.

## Sprint 1.6 regression status

- **Grow null amount crash:** verified resolved in Chromium and WebKit through a malformed, intercepted API response.
- **QR `onSave` crash:** callback wiring is statically type-checked, but the full IndexedDB QR workflow has not yet been automated in Playwright.

## Limitations

The six tests are authenticated rendering/regression smoke tests, not proof that every CRUD, receipt, AI, storage or external-provider workflow works. QR persistence, upload, duplicate submission, account switch, responsive viewport screenshots, offline behavior, and destructive flows remain untested. No real Google OAuth or external AI provider calls were made. WebKit desktop is not an iPhone PWA test.

## Readiness

**Not ready for Sprint 1.3A.** Browser infrastructure is operational and the Grow crash is browser-verified, but the functional matrix contains substantial unexecuted CRUD, IndexedDB and responsive coverage.
