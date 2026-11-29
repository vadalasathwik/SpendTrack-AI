# SpendTrack AI — Phase 1B Workspace Integration Report

Date: 2026-11-29
Branch: `feature/local-first-v1`
Mode: explicit `spendtrack_local_first_mode=true` or `VITE_LOCAL_FIRST_MODE=true`

## Result

Core financial API methods are now connected to `LocalFinancialRepository` when local-first mode is enabled. The existing PostgreSQL path remains the default and is preserved for authentication and legacy deployments. No simultaneous financial authority is used within local-first mode, and local mutations bypass the legacy PostgreSQL synchronization queue.

## Connected workflows

| Requirement | Result | Evidence / limitation |
|---|---|---|
| Home reads local financial records | **YES in local-first mode** | App hydration uses local API methods; cashflow/planner summaries derive from local records. Full visual Home totals still require broader page coverage. |
| Daily expense CRUD uses IndexedDB | **YES in local-first mode** | `SpendTrackApi` expense methods route to repository; local workspace test blocks `/api/expenses`. |
| Daily income CRUD uses IndexedDB | **YES in local-first mode** | Create/update/delete/list route locally; local workspace test blocks `/api/income`. |
| Plan recurring bills use IndexedDB | **YES in local-first mode** | CRUD, patch, skip and list route locally; server auto-post is disabled. |
| Grow investments use IndexedDB | **YES in local-first mode** | Create/update/delete/list route locally. |
| Grow savings use IndexedDB | **YES in local-first mode** | Create/update/delete/list route locally. |
| Financial records persist after reload | **YES for repository and local workspace boundary** | Repository contract test verifies reload persistence; app-level auth refresh remains a separate dependency. |
| Offline financial mutations work | **YES after authorized local mode is loaded** | Local API path is IndexedDB-only and does not enqueue PostgreSQL mutations. |
| Account isolation works | **YES at repository boundary** | Owner-prefixed encrypted records and cross-owner contract coverage pass. |
| Financial mutations avoid PostgreSQL | **YES in local-first mode** | Local workspace test aborts expense/income persistence endpoints; no calls observed. |
| Encryption has no plaintext fallback | **YES for new repository writes** | Repository uses fail-closed strict AES-GCM variants; legacy helper still retains compatibility fallback for old cache callers. |
| Phase 1 is complete | **NO** | Receipts/attachments, database-independent OAuth, local CFO tools, full UI visual totals and all secondary financial APIs remain incomplete. |

## Implementation details

### Central boundary

`src/services/api.ts` now has an explicit local-first switch and routes these methods to `LocalFinancialRepository`:

- expenses, income and categories;
- recurring bills and reminder mutations;
- investments, savings and loans/EMIs;
- goals and notebook notes;
- budgets, planner summaries, upcoming reminders and cashflow summaries;
- local settings (non-sensitive preferences only).

`src/App.tsx` avoids populating the legacy cache from local-first records and disables server-side recurring-expense generation. `src/services/offlineSyncManager.ts` returns the authoritative local result without writing to the legacy cache or enqueueing PostgreSQL replay.

### Encryption boundary

`src/utils/localAesCrypto.ts` now exposes strict AES-GCM encrypt/decrypt variants. New repository writes fail closed if Web Crypto is unavailable or if a plaintext payload is encountered. The existing raw-key-in-localStorage compatibility path remains for legacy cache records and is not a complete key-management solution; passphrase-wrapped device keys remain Phase 2 work.

### Explicit opt-in

Local-first mode is not silently enabled for existing deployments. Configure `VITE_LOCAL_FIRST_MODE=true` for a local-first build or set `spendtrack_local_first_mode=true` for a controlled browser verification. The existing server-backed mode remains unchanged by default.

## Automated verification

- Unit tests: **36 passed, 1 intentionally skipped** (existing authenticated PostgreSQL test).
- TypeScript: **passed**.
- Production build: **passed**; existing large Vite chunk warning remains.
- `git diff --check`: **passed**.
- Repository contract tests: **4/4 passed** across Chromium and WebKit, including owner isolation, CRUD, atomic mutation IDs and reload persistence.
- Local-first workspace boundary tests: **2/2 passed** across Chromium and WebKit using synthetic owner/data, with financial persistence API routes blocked.
- No real financial records were used.

## Remaining server-backed or unmigrated workflows

- Google OAuth, refresh sessions and authentication remain database-backed as explicitly allowed for Phase 1B.
- Receipt image extraction remains server-side Gemini; receipt persistence and attachments are not yet local-first.
- AI CFO financial tools and draft confirmation still use the existing server path and must be disabled or migrated before local-first CFO claims.
- Document vault, QR legacy migration, net-worth/property/vehicle and other specialist APIs remain outside the local repository boundary.
- Legacy `SpendTrackOfflineOSDB`, `TrackPayOfflineDB`, QR vault data and pending queues are preserved and not automatically imported.
- Existing cache crypto still has historical raw-key/plaintext compatibility behavior; only new repository writes are fail-closed.

## Phase 2 requirements

1. Migrate Home/Daily/Plan/Grow visual hydration and all remaining secondary APIs with page-level assertions.
2. Implement OPFS encrypted attachments and IndexedDB Blob fallback for receipts/documents.
3. Move deterministic AI CFO reads/drafts to the repository and block stale server answers in local-first mode.
4. Implement stateless/limited offline authentication without weakening OAuth.
5. Add passphrase-wrapped key management and encrypted backup/restore.
6. Build explicit legacy recovery preview/import and account-switch/logout tests.
7. Only after those gates, isolate Prisma imports and verify Vercel with `DATABASE_URL` unset.

No commit, push, merge or deployment was performed.
