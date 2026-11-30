# Bill and Reminder Architecture Audit

## Existing behavior

```mermaid
flowchart TD
  UI[Planner / Recurring UI] --> R[Reminder or RecurringExpense]
  R --> I[Financial Inbox calculates view]
  R --> P[POST /api/recurring/process]
  P -->|due recurring only| X[Expense record + advance nextRun]
  R --> C[Open Google Calendar URL only]
```

- **One-time reminders:** `Reminder` (`prisma/schema.prisma`) stores `title`, optional description, `dueDate`, priority and `completed`; CRUD is `server/services/reminder.service.ts` and `/api/reminders`. `src/App.tsx` caches them in the `planner` offline store and the Monthly Planner (`src/pages/MonthlyPlannerPage.tsx`) manages them.
- **Recurring bills:** `RecurringExpense` stores title, amount, category, `frequency` (daily/weekly/monthly/yearly), `startDate`, `nextRun`, note and `isActive`. CRUD/skip are in `server/services/recurring.service.ts`; `src/pages/RecurringPage.tsx` invokes “process due.”
- **Automatic generation:** `processDueRecurringExpenses` runs in a Prisma transaction and inserts an `Expense` for each due active recurring rule, then advances `nextRun`. `src/App.tsx#loadDataFromWorkspace` also calls it at workspace load. There is no server scheduler/worker shown, so generation depends on an authenticated app/API invocation.
- **Upcoming payments:** `server/services/financialInbox.service.ts#getInboxItems` synthesizes EMI due date from `EmiItem.dueDay`, uses investment `nextDate`, saving maturity date, recurring `nextRun`, and unfinished reminders. It is a computed view, not an occurrence ledger. `server/services/notificationIntelligence.service.ts` computes selected server alerts; browser notifications are app UI notifications rather than verified Web Push scheduling.
- **Paid state:** reminder completion is stored. For recurring/investment inbox completion, the code advances `nextRun`/`nextDate`; it does not create a payment record. EMI/RD/FD completion is effectively not persisted by the displayed completion method. Expense presence may imply payment but is not modeled as a link.
- **Duplicate prevention:** recurring processor queries an expense on exact day with same user/title/amount/category before insertion. It is heuristic, has no rule/occurrence foreign key or unique constraint, and can misclassify equal legitimate payments. A second route (`completeInboxItem`) advances recurring schedules by a hard-coded month, ignoring weekly/yearly frequency.

## Risks

1. No immutable bill occurrence/payment entity means auditability, partial payments, late payments, skipped months and dispute correction are impossible to represent correctly.
2. Time zone/date calculation uses server/browser `Date`; month-end, DST and user timezone need deterministic rules.
3. Recurrence advancement can skip missed intervals after a long offline period; no catch-up policy is stated.
4. Creating recurring expenses on app load risks surprising automatic financial entries; it is not explicitly confirmed as a payment.
5. No notification permission/push delivery queue is verified; Planner/Inbox are in-app calculations.

## Proposed model and flow (not implemented)

Introduce a `Bill` rule plus `BillOccurrence` (unique `[billId, dueAt]`) and optional `Payment` linked to occurrence/transaction. Track `status` (`SCHEDULED`, `DUE`, `PAID`, `SKIPPED`, `OVERDUE`, `CANCELLED`), amount/currency, scheduled/due timestamps and payment links. Generate occurrences server-side transactionally; record a payment only through explicit “mark paid” or imported/linked transaction. Enforce idempotency with a unique occurrence key and mutation idempotency key. Preserve existing `RecurringExpense`/`Reminder` records during a staged, reversible migration and map them only after per-user verification.
