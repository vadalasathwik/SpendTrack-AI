# Information Architecture

## Permanent primary navigation

The product has exactly five primary destinations. Profile, settings, notifications, search and AI are global utilities, not tabs. Existing routes/components remain available behind these destinations; no UI code is redesigned in Sprint 1.2.

| Primary section | Existing features consolidated here |
|---|---|
| **Home** | `DashboardPage.tsx`, `FinanceHomePage.tsx`, financial health, recent activity, quick add, cashflow, AI insight shortcuts |
| **Daily** | `ExpensesPage.tsx`, income entry, categories, transaction search, receipt scanner/detail/vault everyday views, monthly items |
| **Plan** | `MonthlyPlannerPage.tsx`, `RecurringPage.tsx`, budgets, subscriptions, EMIs, notifications, Financial Inbox, calendar/timeline |
| **Grow** | investments, savings, portfolio, gold, wealth allocation, net worth, goals, assets/liabilities, property, salary/tax analysis |
| **Vault** | `WalletPage.tsx`, QR vault, bank accounts, `DocumentVaultPage.tsx`, insurance, receipts, backup/recovery and device-data settings |

Shortcuts may link to a detail page in another section but must preserve one underlying destination. Remove legacy primary tabs only during the later UI migration after route/deep-link compatibility mapping.

## Global utilities

`FloatingAiCopilot`, `GlobalSearchModal`, `NotificationDrawer`, `ProfileSheet`, `SettingsPage`, `PWAInstallPrompt`, sync status and account recovery remain reachable from the application header, profile sheet or contextual actions.
