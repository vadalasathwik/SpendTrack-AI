# AI CFO Runtime Regression and Data Accuracy Report

Date: 2026-11-29
Environment: isolated local `spendtrack_test`; no production or `spendtrack_dev` access.

## Decision

The reported browser failures were reproducible against a controlled PostgreSQL fixture and are corrected. The corrected flow now passes the authenticated API regression and a real Chromium/WebKit browser conversation. The historical local development record discrepancy cannot be attributed to deletion or ownership without inspecting the authorized development account, which was intentionally not accessed in this task.

## Root causes

| Failure | Root cause | Correction |
|---|---|---|
| Today and explicit-date totals returned zero | `shiftDate()` started from an Asia/Kolkata midnight represented as the previous UTC date, then applied UTC day arithmetic. `+1` returned the same local date; negative shifts skipped a day. | Date arithmetic now starts from a UTC date-only value and converts to a local-midnight boundary only for the database query. |
| Multi-day ranges collapsed to the end date | `dateRangeFromMessage()` parsed `20 and 26 November` as the standalone `26 November` date before checking the range form. | Range parsing runs first and returns inclusive start/end dates. |
| “Only groceries” reset today to the month | Follow-up fallback constructed the default `this_month` range and overwrote prior conversation state. | Follow-up turns inherit the previous date unless a new date cue is present. |
| “Show all categories” clarified instead of clearing the filter | No deterministic all-category transition existed. | It now returns spending summary, clears category/merchant, and preserves the previous date. |
| “What about last week?” inherited a stale category/clarification | The prior state had already been lost or was clarification. | Filter clearing and date refinement now produce all-category previous-calendar-week state. |
| Merchant question returned whole monthly spending | Deterministic fallback did not recognize “spend at Swiggy”; Gemini classification was not guaranteed. | “spend/spent at/from” selects merchant spending and extracts the merchant. |
| Last five expenses returned a summary | No bounded recent-transaction pattern or limit existed. | “last five expenses/transactions” selects `getTransactions` with a limit of five and deterministic `spentAt`, then `id` ordering. |
| Category count was wrong | Category tool reused the total date-range count even when the selected category had no rows. | Spending summary now returns category counts; category responses report only matching records. |
| Comparison current period became last month | Date parsing saw “last month” anywhere in a comparison and assigned it to the current range. | “this month … compare … last month” explicitly sets current range to this month; previous range is independently resolved. |

## Actual execution path

```mermaid
sequenceDiagram
  participant Browser
  participant API as POST /api/ai/cfo
  participant Agent as aiCfoAgent.service.ts
  participant Tool as user-scoped tool registry
  participant DB as PostgreSQL spendtrack_test
  Browser->>API: authenticated message
  API->>Agent: req.user.userId + message
  Agent->>Agent: Gemini classification or deterministic fallback
  Agent->>Agent: date/category/merchant refinement + conversation merge
  Agent->>Tool: validated intent
  Tool->>DB: userId + inclusive local range + filters
  DB-->>Tool: authoritative rows
  Tool-->>Agent: totals/counts/records
  Agent-->>API: tool, intent, rendered response
  API-->>Browser: sanitized response
```

Both `AIAssistantPage` and `FloatingAiCopilot` call the same `/api/ai/cfo` endpoint first. The frontend arrays are not used as the authoritative result when the endpoint succeeds.

## Independent fixture

The database integration test creates a unique synthetic user and these expenses in `spendtrack_test`, then deletes that fixture user in `finally`:

- 29 Nov: Swiggy ₹240 (Food & Dining)
- 28 Nov: Groceries ₹350; Food ₹150
- 26 Nov: Groceries ₹1,748.26
- 20 Nov: Groceries ₹500
- 19 Nov: Shopping ₹200
- 15 Oct: Groceries ₹800; Food ₹200

The current clock is frozen through `AI_CFO_NOW=2026-11-29T12:00:00+05:30`. Assertions are independently calculated rather than derived from the tool result.

## Authenticated API results

`tests/ai-cfo-database.integration.test.ts` starts the real Express app, signs a test JWT, calls the real route, and queries the real PostgreSQL fixture. It asserts selected tool, intent arguments, dates, merchant/category filters, counts, and amounts.

