# SpendTrack AI V1 WebKit Compatibility and Stability Report

## Result

The eight WebKit failures from the prior run were resolved without weakening authentication, encryption, storage isolation, or production rate limiting.

## Failure investigation

| Failures | Expected | Actual | Root cause | Classification |
| --- | --- | --- | --- | --- |
| Home, Transactions, Planner, Grow, Financial Vault smoke routes (5) | Test session refreshes and protected heading renders | Welcome screen remained visible | `/api/auth/refresh` returned 429 after the shared test limiter was exhausted | Test synchronization / isolated test infrastructure |
| Grow navigation smoke (1) | Add Investment visible | Welcome screen; no protected navigation | Same refresh 429 | Test synchronization / isolated test infrastructure |
| UPI vault persistence (1) | Vault opens and UPI controls render | Welcome screen; UPI button absent | Same refresh 429 | Test synchronization / isolated test infrastructure |
| Bank vault persistence (1) | Vault opens and bank controls render | Welcome screen; Bank Details absent | Same refresh 429 | Test synchronization / isolated test infrastructure |

Trace evidence from the failed WebKit refresh request:

- Refresh cookie was present on the request.
- Response status was `429 Too Many Requests`.
- `RateLimit-Remaining` was `0`.
- No page exception or storage/encryption exception was recorded.

## Fix

`server/app.ts` now bypasses the process-local auth limiter only for the explicitly isolated E2E runtime when all three conditions hold:

```text
NODE_ENV=test
E2E_TEST_MODE=true
DATABASE_URL database name = spendtrack_test
```

Production, preview, development, and any database other than `spendtrack_test` continue to use the normal authentication limiter. No arbitrary sleep, test skip, timeout increase, or weakened assertion was introduced.

## Final regression

- Chromium: 37/37 passed.
- WebKit: 37/37 passed.
- Complete suite: 74/74 passed in 2.4 minutes.
- Unit tests: 36 passed, 1 intentional skip.
- TypeScript: passed.
- Production build: passed.
- Focused local-first/responsive tests: 12/12 passed.

## Storage and mobile checks

The passing suite covers encrypted owner-scoped local CRUD, IndexedDB persistence/reload, QR vault persistence, masked bank data, calculators, Grow/Plan workflows, responsive viewports, and local-first API isolation. No browser storage was cleared and no real records were used.

Playwright Chromium/WebKit emulation is not physical iPhone or Android hardware testing. Hardware keyboard, Safari installation, OS eviction, and standalone-mode behavior remain separate acceptance work.

## Security conclusion

The fix is test-only and fail-closed outside the disposable test database. OAuth state/PKCE, JWT validation, encryption, account isolation, and production rate limiting are unchanged.
