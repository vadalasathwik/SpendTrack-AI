# Responsive UI Audit

## Status

No automated screenshots were produced: Playwright is not installed/available and the application cannot be safely started without an isolated database/OAuth configuration. This is an implementation blocker, not a pass.

## Required matrix

Test 320, 375, 390, 430, 768, 1024 and 1440px in light/dark mode for every page in `src/pages/`, modal and drawer in `src/components/`. Assert `document.documentElement.scrollWidth <= window.innerWidth`, visible focus targets, 44px controls, no clipped long title/currency, safe-area spacing and dialog escape/focus behavior.

## Static risk locations

- `src/App.tsx`: large conditional navigation/render tree needs visual coverage for five-section migration.
- `src/components/MobileMoreDrawer.tsx` and `src/components/ui/FloatingDock.tsx`: current navigation duplication must be tested against overlap/safe area.
- `src/components/AddExpenseModal.tsx`, `ReceiptScannerModal.tsx`, `GlobalSearchModal.tsx`: long forms/dialogs have elevated 320px and keyboard risk.
- Dense tables/cards in `ExpensesPage.tsx`, `MonthlyPlannerPage.tsx`, `WalletPage.tsx`, wealth pages: test long descriptions and large INR values.

Run browser screenshots only after test environment setup in `SPRINT_1_2_VERIFICATION.md`.
