# Browser Test Execution Guide

Run from the repository root:

```sh
npm run test:e2e:chromium
npm run test:e2e:webkit
npm run test:e2e:report
```

The Playwright configuration starts and stops its own test server at `http://127.0.0.1:3100`; do not point it at port 3000. It explicitly supplies `NODE_ENV=test`, `E2E_TEST_MODE=true`, a test-only JWT secret, and a `spendtrack_test` `DATABASE_URL`. If `spendtrack_test` is not reachable, execution must fail rather than falling back to development or production data.

Open the generated `playwright-report/index.html` after a run with `npm run test:e2e:report`. Failed tests retain screenshots, videos and traces under `test-results/`; inspect a trace with:

```sh
npx playwright show-trace test-results/<failed-test>/trace.zip
```

The fixture creates only `e2e-user-a@test.invalid` and (when requested) `e2e-user-b@test.invalid` in the isolated database. It is unavailable outside the strict test gate.

The QR workflow is in `e2e/qr-vault.spec.ts`. At the end of Sprint 1.7A it reproduces a timeout before its IndexedDB persistence assertion; inspect the retained artifact in `test-results/` before changing that workflow.
