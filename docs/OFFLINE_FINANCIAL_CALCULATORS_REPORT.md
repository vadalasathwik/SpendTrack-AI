# Offline Financial Calculators Report

Date: 2026-11-29
Scope: local `feature/sprint-1-security-baseline`; no schema, production, deployment, or commit changes.

## Architecture

```mermaid
flowchart LR
  Plan[Plan workspace] --> UI[FinancialCalculatorsPage]
  UI --> Math[financialCalculators.ts]
  UI --> Store[calculatorStorage.ts]
  Store --> Crypto[PBKDF2 + AES-GCM calculatorCrypto.ts]
  Store --> IDB[(SpendTrackFinancialCalculatorsDB)]
  UI -. never writes .-> Finance[(Expenses / Income / EMI / Budgets)]
  UI -. no network .-> Gemini[Gemini]
```

The section is a separate Plan tab and does not alter the five primary navigation choices. It contains EMI Calculator, Salary Calculator, and Saved Calculations. Scenarios are independent from actual loans, income, expenses, budgets, investments, net worth, and AI CFO context.

## EMI calculator

`src/utils/financialCalculators.ts` uses the standard reducing-balance formula:

`EMI = P × r × (1+r)^n / ((1+r)^n − 1)`

where `r` is the monthly rate and `n` is the number of months. Zero interest uses `P / n`. The implementation validates finite non-negative values, bounds tenure to 1–600 months, rounds monetary display values to two decimals, creates a monthly amortization schedule, and aggregates annual repayment summaries. The UI renders annual summary cards, synchronized range and numeric inputs, loan-type selectors, principal/interest visualization, an expandable schedule, copy, reset, and save actions. It is explicitly labelled an estimate rather than an actual loan obligation.

## Salary calculator

The salary mode accepts basic salary, HRA, allowances, optional bonus, EPF, professional tax, income tax/TDS, and other deductions. It calculates monthly and annual gross, deductions, and take-home pay. Tax values are manual inputs; no statutory tax engine or misleading CTC label is introduced.

## Saved scenarios and privacy

`src/services/calculatorStorage.ts` uses a dedicated `SpendTrackFinancialCalculatorsDB` IndexedDB database. Keys are namespaced by authenticated owner ID, and records contain type, name, inputs, formula version, and timestamps. There is no PostgreSQL persistence, cloud synchronization, Gemini request, or automatic demo data.

Persistence requires a user-controlled passphrase of at least eight characters. `src/utils/calculatorCrypto.ts` derives an AES-GCM key with PBKDF2 (210,000 SHA-256 iterations) and a per-record salt/IV. The passphrase is never stored; failed decryption is surfaced as an unlock error. There is no plaintext fallback. The current passphrase is session-only, so a reload requires unlocking again. Clearing browser data or uninstalling the PWA can remove scenarios. Account switching uses a different owner namespace and the page’s in-memory state is discarded on unmount/logout. Unlocked scenarios support open/edit/save, rename, duplicate, and delete; each operation remains local and passphrase-protected.

This is device-local protection, not recovery-grade key management. Losing the passphrase makes the saved scenarios unreadable. No cross-device restore is provided in V1.

## Screenshots

![Financial calculators desktop layout](./assets/financial-calculators-desktop.png)

![Financial calculators 390px mobile layout](./assets/financial-calculators-mobile.png)

## Changed files

- `src/utils/financialCalculators.ts`
- `src/utils/calculatorCrypto.ts`
- `src/services/calculatorStorage.ts`
- `src/pages/FinancialCalculatorsPage.tsx`
- `src/pages/MonthlyPlannerPage.tsx`
- `src/App.tsx`
- `tests/financial-calculators.test.ts`
- `e2e/financial-calculators.spec.ts`

## Verification

- Calculator unit tests: EMI formula, zero interest, amortization reconciliation, invalid inputs, salary totals, annual conversion, and invalid salary values pass.
- Focused browser test: Chromium and WebKit pass.
- Browser test verifies save, reload, unlock, reopen, salary mode, and no transaction API is used for scenarios.
- Existing AI CFO runtime and receipt regression files remain unchanged in behavior.

## Deliberate limitations

- No CTC mode, employer contribution model, statutory tax engine, flat-rate loan mode, bank-specific scheme, or cloud backup is included.
- Saved calculations are not visible to AI CFO and do not contribute to Home/Daily totals.
- The browser encryption key is derived from the user-controlled passphrase; secure recovery is intentionally unavailable without that passphrase.
