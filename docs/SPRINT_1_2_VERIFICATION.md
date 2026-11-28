# Sprint 1.2 Verification

## Scope and result

Sprint 1/1.1 reports were reviewed. Product design deliverables are documentation only. `npm test` passed 6/6 and `npm run lint` passed on `feature/sprint-1-security-baseline`. Browser, Docker and database integration suites are blocked locally; no production data or credentials were accessed.

## Security-test infrastructure status

| Requirement | Actual result |
|---|---|
| Unit/auth/backup tests | Available and passed (`npm test`) |
| PostgreSQL two-user authorization | Blocked: `pg_isready -h localhost -p 5432 -d postgres` reports no response; Docker CLI is unavailable |
| Browser/IndexedDB/service worker | Blocked: Playwright/browser harness is not installed or runnable in this environment |
| Real Google OAuth | Blocked: requires separate Google test client, HTTPS callback and test account |
| Legacy recovery | Read-only preview/recovery service added in Sprint 1.1; needs browser integration test in originating profile |
| Refresh replay | Logic uses compare-and-swap rotation; unit/browser concurrent-request test still requires isolated Prisma database |

## MacBook setup (test-only)

1. Install Docker Desktop **or** PostgreSQL 16 and ensure `pg_isready -h localhost -p 5432 -d postgres` succeeds.
2. Create `spendtrack_security_test`; set a test-only `DATABASE_URL` and random `JWT_SECRET`, never a production URL.
3. Run `npx prisma migrate deploy`, then add/run two-user API tests. Seed Users A/B and assert B receives no read/update/delete/export/restore access to A records for expenses, income, budgets, investments, EMI/loans, reminders, recurring, receipts, documents, goals, accounts and referenced category/account IDs.
4. Install browser tooling: `npm install -D @playwright/test && npx playwright install chromium`. Add `playwright.config.ts` with a test-only app/database environment.
5. Execute browser cases: A offline-create → logout → B login (no view/no sync) → A login (pending recovery) → one sync only; repeat for QR/Wallet/cache and assert service-worker cache contains no user records.
6. Create a separate Google Cloud OAuth test client; register only the test HTTPS callback. Validate state missing/invalid/expired/replay, PKCE verifier, invalid redirect config, cookie flags, refresh rotation, logout and concurrent refresh.

## Design decisions

The complete five-section map is in `INFORMATION_ARCHITECTURE.md`; design tokens/rules in `DESIGN_SYSTEM.md`; page standards in `PAGE_BY_PAGE_UX_SPECIFICATION.md`; bill concept and flow in `BILL_MANAGEMENT_UX_SPECIFICATION.md`; responsive matrix/static risks in `RESPONSIVE_UI_AUDIT.md`.

## Recommended next step

Do not stage yet. First provision the isolated test database and Playwright environment, run the blocked tests, expose the legacy recovery preview behind an explicit Settings action, and capture responsive screenshots. Only then decide staging readiness.
