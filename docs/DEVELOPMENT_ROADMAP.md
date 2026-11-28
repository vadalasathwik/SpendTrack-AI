# Development Roadmap

## Principles

PostgreSQL is the authoritative finance ledger. Object storage holds attachments; IndexedDB is a per-user offline cache and durable client outbox; localStorage holds non-sensitive preferences only; Calendar is optional one-way reminder delivery; backups are user-authenticated encrypted artifacts. Existing stores must not be removed until migration, recovery and rollback are tested.

## Recommended sequence

### Sprint 0 — security and observability baseline

1. Rotate committed Docker/PostgreSQL/pgAdmin/JWT defaults and remove secrets from version control/config templates; lock database/pgAdmin network exposure; enforce TLS and secure cookie proxy settings.
2. Remove production JWT fallback ambiguity; add OAuth state + PKCE, eliminate debug configuration disclosure and avoid fragment token transfer.
3. Build security tests: tenant authorization on every route, auth token behavior, rate limits in distributed environment, CSP/XSS review, dependency scanning and secret scanning.
4. Define production deployment topology (one supported platform) and production config/checklist. Do not run data migration in this sprint.

### Sprint 1 — reliable core ledger and bill occurrences

1. Specify money (`Decimal`/minor units), date/timezone and transaction/bill domain contracts.
2. Add Bill/BillOccurrence/Payment design, idempotency keys and audited mark-paid flow; migrate only after backup and reconciliation plan approval.
3. Move recurring generation to an authenticated server scheduler/worker with transaction-safe idempotency; preserve existing records and provide side-by-side validation.
4. Rebuild Planner/Inbox around occurrences and payment status.

### Sprint 2 — offline cache and attachment foundation

1. Inventory current browser data, introduce versioned user-scoped IndexedDB and one operation-outbox protocol; maintain read compatibility with existing stores.
2. Add conflict versioning/idempotency/retry/dead-letter UI; clear prior-user local cache at logout or isolate it by user/key.
3. Introduce private object storage and signed URLs for receipt/document uploads, with file scanning, size/type controls and retention policy.
4. Deliver authenticated encrypted backup/export/restore with a restore preview, validation and audit trail.

### Sprint 3 — Google Calendar and notification integration

1. Add optional incremental consent, secure server token store and dedicated calendar lifecycle.
2. Implement outbox-driven one-way create/update/delete synchronization for occurrences; default to privacy-safe titles/amount-hidden content.
3. Ship sync status, retry and disconnect/revoke UX; test time zones, offline changes, token revocation, retry and idempotency.

### Sprint 4 — focused mobile product refinement

1. Deliver Home/quick entry/Planner/transaction search/storage settings redesign from `UI_UX_IMPROVEMENT_PLAN.md`.
2. Add complete offline/loading/error/accessibility acceptance tests and device/PWA install validation.
3. Gradually retire legacy JSON/Firestore/offline mechanisms only after verified migration coverage, data export, rollback window and telemetry show no active dependency.

## Target architecture

```mermaid
flowchart TB
  PWA[PWA UI] --> IDB[User-scoped IndexedDB cache + encrypted outbox]
  PWA --> API[Authenticated API]
  API --> DB[(PostgreSQL authoritative ledger)]
  API --> OBJ[Private object storage]
  API --> WORKER[Outbox worker]
  WORKER --> CAL[Google Calendar optional reminders]
  DB --> BACKUP[Authenticated encrypted backup]
```

## Approval gates

Before any destructive/irreversible step: obtain a production backup, define retention and rollback, test on sanitized copy, reconcile record counts/financial totals, gain explicit approval, and preserve read access to all old stores during the transition window.
