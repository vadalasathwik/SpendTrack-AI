# Sprint 1.7A Functional Verification Report

## Scope and safety boundary

All automated browser checks use the isolated Playwright server and the local `spendtrack_test` database configured in `playwright.config.ts`. No production or `spendtrack_dev` database was used, reset, or initialized. This report records automated evidence separately from user acceptance observations.

## Implemented and verified fixes

### Vault QR form and local records

- `src/components/qrVault/AddQRModal.tsx` reserves preview layout space and uses the native `submit` event. This fixes the first-click pointer-up layout shift that previously prevented QR save.
- `src/pages/WalletPage.tsx` now describes the storage truthfully: only QR passes are AES-GCM encrypted in IndexedDB. UPI IDs and bank records are user-scoped browser storage, with sensitive bank values masked in the UI; they are not encrypted at rest by this flow.
- Chromium and WebKit each verified QR create, encrypted IndexedDB reload persistence, deletion, and deletion persistence, plus invalid UPI validation. Both also verified UPI create/reload/delete and bank create/masking/reveal/reload.

### Grow action and zero-income allocation

- `src/pages/WealthAllocationPage.tsx` exposes **Add Investment**, which routes to the existing `InvestmentsPage`/`FinancialNotebookPage` form and its existing API-backed submission flow. It does not introduce simulated allocations or a second investment model.
- The handoff flag is now passed to `InvestmentsPage` rather than `EmisPage` in `src/App.tsx`; the existing form opens on arrival.
- `server/services/wealthAllocation.service.ts` now returns an explicit empty allocation with no recommendation when total income is zero or unavailable. This prevents `NaN` percentages and financial advice from reaching the UI.
- Chromium and WebKit each verified a first-click Grow-to-existing-investment-form workflow.
- Grow now presents only the Investments and Savings sections. Overview, Assets, Liabilities, and Allocation are not rendered in primary Grow navigation; secondary Net Worth tools remain available in their existing workspace.
- Investment list edit and confirmed-delete controls are available in the Grow Investments section.

### Plan recurring action

- `src/pages/MonthlyPlannerPage.tsx` and the quick-add path expose **Add recurring bill**, routing to the existing recurring-expense modal rather than creating a new recurring model.
- Chromium and WebKit each verified the Planner action opens the existing recurring form on first click.

## Actual execution

| Check | Result |
| --- | --- |
| `npm run lint` | Passed (`tsc --noEmit`) |
| `npm run build` | Passed; Vite reported the existing large-chunk advisory only |
| Chromium focused Grow/Plan action and retry test | 3/3 passed |
| WebKit focused Grow/Plan action and retry test | 3/3 passed |
| Earlier QR Vault browser workflow | Chromium 2/2 passed; WebKit 2/2 passed |
| Earlier UPI/bank browser workflow | Chromium 2/2 passed; WebKit 2/2 passed |
| Earlier baseline primary-route smoke suite | Chromium 8/8 passed; WebKit 8/8 passed |
| Updated Grow responsive viewport suite | Chromium 7/7 passed; WebKit 7/7 passed |
| Updated Grow/Plan/investment/smoke suite | Chromium 10/10 passed; WebKit 10/10 passed |
| Complete current Playwright suite | Chromium 33/33 passed; WebKit 33/33 passed (66/66 total) |

The earlier QR timeout was investigated and resolved; it is not counted as a current failure. The original cause was a real modal layout/event issue, not an assertion relaxation.

## Manual acceptance observations (not independently re-run here)

The user reported manual success for UPI CRUD, masked bank data, expense and income create/edit, recurring-bill and reminder creation, and mobile use. These are valuable acceptance observations, but are intentionally not reported as automated test passes.

## Remaining verification and risks

- Full Daily expense/income CRUD and combined-filter browser coverage is still incomplete.
- Full Plan recurring/reminder/budget CRUD and Grow investment/savings/asset CRUD browser coverage is still incomplete.
- Vault bank edit/delete, document, backup/recovery, account switching, offline synchronization and service-worker cache isolation require dedicated tests.
- Browser-local UPI and bank data remain plaintext localStorage. The corrected UI avoids misrepresentation, but encryption-at-rest and safer storage design remain a security backlog item.
- The broad responsive matrix beyond the seven Grow widths and real Google OAuth callback remain unexecuted; Google OAuth requires a provider-owned test configuration.

## Status

The fixed QR, Vault, Grow and Plan access paths are browser-verified in Chromium and WebKit. Sprint 1.7A remains in progress; the unexecuted workflows above prevent a claim of complete functional verification or readiness for the next security sprint.
