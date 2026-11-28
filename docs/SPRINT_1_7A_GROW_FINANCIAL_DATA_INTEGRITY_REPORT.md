# Sprint 1.7A — Grow Financial Data Integrity Report

Date: 2026-11-28

## Confirmed mock-data findings

- `server/services/property.service.ts` previously inserted two sample properties when a user had no properties. That automatic seeding has been removed. Existing records were not deleted.
- `server/services/vehicle.service.ts` previously inserted two sample vehicles when a user had no vehicles. That automatic seeding has been removed. Existing records were not deleted.
- `server/services/netWorth.service.ts` previously converted monthly investment contributions into an annualized asset value (`amount * 12`). That was not a stored current valuation and could inflate net worth. The conversion has been removed; investment contributions are not presented as portfolio value.
- `server/services/netWorth.service.ts` previously returned a fixed `monthlyGrowthPct: 3.8`; it now returns unavailable until a verified growth source exists.
- `src/pages/NetWorthPage.tsx` previously defaulted vehicle resale value to 75% of purchase price. New vehicle records now require an explicit user-entered current resale estimate.
- `src/pages/SavingsPage.tsx` previously recommended a fixed ₹3,500 contribution and a fixed future month. It now explains that verified income, expenses, and goals are required before selecting an amount.

## Data-source inventory

| Area | Source | Displayed values | Integrity classification |
| --- | --- | --- | --- |
| Investments | `InvestmentItem`, `/api/investments` | title, provider, type, monthly amount, active state, created date | Persisted user data |
| Savings | `SavingItem`, `/api/savings` | current balance, target, monthly contribution, type | Persisted user data; target is not balance |
| Assets | `AssetItem` and property/vehicle models, `/api/networth`, property and vehicle endpoints | user-entered asset values and estimates | Persisted user data; estimates labelled as estimates |
| Liabilities | `LiabilityItem` and EMI outstanding values, `/api/networth` | outstanding values where explicitly stored | Persisted user data; unavailable when absent |
| Allocation | `wealthAllocation.service.ts`, `/api/cfo/wealth-allocation` | current-month expenses, EMI commitments, active contributions, savings contributions | Derived from authenticated records |
| Allocation targets | `wealthAllocation.service.ts` | rule-based percentages | Rule-based defaults, not AI-personalized |
| AI CFO text | `wealthAllocation.service.ts` | advisory text based on actual allocation inputs | Rule-based; no automatic transaction creation |

## Savings, assets and liabilities support

Savings CRUD is supported by `SavingItem`, `/api/savings`, and the existing Financial Notebook form. The form now exposes accessible edit and delete actions and preserves current balance separately from target and monthly contribution.

Asset and liability creation/deletion are supported by `/api/networth/assets` and `/api/networth/liabilities`, and the existing Net Worth workspace provides the accessible forms and lists. The backend does not currently expose update endpoints for `AssetItem` or `LiabilityItem`; edit is therefore documented as an API gap rather than simulated in Grow. Grow links to the real Net Worth workspace instead of presenting a dead-end editor.

## Double-counting findings

Monthly investment contributions were previously annualized into net worth as if they were current portfolio value. This is corrected. Current investment value, gains, and losses are unavailable because the `InvestmentItem` model does not store them.

Savings current balances remain separate from monthly contributions and targets. Vault bank details are not treated as balances. Property creation currently also creates a general `AssetItem`; this relationship should receive a dedicated reconciliation test before broader Net Worth aggregation changes in Sprint 2.

## Empty and failure behavior

Fresh users no longer receive automatic property or vehicle records. Empty lists show no records and retain the appropriate Add action. Grow Allocation has loading, unavailable, and Retry states; valid zero values remain zero and null/invalid values remain unavailable.

## Verification

- Targeted Grow, Savings, Assets and Liabilities suites: 10/10 passed across Chromium and WebKit.
- Full Playwright suite: 46/46 passed across Chromium and WebKit (23/23 per engine).
- Grow retry workflow: 3/3 per browser engine.
- Investment create/edit/delete/reload: 1/1 per browser engine.
- Savings create/edit/delete/reload: 1/1 per browser engine.
- Asset and liability create/delete/reload with no seeded demo records: 1/1 per browser engine.
- Responsive Grow widths: 7/7 per browser engine.
- Unit tests: 10/10 passed.
- TypeScript/lint, production build, and whitespace checks passed.

## Remaining blockers

- Asset and liability edit APIs do not exist; adding them requires an approved API/schema design and is not faked here.
- Property model defaults an appreciation rate; this should become explicitly user-entered or nullable in a future schema-approved change.
- Complete Daily, Plan, offline, account-switching, and real Google OAuth provider workflows remain separate verification work.
