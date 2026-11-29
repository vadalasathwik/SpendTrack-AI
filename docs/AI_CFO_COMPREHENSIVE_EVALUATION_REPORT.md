# SpendTrack AI — AI CFO V1 Comprehensive Evaluation

Date: 2026-11-29
Scope: local `feature/sprint-1-security-baseline`; no production access, deployment, commit, or schema change.

## Executive result

The AI CFO now has one authenticated server-side execution path for both the full assistant and floating copilot. Gemini is used only for bounded intent classification; financial answers are produced by an allowlisted server tool registry backed by Prisma and PostgreSQL. If Gemini is unavailable, the same server route uses a deterministic classifier. Mutations remain drafts until explicit confirmation and are user-bound and replay-safe.

The implementation is suitable for local acceptance testing. It is not yet a production acceptance sign-off because conversation and draft state are process-local and the current schema does not store payment method, currency, or an explicit income transaction date.

## Architecture trace

```mermaid
flowchart LR
  UI[Assistant page / floating copilot] --> API[POST /api/ai/cfo]
  API --> Auth[Authenticated request userId]
  API --> Agent[aiCfoAgent.service.ts]
  Agent --> Gemini[Gemini JSON intent classifier]
  Agent --> Fallback[Deterministic intent fallback]
  Agent --> Registry[Allowlisted financial tool registry]
  Registry --> Prisma[Prisma user-scoped queries]
  Prisma --> PG[(PostgreSQL authoritative records)]
  Agent --> Draft[User-bound pending draft]
  Draft --> Confirm[Explicit confirm/cancel endpoint]
```

Relevant implementation paths:

- `server/services/aiCfoAgent.service.ts`: intent schema, date resolver, follow-up refinement, tool registry, response rendering, drafts.
- `server/routes.ts`: `/api/ai/cfo`, draft confirmation/cancellation, conversation reset.
- `src/services/api.ts`: authenticated client methods.
- `src/pages/AIAssistantPage.tsx` and `src/components/FloatingAiCopilot.tsx`: shared backend-first UI flow with local fallback only when the API is unavailable.
- `server/services/geminiProvider.ts`: server-only model access, bounded retries, timeout and failure classification.

## Date and context evaluation

Supported by the deterministic resolver: today, yesterday, day before yesterday, this/last week, this/last month, this/last year, last 7/30 days, since Monday, ISO dates, `dd/mm/yyyy`, named dates in either order, and named date ranges. Invalid calendar dates are rejected instead of silently normalized. Date boundaries are computed in `Asia/Kolkata` before UTC database comparisons.

The tested context sequence preserves the prior intent while replacing filters: monthly spending → today → only groceries → yesterday. An income question clears stale category and merchant filters. Comparison prompts select current versus last month, last week, or previous day.

## Tool coverage

Implemented tools cover spending totals/count/category breakdown, category and merchant queries, recent transactions, income, cash flow, savings, investments, upcoming recurring bills, next EMI, budget utilization, overspending, affordability, and period comparisons. Every query receives the authenticated `userId`; the model cannot provide a user ID or arbitrary tool name.

Known semantic limits:

- `Expense` has no persisted payment-method or currency field, so those questions cannot be answered from authoritative records.
- `Income.createdAt` is used as the recorded income date; there is no separate income transaction-date field.
- “Available cash” is explicitly recorded income minus recorded expenses, not a bank balance or complete affordability calculation.
- Current server memory stores conversation context and drafts; a multi-instance/serverless deployment needs shared durable state before production rollout.

## Mutation safety

Expense and income requests create a reviewable draft only. Confirmation requires the same authenticated user, rejects expired/used IDs, and is not replayable. Cancellation removes only the pending draft. No mutation is triggered by classification alone.

## Synthetic evaluation harness

`tests/ai-cfo-evaluation.test.ts` generates and evaluates 160 synthetic cases. Each case records prompt, expected intent/date/category, and actual intent/date/category. The suite includes paraphrases for spending, categories, comparisons, income, savings, EMI, bills, overspending, affordability, expense/income drafts, explicit dates and relative ranges, plus a follow-up context test. No real financial data is sent to Gemini.

This is a deterministic regression harness, not a held-out human evaluation and not a guarantee of live Gemini classification quality. Live provider behavior is separately covered by the existing Gemini runtime tests and isolated local endpoint checks.

## Runtime observations

Using the isolated `spendtrack_test` database and a local server, authenticated synthetic requests successfully returned spending for an explicit date, actual savings, overspending analysis, upcoming bills, and draft/cancel/replay behavior. No production database or real user record was used.

## Remaining risks

1. Conversation and draft maps are process-local and can be lost on restart or split across instances.
2. Payment method and transaction currency are not represented in the current schema.
3. Full browser coverage exercises the existing 66-test suite; a dedicated browser test for every AI CFO acceptance phrase remains recommended.
4. Gemini quality can vary for ambiguous phrasing; deterministic refinement protects date/category/comparison cues but does not replace a held-out evaluation set.

## Regression follow-up

The later runtime investigation identified a real UTC date-arithmetic defect and several intent/filter propagation gaps that the original 160-case classifier harness could not detect. They are corrected and covered by the authenticated PostgreSQL test and browser workflow documented in [AI_CFO_RUNTIME_REGRESSION_AND_DATA_ACCURACY_REPORT.md](./AI_CFO_RUNTIME_REGRESSION_AND_DATA_ACCURACY_REPORT.md).
