# Sprint 1.5 UI/UX Implementation Report

## Scope and preserved behavior

This increment builds on the Sprint 1.4 five-section navigation without changing database schema, API contracts, authentication, offline stores, historical migrations, or production configuration. Existing specialised pages remain reachable through the desktop workspace list and mobile "More" controls.

## Implemented changes

### Home

`src/pages/DashboardPage.tsx` remains the real-data Home dashboard. It continues to use the active date range, persisted expenses, recurring bills, settings, recent transactions, quick expense action and receipt scan action. It does not present income minus expenses as a bank-account balance.

### Daily

Changed `src/pages/ExpensesPage.tsx`.

- Kept the existing unified expense/income list, search, category selector, edit and delete workflows.
- Added working **All dates / This month / Last 30 days** filtering.
- Added a working payment-method selector populated from actual transaction metadata.
- Filters are client-side views over records already loaded for the authenticated workspace; no transaction data is changed.

### Plan

Changed `src/pages/MonthlyPlannerPage.tsx`.

- Retained bills, calendar, commitments and the route to the existing recurring-bills management surface.
- Changed future commitment state from inferred `Paid`/`Overdue` to **Scheduled**. The prior screen inferred settlement solely from a date passing, which was not supported by the current occurrence/payment data model.
- Calendar highlighting for the current day remains intact. This is visual context only, not a payment state.

### Grow

Changed `src/pages/WealthAllocationPage.tsx`.

- Removed hard-coded fallback allocation cards and rupee amounts.
- The screen now renders allocation values only when its existing API returns data; otherwise it shows a clear empty state explaining how to populate real records.
- Existing income, savings, investment, EMI and wealth detail routes remain available.

### Vault

`src/pages/WalletPage.tsx` already uses the user-scoped QR-vault and wallet storage changes from Sprint 1.3. Bank numbers remain masked until deliberately revealed. No fabricated storage/sync or backup state was introduced.

## Shared UI foundation retained

- Primary navigation: Home, Daily, Plan, Grow, Vault (`src/App.tsx`, `src/components/ui/FloatingDock.tsx`).
- Existing responsive spacing, keyboard focus rings, dark theme classes, and 44px mobile dock targets remain in use.
- Existing empty/error/skeleton components were reused; no additional UI dependencies were added.

## Verification

Executed locally on 28 Nov 2026:

| Check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm test` | Passed: 6/6 tests |
| `npm run build` | Passed; Vite reported the existing >500 kB chunk warning |
| `git diff --check` | Passed |

No authenticated Playwright/browser screenshots were produced. The requested viewport verification, two-user database authorization tests, OAuth-provider exercise, and browser offline-isolation tests remain outstanding Sprint 1.3 work and must not be treated as passed.

## Manual review at localhost:3000

1. Start the existing local application with `npm run dev` (the approved local `.env.local` selects `spendtrack_dev`).
2. Sign in with a local development account and select **Daily**. Search, then combine category, date and payment-method filters; confirm rows change without editing records.
3. Select **Plan**. Confirm commitments show **Scheduled**, not Paid or Overdue merely because their date has passed. Open **Bills** and use **Manage** to reach the original recurring-bill workflow.
4. Select **Grow** with no available allocation data. Confirm no sample rupee figures are displayed.
5. Select **Vault**. Confirm bank account numbers remain masked initially and each user's wallet information remains scoped to that user.

## Remaining work

The application still needs the outstanding authenticated browser/security verification before any staging decision. A later UI increment can consolidate legacy workspace navigation into contextual section hubs and add genuine date-range/pagination API support; this change intentionally avoids a broad rewrite or any misleading financial state.
