# Receipt Extraction Accuracy and Review UX Report

## Acceptance summary

- Subtotal/total confusion fixed: **YES**
- Printed grand total prioritized: **YES**
- Deterministic financial reconciliation added: **YES**
- Currency detection/review improved: **YES**
- Compact review UI implemented: **YES**
- Schema migration performed: **NO**

## Root cause

The receipt prompt exposed an ambiguous top-level `amount` field, while the normalizer selected `data.amount` before considering whether it represented a subtotal. A receipt model could therefore return `1715` (the item subtotal) and the application would persist it as the expense amount. The review UI also displayed a fixed INR prefix and did not expose the bill-level breakdown, so the user could not see or correct the ambiguity.

## Extraction contract and reconciliation

The prompt and normalized response now distinguish `subtotal`, `discount`, `taxableAmount`, `cgst`, `sgst`, `igst`, `vat`, `salesTax`, `totalTax`, `additionalCharges`, `roundingAdjustment`, and `grandTotal`. The payable `amount` API compatibility field is derived from `grandTotal`; a legacy `amount` is ignored when a subtotal is present unless no explicit total exists.

Reconciliation uses decimal-rounded cents and computes:

```text
calculatedGrandTotal = subtotal - discount + totalTax + additionalCharges + roundingAdjustment
```

For the Reliance Smart fixture:

```text
1715.00 - 50.00 + 41.63 + 41.63 = 1748.26
```

The explicitly printed grand total remains authoritative. If calculated and printed totals differ, the response carries `MISMATCH` and the review UI shows a warning; neither value is silently overwritten. Item quantities and unit prices are normalized into line amounts, and GST is not added a second time to a printed grand total.

## Currency and missing values

Currency is read from the structured provider response and reviewed in a required selector. The UI no longer hardcodes a rupee prefix for scanned amounts. Missing date, payment method, category, currency, and financial fields remain blank/unknown until the user confirms them. Foreign currency is preserved and explicitly warned; no conversion to INR occurs.

## Review UI changes

- Prominent payable total and currency.
- Merchant and purchase date review.
- Compact category and payment-method selectors instead of all chips.
- Bill summary for subtotal, discount, taxable amount, taxes, charges, and grand total.
- Reconciliation warning when totals disagree.
- Item rows expose description, quantity, unit price, and line amount.
- Item edits recalculate line totals but do not overwrite the printed grand total.
- Footer displays `Save Expense · <currency> <payable amount>`.
- Confidence text is now “Detected from receipt” or “Verify value”, not an unsupported “High AI Confidence” claim.
- Existing manual entry, review confirmation, duplicate warning, and cancel flows remain intact.

## Persistence limitation

The existing Prisma `Expense` model stores the final amount, category, payment/date fields, and note, but does not have dedicated subtotal, discount, tax-component, currency, or line-item columns. The confirmed payable amount is therefore persisted to the existing amount field; detailed bill-summary fields remain review-time data and are not claimed as durable database fields. No schema change or migration was introduced.

## Tests and live verification

- Deterministic receipt tests: **4 passed** for grand-total prioritization, GST reconciliation, ambiguous legacy amounts, foreign currency, and mismatch warnings.
- Full unit/runtime suite: **22 passed**.
- TypeScript: **passed**.
- Production build: **passed** with the existing large-chunk warning.
- `git diff --check`: **passed**.
- Full Playwright Chromium/WebKit rerun: **66 passed**.
- Final authenticated synthetic Reliance-style receipt endpoint: **HTTP 200**, amount/grand total `1748.26`, subtotal `1715.00`, discount `50.00`, total tax `83.26`, currency `INR`, reconciliation `MATCH` with zero difference. No real receipt or financial record was sent.

## Changed files

`server/services/receipt.service.ts`, `src/components/AddExpenseModal.tsx`, `tests/receipt-accuracy.test.ts`, this report, and the updated Gemini acceptance report.

No before/after screenshots were persisted because the verification used synthetic endpoint data and the existing browser suite does not capture successful receipt-review screenshots; the manual checklist should capture them during acceptance.

No commit, stage, push, deployment, migration, production access, or `spendtrack_dev` modification was performed.
