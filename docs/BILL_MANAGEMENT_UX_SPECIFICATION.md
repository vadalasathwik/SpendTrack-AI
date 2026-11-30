# Bill Management UX Specification

## Concepts

Keep four concepts visibly separate: **bill definition** (what repeats), **occurrence** (one due payment), **payment** (actual amount/method/date), and **Calendar event** (optional reminder delivery). Current `RecurringExpense`/`Reminder` data cannot yet model all four; this is a future database change.

## User flow (future UI, not implemented)

1. Add bill: name, expected amount, due date, repeat rule, category and reminder preference.
2. Upcoming list groups Due soon, Overdue and Later; each occurrence can be opened, edited, snoozed or skipped.
3. “Mark paid” asks actual amount, date and payment method, then links/creates a transaction only after confirmation.
4. History lists prior payments and skipped occurrences; it never infers payment solely from a reminder.
5. Calendar shows disconnected/syncing/synced/error state with clear privacy wording. Calendar remains unimplemented in this sprint.

Never auto-create a completed expense merely because a bill became due. Existing auto-recurring generation must be replaced only after occurrence/payment architecture and migration approval.
