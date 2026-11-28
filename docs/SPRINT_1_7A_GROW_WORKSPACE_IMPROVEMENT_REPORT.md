# Sprint 1.7A — Grow Workspace Improvement Report

Date: 2026-11-28

## Scope and safety

Grow was redesigned on `feature/sprint-1-security-baseline` without schema changes, migration edits, production access, `spendtrack_dev` changes, or deletion of user records. Browser verification used the isolated `spendtrack_test` database.

## New information architecture

The primary page is now **Grow** with the subtitle **Build and manage your wealth.** Internal sections are:

- Overview — verified summaries and quick actions.
- Investments — persisted investment list with edit and confirmed delete actions.
- Savings — links to the existing supported Savings workspace.
- Assets — links to the existing Net Worth asset management workspace.
- Liabilities — links to the existing Net Worth liability management workspace.
- Allocation — the existing allocation engine, moved out of the primary Grow overview.

The primary navigation remains Home, Daily, Plan, Grow, and Vault. Unsupported data is labelled unavailable or routed to the existing supported workspace; no fake management tabs were added.

## Investment storage and API

Investment records are PostgreSQL `InvestmentItem` rows, scoped by `userId` in `prisma/schema.prisma`. The server implementation is `server/services/investment.service.ts` and routes are:

- `GET /api/investments`
- `POST /api/investments`
- `PUT /api/investments/:id`
- `DELETE /api/investments/:id`

Ownership is enforced by `where: { id, userId }` for update and delete. The client methods are in `src/services/api.ts`; application handlers are in `src/App.tsx`. The Grow list uses the existing records and does not invent market values or returns.

The supported model stores title, provider, monthly amount, type, frequency, next date, active state and created date. It does not store current market value, gains, losses, or investment date separately; the UI therefore does not fabricate those fields.

## Allocation audit

`server/services/wealthAllocation.service.ts` calculates current-month expense categories, EMI commitments, active investment contributions, and savings contributions from authenticated PostgreSQL records. Targets are rule-based defaults (living 30%, investments 25%, savings 15%, with EMI-derived adjustment), not personalized AI calculations. Zero income returns an empty allocation and no recommendation.

The prior example where target categories totalled ₹5,000 but actual categories totalled ₹3,258 implies a residual ₹1,742 (`income - totalSpent`). The existing service calculated `totalSpent` but did not expose a user-facing residual/unallocated row. This is a calculation/product defect for Sprint 2: category completeness and whether recurring commitments and expenses are mutually exclusive need explicit tests before an unallocated amount is shown.

Variance semantics were inconsistent: living/EMI/lifestyle used actual-minus-target while investments/savings used target-minus-actual. The UI now uses human-readable labels (“above target”, “below target”, and “short of target”) without changing the underlying service formulas. A formula normalization remains a Sprint 2 decision.

## AI recommendation audit

The recommendation is rule-based server text, not a provider-generated AI result. The former fixed “increase SIP contributions by ₹3,000” message was removed. When affordability, goals, and risk tolerance are unavailable, the service now asks the user to review those inputs instead of presenting a specific contribution amount as personalized advice.

## Empty, loading and failure states

- Empty/zero-income: no cards, targets, or recommendation; an explicit unavailable message is shown in Allocation.
- Loading: existing fetch loading boundary remains active while allocation data is requested.
- Failed retrieval: the service error is recorded and the Allocation section now shows an understandable error with a Retry control.
- Partial values: existing financial formatting preserves valid zero values and renders unavailable for null/invalid values.

## Browser verification

| Coverage | Chromium | WebKit |
| --- | ---: | ---: |
| Grow/Plan access, internal navigation and retry handling | 3 passed | 3 passed |
| Investment create, reload, delete | 1 passed | 1 passed |
| Primary route and empty-allocation smoke | 6 passed | 6 passed |
| Grow responsive widths (320, 375, 390, 430, 768, 1024, 1440) | 7 passed | 7 passed |

Representative screenshots were captured at 390px and 1440px in `test-results/grow-390.png` and `test-results/grow-1440.png`, and visually reviewed. Mobile Grow content includes additional bottom spacing so the fixed primary navigation does not cover the quick actions. The viewport checks reported no horizontal overflow. Screenshot capture is test output and is not application source.

Existing QR, UPI, bank-record, and recurring-bill regressions remain covered by the existing suites.

## First-click Save verification

The investment workflow uses normal pointer clicks and native form submission, then verifies the persisted record after reload. Existing QR, UPI and bank tests retain their first-click coverage. Daily, income, savings, asset, liability, reminder, budget and goal first-click workflows still require dedicated automated coverage.

## Remaining blockers and Sprint 2 candidates

- Normalize allocation variance semantics in the service with explicit tests.
- Add a first-class unallocated category only after category completeness is verified.
- Add dedicated Savings, Asset, Liability, Daily, Reminder, Budget and Goal CRUD browser coverage.
- Verify account switching, offline queue behavior, and service-worker cache isolation.
- Add real Google OAuth provider testing separately from the test-session fixture.
