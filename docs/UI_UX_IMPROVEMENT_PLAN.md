# UI/UX Improvement Plan

## Existing screen review

The app has unusually broad module coverage under `src/pages/` and shared mobile components, but the `src/App.tsx` orchestration/navigation is large and several pages use derived/stubbed/local-only data. Prioritize coherent core-finance flows over adding dashboard modules.

| Area | Verified current surface | Recommended improvement (proposed) |
|---|---|---|
| Home dashboard | `DashboardPage.tsx`, `FinanceHomePage.tsx` | One calm “today” view: cash available, bills due, recent transactions, sync health; remove unsupported Calendar-sync claims; use drilldowns. |
| Expense/income | `AddExpenseModal.tsx`, `AddIncomeModal.tsx`, `ExpensesPage.tsx` | Fast amount-first mobile form, clear account/category/date, receipt attachment status, undo, validation and explicit “pending sync” state. Avoid conflating expense field aliases. |
| Bills/payments | `RecurringPage.tsx`, `MonthlyPlannerPage.tsx`, `FinancialInboxPage.tsx` | Bill detail with next occurrence, history, mark-paid/skip/snooze, evidence of linked transaction and duplicate warning; clearly distinguish a reminder from an automatic expense. |
| Monthly planner | `MonthlyPlannerPage.tsx` | Timeline/calendar list that reads actual occurrences, filter by account/type/status, accessible date picker and timezone-aware due-time display. |
| Calendar connection | no real page/service | Dedicated Settings connection panel: why permission is needed, consent status/scopes/calendar, privacy preview, last sync/errors/retry, disconnect choice. |
| Search/filter | `GlobalSearchModal.tsx`, `ExpensesPage.tsx` | Persistent filters, date/category/account/amount/status chips, saved searches, indexed server search/pagination and offline-result indicator. |
| Wealth/investments | `WealthAllocationPage.tsx`, `PortfolioPage.tsx`, `InvestmentsPage.tsx`, `GoldWorkspacePage.tsx` | Distinguish manual valuations vs imported prices; show as-of time/source, cashflow commitments and a single net-worth hierarchy. |
| Storage/sync | Settings/Profile/Sync badge | Add “device data” screen: last sync, queue/conflicts, cache size, export/import, clear-cache consequences, attachment availability, logout data-clearing option. |
| Mobile nav/PWA | `FloatingDock.tsx`, `MobileMoreDrawer.tsx`, `PWAInstallPrompt.tsx` | Five-or-fewer primary destinations, predictable back behavior, install education only when useful, OS-specific steps, and no repeated prompt after decline. |
| Loading/errors/offline | Error boundary, `OfflineFallbackPage.tsx`, sync components | Skeleton per section, offline banner with cached-at timestamp, mutation queue count and conflict resolution; accessible retry/error messages rather than silent `.catch(() => [])`. |

## Product standards for the first redesign

- Every amount-changing action states whether it is saved, pending, or failed; allow retry and undo where safe.
- Use semantic labels, visible focus, target sizes suitable for mobile, sufficient color contrast, and screen-reader announcements for sync/validation.
- Never describe local vault data as safely encrypted without explaining device/browser limitations.
- Keep financial amounts private in notification/calendar previews by default.
