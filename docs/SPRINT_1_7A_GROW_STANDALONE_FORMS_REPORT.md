# Sprint 1.7A — Grow Standalone Forms Report

Date: 2026-11-28

## Root cause

Grow’s `Add Investment` callback set `activeTab` to `investments`. `src/pages/InvestmentsPage.tsx` is a thin wrapper around `FinancialNotebookPage`, so the action opened the entire notebook rather than an investment-only experience. Savings used the same indirect workspace handoff.

## Implementation

- Added reusable `src/components/finance/InvestmentForm.tsx`.
- Added reusable `src/components/finance/SavingsForm.tsx`.
- Wired both forms directly into `src/pages/WealthAllocationPage.tsx` as focused accessible modals.
- Create and edit modes reuse the existing authenticated handlers in `src/App.tsx` and the existing `/api/investments` and `/api/savings` endpoints.
- Added validation, loading/duplicate-submit protection, error messages, cancel behavior, active/paused investment state, and confirmation-based deletes.
- Existing Financial Notebook remains available independently and was not removed.

Before: `Grow → Add Investment → Financial Notebook`.

After: `Grow → Investments → Add Investment → focused form → saved record remains in Grow`.

The equivalent Savings flow stays in Grow and does not expose income, EMI, diary, notes, or other notebook sections.

## Persistence and safety

The forms do not introduce models, migrations, mock records, or alternate persistence. They call the existing authenticated API handlers and preserve user ownership checks. No `spendtrack_dev` records were modified; the four previously identified legacy property/vehicle records remain untouched.

## Verification

- Focused investment and savings browser workflows: 6/6 passed across Chromium and WebKit.
- Full Playwright regression suite: 46/46 passed (Chromium 23/23, WebKit 23/23).
- Standalone forms explicitly verified without Financial Notebook, income, loan, or diary content.
- Investment create, reload, edit, delete, and cancel: passed in both engines.
- Savings create, reload, edit, and delete: passed in both engines.
- First-click native form submission and actual PostgreSQL persistence: passed in `spendtrack_test`.
- TypeScript/lint: passed.
- Unit tests: 10/10 passed.
- Production build: passed (existing large-chunk advisory only).
- `git diff --check`: passed.

Screenshots were captured by Playwright in `test-results/` for Grow Investments, Grow Savings, and the mobile investment and savings forms in both browser engines.

Full regression and build results are recorded below after the final run.

## Remaining limitations

- Quick Add currently has no dedicated investment/savings action that bypasses Grow; existing unrelated Quick Add actions remain unchanged.
- Financial Notebook retains its own legacy inline forms for backward compatibility. Future cleanup can migrate those sections to the shared components after separate acceptance testing.
- Asset/liability update APIs remain outside this focused change.
