# Sprint 1.7A — Income Mutation Synchronization Report

Date: 2026-11-28

## Confirmed root cause

Income records had create and delete support only. `src/pages/ExpensesPage.tsx` rendered income transactions as read-only details, `AddIncomeModal` had create-only state, `src/services/api.ts` had no update method, and `server/routes.ts`/`server/services/income.service.ts` had no authenticated update endpoint. The previous synchronization tests therefore verified income creation but could not exercise the manual edit path. Delete was available only through the parent handler and was not exposed from the Daily income detail UI.

## Implementation

- Added ownership-checked `PUT /api/income/:id` backed by `updateIncome`.
- Added `SpendTrackApi.updateIncome`.
- Extended `AddIncomeModal` with edit mode, existing-value initialization, validation, loading state and Update Income submission.
- Added Daily income Edit Income and confirmation-based Delete Income actions.
- Added `handleUpdateIncome` and a create/update `handleSaveIncome` bridge in `src/App.tsx`.
- Reused the shared derived-state refresh for Home cash flow, planner summaries and upcoming data.
- No schema or migration changes were introduced.

## Persistence and isolation

The update service requires both the income ID and authenticated user ID (`findFirst({ id, userId })`) before updating. Delete retains the same ownership check. The browser workflow uses real API persistence in `spendtrack_test`; no records in `spendtrack_dev` were modified.

## Verification

The precise income mutation workflow passed in both engines (2/2):

- Creates Income A ₹5,000 and Income B ₹2,000.
- Edits Income A to ₹8,000 through Daily’s focused detail flow.
- Verifies Home shows the edited value without reload and no duplicate record.
- Cancels deletion and confirms the record remains.
- Deletes Income A and confirms Income B remains in Daily and Home.
- Reloads and confirms the deletion persists.

Final full Playwright suite: **66/66 passed** (Chromium 33/33, WebKit 33/33).

## Previous coverage gap

The earlier 64-test suite covered income creation and Home synchronization, but there was no income edit control, update API, or income deletion UI assertion. It could not detect this manual acceptance failure. The new regression scenario exercises the actual Daily transaction detail controls and both confirmation paths.

## Remaining limitation

The persisted Income model currently stores title, amount, user ID and created timestamp only. Date, payment method and notes accepted by the client form are not persisted by the existing schema/API and remain outside this focused mutation fix.
