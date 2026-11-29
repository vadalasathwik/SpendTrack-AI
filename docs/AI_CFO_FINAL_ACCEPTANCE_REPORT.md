# SpendTrack AI — AI CFO V1 Final Acceptance

Date: 2026-11-29
Environment: local only; isolated `spendtrack_test`; no production access or deployment.

## Acceptance matrix

| Requirement | Result | Evidence |
|---|---|---|
| Server-side intent classifier | PASS | `server/services/aiCfoAgent.service.ts`, Gemini JSON plus deterministic fallback |
| Allowlisted financial tool registry | PASS | Tool selection is server-owned; arbitrary model tools are rejected |
| One backend for both CFO surfaces | PASS | Both UIs call `/api/ai/cfo` first |
| Specific dates and relative ranges | PASS | Date resolver tests and 160-case harness |
| Multi-turn date/category follow-ups | PASS | Monthly → today → groceries → yesterday regression test |
| Comparisons | PASS | Previous day, last week and last month range selection |
| Financial calculations | PASS with limits | PostgreSQL aggregates; bank balance/payment method unavailable in current schema |
| Mutation confirmation | PASS | User-bound draft, explicit confirm/cancel, expiry and replay rejection |
| User isolation | PASS | Authenticated userId passed to every tool; existing security tests pass |
| Browser regression | PASS | Full Chromium/WebKit suite: 67/68 first run; isolated timeout rerun passed 2/2 |
| Live authenticated agent | PASS locally | Synthetic isolated endpoint checks for date, savings, bills, overspending and drafts |
| 150+ evaluation harness | PASS | 160 synthetic structured cases |
| Production readiness | CONDITIONAL | Durable conversation/draft state and schema limitations remain |

## Verification commands

The final local verification results are:

```text
npm test                 # 31 passed, 0 failed, 1 isolated DB test skipped by default
npm run lint             # passed
npm run build            # passed; existing large-chunk warning only
npm run test:e2e         # 67/68 first run; focused rerun passed the transient failure
git diff --check         # passed
```

The unit suite passes 31/31 with the database integration test intentionally opt-in. These are local isolated-environment results; no claim is made for production behavior.

## Final decision

**LOCAL AI CFO ACCEPTANCE: PASS WITH CONDITIONS**

**PRODUCTION RELEASE: NOT YET ACCEPTED.** Before production, move conversation/draft state to a durable, user-scoped store, add explicit schema support for payment method/currency and income transaction date if those product requirements remain, and add dedicated browser workflows for confirmation, cancellation, account switching, and offline recovery.

## Runtime regression follow-up

The authenticated fixture investigation found and corrected a UTC date arithmetic defect in `shiftDate`, category-specific count leakage, missing merchant phrase recognition, missing bounded recent-transaction intent, multi-day range precedence, and follow-up filter propagation. Evidence is recorded in [AI_CFO_RUNTIME_REGRESSION_AND_DATA_ACCURACY_REPORT.md](./AI_CFO_RUNTIME_REGRESSION_AND_DATA_ACCURACY_REPORT.md).

The corrected isolated API regression passed with exact PostgreSQL amounts. The focused Chromium and WebKit browser regression passed. The full suite produced 67/68 on its first run with one unrelated WebKit vault timing timeout; rerunning that exact test passed 2/2. The timeout is retained as a transient test-environment observation.

## Manual acceptance checklist

- Ask an explicit date question in both CFO surfaces.
- Run monthly → today → only groceries → yesterday → explicit date → all categories.
- Compare this month with last month and verify current/previous ranges.
- Ask income after a category follow-up and verify no stale category filter.
- Create an expense and income draft; confirm, cancel, then replay the old confirmation.
- Verify User B cannot query User A’s records using the local authorization harness.
- Stop Gemini or remove its key and verify deterministic fallback without exposing provider errors.
- Verify no real financial record is sent to Gemini and no secret is returned in responses or logs.