| Question | Expected | Result |
|---|---:|---|
| Today | ₹240 / 1 | PASS |
| Only groceries today | ₹0 / 0 | PASS |
| Groceries yesterday | ₹350 / 1 | PASS |
| All categories yesterday | ₹500 / 2 | PASS |
| 20–26 Nov inclusive | ₹2,248.26 | PASS |
| Swiggy this month | ₹240 / 1 | PASS |
| Last five expenses | 5 records | PASS |
| Grocery Nov vs Oct | ₹2,598.26 vs ₹800 | PASS |

## Browser results

`e2e/ai-cfo-runtime-regression.spec.ts` uses a unique test-session identity, creates the same fixture through the authenticated expense API, then drives the actual AI CFO page without mocking financial responses.

- Chromium: PASS
- WebKit: PASS
- Browser conversation covers today → groceries → yesterday → all categories → Swiggy.
- Browser reload completed successfully.

| Question | Expected amount or result | Actual API result | Actual browser result | PASS/FAIL |
|---|---:|---|---|---|
| What did I spend today? | ₹240 / 1 | ₹240 / 1 | ₹240 / 1 visible | PASS |
| Only groceries | ₹0 / 0 | ₹0 / 0 | ₹0 / 0 visible | PASS |
| What about yesterday? | ₹350 / 1 | ₹350 / 1 | ₹350 / 1 visible | PASS |
| Show all categories | ₹500 / 2 | ₹500 / 2 | ₹500 / 2 visible | PASS |
| Swiggy this month | ₹240 / 1 | ₹240 / 1 | ₹240 / 1 visible | PASS |
| Browser reload | Same authenticated workspace | API remained available | Page reloaded successfully | PASS |

The test-session endpoint now accepts a sanitized non-empty test label in isolated test mode, preventing unrelated E2E users from contaminating financial assertions.

## Why the prior harness missed this

The former 160-case harness was a deterministic intent/classification regression suite. It did not prove database boundaries, authenticated route identity, actual Prisma rows, frontend rendering, or category-specific counts. Existing 66 Playwright tests covered general application workflows but had no AI CFO conversation with exact database amounts. Those suites remain useful, but they are not equivalent evidence of financial correctness.

## Validation status

- Unit/runtime suite after fixes: 31 passed; the database integration test is skipped unless explicitly enabled.
- Authenticated PostgreSQL integration: 1 passed when run with `RUN_CFO_DB_TESTS=1` and a `spendtrack_test` `DATABASE_URL`.
- Focused browser regression: 2 passed (Chromium and WebKit).
- No real financial records were sent to Gemini; focused browser tests force an empty Gemini key and exercise deterministic fallback against synthetic data.

## Gemini verification boundary

This regression run intentionally did not send the synthetic fixture to the live provider. The existing provider/runtime tests and prior Gemini acceptance report cover live-key behavior separately; the exact financial assertions here use the deterministic fallback so provider latency or model paraphrasing cannot hide a database defect. No new live Gemini claim is made by this report.

## Historical ₹240 discrepancy

The controlled fixture proves the corrected query returns the 29 November ₹240 Swiggy record when it exists and is owned by the authenticated test user. The earlier report’s missing-record difference cannot be safely attributed to deletion, date mutation, stale frontend state, or account mismatch without reading the authorized development account. That read-only inspection was not performed because this task’s boundary is the disposable test database.

## Restart instructions

```bash
# Isolated API integration only; never point this at spendtrack_dev or production.
DATABASE_URL="postgresql://$USER@127.0.0.1:5432/spendtrack_test?schema=public" \
RUN_CFO_DB_TESTS=1 NODE_ENV=test JWT_SECRET=cfo-integration-test-secret \
node --import tsx --test tests/ai-cfo-database.integration.test.ts

# Focused browser regression (the Playwright config uses spendtrack_test).
npx playwright test e2e/ai-cfo-runtime-regression.spec.ts
```

No commits, staging, migrations, deployments, production access, or development-data changes were performed.
