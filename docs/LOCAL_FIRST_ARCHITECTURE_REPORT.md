# SpendTrack AI Local-First Architecture Report

Date: 2026-11-29
Branch: `feature/local-first-v1` (created from checkpoint `d57cbf8`)
Status: **Audit and safe migration plan; implementation blocked pending an explicit architecture implementation sprint**

## Executive finding

The current product is a PostgreSQL/Prisma application with an offline cache, not a local-first application. `src/App.tsx` loads the authenticated workspace through `SpendTrackApi` for expenses, income, categories, budgets, recurring expenses, reminders, investments, savings, notes and planner summaries. Mutations in the same file and in feature pages call API methods that write through Express routes to Prisma. `src/services/offlineStore.ts` is an encrypted, owner-filtered cache and pending queue; it is not the authoritative repository and its queue intentionally attempts server synchronization.

Removing `DATABASE_URL` without replacing every read/write path would make startup or authenticated workflows fail, and could create false success if a cache write is mistaken for a durable financial write. No partial adapter or destructive migration was introduced.

## Dependency map

```mermaid
flowchart LR
  UI[React workspaces and forms] --> API[src/services/api.ts]
  API --> Express[server/app.ts + server/routes.ts]
  Express --> Auth[Google OAuth + JWT + refresh sessions]
  Express --> Prisma[server/db/prisma.ts]
  Prisma --> PG[(PostgreSQL)]
  UI --> Cache[src/services/offlineStore.ts]
  Cache --> OSDB[(SpendTrackOfflineOSDB)]
  Queue[offlineSyncManager.ts] --> API
  Calc[Financial calculators] --> CalcDB[(SpendTrackFinancialCalculatorsDB)]
  Vault[QR vault] --> VaultDB[(SpendTrackQRVault)]
  Receipt[Receipt scanner] --> Gemini[server-side Gemini]
  CFO[AI CFO] --> Express
```

### Existing storage ownership

- PostgreSQL/Prisma: authoritative expenses, income, categories, budgets, recurring expenses, reminders, EMIs, investments, savings, notes, goals, assets/liabilities, receipts/documents, OAuth users and refresh sessions.
- `SpendTrackOfflineOSDB`: encrypted cache for expenses, incomes, QR vault, notes and planner plus `write_queue`; records are owner-prefixed and unowned legacy records are not replayed.
- `SpendTrackQRVault`: device-local vault records, separately encrypted by the existing QR crypto path.
- `SpendTrackFinancialCalculatorsDB`: passphrase-protected calculator scenarios only; intentionally separate from financial records.
- `localStorage`: preferences, cached profile/workspace metadata, theme/date range/tab state, and legacy wallet/crypto-key material. It must not become the financial-record authority.
- Service-worker Cache Storage: application shell/assets, not financial authority.
- In-memory state: React workspace state, offline sync state, and AI CFO conversation/draft maps.

## Required local-first target

The safe target needs a typed `LocalFinancialRepository` backed by a versioned database (preferably a new versioned store/database rather than changing existing stores in place). It must own expenses, incomes, categories, budgets, recurring bills, reminders, investments, savings, goals, loans/EMIs, notebook records and attachment metadata, with:

- owner key derived from the verified Google subject, never from a frontend-supplied arbitrary ID;
- atomic CRUD and stable mutation IDs;
- schema migrations with non-destructive copy/verify/rollback behavior;
- indexes for owner, date, category, account and recurrence;
- explicit recovery preview for existing `SpendTrackOfflineOSDB`, QR vault, wallet localStorage and pending queue data;
- no automatic replay or assignment of records whose ownership cannot be established;
- logout clearing in-memory state while retaining encrypted device records for the verified owner.

Existing stores must remain untouched until a record-count/checksum/ownership reconciliation proves the new repository is complete. PostgreSQL and historical Prisma migrations remain in Git as an inactive recovery/cloud adapter.

## Authentication limitation

The current Google OAuth flow in `server/auth/routes.ts` persists users, refresh sessions and token rotation through Prisma. JWTs can authenticate an already-authorized browser without a database for a limited period, but stateless JWTs cannot provide the current refresh-token revocation and rotation guarantees. A safe database-independent flow requires a signed, HTTP-only session tied to the verified Google `sub`, explicit expiry, logout semantics, and documented revocation limitations. It must not trust a user ID from the browser.

## AI CFO and receipts

The current AI CFO server path retrieves financial data through Prisma-backed tools and stores conversation/draft state in process-local maps. A local-first implementation must move the tool registry and deterministic calculations into the local repository, keep conversation context on-device, generate local drafts with stable mutation IDs, and commit only after explicit confirmation in one local transaction. Gemini may receive only the minimum authorized context for intent or response generation.

Receipt image scanning can remain server-side and user initiated, but reviewed receipt data and the resulting expense must be stored locally. This requires an explicit attachment/blob strategy and retry/error handling; it cannot be achieved by merely making `DATABASE_URL` optional.

## Encryption and backup findings

Calculator scenarios use PBKDF2 plus AES-GCM without a plaintext fallback. Existing offline cache, QR vault and legacy wallet paths have separate encryption/key behavior; therefore it is not correct to claim that all local financial records are encrypted. A local-first release needs an inventory-level encryption statement and a user-controlled encrypted export/import format with ownership checks, duplicate detection, corruption/tamper validation, and no silent replacement.

## Safe migration/recovery sequence

1. Freeze the current PostgreSQL-backed release and preserve all existing stores.
2. Add repository interfaces and read-only adapters first; add contract tests for every entity and owner boundary.
3. Implement the new versioned local database and dual-read verification without changing write authority.
4. Build a recovery preview for legacy stores and pending mutations; quarantine unknown ownership.
5. Obtain explicit user confirmation per verified import; retain originals until verification completes.
6. Switch one entity family at a time to local authority behind a local-first flag, with an emergency read-only fallback.
7. Remove server synchronization requirements only after all screens and background jobs use the repository.
8. Keep PostgreSQL/Prisma code and migrations inactive but recoverable; never delete or reset them.

## Current gate

The current branch has not modified source code, databases, migrations, production settings or credentials. It is **not** ready to run without `DATABASE_URL`. A complete implementation is a substantial architecture project, not a safe focused release patch; estimated effort is several engineering phases covering repository design, migration/recovery, auth, all CRUD surfaces, receipts, backup/restore, and browser regression coverage.
